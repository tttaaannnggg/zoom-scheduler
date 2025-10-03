#!/usr/bin/env node

import dotenv from 'dotenv';
import ZoomTokenManager from '../lib/zoomTokenManager.js';

dotenv.config();

async function checkActiveScopes() {
  console.log('🔍 Zoom API Scopes Checker');
  console.log('===========================\n');

  try {
    const tokenManager = new ZoomTokenManager(
      process.env.ZOOM_ACCOUNT_ID,
      process.env.ZOOM_CLIENT_ID,
      process.env.ZOOM_CLIENT_SECRET
    );

    // Get a token to check scopes
    console.log('🔑 Getting access token...');
    const token = await tokenManager.getValidToken();
    console.log('✅ Token acquired successfully\n');

    // Method 1: Try to decode the JWT token to see scopes (if they're included)
    console.log('📋 Attempting to check token scopes...');

    // Zoom tokens are not JWTs, so let's test actual API calls instead
    console.log('🧪 Testing API endpoints to determine active scopes...\n');

    const testResults = [];

    // Test 1: List users (should work with user:read:admin)
    try {
      const response = await fetch('https://api.zoom.us/v2/users', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        testResults.push({ scope: 'user:read:admin', status: 'HAVE', test: 'List users' });
      } else {
        const errorData = await response.text();
        testResults.push({ scope: 'user:read:admin', status: 'MISSING', test: 'List users', error: errorData });
      }
    } catch (error) {
      testResults.push({ scope: 'user:read:admin', status: 'ERROR', test: 'List users', error: error.message });
    }

    // Test 2: List account info (should work with account:read:admin)
    try {
      const response = await fetch('https://api.zoom.us/v2/accounts', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        testResults.push({ scope: 'account:read:admin', status: 'HAVE', test: 'List accounts' });
      } else {
        const errorData = await response.text();
        testResults.push({ scope: 'account:read:admin', status: 'MISSING', test: 'List accounts', error: errorData });
      }
    } catch (error) {
      testResults.push({ scope: 'account:read:admin', status: 'ERROR', test: 'List accounts', error: error.message });
    }

    // Get a test user email for meeting tests
    let testUserEmail = null;
    try {
      const usersResponse = await fetch('https://api.zoom.us/v2/users', {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      if (usersResponse.ok) {
        const usersData = await usersResponse.json();
        testUserEmail = usersData.users?.[0]?.email;
      }
    } catch (error) {
      console.log('⚠️  Could not get test user for meeting scope tests');
    }

    if (testUserEmail) {
      // Test 3: List meetings (should work with meeting:read:admin)
      try {
        const response = await fetch(`https://api.zoom.us/v2/users/${testUserEmail}/meetings`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });

        if (response.ok) {
          testResults.push({ scope: 'meeting:read:admin', status: 'HAVE', test: 'List user meetings' });
        } else {
          const errorData = await response.text();
          testResults.push({ scope: 'meeting:read:admin', status: 'MISSING', test: 'List user meetings', error: errorData });
        }
      } catch (error) {
        testResults.push({ scope: 'meeting:read:admin', status: 'ERROR', test: 'List user meetings', error: error.message });
      }

      // Test 4: Create meeting (should work with meeting:write:admin)
      try {
        const testMeeting = {
          topic: 'Scope Test Meeting - DELETE ME',
          type: 2,
          start_time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // Tomorrow
          duration: 30
        };

        const response = await fetch(`https://api.zoom.us/v2/users/${testUserEmail}/meetings`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(testMeeting)
        });

        if (response.ok) {
          const meetingData = await response.json();
          testResults.push({ scope: 'meeting:write:admin', status: 'HAVE', test: 'Create meeting' });

          // Test 5: Delete the test meeting (also tests meeting:write:admin delete capability)
          try {
            const deleteResponse = await fetch(`https://api.zoom.us/v2/meetings/${meetingData.id}`, {
              method: 'DELETE',
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              }
            });

            if (deleteResponse.ok) {
              testResults.push({ scope: 'meeting:write:admin (delete)', status: 'HAVE', test: 'Delete meeting' });
            } else {
              const errorData = await deleteResponse.text();
              testResults.push({ scope: 'meeting:write:admin (delete)', status: 'MISSING', test: 'Delete meeting', error: errorData });
            }
          } catch (error) {
            testResults.push({ scope: 'meeting:write:admin (delete)', status: 'ERROR', test: 'Delete meeting', error: error.message });
          }

        } else {
          const errorData = await response.text();
          testResults.push({ scope: 'meeting:write:admin', status: 'MISSING', test: 'Create meeting', error: errorData });
        }
      } catch (error) {
        testResults.push({ scope: 'meeting:write:admin', status: 'ERROR', test: 'Create meeting', error: error.message });
      }
    } else {
      testResults.push({ scope: 'meeting:read:admin', status: 'UNKNOWN', test: 'List user meetings', error: 'No test user available' });
      testResults.push({ scope: 'meeting:write:admin', status: 'UNKNOWN', test: 'Create meeting', error: 'No test user available' });
    }

    // Display results
    console.log('📊 Scope Test Results:');
    console.log('======================\n');

    const scopeStatus = {};
    testResults.forEach(result => {
      const status = result.status === 'HAVE' ? '✅' : result.status === 'MISSING' ? '❌' : '⚠️';
      console.log(`${status} ${result.scope.padEnd(25)} │ ${result.test}`);

      if (result.error && result.status !== 'HAVE') {
        console.log(`    └─ ${result.error.substring(0, 80)}...`);
      }

      scopeStatus[result.scope] = result.status;
    });

    // Required scopes summary
    console.log('\n📋 Required Scopes Summary:');
    console.log('===========================');

    const requiredScopes = [
      'user:read:admin',
      'account:read:admin',
      'meeting:read:admin',
      'meeting:write:admin'
    ];

    const missingScopes = [];
    requiredScopes.forEach(scope => {
      const status = scopeStatus[scope] || scopeStatus[scope + ' (delete)'] || 'UNKNOWN';
      const icon = status === 'HAVE' ? '✅' : status === 'MISSING' ? '❌' : '⚠️';
      console.log(`${icon} ${scope}`);

      if (status === 'MISSING') {
        missingScopes.push(scope);
      }
    });

    if (missingScopes.length > 0) {
      console.log('\n🚨 Missing Scopes:');
      console.log('==================');
      missingScopes.forEach(scope => {
        console.log(`❌ ${scope}`);
      });

      console.log('\n💡 Next Steps:');
      console.log('1. Go to your Zoom App Marketplace dashboard');
      console.log('2. Edit your Server-to-Server OAuth app');
      console.log('3. Add the missing scopes listed above');
      console.log('4. Save and potentially republish your app');
      console.log('5. Re-run this script to verify');
    } else {
      console.log('\n🎉 All required scopes are available!');
      console.log('Your app should have full functionality for:');
      console.log('• Listing users and meetings');
      console.log('• Creating and scheduling meetings');
      console.log('• Deleting meetings');
    }

  } catch (error) {
    console.error('❌ Error checking scopes:', error.message);

    if (error.message.includes('401') || error.message.includes('invalid_client')) {
      console.log('\n💡 Authentication failed. Please check:');
      console.log('• ZOOM_ACCOUNT_ID is correct');
      console.log('• ZOOM_CLIENT_ID is correct');
      console.log('• ZOOM_CLIENT_SECRET is correct');
      console.log('• Your app is published/activated');
    }
  }
}

checkActiveScopes();
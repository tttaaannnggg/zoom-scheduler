#!/usr/bin/env node

import dotenv from 'dotenv';
import fs from 'fs/promises';
import path from 'path';
import readline from 'readline';
import ZoomTokenManager from '../lib/zoomTokenManager.js';
import RecurringMeetingScheduler from '../lib/recurringMeetingScheduler.js';

dotenv.config();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function collectAllMeetingIds() {
  try {
    // Check if results directory exists
    const resultsDir = path.resolve('./results');

    try {
      await fs.access(resultsDir);
    } catch {
      console.log('❌ Results directory not found');
      console.log('💡 Run the bulk scheduler first to generate results');
      return [];
    }

    // Find all JSON files in results directory
    const files = await fs.readdir(resultsDir);
    const jsonFiles = files
      .filter(file => file.endsWith('.json') && file.startsWith('schedule-results-'))
      .sort((a, b) => b.localeCompare(a)); // Sort by filename (newest first)

    if (jsonFiles.length === 0) {
      console.log('❌ No schedule results files found in results directory');
      return [];
    }

    console.log(`📁 Found ${jsonFiles.length} results file(s)`);

    const allMeetingIds = [];
    const meetingDetails = [];

    // Process each file
    for (const file of jsonFiles) {
      const filePath = path.join(resultsDir, file);

      try {
        console.log(`📖 Reading ${file}...`);
        const resultsData = await fs.readFile(filePath, 'utf-8');
        const results = JSON.parse(resultsData);

        // Extract meeting IDs from each room
        for (const [roomName, roomData] of Object.entries(results)) {
          if (roomData.error || !roomData.meetings) {
            continue;
          }

          roomData.meetings.forEach((meeting, index) => {
            if (meeting.error || !meeting.meetingId) {
              return;
            }

            allMeetingIds.push(meeting.meetingId);
            meetingDetails.push({
              meetingId: meeting.meetingId,
              roomName,
              topic: roomData.config?.topic || 'Unknown Topic',
              hostEmail: roomData.host?.email || 'Unknown Host',
              hostName: roomData.host?.name || 'Unknown Host',
              type: meeting.type || 'single',
              file: file
            });
          });
        }

      } catch (error) {
        console.log(`⚠️  Error reading ${file}: ${error.message}`);
      }
    }

    console.log(`\n📊 Summary:`);
    console.log(`Files processed: ${jsonFiles.length}`);
    console.log(`Total meetings found: ${allMeetingIds.length}`);

    return { meetingIds: allMeetingIds, details: meetingDetails };

  } catch (error) {
    console.error('❌ Error collecting meeting IDs:', error.message);
    return { meetingIds: [], details: [] };
  }
}

async function displayMeetingsToDelete(meetingDetails) {
  console.log('\n🗑️  MEETINGS TO BE DELETED');
  console.log('===========================\n');

  // Group by room for better organization
  const roomGroups = {};

  meetingDetails.forEach(meeting => {
    if (!roomGroups[meeting.roomName]) {
      roomGroups[meeting.roomName] = [];
    }
    roomGroups[meeting.roomName].push(meeting);
  });

  Object.entries(roomGroups).forEach(([roomName, meetings]) => {
    console.log(`🏠 ${roomName}:`);
    console.log(`   📧 Host: ${meetings[0].hostName} (${meetings[0].hostEmail})`);
    console.log(`   📋 Topic: ${meetings[0].topic}`);

    meetings.forEach((meeting, index) => {
      console.log(`   ${index + 1}. 📅 Meeting ID: ${meeting.meetingId} (${meeting.type})`);
    });

    console.log('');
  });

  // Show summary by type
  const recurringCount = meetingDetails.filter(m => m.type === 'recurring').length;
  const singleCount = meetingDetails.filter(m => m.type !== 'recurring').length;

  console.log('📊 Summary:');
  console.log(`   Recurring meetings: ${recurringCount}`);
  console.log(`   Single meetings: ${singleCount}`);
  console.log(`   Total meetings: ${meetingDetails.length}`);
}

async function deleteAllMeetings() {
  console.log('🗑️  Zoom Meeting Mass Deletion Tool');
  console.log('====================================\n');

  try {
    // Collect all meeting IDs from results files
    console.log('🔍 Scanning results files for meetings...\n');
    const { meetingIds, details } = await collectAllMeetingIds();

    if (meetingIds.length === 0) {
      console.log('📭 No meetings found in results files');
      console.log('💡 Make sure you have run the bulk scheduler and have results files');
      return;
    }

    // Display what will be deleted
    await displayMeetingsToDelete(details);

    // Confirmation prompts
    console.log('\n⚠️  WARNING: This will delete ALL meetings found in the results files!');
    console.log('⚠️  This action cannot be undone!');

    const confirm1 = await question('\nAre you sure you want to delete all these meetings? (type "yes" to confirm): ');

    if (confirm1.toLowerCase() !== 'yes') {
      console.log('❌ Operation cancelled');
      return;
    }

    const confirm2 = await question('\nFinal confirmation - type "DELETE ALL" to proceed: ');

    if (confirm2 !== 'DELETE ALL') {
      console.log('❌ Operation cancelled');
      return;
    }

    // Initialize Zoom scheduler
    console.log('\n🔗 Connecting to Zoom API...');
    const tokenManager = new ZoomTokenManager(
      process.env.ZOOM_ACCOUNT_ID,
      process.env.ZOOM_CLIENT_ID,
      process.env.ZOOM_CLIENT_SECRET
    );

    const scheduler = new RecurringMeetingScheduler(tokenManager);

    // Delete all meetings
    console.log('\n🗑️  Starting deletion process...\n');
    const startTime = Date.now();

    const results = await scheduler.bulkDeleteMeetings(meetingIds);

    const endTime = Date.now();
    const duration = Math.round((endTime - startTime) / 1000);

    // Show final results
    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;

    console.log('\n🎯 DELETION SUMMARY');
    console.log('==================');
    console.log(`✅ Successfully deleted: ${successful}`);
    console.log(`❌ Failed to delete: ${failed}`);
    console.log(`⏱️  Total time: ${duration} seconds`);

    if (failed > 0) {
      console.log('\n❌ Failed deletions:');
      results.filter(r => !r.success).forEach(result => {
        const detail = details.find(d => d.meetingId === result.meetingId);
        console.log(`   📅 ${result.meetingId} (${detail?.roomName || 'Unknown'}): ${result.error}`);
      });
    }

    // Save deletion log
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const logPath = `./results/deletion-log-${timestamp}.json`;

    const deletionLog = {
      timestamp: new Date().toISOString(),
      totalMeetings: meetingIds.length,
      successful,
      failed,
      duration,
      details: results.map(result => {
        const detail = details.find(d => d.meetingId === result.meetingId);
        return {
          meetingId: result.meetingId,
          success: result.success,
          error: result.error,
          roomName: detail?.roomName,
          topic: detail?.topic,
          hostEmail: detail?.hostEmail
        };
      })
    };

    try {
      await fs.writeFile(logPath, JSON.stringify(deletionLog, null, 2));
      console.log(`\n💾 Deletion log saved to: ${logPath}`);
    } catch (saveError) {
      console.log(`\n⚠️  Could not save deletion log: ${saveError.message}`);
    }

    console.log('\n🎉 Mass deletion completed!');

  } catch (error) {
    console.error('❌ Error during deletion process:', error.message);
  } finally {
    rl.close();
  }
}

// Handle Ctrl+C gracefully
process.on('SIGINT', () => {
  console.log('\n\n👋 Operation cancelled');
  rl.close();
  process.exit(0);
});

deleteAllMeetings();
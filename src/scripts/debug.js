import dotenv from 'dotenv';
dotenv.config();

console.log('🔍 Environment Variable Debug');
console.log('=============================');

const accountId = process.env.ZOOM_ACCOUNT_ID;
const clientId = process.env.ZOOM_CLIENT_ID;
const clientSecret = process.env.ZOOM_CLIENT_SECRET;

console.log('Account ID:', accountId ? `${accountId.substring(0, 8)}...` : 'MISSING');
console.log('Client ID:', clientId ? `${clientId.substring(0, 8)}...` : 'MISSING');
console.log('Client Secret:', clientSecret ? `${clientSecret.substring(0, 8)}...` : 'MISSING');

console.log('\n📋 Checklist for Zoom Server-to-Server OAuth:');
console.log('1. ✅ App Type: Server-to-Server OAuth (not OAuth or JWT)');
console.log('2. ✅ App is Published/Activated in Zoom Marketplace');
console.log('3. ✅ Account ID from Account Management > Account Profile');
console.log('4. ✅ Client ID/Secret from your app credentials');
console.log('5. ✅ Required scopes added to your app:');
console.log('   - meeting:write:admin');
console.log('   - user:read:admin');
console.log('   - account:read:admin');

console.log('\n🔗 Manual Test URL (paste in browser to verify credentials):');
const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
console.log('Method: POST');
console.log('URL: https://zoom.us/oauth/token');
console.log('Headers: Authorization: Basic', credentials.substring(0, 20) + '...');
console.log('Body: grant_type=account_credentials&account_id=' + accountId);
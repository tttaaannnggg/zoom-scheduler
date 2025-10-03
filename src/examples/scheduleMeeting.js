import dotenv from 'dotenv';
import ZoomTokenManager from '../lib/zoomTokenManager.js';
import ZoomScheduler from '../lib/zoomScheduler.js';

dotenv.config();

async function scheduleMeetingNow() {
  console.log('📅 Scheduling Zoom Meeting');
  console.log('==========================\n');

  try {
    const tokenManager = new ZoomTokenManager(
      process.env.ZOOM_ACCOUNT_ID,
      process.env.ZOOM_CLIENT_ID,
      process.env.ZOOM_CLIENT_SECRET
    );

    const scheduler = new ZoomScheduler(tokenManager);

    console.log('🔍 Getting account users...');
    const users = await scheduler.getAccountUsers();
    console.log(`Found ${users.length} users in account`);

    const meetingData = scheduler.createMeetingInOneHour({
      topic: 'Test Meeting - Scheduled via API',
      duration: 60
    });

    console.log('\n📋 Meeting Details:');
    console.log(`Topic: ${meetingData.topic}`);
    console.log(`Start Time: ${meetingData.startTime}`);
    console.log(`Duration: ${meetingData.duration} minutes`);
    console.log(`Timezone: ${meetingData.timezone}`);

    console.log('\n🚀 Scheduling meeting...');
    const meeting = await scheduler.scheduleMeetingForFirstUser(meetingData);

    console.log('\n✅ Meeting scheduled successfully!');
    console.log(`Meeting ID: ${meeting.id}`);
    console.log(`Join URL: ${meeting.join_url}`);
    console.log(`Start URL: ${meeting.start_url}`);
    console.log(`Password: ${meeting.password || 'None'}`);

    const startTime = new Date(meeting.start_time);
    console.log(`\n⏰ Meeting starts: ${startTime.toLocaleString()}`);
    console.log(`📧 Host: ${meeting.host_email}`);

  } catch (error) {
    console.error('❌ Error scheduling meeting:', error.message);

    if (error.message.includes('403') || error.message.includes('Forbidden')) {
      console.log('\n💡 This might be a permissions issue. Ensure your Zoom app has:');
      console.log('   - meeting:write:admin scope');
      console.log('   - user:read:admin scope');
    }
  }
}

scheduleMeetingNow();
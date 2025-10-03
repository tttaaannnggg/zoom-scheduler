import dotenv from 'dotenv';
import ZoomTokenManager from '../lib/zoomTokenManager.js';
import ZoomScheduler from '../lib/zoomScheduler.js';

dotenv.config();

async function scheduleRoom10Meeting() {
  console.log('📅 Scheduling Zoom Meeting for Room 10');
  console.log('======================================\n');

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

    // Find Room 10 user
    const room10User = users.find(user =>
      user.first_name === 'Room' && user.last_name === '10' ||
      user.display_name?.includes('Room 10') ||
      user.email?.includes('room10') ||
      user.email?.includes('igrczoom10')
    );

    if (!room10User) {
      console.log('\n❌ Room 10 user not found. Available users:');
      users.forEach(user => {
        console.log(`   - ${user.first_name} ${user.last_name} (${user.email})`);
      });
      return;
    }

    console.log(`✅ Found Room 10: ${room10User.email} (${room10User.first_name} ${room10User.last_name})`);

    const meetingData = scheduler.createMeetingInOneHour({
      topic: 'Room 10 Meeting - Scheduled via API',
      duration: 60
    });

    console.log('\n📋 Meeting Details:');
    console.log(`Topic: ${meetingData.topic}`);
    console.log(`Start Time: ${meetingData.startTime}`);
    console.log(`Duration: ${meetingData.duration} minutes`);
    console.log(`Timezone: ${meetingData.timezone}`);

    console.log('\n🚀 Scheduling meeting for Room 10...');
    const meeting = await scheduler.scheduleMeeting(room10User.email, meetingData);

    console.log('\n✅ Room 10 meeting scheduled successfully!');
    console.log(`Meeting ID: ${meeting.id}`);
    console.log(`Join URL: ${meeting.join_url}`);
    console.log(`Start URL: ${meeting.start_url}`);
    console.log(`Password: ${meeting.password || 'None'}`);

    const startTime = new Date(meeting.start_time);
    console.log(`\n⏰ Meeting starts: ${startTime.toLocaleString()}`);
    console.log(`📧 Host: ${meeting.host_email}`);

  } catch (error) {
    console.error('❌ Error scheduling Room 10 meeting:', error.message);
  }
}

scheduleRoom10Meeting();
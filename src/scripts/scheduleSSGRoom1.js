import dotenv from 'dotenv';
import ZoomTokenManager from '../lib/zoomTokenManager.js';
import ZoomScheduler from '../lib/zoomScheduler.js';

dotenv.config();

async function scheduleSSGRoom1Sessions() {
  console.log('📅 Scheduling SSG Room 1 Sessions from CSV');
  console.log('==========================================\n');

  try {
    const tokenManager = new ZoomTokenManager(
      process.env.ZOOM_ACCOUNT_ID,
      process.env.ZOOM_CLIENT_ID,
      process.env.ZOOM_CLIENT_SECRET
    );

    const scheduler = new ZoomScheduler(tokenManager);

    // Find Room 1 user
    const users = await scheduler.getAccountUsers();
    const room1User = users.find(user =>
      user.first_name === 'Room' && user.last_name === '1' ||
      user.email?.includes('igrczoom1')
    );

    if (!room1User) {
      console.log('❌ Room 1 user not found');
      return;
    }

    console.log(`✅ Found Room 1: ${room1User.email} (${room1User.first_name} ${room1User.last_name})\n`);

    // SSG Room 1 schedule from CSV - IGRC Conference 2025
    // Only sessions specifically assigned to "SSG Room 1"
    // Day 1 = October 3, 2025 Pacific Time
    const ssgSessions = [
      {
        day: 'Day 1',
        topic: 'Small Study Group 1 (SSG) - SSG Room 1',
        description: '小型学习团体 1 (SSG) - SSG Room 1',
        // October 3, 2025, 17:15-18:15 Pacific
        startTime: '2025-10-03T17:15:00-07:00',
        duration: 60
      },
      {
        day: 'Day 2',
        topic: 'Small Study Group 1 (SSG) - SSG Room 1',
        description: '小型学习团体 1 (SSG) - SSG Room 1',
        // October 4, 2025, 17:15-18:15 Pacific
        startTime: '2025-10-04T17:15:00-07:00',
        duration: 60
      },
      {
        day: 'Day 3',
        topic: 'Small Study Group 1 (SSG) - SSG Room 1',
        description: '小型学习团体 1 (SSG) - SSG Room 1',
        // October 5, 2025, 20:00-21:00 Pacific
        startTime: '2025-10-05T20:00:00-07:00',
        duration: 60
      },
      {
        day: 'Day 4',
        topic: 'Small Study Group 1 (SSG) - SSG Room 1',
        description: '小型学习团体 1 (SSG) - SSG Room 1',
        // October 6, 2025, 20:00-21:00 Pacific
        startTime: '2025-10-06T20:00:00-07:00',
        duration: 60
      },
      {
        day: 'Day 5',
        topic: 'Small Study Group 5 (SSG) - SSG Room 1',
        description: '小型学习团体 5 (SSG) - SSG Room 1',
        // October 7, 2025, 17:15-18:15 Pacific
        startTime: '2025-10-07T17:15:00-07:00',
        duration: 60
      }
    ];

    console.log('📋 Sessions to schedule:');
    ssgSessions.forEach((session, index) => {
      const startTime = new Date(session.startTime);
      console.log(`${index + 1}. ${session.day}: ${session.topic}`);
      console.log(`   ⏰ ${startTime.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })} PT`);
      console.log(`   📝 ${session.description}\n`);
    });

    console.log('🚀 Scheduling meetings...\n');

    const scheduledMeetings = [];

    for (const [index, session] of ssgSessions.entries()) {
      try {
        console.log(`📅 Scheduling ${session.day}: ${session.topic}...`);

        const meetingData = {
          topic: session.topic,
          startTime: session.startTime,
          duration: session.duration,
          timezone: 'America/Los_Angeles',
          settings: {
            host_video: true,
            participant_video: true,
            join_before_host: false,
            mute_upon_entry: true,
            waiting_room: true
          }
        };

        const meeting = await scheduler.scheduleMeeting(room1User.email, meetingData);

        console.log(`✅ Scheduled! Meeting ID: ${meeting.id}`);
        console.log(`🔗 Join URL: ${meeting.join_url}`);
        console.log(`🔑 Password: ${meeting.password || 'None'}\n`);

        scheduledMeetings.push({
          session: session.day,
          topic: session.topic,
          meetingId: meeting.id,
          joinUrl: meeting.join_url,
          password: meeting.password,
          startTime: meeting.start_time
        });

      } catch (error) {
        console.error(`❌ Failed to schedule ${session.day}:`, error.message);

        if (error.message.includes('past')) {
          console.log('💡 Note: Meeting time may be in the past. Update startTime to future dates.\n');
        }
      }
    }

    console.log('🎉 SSG Room 1 scheduling completed!');
    console.log(`✅ Successfully scheduled ${scheduledMeetings.length} out of ${ssgSessions.length} sessions\n`);

    if (scheduledMeetings.length > 0) {
      console.log('📊 Summary of Scheduled Meetings:');
      console.log('==================================');
      scheduledMeetings.forEach((meeting, index) => {
        console.log(`${index + 1}. ${meeting.session}: ${meeting.topic}`);
        console.log(`   ID: ${meeting.meetingId}`);
        console.log(`   Time: ${new Date(meeting.startTime).toLocaleString()}`);
        console.log(`   Password: ${meeting.password || 'None'}\n`);
      });
    }

  } catch (error) {
    console.error('❌ Error in SSG Room 1 scheduling:', error.message);
  }
}

scheduleSSGRoom1Sessions();
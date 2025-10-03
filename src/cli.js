#!/usr/bin/env node

import dotenv from 'dotenv';
import ZoomTokenManager from './src/lib/zoomTokenManager.js';
import ZoomScheduler from './src/lib/zoomScheduler.js';

dotenv.config();

class ZoomCLI {
  constructor() {
    this.tokenManager = new ZoomTokenManager(
      process.env.ZOOM_ACCOUNT_ID,
      process.env.ZOOM_CLIENT_ID,
      process.env.ZOOM_CLIENT_SECRET
    );
    this.scheduler = new ZoomScheduler(this.tokenManager);
  }

  async listUsers() {
    console.log('👥 Account Users:');
    console.log('================\n');

    try {
      const users = await this.scheduler.getAccountUsers();

      users.forEach((user, index) => {
        const status = user.status === 'active' ? '🟢' : '🔴';
        const type = user.type === 1 ? 'Basic' : user.type === 2 ? 'Licensed' : 'On-prem';
        console.log(`${index + 1}. ${status} ${user.first_name} ${user.last_name}`);
        console.log(`   📧 ${user.email}`);
        console.log(`   📋 Type: ${type}, ID: ${user.id}\n`);
      });

    } catch (error) {
      console.error('❌ Error listing users:', error.message);
    }
  }

  async scheduleMeeting(userIdentifier, options = {}) {
    console.log('📅 Scheduling Meeting');
    console.log('====================\n');

    try {
      const users = await this.scheduler.getAccountUsers();

      let targetUser;
      if (userIdentifier) {
        // Find user by email, name, or room number
        targetUser = users.find(user =>
          user.email.toLowerCase().includes(userIdentifier.toLowerCase()) ||
          `${user.first_name} ${user.last_name}`.toLowerCase().includes(userIdentifier.toLowerCase()) ||
          user.first_name.toLowerCase().includes(userIdentifier.toLowerCase())
        );

        if (!targetUser) {
          console.log(`❌ User "${userIdentifier}" not found. Available users:`);
          users.forEach(user => console.log(`   - ${user.first_name} ${user.last_name} (${user.email})`));
          return;
        }
      } else {
        // Use first licensed user
        targetUser = users.find(user => user.type === 2) || users[0];
      }

      console.log(`👤 Host: ${targetUser.first_name} ${targetUser.last_name} (${targetUser.email})`);

      const meetingData = {
        topic: options.topic || 'Meeting via CLI',
        startTime: this.getStartTime(options.startTime, options.hours, options.minutes),
        duration: options.duration || 60,
        timezone: options.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        ...options
      };

      console.log(`📋 Topic: ${meetingData.topic}`);
      console.log(`⏰ Start: ${new Date(meetingData.startTime).toLocaleString()}`);
      console.log(`⏱️  Duration: ${meetingData.duration} minutes`);

      const meeting = await this.scheduler.scheduleMeeting(targetUser.email, meetingData);

      console.log('\n✅ Meeting scheduled successfully!');
      console.log(`🆔 Meeting ID: ${meeting.id}`);
      console.log(`🔗 Join URL: ${meeting.join_url}`);
      console.log(`🔑 Password: ${meeting.password || 'None'}`);

      return meeting;

    } catch (error) {
      console.error('❌ Error scheduling meeting:', error.message);
    }
  }

  async deleteMeeting(meetingId) {
    console.log('🗑️  Deleting Meeting');
    console.log('===================\n');

    try {
      await this.scheduler.deleteMeeting(meetingId);
      console.log(`✅ Meeting ${meetingId} deleted successfully!`);

    } catch (error) {
      console.error('❌ Error deleting meeting:', error.message);

      if (error.message.includes('404')) {
        console.log('💡 Meeting may have already been deleted or doesn\'t exist');
      }
    }
  }

  async listMeetings(userIdentifier) {
    console.log('📋 User Meetings');
    console.log('================\n');

    try {
      const users = await this.scheduler.getAccountUsers();

      let targetUser;
      if (userIdentifier) {
        targetUser = users.find(user =>
          user.email.toLowerCase().includes(userIdentifier.toLowerCase()) ||
          `${user.first_name} ${user.last_name}`.toLowerCase().includes(userIdentifier.toLowerCase())
        );

        if (!targetUser) {
          console.log(`❌ User "${userIdentifier}" not found`);
          return;
        }
      } else {
        targetUser = users.find(user => user.type === 2) || users[0];
      }

      console.log(`👤 Meetings for: ${targetUser.first_name} ${targetUser.last_name} (${targetUser.email})\n`);

      const meetings = await this.scheduler.getUserMeetings(targetUser.email);

      if (meetings.length === 0) {
        console.log('📭 No meetings scheduled');
        return;
      }

      meetings.forEach((meeting, index) => {
        const startTime = new Date(meeting.start_time);
        console.log(`${index + 1}. 📅 ${meeting.topic}`);
        console.log(`   🆔 ID: ${meeting.id}`);
        console.log(`   ⏰ Start: ${startTime.toLocaleString()}`);
        console.log(`   ⏱️  Duration: ${meeting.duration} minutes\n`);
      });

    } catch (error) {
      console.error('❌ Error listing meetings:', error.message);
    }
  }

  getStartTime(startTime, hours, minutes) {
    if (startTime) {
      return new Date(startTime).toISOString();
    }

    const now = new Date();
    const offset = ((hours || 1) * 60 + (minutes || 0)) * 60 * 1000;
    return new Date(now.getTime() + offset).toISOString();
  }

  showHelp() {
    console.log('🔧 Zoom Admin Scheduler CLI');
    console.log('===========================\n');
    console.log('Usage: node cli.js <command> [options]\n');
    console.log('Commands:');
    console.log('  users                           List all account users');
    console.log('  schedule [user] [options]       Schedule a meeting');
    console.log('  delete <meeting-id>             Delete a meeting');
    console.log('  meetings [user]                 List user meetings');
    console.log('  help                            Show this help\n');
    console.log('Schedule options:');
    console.log('  --topic "Meeting Title"         Meeting topic');
    console.log('  --hours 2                       Hours from now (default: 1)');
    console.log('  --minutes 30                    Additional minutes');
    console.log('  --duration 90                   Meeting duration in minutes');
    console.log('  --timezone "UTC"                Timezone (default: local)\n');
    console.log('Examples:');
    console.log('  node cli.js users');
    console.log('  node cli.js schedule "room 10" --topic "Team Meeting" --hours 2');
    console.log('  node cli.js schedule --topic "Quick Call" --minutes 30 --duration 30');
    console.log('  node cli.js delete 87482020023');
    console.log('  node cli.js meetings "room 11"');
  }
}

// Parse command line arguments
const args = process.argv.slice(2);
const command = args[0];

if (!command || command === 'help') {
  new ZoomCLI().showHelp();
  process.exit(0);
}

const cli = new ZoomCLI();

// Parse options
const options = {};
for (let i = 1; i < args.length; i++) {
  if (args[i].startsWith('--')) {
    const key = args[i].substring(2);
    const value = args[i + 1];
    if (value && !value.startsWith('--')) {
      options[key] = isNaN(value) ? value : Number(value);
      i++; // Skip next arg since it's the value
    }
  }
}

// Execute commands
switch (command) {
  case 'users':
    await cli.listUsers();
    break;

  case 'schedule':
    const userToSchedule = args[1] && !args[1].startsWith('--') ? args[1] : null;
    await cli.scheduleMeeting(userToSchedule, options);
    break;

  case 'delete':
    const meetingId = args[1];
    if (!meetingId) {
      console.log('❌ Meeting ID required. Usage: node cli.js delete <meeting-id>');
      process.exit(1);
    }
    await cli.deleteMeeting(meetingId);
    break;

  case 'meetings':
    const userForMeetings = args[1] && !args[1].startsWith('--') ? args[1] : null;
    await cli.listMeetings(userForMeetings);
    break;

  default:
    console.log(`❌ Unknown command: ${command}`);
    console.log('Run "node cli.js help" for usage information');
    process.exit(1);
}
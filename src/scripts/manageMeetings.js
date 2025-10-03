#!/usr/bin/env node

import dotenv from 'dotenv';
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

function formatMeetingTime(isoString) {
  const date = new Date(isoString);
  return date.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'America/Los_Angeles'
  });
}

async function listUserMeetings(scheduler, userEmail) {
  try {
    const meetings = await scheduler.getUserMeetings(userEmail);

    if (meetings.length === 0) {
      console.log(`📭 No meetings found for ${userEmail}`);
      return [];
    }

    console.log(`\n📋 Meetings for ${userEmail}:`);
    console.log('='.repeat(60));

    meetings.forEach((meeting, index) => {
      const startTime = formatMeetingTime(meeting.start_time);
      const type = meeting.type === 8 ? 'Recurring' : meeting.type === 2 ? 'Scheduled' : 'Other';

      console.log(`${index + 1}. 📅 ${meeting.topic}`);
      console.log(`   🆔 ID: ${meeting.id}`);
      console.log(`   📝 Type: ${type}`);
      console.log(`   ⏰ Start: ${startTime}`);
      console.log(`   ⏱️  Duration: ${meeting.duration} minutes`);
      if (meeting.join_url) {
        console.log(`   🔗 Join: ${meeting.join_url.substring(0, 50)}...`);
      }
      console.log('');
    });

    return meetings;

  } catch (error) {
    console.error(`❌ Error listing meetings: ${error.message}`);
    return [];
  }
}

async function listAllMeetings(scheduler) {
  console.log('📋 All Account Meetings');
  console.log('=======================\n');

  try {
    const users = await scheduler.getAccountUsers();
    const allMeetings = [];

    for (const user of users) {
      try {
        const meetings = await scheduler.getUserMeetings(user.email);

        if (meetings.length > 0) {
          console.log(`👤 ${user.first_name} ${user.last_name} (${user.email}): ${meetings.length} meetings`);

          meetings.forEach(meeting => {
            allMeetings.push({
              ...meeting,
              hostName: `${user.first_name} ${user.last_name}`,
              hostEmail: user.email
            });
          });
        }

        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 200));

      } catch (error) {
        console.log(`   ❌ Error fetching meetings for ${user.email}: ${error.message}`);
      }
    }

    console.log(`\n📊 Total meetings found: ${allMeetings.length}`);
    return allMeetings;

  } catch (error) {
    console.error(`❌ Error listing all meetings: ${error.message}`);
    return [];
  }
}

async function deleteMeetingInteractive(scheduler) {
  const meetingId = await question('Enter meeting ID to delete: ');

  if (!meetingId.trim()) {
    console.log('❌ Meeting ID is required');
    return;
  }

  try {
    console.log(`🗑️  Deleting meeting ${meetingId}...`);
    await scheduler.deleteMeeting(meetingId.trim());
    console.log(`✅ Successfully deleted meeting ${meetingId}`);

  } catch (error) {
    console.error(`❌ Failed to delete meeting: ${error.message}`);

    if (error.message.includes('404')) {
      console.log('💡 Meeting may have already been deleted or doesn\'t exist');
    }
  }
}

async function bulkDeleteMeetings(scheduler) {
  const input = await question('Enter meeting IDs to delete (comma-separated): ');

  if (!input.trim()) {
    console.log('❌ Meeting IDs are required');
    return;
  }

  const meetingIds = input.split(',').map(id => id.trim()).filter(id => id);

  if (meetingIds.length === 0) {
    console.log('❌ No valid meeting IDs provided');
    return;
  }

  console.log(`🗑️  Preparing to delete ${meetingIds.length} meetings...`);
  const confirm = await question('Are you sure? (y/N): ');

  if (confirm.toLowerCase() !== 'y' && confirm.toLowerCase() !== 'yes') {
    console.log('❌ Operation cancelled');
    return;
  }

  console.log('\n🗑️  Deleting meetings...');
  const results = await scheduler.bulkDeleteMeetings(meetingIds);

  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;

  console.log(`\n📊 Deletion Summary:`);
  console.log(`✅ Successful: ${successful}`);
  console.log(`❌ Failed: ${failed}`);

  if (failed > 0) {
    console.log('\n❌ Failed deletions:');
    results.filter(r => !r.success).forEach(result => {
      console.log(`   ${result.meetingId}: ${result.error}`);
    });
  }
}

async function main() {
  console.log('🎯 Zoom Meetings Manager');
  console.log('========================\n');

  try {
    const tokenManager = new ZoomTokenManager(
      process.env.ZOOM_ACCOUNT_ID,
      process.env.ZOOM_CLIENT_ID,
      process.env.ZOOM_CLIENT_SECRET
    );

    const scheduler = new RecurringMeetingScheduler(tokenManager);

    while (true) {
      console.log('\n📋 Available Actions:');
      console.log('1. List meetings for specific user');
      console.log('2. List all account meetings');
      console.log('3. Delete single meeting');
      console.log('4. Bulk delete meetings');
      console.log('5. Exit');

      const choice = await question('\nSelect action (1-5): ');

      switch (choice.trim()) {
        case '1':
          const userEmail = await question('Enter user email: ');
          if (userEmail.trim()) {
            await listUserMeetings(scheduler, userEmail.trim());
          }
          break;

        case '2':
          await listAllMeetings(scheduler);
          break;

        case '3':
          await deleteMeetingInteractive(scheduler);
          break;

        case '4':
          await bulkDeleteMeetings(scheduler);
          break;

        case '5':
          console.log('👋 Goodbye!');
          rl.close();
          return;

        default:
          console.log('❌ Invalid choice. Please select 1-5.');
      }
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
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

main();
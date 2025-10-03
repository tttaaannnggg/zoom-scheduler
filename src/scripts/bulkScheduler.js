#!/usr/bin/env node

import dotenv from 'dotenv';
import fs from 'fs/promises';
import path from 'path';
import ZoomTokenManager from '../lib/zoomTokenManager.js';
import RecurringMeetingScheduler from '../lib/recurringMeetingScheduler.js';

dotenv.config();

async function bulkScheduleFromJSON(configPath) {
  console.log('🚀 Bulk Meeting Scheduler');
  console.log('========================\n');

  try {
    // Read and parse configuration file
    console.log(`📖 Reading configuration from: ${configPath}`);
    const configData = await fs.readFile(configPath, 'utf-8');
    const scheduleConfig = JSON.parse(configData);

    console.log(`📅 Conference: ${scheduleConfig.conference.name}`);
    console.log(`🌐 Timezone: ${scheduleConfig.conference.timezone}`);
    console.log(`📋 Rooms to schedule: ${Object.keys(scheduleConfig.rooms).length}\n`);

    // Initialize scheduler
    const tokenManager = new ZoomTokenManager(
      process.env.ZOOM_ACCOUNT_ID,
      process.env.ZOOM_CLIENT_ID,
      process.env.ZOOM_CLIENT_SECRET
    );

    const scheduler = new RecurringMeetingScheduler(tokenManager);

    // Process all room schedules
    const results = await scheduler.processScheduleFromConfig(scheduleConfig);

    // Generate summary report
    console.log('\n📊 SCHEDULING SUMMARY');
    console.log('====================');

    let totalRooms = Object.keys(results).length;
    let successfulRooms = 0;
    let totalMeetings = 0;

    for (const [roomName, result] of Object.entries(results)) {
      console.log(`\n🏠 ${roomName}:`);

      if (result.error) {
        console.log(`   ❌ Error: ${result.error}`);
      } else {
        successfulRooms++;
        const meetingCount = result.meetings?.length || 0;
        totalMeetings += meetingCount;

        console.log(`   ✅ Host: ${result.host.name} (${result.host.email})`);
        console.log(`   📅 Meetings: ${meetingCount}`);

        if (result.meetings) {
          result.meetings.forEach((meeting, index) => {
            if (meeting.error) {
              console.log(`      ${index + 1}. ❌ ${meeting.session}: ${meeting.error}`);
            } else {
              console.log(`      ${index + 1}. ✅ ${meeting.session || 'Recurring Series'}: ${meeting.meetingId}`);
            }
          });
        }
      }
    }

    console.log(`\n🎯 FINAL RESULTS:`);
    console.log(`   Total Rooms: ${totalRooms}`);
    console.log(`   Successful: ${successfulRooms}`);
    console.log(`   Failed: ${totalRooms - successfulRooms}`);
    console.log(`   Total Meetings: ${totalMeetings}`);

    // Save results to file
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const outputPath = `./results/schedule-results-${timestamp}.json`;

    try {
      await fs.mkdir('./results', { recursive: true });
      await fs.writeFile(outputPath, JSON.stringify(results, null, 2));
      console.log(`\n💾 Results saved to: ${outputPath}`);
    } catch (saveError) {
      console.log(`\n⚠️  Could not save results: ${saveError.message}`);
    }

    console.log('\n🎉 Bulk scheduling completed!');

  } catch (error) {
    console.error('❌ Bulk scheduling failed:', error.message);

    if (error.message.includes('ENOENT')) {
      console.log('💡 Make sure the configuration file exists');
    } else if (error.message.includes('JSON')) {
      console.log('💡 Check that the configuration file is valid JSON');
    }

    process.exit(1);
  }
}

// Handle command line arguments
const args = process.argv.slice(2);
const configPath = args[0];

if (!configPath) {
  console.log('❌ Configuration file required');
  console.log('Usage: node bulkScheduler.js <config.json>');
  console.log('Example: node bulkScheduler.js ../configs/igrc2025-schedule.json');
  process.exit(1);
}

// Resolve path relative to script location
const resolvedPath = path.resolve(configPath);

bulkScheduleFromJSON(resolvedPath);
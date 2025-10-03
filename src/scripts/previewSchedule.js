#!/usr/bin/env node

import fs from 'fs/promises';
import path from 'path';
import { createInterface } from 'readline';

function formatDateTime(dateString, timezone = 'Asia/Shanghai') {
  const date = new Date(dateString);

  const options = {
    timeZone: timezone,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short'
  };

  return date.toLocaleString('en-US', options);
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${mins}m`;
}

function formatTimeBlock(startTime, duration, timezone) {
  const start = new Date(startTime);
  const end = new Date(start.getTime() + duration * 60000);

  const startOptions = {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  };

  const endOptions = {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  };

  const startStr = start.toLocaleString('en-US', startOptions);
  const endStr = end.toLocaleString('en-US', endOptions);

  return `${startStr}-${endStr}`;
}

function getDayNumber(sessionDay) {
  const dayMatch = sessionDay.match(/Day (\d+)/);
  return dayMatch ? parseInt(dayMatch[1]) : 0;
}

async function promptUser(question) {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function findConfigFiles() {
  try {
    const configsDir = path.resolve('./configs');

    try {
      await fs.access(configsDir);
    } catch {
      console.log('❌ Configs directory not found');
      return [];
    }

    const files = await fs.readdir(configsDir);
    const configFiles = files
      .filter(file => file.endsWith('.json') && file.includes('room') && file.includes('complete-schedule'))
      .sort((a, b) => {
        const aNum = parseInt(a.match(/room(\d+)/)?.[1] || '0');
        const bNum = parseInt(b.match(/room(\d+)/)?.[1] || '0');
        return aNum - bNum;
      });

    return configFiles.map(file => path.join(configsDir, file));

  } catch (error) {
    console.error('❌ Error finding config files:', error.message);
    return [];
  }
}

async function previewConfig(configPath, dayFilter = null) {
  try {
    const configData = await fs.readFile(configPath, 'utf-8');
    const config = JSON.parse(configData);

    const fileName = path.basename(configPath);
    const roomMatch = fileName.match(/room(\d+)/);
    const roomNumber = roomMatch ? roomMatch[1] : '?';

    console.log(`\n🏠 ROOM ${roomNumber} SCHEDULE PREVIEW`);
    console.log('═'.repeat(50));
    console.log(`📋 Conference: ${config.conference.name}`);
    console.log(`🌐 Timezone: ${config.conference.timezone}`);
    console.log(`📅 Start Date: ${config.conference.startDate}`);
    if (dayFilter) {
      console.log(`🗓️  Showing: Day ${dayFilter} only`);
    }
    console.log('');

    // Process each room series
    for (const [seriesKey, seriesConfig] of Object.entries(config.rooms)) {
      // Filter sessions by day if specified
      let sessionsToShow = seriesConfig.sessions;
      if (dayFilter) {
        sessionsToShow = seriesConfig.sessions.filter(session => getDayNumber(session.day) === dayFilter);
        if (sessionsToShow.length === 0) {
          continue; // Skip this series if no sessions on this day
        }
      }

      console.log(`📝 ${seriesKey}`);
      console.log(`   Topic: ${seriesConfig.topic}`);

      if (seriesConfig.description) {
        console.log(`   Description: ${seriesConfig.description}`);
      }

      console.log(`   Host: ${seriesConfig.hostEmail}`);
      console.log(`   Sessions: ${sessionsToShow.length}${dayFilter ? ` (Day ${dayFilter})` : ` (Total: ${seriesConfig.sessions.length})`}`);

      // Show time blocks for this series
      console.log(`   Time Blocks:`);
      sessionsToShow.forEach((session, index) => {
        const timeBlock = formatTimeBlock(session.startTime, session.duration, config.conference.timezone);
        const dayInfo = session.day;
        console.log(`      ${dayInfo}: ${timeBlock}`);
      });

      console.log('');

      // Display each session with full details
      sessionsToShow.forEach((session, index) => {
        const sessionTime = formatDateTime(session.startTime, config.conference.timezone);
        const duration = formatDuration(session.duration);

        console.log(`   ${index + 1}. ${session.day}`);
        console.log(`      ⏰ ${sessionTime}`);
        console.log(`      ⏱️  Duration: ${duration}`);

        if (session.note) {
          console.log(`      📝 Note: ${session.note}`);
        }
        console.log('');
      });

      console.log('   ' + '─'.repeat(45));
      console.log('');
    }

    return {
      roomNumber,
      seriesCount: Object.keys(config.rooms).length,
      totalSessions: Object.values(config.rooms).reduce((sum, series) => sum + series.sessions.length, 0),
      dayFilteredSessions: dayFilter ? Object.values(config.rooms).reduce((sum, series) => {
        return sum + series.sessions.filter(session => getDayNumber(session.day) === dayFilter).length;
      }, 0) : null
    };

  } catch (error) {
    console.error(`❌ Error reading ${configPath}:`, error.message);
    return null;
  }
}

async function previewByTimeBlocks() {
  console.log('📅 CONFERENCE SCHEDULE BY TIME BLOCKS (China Standard Time)');
  console.log('==========================================================');

  try {
    const configFiles = await findConfigFiles();

    if (configFiles.length === 0) {
      console.log('❌ No configuration files found');
      console.log('💡 Make sure you have room*-complete-schedule.json files in the configs/ directory');
      return;
    }

    // Ask user if they want to filter by day
    const groupByDay = await promptUser('\n🗓️  Would you like to view by day? (y/n): ');

    let dayFilter = null;
    if (groupByDay.toLowerCase() === 'y' || groupByDay.toLowerCase() === 'yes') {
      const dayInput = await promptUser('📅 Which day would you like to view? (1-5): ');
      const dayNum = parseInt(dayInput);
      if (dayNum >= 1 && dayNum <= 5) {
        dayFilter = dayNum;
      } else {
        console.log('⚠️  Invalid day number. Showing all days.');
      }
    }

    console.log(`\n🔍 Found ${configFiles.length} room configuration(s)`);
    if (dayFilter) {
      console.log(`📅 Filtering by Day ${dayFilter}\n`);
    } else {
      console.log('\n');
    }

    // Collect all sessions grouped by day and time block
    const sessionsByDayAndTime = {};

    for (const configPath of configFiles) {
      try {
        const configData = await fs.readFile(configPath, 'utf-8');
        const config = JSON.parse(configData);

        const fileName = path.basename(configPath);
        const roomMatch = fileName.match(/room(\d+)/);
        const roomNumber = roomMatch ? roomMatch[1] : '?';

        // Process each series in the room
        for (const [seriesKey, seriesConfig] of Object.entries(config.rooms)) {
          seriesConfig.sessions.forEach(session => {
            const dayNum = getDayNumber(session.day);

            // Skip if filtering by day and this isn't the right day
            if (dayFilter && dayNum !== dayFilter) {
              return;
            }

            const timeBlock = formatTimeBlock(session.startTime, session.duration, config.conference.timezone);

            // Initialize day if not exists
            if (!sessionsByDayAndTime[dayNum]) {
              sessionsByDayAndTime[dayNum] = {};
            }

            // Initialize time block if not exists
            if (!sessionsByDayAndTime[dayNum][timeBlock]) {
              sessionsByDayAndTime[dayNum][timeBlock] = [];
            }

            // Add session to time block
            sessionsByDayAndTime[dayNum][timeBlock].push({
              room: roomNumber,
              seriesKey,
              topic: seriesConfig.topic,
              host: seriesConfig.hostEmail,
              session,
              timezone: config.conference.timezone
            });
          });
        }
      } catch (error) {
        console.error(`❌ Error reading ${configPath}:`, error.message);
      }
    }

    // Display sessions grouped by day and time
    const sortedDays = Object.keys(sessionsByDayAndTime).sort((a, b) => parseInt(a) - parseInt(b));

    for (const day of sortedDays) {
      console.log(`\n📅 DAY ${day}`);
      console.log('═'.repeat(50));

      const timeBlocks = sessionsByDayAndTime[day];
      const sortedTimeBlocks = Object.keys(timeBlocks).sort();

      for (const timeBlock of sortedTimeBlocks) {
        const sessions = timeBlocks[timeBlock];
        console.log(`\n⏰ ${timeBlock} (${sessions.length} sessions)`);
        console.log('─'.repeat(40));

        // Sort sessions by room number
        sessions.sort((a, b) => parseInt(a.room) - parseInt(b.room));

        sessions.forEach((sessionInfo, index) => {
          console.log(`   ${index + 1}. Room ${sessionInfo.room} - ${sessionInfo.seriesKey.replace(/Room\d+_/, '').replace(/_Series$/, '')}`);
          console.log(`      📝 ${sessionInfo.topic}`);
          console.log(`      👤 Host: ${sessionInfo.host}`);
          console.log(`      📋 ${sessionInfo.session.day}`);

          if (sessionInfo.session.note) {
            console.log(`      💬 ${sessionInfo.session.note}`);
          }
          console.log('');
        });
      }
    }

    // Summary
    let totalSessions = 0;
    let totalTimeBlocks = 0;

    for (const day of sortedDays) {
      const timeBlocks = sessionsByDayAndTime[day];
      totalTimeBlocks += Object.keys(timeBlocks).length;
      totalSessions += Object.values(timeBlocks).reduce((sum, sessions) => sum + sessions.length, 0);
    }

    console.log('\n📊 SUMMARY');
    console.log('==========');
    console.log(`Days: ${sortedDays.length}`);
    console.log(`Time Blocks: ${totalTimeBlocks}`);
    console.log(`Total Sessions: ${totalSessions}`);

    console.log('\n🎯 All times displayed in China Standard Time (GMT+8)');
    console.log('💡 Use "npm run mass-deploy" to schedule these meetings');

  } catch (error) {
    console.error('❌ Error during preview:', error.message);
  }
}

async function previewAllSchedules() {
  // Ask user which view they prefer
  const viewChoice = await promptUser('\n📊 How would you like to view the schedule?\n  1. By room (default)\n  2. By time blocks\nChoice (1 or 2): ');

  if (viewChoice === '2') {
    await previewByTimeBlocks();
    return;
  }

  // Original room-based view
  console.log('📅 CONFERENCE SCHEDULE PREVIEW (China Standard Time)');
  console.log('====================================================');

  try {
    const configFiles = await findConfigFiles();

    if (configFiles.length === 0) {
      console.log('❌ No configuration files found');
      console.log('💡 Make sure you have room*-complete-schedule.json files in the configs/ directory');
      return;
    }

    // Ask user if they want to filter by day
    const groupByDay = await promptUser('\n🗓️  Would you like to view by day? (y/n): ');

    let dayFilter = null;
    if (groupByDay.toLowerCase() === 'y' || groupByDay.toLowerCase() === 'yes') {
      const dayInput = await promptUser('📅 Which day would you like to view? (1-5): ');
      const dayNum = parseInt(dayInput);
      if (dayNum >= 1 && dayNum <= 5) {
        dayFilter = dayNum;
      } else {
        console.log('⚠️  Invalid day number. Showing all days.');
      }
    }

    console.log(`\n🔍 Found ${configFiles.length} room configuration(s)`);
    if (dayFilter) {
      console.log(`📅 Filtering by Day ${dayFilter}\n`);
    } else {
      console.log('\n');
    }

    const summaries = [];

    for (const configPath of configFiles) {
      const summary = await previewConfig(configPath, dayFilter);
      if (summary) {
        summaries.push(summary);
      }
    }

    // Overall summary
    if (summaries.length > 0) {
      console.log('\n📊 OVERALL SUMMARY');
      console.log('==================');

      const totalRooms = summaries.length;
      const totalSeries = summaries.reduce((sum, s) => sum + s.seriesCount, 0);

      if (dayFilter) {
        const totalFilteredSessions = summaries.reduce((sum, s) => sum + (s.dayFilteredSessions || 0), 0);
        const totalAllSessions = summaries.reduce((sum, s) => sum + s.totalSessions, 0);

        console.log(`Total Rooms: ${totalRooms}`);
        console.log(`Total Series: ${totalSeries}`);
        console.log(`Day ${dayFilter} Sessions: ${totalFilteredSessions}`);
        console.log(`Total Sessions (All Days): ${totalAllSessions}`);

        console.log(`\nDay ${dayFilter} breakdown:`);
        summaries.forEach(summary => {
          if (summary.dayFilteredSessions && summary.dayFilteredSessions > 0) {
            console.log(`   Room ${summary.roomNumber}: ${summary.dayFilteredSessions} sessions on Day ${dayFilter}`);
          }
        });
      } else {
        const totalSessions = summaries.reduce((sum, s) => sum + s.totalSessions, 0);

        console.log(`Total Rooms: ${totalRooms}`);
        console.log(`Total Series: ${totalSeries}`);
        console.log(`Total Sessions: ${totalSessions}`);

        console.log('\nRoom breakdown:');
        summaries.forEach(summary => {
          console.log(`   Room ${summary.roomNumber}: ${summary.seriesCount} series, ${summary.totalSessions} sessions`);
        });
      }
    }

    console.log('\n🎯 All times displayed in China Standard Time (GMT+8)');
    console.log('💡 Use "npm run mass-deploy" to schedule these meetings');

  } catch (error) {
    console.error('❌ Error during preview:', error.message);
  }
}

// Handle command line arguments
const args = process.argv.slice(2);

if (args.length > 0) {
  if (args[0] === '--help' || args[0] === '-h') {
    console.log('📅 Schedule Preview Tool');
    console.log('=======================\n');
    console.log('Usage:');
    console.log('  node previewSchedule.js              # Preview all room schedules');
    console.log('  node previewSchedule.js <room-file>  # Preview specific room');
    console.log('  node previewSchedule.js --help       # Show this help');
    console.log('');
    console.log('Examples:');
    console.log('  npm run preview                      # Preview all schedules');
    console.log('  npm run preview configs/room1-complete-schedule.json');
    console.log('');
    console.log('All times are displayed in China Standard Time (GMT+8)');
  } else {
    // Preview specific file
    const configPath = path.resolve(args[0]);

    // Ask user if they want to filter by day for single file
    const groupByDay = await promptUser('\n🗓️  Would you like to view by day? (y/n): ');

    let dayFilter = null;
    if (groupByDay.toLowerCase() === 'y' || groupByDay.toLowerCase() === 'yes') {
      const dayInput = await promptUser('📅 Which day would you like to view? (1-5): ');
      const dayNum = parseInt(dayInput);
      if (dayNum >= 1 && dayNum <= 5) {
        dayFilter = dayNum;
      } else {
        console.log('⚠️  Invalid day number. Showing all days.');
      }
    }

    console.log('📅 SCHEDULE PREVIEW (China Standard Time)');
    console.log('=========================================');
    await previewConfig(configPath, dayFilter);
  }
} else {
  // Preview all files
  await previewAllSchedules();
}
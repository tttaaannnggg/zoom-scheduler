#!/usr/bin/env node

import fs from 'fs/promises';
import path from 'path';

function formatTimeBlock(startTime, duration, timezone) {
  const start = new Date(startTime);
  const end = new Date(start.getTime() + duration * 60000);

  const timeOptions = {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  };

  const startStr = start.toLocaleString('en-US', timeOptions);
  const endStr = end.toLocaleString('en-US', timeOptions);

  return `${startStr}-${endStr}`;
}

function getEventType(seriesKey) {
  if (seriesKey.includes('SSG')) return 'SSG';
  if (seriesKey.includes('RAG')) return 'RAG';
  if (seriesKey.includes('IE')) return 'IE';
  if (seriesKey.includes('Main')) return 'Main';
  if (seriesKey.includes('SDM')) return 'SDM';
  return 'Other';
}

function getRoomNumber(configPath) {
  const fileName = path.basename(configPath);
  const roomMatch = fileName.match(/room(\d+)/);
  return roomMatch ? roomMatch[1] : '?';
}

function getDayNumber(sessionDay) {
  // Extract day number from strings like "Day 1", "Day 2 - IE Opening", etc.
  const dayMatch = sessionDay.match(/Day (\d+)/);
  return dayMatch ? parseInt(dayMatch[1]) : 0;
}

function getSessionNumber(sessionDay) {
  // Extract session numbers from day strings like "Day 1 - Session 1", "Day 3 - IE 2", etc.
  const sessionMatch = sessionDay.match(/Session (\d+)|IE (\d+)|LSG|SDM|Opening|Closing/i);
  if (sessionMatch) {
    return sessionMatch[1] || sessionMatch[2] || sessionDay;
  }
  return sessionDay;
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

async function groupEventsByType() {
  console.log('📊 EVENTS GROUPED BY TYPE (China Standard Time)');
  console.log('================================================');

  try {
    const configFiles = await findConfigFiles();

    if (configFiles.length === 0) {
      console.log('❌ No configuration files found');
      return;
    }

    // Group events by type, then by day, then by time block
    const eventsByType = {
      'SSG': {},
      'RAG': {},
      'IE': {},
      'Main': {},
      'SDM': {},
      'Other': {}
    };

    // Process each config file
    for (const configPath of configFiles) {
      try {
        const configData = await fs.readFile(configPath, 'utf-8');
        const config = JSON.parse(configData);
        const roomNumber = getRoomNumber(configPath);

        // Process each series in the room
        for (const [seriesKey, seriesConfig] of Object.entries(config.rooms)) {
          const eventType = getEventType(seriesKey);

          // Add each session to the appropriate type group
          seriesConfig.sessions.forEach(session => {
            const timeBlock = formatTimeBlock(session.startTime, session.duration, config.conference.timezone);
            const dayNumber = getDayNumber(session.day);

            // Group by day first, then by time block
            if (!eventsByType[eventType][dayNumber]) {
              eventsByType[eventType][dayNumber] = {};
            }
            if (!eventsByType[eventType][dayNumber][timeBlock]) {
              eventsByType[eventType][dayNumber][timeBlock] = [];
            }

            eventsByType[eventType][dayNumber][timeBlock].push({
              room: roomNumber,
              seriesKey,
              topic: seriesConfig.topic,
              host: seriesConfig.hostEmail,
              session,
              timezone: config.conference.timezone,
              sessionNumber: getSessionNumber(session.day)
            });
          });
        }

      } catch (error) {
        console.error(`❌ Error reading ${configPath}:`, error.message);
      }
    }

    // Display grouped events
    for (const [eventType, dayGroups] of Object.entries(eventsByType)) {
      if (Object.keys(dayGroups).length === 0) continue;

      // Calculate total sessions across all days
      const totalSessions = Object.values(dayGroups).reduce((sum, timeBlocks) => {
        return sum + Object.values(timeBlocks).reduce((daySum, sessions) => daySum + sessions.length, 0);
      }, 0);

      const totalDays = Object.keys(dayGroups).length;
      console.log(`\n🏷️  ${eventType} EVENTS (${totalSessions} sessions across ${totalDays} days)`);
      console.log('═'.repeat(70));

      // Sort days numerically
      const sortedDays = Object.keys(dayGroups).sort((a, b) => parseInt(a) - parseInt(b));

      sortedDays.forEach(dayNumber => {
        const timeBlocks = dayGroups[dayNumber];
        const daySessionCount = Object.values(timeBlocks).reduce((sum, sessions) => sum + sessions.length, 0);

        console.log(`\n📅 DAY ${dayNumber} - ${eventType} Events (${daySessionCount} sessions)`);
        console.log('─'.repeat(60));

        // Sort time blocks chronologically within each day
        const sortedTimeBlocks = Object.keys(timeBlocks).sort((a, b) => {
          // Extract start time from time block format "HH:MM-HH:MM"
          const timeA = a.split('-')[0];
          const timeB = b.split('-')[0];
          return timeA.localeCompare(timeB);
        });

        sortedTimeBlocks.forEach((timeBlock, blockIndex) => {
          const sessions = timeBlocks[timeBlock];

          console.log(`\n   ⏰ ${timeBlock} China Time (${sessions.length} sessions)`);

          // Sort sessions by room number
          sessions.sort((a, b) => parseInt(a.room) - parseInt(b.room));

          sessions.forEach((event, sessionIndex) => {
            console.log(`      ${sessionIndex + 1}. Room ${event.room} - ${event.session.day}`);
            console.log(`         📝 ${event.topic}`);
            console.log(`         👤 Host: ${event.host}`);

            if (event.session.note) {
              console.log(`         📋 ${event.session.note}`);
            }
          });
        });
      });

      console.log('');
    }

    // Summary
    console.log('\n📈 SUMMARY BY TYPE');
    console.log('==================');

    let totalSessions = 0;
    let totalDays = 0;

    for (const [eventType, dayGroups] of Object.entries(eventsByType)) {
      const sessionCount = Object.values(dayGroups).reduce((sum, timeBlocks) => {
        return sum + Object.values(timeBlocks).reduce((daySum, sessions) => daySum + sessions.length, 0);
      }, 0);
      const dayCount = Object.keys(dayGroups).length;

      if (sessionCount > 0) {
        console.log(`${eventType}: ${sessionCount} sessions across ${dayCount} days`);
        totalSessions += sessionCount;
        totalDays += dayCount;
      }
    }

    console.log(`\nTotal Sessions: ${totalSessions}`);

    // Room distribution by type
    console.log('\n🏠 ROOM DISTRIBUTION BY TYPE');
    console.log('=============================');

    const roomStatsByType = {};
    for (const [eventType, dayGroups] of Object.entries(eventsByType)) {
      roomStatsByType[eventType] = {};

      Object.values(dayGroups).forEach(timeBlocks => {
        Object.values(timeBlocks).forEach(sessions => {
          sessions.forEach(event => {
            if (!roomStatsByType[eventType][event.room]) {
              roomStatsByType[eventType][event.room] = 0;
            }
            roomStatsByType[eventType][event.room]++;
          });
        });
      });
    }

    for (const [eventType, roomStats] of Object.entries(roomStatsByType)) {
      if (Object.keys(roomStats).length > 0) {
        console.log(`\n${eventType}:`);
        Object.keys(roomStats)
          .sort((a, b) => parseInt(a) - parseInt(b))
          .forEach(room => {
            console.log(`   Room ${room}: ${roomStats[room]} sessions`);
          });
      }
    }

  } catch (error) {
    console.error('❌ Error during grouping:', error.message);
  }
}

// Handle command line arguments
const args = process.argv.slice(2);

if (args.length > 0) {
  if (args[0] === '--help' || args[0] === '-h') {
    console.log('📊 Event Grouping Tool');
    console.log('=======================\n');
    console.log('Usage:');
    console.log('  node groupEventsByType.js              # Group all events by type');
    console.log('  node groupEventsByType.js --help       # Show this help');
    console.log('');
    console.log('This script will:');
    console.log('1. Read all room configuration files');
    console.log('2. Group events by type (SSG, RAG, IE, Main, SDM, Other)');
    console.log('3. Sub-group each type by time blocks (sessions at same time)');
    console.log('4. Display sessions numbered within each time block');
    console.log('5. Show summary statistics and room distribution');
    console.log('');
    console.log('Event Types:');
    console.log('- SSG: Small Study Groups');
    console.log('- RAG: Review and Application Groups');
    console.log('- IE: Institutional Events');
    console.log('- Main: Main Room Activities (Opening/Closing, Large Study Groups)');
    console.log('- SDM: Social Dreaming Matrix');
    console.log('- Other: Any other event types');
    console.log('');
    console.log('All times displayed in China Standard Time (GMT+8)');
  } else {
    console.log('❌ Unknown argument. Use --help for usage information.');
  }
} else {
  await groupEventsByType();
}
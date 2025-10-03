#!/usr/bin/env node

import fs from 'fs/promises';
import path from 'path';

function formatDateTime(dateString, timezone = 'America/Los_Angeles') {
  const date = new Date(dateString);

  // Format date and time in a readable format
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

function getMeetingType(roomName, seriesName) {
  if (seriesName.includes('SSG') || roomName.includes('SSG')) return 'SSG';
  if (seriesName.includes('RAG') || roomName.includes('RAG')) return 'RAG';
  if (seriesName.includes('IE') || roomName.includes('IE')) return 'IE';
  if (seriesName.includes('Main') || roomName.includes('Main')) return 'Main';
  if (seriesName.includes('SDM') || roomName.includes('SDM')) return 'SDM';
  if (seriesName.includes('Member_Lounge') || roomName.includes('Member_Lounge')) return 'Member_Lounge';
  return 'Other';
}

function getRoomNumber(roomName) {
  const match = roomName.match(/room(\d+)/i);
  return match ? parseInt(match[1]) : 999;
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${mins}m`;
}

async function showMeetingLinksFromFile(resultsPath, showHeader = true) {
  try {
    // Read the results file
    if (showHeader) {
      console.log(`📖 Reading results from: ${resultsPath}\n`);
    }
    const resultsData = await fs.readFile(resultsPath, 'utf-8');
    const results = JSON.parse(resultsData);

    return await displayMeetingData(results, path.basename(resultsPath), showHeader);

  } catch (error) {
    console.error(`❌ Error reading results from ${resultsPath}:`, error.message);
    return { totalRooms: 0, successfulRooms: 0, totalMeetings: 0, errors: 1 };
  }
}

async function displayMeetingData(results, fileName, showHeader = true) {
  try {

    if (showHeader) {
      console.log('🔗 MEETING LINKS & SCHEDULE');
      console.log('===========================\n');
    } else {
      console.log(`\n📄 Results from: ${fileName}`);
      console.log('═'.repeat(60));
    }

    // Process each room
    for (const [roomName, roomData] of Object.entries(results)) {
      if (roomData.error) {
        console.log(`❌ ${roomName}: ${roomData.error}\n`);
        continue;
      }

      console.log(`🏠 ${roomName}`);
      console.log(`📧 Host: ${roomData.host.name} (${roomData.host.email})`);

      if (roomData.config?.topic) {
        console.log(`📋 Topic: ${roomData.config.topic}`);
      }

      console.log('');

      // Process meetings for this room
      if (roomData.meetings && roomData.meetings.length > 0) {
        roomData.meetings.forEach((meeting, meetingIndex) => {
          if (meeting.error) {
            console.log(`   ❌ Meeting ${meetingIndex + 1}: ${meeting.error}`);
            return;
          }

          console.log(`   📅 Meeting ID: ${meeting.meetingId}`);
          console.log(`   🔐 Password: ${meeting.password || 'None'}`);
          console.log(`   🔗 Join URL: ${meeting.joinUrl}`);

          if (meeting.startUrl) {
            console.log(`   🎯 Host URL: ${meeting.startUrl}`);
          }

          // Show occurrences for recurring meetings
          if (meeting.type === 'recurring' && meeting.occurrences) {
            console.log(`   📆 Schedule (${meeting.occurrences.length} sessions):`);

            meeting.occurrences.forEach((occurrence, index) => {
              const sessionInfo = roomData.config?.sessions?.[index];
              const sessionName = sessionInfo?.day || `Session ${index + 1}`;
              const note = sessionInfo?.note ? ` - ${sessionInfo.note}` : '';

              console.log(`      ${index + 1}. ${sessionName}${note}`);
              console.log(`         ⏰ ${formatDateTime(occurrence.start_time, roomData.config?.timezone)}`);
              console.log(`         ⏱️  Duration: ${formatDuration(occurrence.duration)}`);
              console.log(`         📊 Status: ${occurrence.status}`);
              console.log('');
            });
          } else if (meeting.start_time) {
            // Single meeting
            console.log(`   ⏰ Start: ${formatDateTime(meeting.start_time, roomData.config?.timezone)}`);
            console.log(`   ⏱️  Duration: ${formatDuration(meeting.duration || 60)}`);
          }

          console.log('');
        });
      } else {
        console.log('   📭 No meetings scheduled');
      }

      console.log('─'.repeat(60));
      console.log('');
    }

    // Calculate summary
    const totalRooms = Object.keys(results).length;
    const successfulRooms = Object.values(results).filter(room => !room.error).length;
    const totalMeetings = Object.values(results)
      .filter(room => !room.error)
      .reduce((sum, room) => sum + (room.meetings?.length || 0), 0);

    if (showHeader) {
      console.log('📊 SUMMARY');
      console.log('==========');
      console.log(`Total Rooms: ${totalRooms}`);
      console.log(`Successful: ${successfulRooms}`);
      console.log(`Failed: ${totalRooms - successfulRooms}`);
      console.log(`Total Meetings: ${totalMeetings}`);
    }

    return { totalRooms, successfulRooms, totalMeetings, errors: 0 };

  } catch (error) {
    console.error('❌ Error processing results:', error.message);
    return { totalRooms: 0, successfulRooms: 0, totalMeetings: 0, errors: 1 };
  }
}

async function displayAbbreviatedMeetingData(results, fileName, showHeader = true) {
  try {
    if (showHeader) {
      console.log('📋 ABBREVIATED MEETING LINKS');
      console.log('============================\n');
    }

    // Collect and group meetings by type
    const meetingsByType = {};

    for (const [roomName, roomData] of Object.entries(results)) {
      if (roomData.error) continue;

      if (roomData.meetings && roomData.meetings.length > 0) {
        roomData.meetings.forEach((meeting) => {
          if (meeting.error) return;

          // Determine meeting type from room config
          const seriesName = roomData.config?.series || '';
          const meetingType = getMeetingType(roomName, seriesName);
          const roomNumber = getRoomNumber(roomName);

          if (!meetingsByType[meetingType]) {
            meetingsByType[meetingType] = [];
          }

          meetingsByType[meetingType].push({
            roomName,
            roomNumber,
            seriesName,
            topic: roomData.config?.topic || '',
            description: roomData.config?.description || '',
            meetingId: meeting.meetingId,
            password: meeting.password || 'None',
            joinUrl: meeting.joinUrl,
            startUrl: meeting.startUrl
          });
        });
      }
    }

    // Display meetings grouped by type
    const typeOrder = ['Main', 'SDM', 'SSG', 'RAG', 'IE', 'Member_Lounge', 'Other'];

    for (const meetingType of typeOrder) {
      if (!meetingsByType[meetingType] || meetingsByType[meetingType].length === 0) continue;

      console.log(`\n🏷️  ${meetingType.toUpperCase()} MEETINGS`);
      console.log('═'.repeat(50));

      // Sort by room number
      meetingsByType[meetingType].sort((a, b) => a.roomNumber - b.roomNumber);

      meetingsByType[meetingType].forEach((meeting, index) => {
        console.log(`\n${index + 1}. ${meeting.topic}`);
        if (meeting.description) {
          console.log(`   📝 ${meeting.description}`);
        }
        console.log(`   🏠 Room: ${meeting.roomName}`);
        console.log(`   🆔 Meeting ID: ${meeting.meetingId}`);
        console.log(`   🔐 Password: ${meeting.password}`);
        console.log(`   🔗 Join URL: ${meeting.joinUrl}`);
        if (meeting.startUrl) {
          console.log(`   🎯 Host URL: ${meeting.startUrl}`);
        }
      });
    }

    return { success: true };

  } catch (error) {
    console.error('❌ Error processing abbreviated results:', error.message);
    return { success: false };
  }
}

async function findAndLoadAllResults(abbreviated = false) {
  try {
    // Check if results directory exists
    const resultsDir = path.resolve('./results');

    try {
      await fs.access(resultsDir);
    } catch {
      console.log('❌ Results directory not found');
      console.log('💡 Run the bulk scheduler first to generate results');
      console.log('💡 Usage: npm run bulk <config.json>');
      return;
    }

    // Find all JSON files in results directory
    const files = await fs.readdir(resultsDir);
    const jsonFiles = files
      .filter(file => file.endsWith('.json') && file.startsWith('schedule-results-'))
      .sort((a, b) => b.localeCompare(a)); // Sort by filename (newest first)

    if (jsonFiles.length === 0) {
      console.log('❌ No schedule results files found in results directory');
      console.log('💡 Run the bulk scheduler first: npm run bulk <config.json>');
      return;
    }

    if (abbreviated) {
      console.log('📋 ABBREVIATED MEETING LINKS (ALL RESULTS)');
      console.log('==========================================\n');
      console.log(`📁 Found ${jsonFiles.length} results file(s)\n`);

      // Process all files and combine results
      const allResults = {};

      for (const file of jsonFiles) {
        const filePath = path.join(resultsDir, file);
        try {
          const resultsData = await fs.readFile(filePath, 'utf-8');
          const results = JSON.parse(resultsData);
          Object.assign(allResults, results);
        } catch (error) {
          console.error(`❌ Error reading ${file}:`, error.message);
        }
      }

      await displayAbbreviatedMeetingData(allResults, 'Combined Results', true);

    } else {
      console.log('🔗 MEETING LINKS & SCHEDULE (ALL RESULTS)');
      console.log('==========================================\n');
      console.log(`📁 Found ${jsonFiles.length} results file(s)\n`);

      let totalSummary = {
        totalRooms: 0,
        successfulRooms: 0,
        totalMeetings: 0,
        errors: 0,
        filesProcessed: 0
      };

      // Process each file
      for (const file of jsonFiles) {
        const filePath = path.join(resultsDir, file);
        const summary = await showMeetingLinksFromFile(filePath, false);

        totalSummary.totalRooms += summary.totalRooms;
        totalSummary.successfulRooms += summary.successfulRooms;
        totalSummary.totalMeetings += summary.totalMeetings;
        totalSummary.errors += summary.errors;
        totalSummary.filesProcessed++;
      }

      // Show overall summary
      console.log('\n🎯 OVERALL SUMMARY (ALL FILES)');
      console.log('===============================');
      console.log(`Files Processed: ${totalSummary.filesProcessed}`);
      console.log(`Total Rooms: ${totalSummary.totalRooms}`);
      console.log(`Successful: ${totalSummary.successfulRooms}`);
      console.log(`Failed: ${totalSummary.totalRooms - totalSummary.successfulRooms}`);
      console.log(`Total Meetings: ${totalSummary.totalMeetings}`);
      if (totalSummary.errors > 0) {
        console.log(`Files with Errors: ${totalSummary.errors}`);
      }
    }

  } catch (error) {
    console.error('❌ Error loading results:', error.message);
    process.exit(1);
  }
}

// Handle command line arguments
const args = process.argv.slice(2);

if (args.length === 0) {
  // No arguments - load all results files
  await findAndLoadAllResults();
} else if (args[0] === '--help' || args[0] === '-h') {
  console.log('🔗 Meeting Links Display Script');
  console.log('===============================\n');
  console.log('Usage:');
  console.log('  node showMeetingLinks.js                    # Show all results files');
  console.log('  node showMeetingLinks.js --abbreviated      # Show abbreviated view');
  console.log('  node showMeetingLinks.js -a                 # Show abbreviated view (short)');
  console.log('  node showMeetingLinks.js <results-file>     # Show specific file');
  console.log('  node showMeetingLinks.js --help             # Show this help');
  console.log('');
  console.log('Examples:');
  console.log('  node showMeetingLinks.js  # Load all results from results/ directory');
  console.log('  node showMeetingLinks.js --abbreviated  # Show grouped by meeting type');
  console.log('  node showMeetingLinks.js results/schedule-results-2025-09-27T19-13-14-516Z.json');
  console.log('');
  console.log('NPM Scripts:');
  console.log('  npm run show-links        # Show all results');
  console.log('  npm run show-links --abbreviated # Show abbreviated view');
  console.log('  npm run show-links <file> # Show specific file');
} else if (args[0] === '--abbreviated' || args[0] === '-a') {
  // Abbreviated view
  await findAndLoadAllResults(true);
} else {
  // Specific file provided
  const resultsPath = path.resolve(args[0]);
  try {
    await showMeetingLinksFromFile(resultsPath, true);
  } catch (error) {
    if (error.message.includes('ENOENT')) {
      console.log('💡 Make sure the results file exists');
      console.log('💡 Run the bulk scheduler first to generate results');
    } else if (error.message.includes('JSON')) {
      console.log('💡 The results file appears to be corrupted or invalid JSON');
    }
    process.exit(1);
  }
}
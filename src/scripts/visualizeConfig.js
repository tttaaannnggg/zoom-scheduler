#!/usr/bin/env node

import fs from 'fs/promises';
import path from 'path';

function formatTime(isoString, timezone = 'Asia/Shanghai') {
  const date = new Date(isoString);
  const time = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
    timeZone: timezone
  });
  return time;
}

function formatDate(isoString, timezone = 'Asia/Shanghai') {
  const date = new Date(isoString);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: timezone
  });
}

function getDayFromDate(isoString, conferenceStartDate) {
  const date = new Date(isoString);
  const baseDate = new Date(conferenceStartDate + 'T00:00:00+08:00'); // Use conference start date
  const diffTime = date - baseDate;
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return `Day ${diffDays + 1}`;
}

async function visualizeConfig() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log('📊 Config Visualizer');
    console.log('===================\n');
    console.log('Usage: npm run visualize <config-file>');
    console.log('   or: node src/scripts/visualizeConfig.js <config-file>\n');
    console.log('Examples:');
    console.log('   npm run visualize configs/room1-complete-schedule.json');
    console.log('   npm run visualize configs/room2-complete-schedule.json');
    process.exit(1);
  }

  const configFile = args[0];
  const configPath = path.resolve(configFile);

  try {
    // Check if file exists
    await fs.access(configPath);

    // Read and parse config
    const configData = await fs.readFile(configPath, 'utf-8');
    const config = JSON.parse(configData);

    console.log('📊 Configuration Visualizer');
    console.log('===========================\n');

    // Conference info
    console.log(`📅 Conference: ${config.conference.name}`);
    console.log(`🌐 Timezone: ${config.conference.timezone}`);
    console.log(`📋 Total Series: ${Object.keys(config.rooms).length}\n`);

    // Collect all sessions for timeline view
    const allSessions = [];
    const seriesInfo = {};

    for (const [seriesName, seriesConfig] of Object.entries(config.rooms)) {
      const shortName = seriesName.replace(/Room\d+_/, '').replace(/_Series$/, '');
      seriesInfo[shortName] = {
        host: seriesConfig.hostEmail || seriesConfig.hostIdentifier || 'Unknown',
        topic: seriesConfig.topic,
        sessionCount: seriesConfig.sessions.length
      };

      seriesConfig.sessions.forEach(session => {
        allSessions.push({
          series: shortName,
          day: session.day || getDayFromDate(session.startTime, config.conference.startDate),
          startTime: session.startTime,
          duration: session.duration || config.defaults?.duration || 60,
          note: session.note || ''
        });
      });
    }

    // Sort sessions by start time
    allSessions.sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

    // Series Overview
    console.log('📋 Series Overview:');
    console.log('==================');
    Object.entries(seriesInfo).forEach(([series, info]) => {
      console.log(`${series.padEnd(12)} │ ${info.sessionCount} sessions │ ${info.host}`);
      console.log(`${' '.repeat(12)} │ ${info.topic}`);
      console.log('');
    });

    // Timeline view
    console.log('📅 Schedule Timeline:');
    console.log('====================');

    // Group by date
    const sessionsByDate = {};
    const timezone = config.conference.timezone || 'Asia/Shanghai';

    allSessions.forEach(session => {
      const dateKey = formatDate(session.startTime, timezone);
      if (!sessionsByDate[dateKey]) {
        sessionsByDate[dateKey] = [];
      }
      sessionsByDate[dateKey].push(session);
    });

    Object.entries(sessionsByDate).forEach(([date, sessions]) => {
      const dayLabel = getDayFromDate(sessions[0].startTime, config.conference.startDate);
      console.log(`\n📆 ${dayLabel} - ${date}`);
      console.log('─'.repeat(50));

      sessions.forEach(session => {
        const startTime = formatTime(session.startTime, timezone);
        const endTime = new Date(new Date(session.startTime).getTime() + session.duration * 60000);
        const endTimeStr = formatTime(endTime.toISOString(), timezone);

        console.log(`  ${startTime}-${endTimeStr} │ ${session.series.padEnd(8)} │ ${session.note || session.day}`);
      });
    });

    // Summary stats
    const totalSessions = allSessions.length;
    const totalDuration = allSessions.reduce((sum, session) => sum + session.duration, 0);
    const uniqueDays = [...new Set(allSessions.map(s => getDayFromDate(s.startTime, config.conference.startDate)))].length;

    console.log('\n📊 Summary:');
    console.log('===========');
    console.log(`Total Sessions: ${totalSessions}`);
    console.log(`Total Duration: ${totalDuration} minutes (${Math.round(totalDuration/60*10)/10} hours)`);
    console.log(`Days Covered: ${uniqueDays}`);
    console.log(`Host Accounts: ${[...new Set(Object.values(seriesInfo).map(s => s.host))].join(', ')}`);

    // Potential conflicts
    console.log('\n⚠️  Potential Schedule Conflicts:');
    console.log('================================');

    const conflicts = [];
    for (let i = 0; i < allSessions.length - 1; i++) {
      const current = allSessions[i];
      const next = allSessions[i + 1];

      const currentEnd = new Date(new Date(current.startTime).getTime() + current.duration * 60000);
      const nextStart = new Date(next.startTime);

      // Same host and overlapping time
      if (seriesInfo[current.series].host === seriesInfo[next.series].host && currentEnd > nextStart) {
        conflicts.push({
          host: seriesInfo[current.series].host,
          session1: `${current.series} (${formatTime(current.startTime, timezone)}-${formatTime(currentEnd.toISOString(), timezone)})`,
          session2: `${next.series} (${formatTime(next.startTime, timezone)})`
        });
      }
    }

    if (conflicts.length > 0) {
      conflicts.forEach(conflict => {
        console.log(`🔴 ${conflict.host}:`);
        console.log(`   ${conflict.session1}`);
        console.log(`   ${conflict.session2}`);
        console.log('');
      });
    } else {
      console.log('✅ No scheduling conflicts detected');
    }

  } catch (error) {
    if (error.code === 'ENOENT') {
      console.error(`❌ File not found: ${configPath}`);
    } else if (error instanceof SyntaxError) {
      console.error(`❌ Invalid JSON in config file: ${error.message}`);
    } else {
      console.error(`❌ Error: ${error.message}`);
    }
    process.exit(1);
  }
}

visualizeConfig();
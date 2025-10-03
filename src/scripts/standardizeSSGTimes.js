#!/usr/bin/env node

import fs from 'fs/promises';
import path from 'path';

async function getReferenceSSGTimes() {
  try {
    const room1ConfigPath = path.resolve('./configs/room1-complete-schedule.json');
    const room1Data = await fs.readFile(room1ConfigPath, 'utf-8');
    const room1Config = JSON.parse(room1Data);

    const ssgSeries = room1Config.rooms.Room1_SSG_Series;
    if (!ssgSeries) {
      throw new Error('Room1_SSG_Series not found in room1 config');
    }

    return ssgSeries.sessions;
  } catch (error) {
    console.error('❌ Error reading Room 1 SSG times:', error.message);
    return null;
  }
}

async function updateSSGTimes(configPath, referenceTimes) {
  try {
    const configData = await fs.readFile(configPath, 'utf-8');
    const config = JSON.parse(configData);

    let updated = false;

    // Find SSG series in this room
    for (const [seriesKey, seriesConfig] of Object.entries(config.rooms)) {
      if (seriesKey.includes('SSG_Series')) {
        console.log(`   Updating ${seriesKey}...`);

        // Update session times while preserving other properties
        seriesConfig.sessions = referenceTimes.map((refSession, index) => ({
          ...seriesConfig.sessions[index],
          day: refSession.day,
          startTime: refSession.startTime,
          duration: refSession.duration
        }));

        updated = true;
      }
    }

    if (updated) {
      await fs.writeFile(configPath, JSON.stringify(config, null, 2));
      console.log(`   ✅ Updated SSG times in ${path.basename(configPath)}`);
    } else {
      console.log(`   ⚠️  No SSG series found in ${path.basename(configPath)}`);
    }

    return updated;
  } catch (error) {
    console.error(`   ❌ Error updating ${configPath}:`, error.message);
    return false;
  }
}

async function findAllConfigs() {
  try {
    const configsDir = path.resolve('./configs');
    const files = await fs.readdir(configsDir);

    return files
      .filter(file => file.endsWith('.json') && file.includes('room') && file.includes('complete-schedule'))
      .filter(file => !file.includes('room1-')) // Exclude room1 since it's our reference
      .map(file => path.join(configsDir, file))
      .sort();
  } catch (error) {
    console.error('❌ Error finding config files:', error.message);
    return [];
  }
}

async function standardizeAllSSGTimes() {
  console.log('🔄 STANDARDIZING SSG TIMES TO ROOM 1 SCHEDULE');
  console.log('===============================================');

  // Get reference times from Room 1
  console.log('📖 Reading Room 1 SSG schedule as reference...');
  const referenceTimes = await getReferenceSSGTimes();

  if (!referenceTimes) {
    console.log('❌ Failed to get reference times from Room 1');
    return;
  }

  console.log(`✅ Found ${referenceTimes.length} SSG sessions in Room 1:`);
  referenceTimes.forEach((session, index) => {
    console.log(`   ${index + 1}. ${session.day} - ${session.startTime}`);
  });

  console.log('');

  // Find all other room configs
  const configFiles = await findAllConfigs();

  if (configFiles.length === 0) {
    console.log('❌ No other room configuration files found');
    return;
  }

  console.log(`🔍 Found ${configFiles.length} room configuration(s) to update:`);

  let updatedCount = 0;

  // Update each config
  for (const configPath of configFiles) {
    const roomName = path.basename(configPath).replace('-complete-schedule.json', '');
    console.log(`\n📝 Processing ${roomName.toUpperCase()}...`);

    const wasUpdated = await updateSSGTimes(configPath, referenceTimes);
    if (wasUpdated) {
      updatedCount++;
    }
  }

  console.log('\n📊 SUMMARY');
  console.log('==========');
  console.log(`Total rooms processed: ${configFiles.length}`);
  console.log(`Rooms with SSG series updated: ${updatedCount}`);
  console.log(`Rooms without SSG series: ${configFiles.length - updatedCount}`);

  if (updatedCount > 0) {
    console.log('\n✅ All SSG times have been standardized to Room 1\'s schedule!');
    console.log('💡 Use "npm run preview" to verify the changes');
  } else {
    console.log('\n⚠️  No SSG series were found to update');
  }
}

// Handle command line arguments
const args = process.argv.slice(2);

if (args.length > 0 && (args[0] === '--help' || args[0] === '-h')) {
  console.log('🔄 SSG Time Standardization Tool');
  console.log('=================================\n');
  console.log('Usage:');
  console.log('  node standardizeSSGTimes.js     # Standardize all SSG times to Room 1');
  console.log('  node standardizeSSGTimes.js -h  # Show this help');
  console.log('');
  console.log('This script will:');
  console.log('1. Read Room 1\'s SSG session times as the reference');
  console.log('2. Update all other room configs to use the same SSG times');
  console.log('3. Preserve room-specific details like host email and room numbers');
  console.log('');
  console.log('All SSG series will have identical scheduling after running this script.');
} else {
  await standardizeAllSSGTimes();
}
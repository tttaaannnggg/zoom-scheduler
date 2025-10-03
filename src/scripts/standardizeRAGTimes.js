#!/usr/bin/env node

import fs from 'fs/promises';
import path from 'path';

async function getReferenceRAGTimes() {
  try {
    const room1ConfigPath = path.resolve('./configs/room1-complete-schedule.json');
    const room1Data = await fs.readFile(room1ConfigPath, 'utf-8');
    const room1Config = JSON.parse(room1Data);

    const ragSeries = room1Config.rooms.Room1_RAG_Series;
    if (!ragSeries) {
      throw new Error('Room1_RAG_Series not found in room1 config');
    }

    return ragSeries.sessions;
  } catch (error) {
    console.error('❌ Error reading Room 1 RAG times:', error.message);
    return null;
  }
}

async function updateRAGTimes(configPath, referenceTimes) {
  try {
    const configData = await fs.readFile(configPath, 'utf-8');
    const config = JSON.parse(configData);

    let updated = false;

    // Find RAG series in this room
    for (const [seriesKey, seriesConfig] of Object.entries(config.rooms)) {
      if (seriesKey.includes('RAG_Series')) {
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
      console.log(`   ✅ Updated RAG times in ${path.basename(configPath)}`);
    } else {
      console.log(`   ⚠️  No RAG series found in ${path.basename(configPath)}`);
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

async function standardizeAllRAGTimes() {
  console.log('🔄 STANDARDIZING RAG TIMES TO ROOM 1 SCHEDULE');
  console.log('===============================================');

  // Get reference times from Room 1
  console.log('📖 Reading Room 1 RAG schedule as reference...');
  const referenceTimes = await getReferenceRAGTimes();

  if (!referenceTimes) {
    console.log('❌ Failed to get reference times from Room 1');
    return;
  }

  console.log(`✅ Found ${referenceTimes.length} RAG sessions in Room 1:`);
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

    const wasUpdated = await updateRAGTimes(configPath, referenceTimes);
    if (wasUpdated) {
      updatedCount++;
    }
  }

  console.log('\n📊 SUMMARY');
  console.log('==========');
  console.log(`Total rooms processed: ${configFiles.length}`);
  console.log(`Rooms with RAG series updated: ${updatedCount}`);
  console.log(`Rooms without RAG series: ${configFiles.length - updatedCount}`);

  if (updatedCount > 0) {
    console.log('\n✅ All RAG times have been standardized to Room 1\'s schedule!');
    console.log('💡 Use "npm run preview" to verify the changes');
  } else {
    console.log('\n⚠️  No RAG series were found to update');
  }
}

// Handle command line arguments
const args = process.argv.slice(2);

if (args.length > 0 && (args[0] === '--help' || args[0] === '-h')) {
  console.log('🔄 RAG Time Standardization Tool');
  console.log('=================================\n');
  console.log('Usage:');
  console.log('  node standardizeRAGTimes.js     # Standardize all RAG times to Room 1');
  console.log('  node standardizeRAGTimes.js -h  # Show this help');
  console.log('');
  console.log('This script will:');
  console.log('1. Read Room 1\'s RAG session times as the reference');
  console.log('2. Update all other room configs to use the same RAG times');
  console.log('3. Preserve room-specific details like host email and room numbers');
  console.log('');
  console.log('All RAG series will have identical scheduling after running this script.');
} else {
  await standardizeAllRAGTimes();
}
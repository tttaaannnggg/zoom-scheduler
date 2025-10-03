#!/usr/bin/env node

import fs from 'fs/promises';
import path from 'path';
import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function duplicateRoomConfig() {
  console.log('🏗️  Room Configuration Duplicator');
  console.log('==================================\n');

  try {
    // Get source file path
    const sourceFile = await question('Source config file (press Enter for room1-complete-schedule.json): ');
    const sourcePath = sourceFile.trim() || 'configs/room1-complete-schedule.json';

    // Check if source exists
    const fullSourcePath = path.resolve(sourcePath);
    try {
      await fs.access(fullSourcePath);
    } catch (error) {
      console.log(`❌ Source file not found: ${fullSourcePath}`);
      rl.close();
      return;
    }

    // Get target room number
    const targetRoom = await question('Target room number (e.g., 2, 3, 4): ');
    if (!targetRoom.trim()) {
      console.log('❌ Room number is required');
      rl.close();
      return;
    }

    // Get email (optional)
    const defaultEmail = `igrczoom${targetRoom.trim()}@outlook.com`;
    const email = await question(`Host email (press Enter for ${defaultEmail}): `);
    const targetEmail = email.trim() || defaultEmail;

    // Get output file name
    const defaultOutput = `configs/room${targetRoom.trim()}-complete-schedule.json`;
    const outputFile = await question(`Output file (press Enter for ${defaultOutput}): `);
    const outputPath = outputFile.trim() || defaultOutput;

    console.log('\n🔄 Processing configuration...');

    // Read and parse source config
    const sourceData = await fs.readFile(fullSourcePath, 'utf-8');
    const sourceConfig = JSON.parse(sourceData);

    // Create new config
    const newConfig = JSON.parse(JSON.stringify(sourceConfig)); // Deep clone

    // Update conference name
    newConfig.conference.name = newConfig.conference.name.replace(/Room \d+/, `Room ${targetRoom}`);

    // Helper function to replace room references
    function replaceRoomReferences(text, newRoomNumber) {
      if (typeof text !== 'string') return text;

      return text
        // Replace "Room 1" with "Room [number]" (with space)
        .replace(/Room \d+/gi, `Room ${newRoomNumber}`)
        // Replace "Room1" with "Room[number]" (without space)
        .replace(/Room\d+/g, `Room${newRoomNumber}`)
        // Replace "Group 1" with "Group [number]" in topics
        .replace(/Group \d+/gi, `Group ${newRoomNumber}`)
        // Replace "团体 1" with "团体 [number]" in Chinese descriptions
        .replace(/团体 \d+/gi, `团体 ${newRoomNumber}`);
    }

    // Update all room series
    const newRooms = {};

    for (const [key, roomConfig] of Object.entries(sourceConfig.rooms)) {
      // Create new key name
      const newKey = replaceRoomReferences(key, targetRoom);

      // Clone the room config
      const newRoomConfig = JSON.parse(JSON.stringify(roomConfig));

      // Update topic
      newRoomConfig.topic = replaceRoomReferences(newRoomConfig.topic, targetRoom);

      // Update description if it exists
      if (newRoomConfig.description) {
        newRoomConfig.description = replaceRoomReferences(newRoomConfig.description, targetRoom);
      }

      // Update session notes if they exist
      if (newRoomConfig.sessions) {
        newRoomConfig.sessions = newRoomConfig.sessions.map(session => {
          const updatedSession = { ...session };
          if (updatedSession.note) {
            updatedSession.note = replaceRoomReferences(updatedSession.note, targetRoom);
          }
          return updatedSession;
        });
      }

      // Update email
      newRoomConfig.hostEmail = targetEmail;

      newRooms[newKey] = newRoomConfig;
    }

    newConfig.rooms = newRooms;

    // Ensure output directory exists
    const outputDir = path.dirname(path.resolve(outputPath));
    await fs.mkdir(outputDir, { recursive: true });

    // Write new config
    await fs.writeFile(outputPath, JSON.stringify(newConfig, null, 2));

    console.log(`\n✅ Configuration duplicated successfully!`);
    console.log(`📁 Output: ${path.resolve(outputPath)}`);
    console.log(`🏠 Room: ${targetRoom}`);
    console.log(`📧 Email: ${targetEmail}`);

    // Show summary of changes
    console.log(`\n📊 Series created:`);
    Object.keys(newConfig.rooms).forEach((key, index) => {
      const series = newConfig.rooms[key];
      console.log(`   ${index + 1}. ${series.topic} (${series.sessions.length} sessions)`);
    });

    console.log(`\n🚀 To schedule these meetings, run:`);
    console.log(`   npm run bulk ${outputPath}`);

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

duplicateRoomConfig();
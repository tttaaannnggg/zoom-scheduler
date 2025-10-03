#!/usr/bin/env node

import fs from 'fs/promises';
import path from 'path';

async function createAllRoomConfigs() {
  console.log('🏗️  Creating Room Configurations 2-6');
  console.log('====================================\n');

  const sourcePath = 'configs/room1-complete-schedule.json';
  const rooms = [2, 3, 4, 5, 6];

  try {
    // Read and parse source config
    console.log(`📖 Reading source: ${sourcePath}`);
    const sourceData = await fs.readFile(sourcePath, 'utf-8');
    const sourceConfig = JSON.parse(sourceData);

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

    // Process each room
    for (const roomNumber of rooms) {
      console.log(`\n🏠 Creating Room ${roomNumber} configuration...`);

      // Create new config
      const newConfig = JSON.parse(JSON.stringify(sourceConfig)); // Deep clone
      const targetEmail = `igrczoom${roomNumber}@outlook.com`;

      // Update conference name
      newConfig.conference.name = newConfig.conference.name.replace(/Room \d+/, `Room ${roomNumber}`);

      // Update all room series
      const newRooms = {};

      for (const [key, roomConfig] of Object.entries(sourceConfig.rooms)) {
        // Create new key name
        const newKey = replaceRoomReferences(key, roomNumber);

        // Clone the room config
        const newRoomConfig = JSON.parse(JSON.stringify(roomConfig));

        // Update topic
        newRoomConfig.topic = replaceRoomReferences(newRoomConfig.topic, roomNumber);

        // Update description if it exists
        if (newRoomConfig.description) {
          newRoomConfig.description = replaceRoomReferences(newRoomConfig.description, roomNumber);
        }

        // Update session notes if they exist
        if (newRoomConfig.sessions) {
          newRoomConfig.sessions = newRoomConfig.sessions.map(session => {
            const updatedSession = { ...session };
            if (updatedSession.note) {
              updatedSession.note = replaceRoomReferences(updatedSession.note, roomNumber);
            }
            return updatedSession;
          });
        }

        // Update email
        newRoomConfig.hostEmail = targetEmail;

        newRooms[newKey] = newRoomConfig;
      }

      newConfig.rooms = newRooms;

      // Write the new config
      const outputPath = `configs/room${roomNumber}-complete-schedule.json`;
      await fs.writeFile(outputPath, JSON.stringify(newConfig, null, 2));

      console.log(`✅ Created: ${outputPath}`);
      console.log(`📧 Host: ${targetEmail}`);

      // Show series created
      console.log(`📋 Series created:`);
      Object.keys(newConfig.rooms).forEach((key, index) => {
        const series = newConfig.rooms[key];
        console.log(`   ${index + 1}. ${series.topic} (${series.sessions.length} sessions)`);
      });
    }

    console.log(`\n🎉 All room configurations created successfully!`);
    console.log(`\n📁 Files created:`);
    rooms.forEach(room => {
      console.log(`   configs/room${room}-complete-schedule.json`);
    });

    console.log(`\n🚀 To schedule meetings for all rooms, run:`);
    rooms.forEach(room => {
      console.log(`   npm run bulk configs/room${room}-complete-schedule.json`);
    });

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

createAllRoomConfigs();
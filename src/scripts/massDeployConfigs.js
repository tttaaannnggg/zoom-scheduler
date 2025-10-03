#!/usr/bin/env node

import dotenv from 'dotenv';
import fs from 'fs/promises';
import path from 'path';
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
        // Extract room number for proper sorting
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

async function validateConfigFile(configPath) {
  try {
    const configData = await fs.readFile(configPath, 'utf-8');
    const config = JSON.parse(configData);

    // Basic validation
    if (!config.conference?.name) {
      return { valid: false, error: 'Missing conference name' };
    }

    if (!config.rooms || Object.keys(config.rooms).length === 0) {
      return { valid: false, error: 'No rooms defined' };
    }

    // Count sessions
    let totalSessions = 0;
    let totalRooms = Object.keys(config.rooms).length;

    for (const [roomName, roomConfig] of Object.entries(config.rooms)) {
      if (!roomConfig.hostEmail) {
        return { valid: false, error: `Missing hostEmail for ${roomName}` };
      }

      if (!roomConfig.sessions || roomConfig.sessions.length === 0) {
        return { valid: false, error: `No sessions defined for ${roomName}` };
      }

      totalSessions += roomConfig.sessions.length;
    }

    return {
      valid: true,
      info: {
        conferenceName: config.conference.name,
        roomCount: totalRooms,
        sessionCount: totalSessions,
        timezone: config.conference.timezone || 'UTC'
      }
    };

  } catch (error) {
    return { valid: false, error: `Invalid JSON: ${error.message}` };
  }
}

async function displayDeploymentPlan(configFiles) {
  console.log('\n📋 DEPLOYMENT PLAN');
  console.log('==================\n');

  let totalRooms = 0;
  let totalSessions = 0;
  let validConfigs = 0;

  for (const configPath of configFiles) {
    const fileName = path.basename(configPath);
    const roomMatch = fileName.match(/room(\d+)/);
    const roomNumber = roomMatch ? roomMatch[1] : '?';

    console.log(`🏠 Room ${roomNumber}: ${fileName}`);

    const validation = await validateConfigFile(configPath);

    if (validation.valid) {
      validConfigs++;
      totalRooms += validation.info.roomCount;
      totalSessions += validation.info.sessionCount;

      console.log(`   ✅ Valid configuration`);
      console.log(`   📋 ${validation.info.conferenceName}`);
      console.log(`   🏢 ${validation.info.roomCount} series, ${validation.info.sessionCount} sessions`);
      console.log(`   🌐 Timezone: ${validation.info.timezone}`);
    } else {
      console.log(`   ❌ Invalid: ${validation.error}`);
    }

    console.log('');
  }

  console.log('📊 DEPLOYMENT SUMMARY');
  console.log('====================');
  console.log(`Config files found: ${configFiles.length}`);
  console.log(`Valid configurations: ${validConfigs}`);
  console.log(`Invalid configurations: ${configFiles.length - validConfigs}`);
  console.log(`Total room series: ${totalRooms}`);
  console.log(`Total sessions: ${totalSessions}`);

  return validConfigs;
}

async function deployAllConfigs() {
  console.log('🚀 Zoom Configuration Mass Deployment');
  console.log('=====================================\n');

  try {
    // Find all config files
    console.log('🔍 Scanning for configuration files...\n');
    const configFiles = await findConfigFiles();

    if (configFiles.length === 0) {
      console.log('❌ No configuration files found');
      console.log('💡 Make sure you have room*-complete-schedule.json files in the configs/ directory');
      console.log('💡 Run "npm run create-all-rooms" to generate them');
      return;
    }

    // Display deployment plan
    const validConfigs = await displayDeploymentPlan(configFiles);

    if (validConfigs === 0) {
      console.log('\n❌ No valid configurations found to deploy');
      return;
    }

    // Confirmation
    console.log('\n⚠️  WARNING: This will create meetings for ALL valid configurations!');
    console.log('⚠️  Make sure you want to proceed with mass deployment.');

    const confirm1 = await question('\nProceed with mass deployment? (y/N): ');

    if (confirm1.toLowerCase() !== 'y' && confirm1.toLowerCase() !== 'yes') {
      console.log('❌ Deployment cancelled');
      return;
    }

    const confirm2 = await question('\nFinal confirmation - type "DEPLOY ALL" to proceed: ');

    if (confirm2 !== 'DEPLOY ALL') {
      console.log('❌ Deployment cancelled');
      return;
    }

    // Initialize Zoom scheduler
    console.log('\n🔗 Connecting to Zoom API...');
    const tokenManager = new ZoomTokenManager(
      process.env.ZOOM_ACCOUNT_ID,
      process.env.ZOOM_CLIENT_ID,
      process.env.ZOOM_CLIENT_SECRET
    );

    const scheduler = new RecurringMeetingScheduler(tokenManager);

    // Deploy each configuration
    console.log('\n🚀 Starting mass deployment...\n');
    const deploymentResults = [];
    const startTime = Date.now();

    for (const configPath of configFiles) {
      const fileName = path.basename(configPath);
      const roomMatch = fileName.match(/room(\d+)/);
      const roomNumber = roomMatch ? roomMatch[1] : '?';

      console.log(`\n${'='.repeat(60)}`);
      console.log(`🏠 DEPLOYING ROOM ${roomNumber}`);
      console.log(`📁 File: ${fileName}`);
      console.log(`${'='.repeat(60)}`);

      try {
        // Validate before deploying
        const validation = await validateConfigFile(configPath);
        if (!validation.valid) {
          console.log(`❌ Skipping ${fileName}: ${validation.error}`);
          deploymentResults.push({
            file: fileName,
            room: roomNumber,
            success: false,
            error: validation.error
          });
          continue;
        }

        // Read and deploy configuration
        const configData = await fs.readFile(configPath, 'utf-8');
        const scheduleConfig = JSON.parse(configData);

        const results = await scheduler.processScheduleFromConfig(scheduleConfig);

        // Save individual results
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const resultPath = `./results/schedule-results-room${roomNumber}-${timestamp}.json`;

        try {
          await fs.mkdir('./results', { recursive: true });
          await fs.writeFile(resultPath, JSON.stringify(results, null, 2));
          console.log(`💾 Results saved to: ${resultPath}`);
        } catch (saveError) {
          console.log(`⚠️  Could not save results: ${saveError.message}`);
        }

        deploymentResults.push({
          file: fileName,
          room: roomNumber,
          success: true,
          results,
          resultPath
        });

        console.log(`✅ Room ${roomNumber} deployment completed`);

      } catch (error) {
        console.error(`❌ Error deploying Room ${roomNumber}:`, error.message);
        deploymentResults.push({
          file: fileName,
          room: roomNumber,
          success: false,
          error: error.message
        });
      }

      // Small delay between deployments
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    const endTime = Date.now();
    const duration = Math.round((endTime - startTime) / 1000);

    // Final summary
    console.log(`\n${'='.repeat(60)}`);
    console.log('🎯 MASS DEPLOYMENT SUMMARY');
    console.log(`${'='.repeat(60)}`);

    const successful = deploymentResults.filter(r => r.success).length;
    const failed = deploymentResults.filter(r => !r.success).length;

    console.log(`✅ Successful deployments: ${successful}`);
    console.log(`❌ Failed deployments: ${failed}`);
    console.log(`⏱️  Total time: ${duration} seconds`);

    if (successful > 0) {
      console.log('\n✅ Successful deployments:');
      deploymentResults.filter(r => r.success).forEach(result => {
        const roomCount = Object.keys(result.results || {}).length;
        console.log(`   🏠 Room ${result.room}: ${roomCount} series deployed`);
      });
    }

    if (failed > 0) {
      console.log('\n❌ Failed deployments:');
      deploymentResults.filter(r => !r.success).forEach(result => {
        console.log(`   🏠 Room ${result.room}: ${result.error}`);
      });
    }

    // Save overall deployment log
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const logPath = `./results/mass-deployment-log-${timestamp}.json`;

    const deploymentLog = {
      timestamp: new Date().toISOString(),
      duration,
      totalConfigs: configFiles.length,
      successful,
      failed,
      results: deploymentResults
    };

    try {
      await fs.writeFile(logPath, JSON.stringify(deploymentLog, null, 2));
      console.log(`\n💾 Deployment log saved to: ${logPath}`);
    } catch (saveError) {
      console.log(`\n⚠️  Could not save deployment log: ${saveError.message}`);
    }

    console.log('\n🎉 Mass deployment completed!');
    console.log('\n💡 Use "npm run show-links" to view all created meeting links');

  } catch (error) {
    console.error('❌ Error during mass deployment:', error.message);
  } finally {
    rl.close();
  }
}

// Handle Ctrl+C gracefully
process.on('SIGINT', () => {
  console.log('\n\n👋 Deployment cancelled');
  rl.close();
  process.exit(0);
});

deployAllConfigs();
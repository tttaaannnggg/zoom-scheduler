#!/usr/bin/env node

import readline from 'readline';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function showMenu() {
  console.log('🎯 Zoom Conference Mass Operations');
  console.log('==================================\n');

  console.log('📋 Available Operations:');
  console.log('1. 🏗️  Create all room configurations (2-6)');
  console.log('2. 🚀 Mass deploy all configurations');
  console.log('3. 🔗 Show all meeting links');
  console.log('4. 🗑️  Delete all scheduled meetings');
  console.log('5. 🔄 Full workflow (create → deploy → show links)');
  console.log('6. ❌ Exit');

  const choice = await question('\nSelect operation (1-6): ');

  switch (choice.trim()) {
    case '1':
      console.log('\n🏗️  Creating all room configurations...');
      await runCommand('npm run create-all-rooms');
      break;

    case '2':
      console.log('\n🚀 Starting mass deployment...');
      await runCommand('npm run mass-deploy');
      break;

    case '3':
      console.log('\n🔗 Showing all meeting links...');
      await runCommand('npm run show-links');
      break;

    case '4':
      console.log('\n🗑️  Starting mass deletion...');
      await runCommand('npm run delete-all-meetings');
      break;

    case '5':
      await runFullWorkflow();
      break;

    case '6':
      console.log('👋 Goodbye!');
      rl.close();
      return;

    default:
      console.log('❌ Invalid choice. Please select 1-6.');
      await showMenu();
      return;
  }

  // Ask if user wants to continue
  const continue_ = await question('\nWould you like to perform another operation? (y/N): ');
  if (continue_.toLowerCase() === 'y' || continue_.toLowerCase() === 'yes') {
    console.log('');
    await showMenu();
  } else {
    console.log('👋 Goodbye!');
    rl.close();
  }
}

async function runCommand(command) {
  try {
    console.log(`\n▶️  Running: ${command}`);
    const { stdout, stderr } = await execAsync(command);
    if (stdout) console.log(stdout);
    if (stderr) console.error(stderr);
    console.log('✅ Command completed');
  } catch (error) {
    console.error('❌ Command failed:', error.message);
  }
}

async function runFullWorkflow() {
  console.log('\n🔄 Starting full workflow...');
  console.log('=============================\n');

  const confirm = await question('This will create configs, deploy all meetings, and show results. Continue? (y/N): ');

  if (confirm.toLowerCase() !== 'y' && confirm.toLowerCase() !== 'yes') {
    console.log('❌ Workflow cancelled');
    return;
  }

  console.log('\n📋 Step 1/3: Creating room configurations...');
  await runCommand('npm run create-all-rooms');

  console.log('\n📋 Step 2/3: Mass deploying configurations...');
  await runCommand('npm run mass-deploy');

  console.log('\n📋 Step 3/3: Showing meeting links...');
  await runCommand('npm run show-links');

  console.log('\n🎉 Full workflow completed!');
}

// Handle Ctrl+C gracefully
process.on('SIGINT', () => {
  console.log('\n\n👋 Operation cancelled');
  rl.close();
  process.exit(0);
});

showMenu();
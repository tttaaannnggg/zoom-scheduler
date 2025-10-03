import dotenv from 'dotenv';
import ZoomTokenManager from './src/lib/zoomTokenManager.js';

dotenv.config();

async function main() {
  console.log('🚀 Zoom Admin Scheduler');
  console.log('======================\n');

  try {
    const tokenManager = new ZoomTokenManager(
      process.env.ZOOM_ACCOUNT_ID,
      process.env.ZOOM_CLIENT_ID,
      process.env.ZOOM_CLIENT_SECRET
    );

    console.log('📋 Token Manager Status:');
    console.log(tokenManager.getTokenInfo());

    console.log('\n🔑 Getting access token...');
    const token = await tokenManager.getValidToken();
    console.log(`✅ Token acquired: ${token.substring(0, 20)}...`);

    console.log('\n📊 Updated Token Info:');
    console.log(tokenManager.getTokenInfo());

  } catch (error) {
    console.error('❌ Error:', error.message);

    if (!process.env.ZOOM_ACCOUNT_ID) {
      console.log('\n💡 Please create a .env file with your Zoom credentials.');
      console.log('   Copy .env.example to .env and fill in your values.');
    }
  }
}

main();
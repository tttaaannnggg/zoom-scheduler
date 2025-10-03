import dotenv from 'dotenv';
import ZoomTokenManager from '../lib/zoomTokenManager.js';

dotenv.config();

async function testTokenManager() {
  console.log('🧪 Testing Zoom Token Manager...\n');

  try {
    const accountId = process.env.ZOOM_ACCOUNT_ID;
    const clientId = process.env.ZOOM_CLIENT_ID;
    const clientSecret = process.env.ZOOM_CLIENT_SECRET;

    if (!accountId || !clientId || !clientSecret) {
      console.log('❌ Missing environment variables. Please create a .env file with:');
      console.log('   ZOOM_ACCOUNT_ID=your_account_id');
      console.log('   ZOOM_CLIENT_ID=your_client_id');
      console.log('   ZOOM_CLIENT_SECRET=your_client_secret');
      console.log('\nExample .env file is available as .env.example');
      return;
    }

    const tokenManager = new ZoomTokenManager(accountId, clientId, clientSecret);

    console.log('1️⃣ Initial token info:');
    console.log(tokenManager.getTokenInfo());

    console.log('\n2️⃣ Getting first token...');
    const token1 = await tokenManager.getValidToken();
    console.log(`✅ Token received: ${token1.substring(0, 20)}...`);
    console.log('Token info:', tokenManager.getTokenInfo());

    console.log('\n3️⃣ Getting token again (should use cached)...');
    const token2 = await tokenManager.getValidToken();
    console.log(`✅ Token received: ${token2.substring(0, 20)}...`);
    console.log('Same token?', token1 === token2);

    console.log('\n4️⃣ Testing token validation...');
    console.log('Is token valid?', tokenManager.isTokenValid());

    console.log('\n5️⃣ Clearing token and getting new one...');
    tokenManager.clearToken();
    const token3 = await tokenManager.getValidToken();
    console.log(`✅ New token received: ${token3.substring(0, 20)}...`);
    console.log('Different from first?', token1 !== token3);

    console.log('\n🎉 All tests completed successfully!');

  } catch (error) {
    console.error('❌ Test failed:', error.message);

    if (error.message.includes('401') || error.message.includes('Unauthorized')) {
      console.log('\n💡 This likely means your Zoom credentials are incorrect.');
      console.log('   Please check your ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, and ZOOM_CLIENT_SECRET');
    }
  }
}

testTokenManager();
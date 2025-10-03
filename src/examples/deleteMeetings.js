import dotenv from 'dotenv';
import ZoomTokenManager from '../lib/zoomTokenManager.js';
import ZoomScheduler from '../lib/zoomScheduler.js';

dotenv.config();

async function deleteMeetings() {
  console.log('🗑️  Deleting Zoom Meetings');
  console.log('==========================\n');

  try {
    const tokenManager = new ZoomTokenManager(
      process.env.ZOOM_ACCOUNT_ID,
      process.env.ZOOM_CLIENT_ID,
      process.env.ZOOM_CLIENT_SECRET
    );

    const scheduler = new ZoomScheduler(tokenManager);

    // Meeting IDs from previous scheduling
    const meetingsToDelete = [
      { id: '87482020023', user: 'igrczoom11@outlook.com', name: 'Room 11' },
      { id: '86417827613', user: 'igrczoom10@outlook.com', name: 'Room 10' }
    ];

    console.log('📋 Meetings to delete:');
    meetingsToDelete.forEach(meeting => {
      console.log(`   - ${meeting.name}: ${meeting.id}`);
    });

    for (const meeting of meetingsToDelete) {
      try {
        console.log(`\n🗑️  Deleting ${meeting.name} meeting (${meeting.id})...`);

        await scheduler.deleteMeeting(meeting.id, meeting.user);

        console.log(`✅ Successfully deleted ${meeting.name} meeting`);

      } catch (error) {
        console.error(`❌ Failed to delete ${meeting.name} meeting:`, error.message);

        if (error.message.includes('404')) {
          console.log(`   (Meeting ${meeting.id} may have already been deleted)`);
        }
      }
    }

    console.log('\n🎉 Meeting deletion process completed!');

  } catch (error) {
    console.error('❌ Error in deletion process:', error.message);
  }
}

deleteMeetings();
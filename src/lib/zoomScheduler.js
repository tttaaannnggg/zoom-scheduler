import ZoomTokenManager from './zoomTokenManager.js';

class ZoomScheduler {
  constructor(tokenManager) {
    this.tokenManager = tokenManager;
  }

  async getAccountUsers() {
    const token = await this.tokenManager.getValidToken();

    const response = await fetch('https://api.zoom.us/v2/users', {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Failed to get users: ${response.status} ${response.statusText} - ${errorData}`);
    }

    const data = await response.json();
    return data.users || [];
  }

  async scheduleMeeting(userEmail, meetingData) {
    const token = await this.tokenManager.getValidToken();

    const meetingPayload = {
      topic: meetingData.topic || 'Scheduled Meeting',
      type: 2, // Scheduled meeting
      start_time: meetingData.startTime,
      duration: meetingData.duration || 60,
      timezone: meetingData.timezone || 'UTC',
      settings: {
        host_video: meetingData.hostVideo !== false,
        participant_video: meetingData.participantVideo !== false,
        join_before_host: meetingData.joinBeforeHost !== true,
        mute_upon_entry: meetingData.muteUponEntry !== false,
        waiting_room: meetingData.waitingRoom !== false,
        ...meetingData.settings
      }
    };

    const response = await fetch(`https://api.zoom.us/v2/users/${userEmail}/meetings`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(meetingPayload)
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Failed to schedule meeting: ${response.status} ${response.statusText} - ${errorData}`);
    }

    return await response.json();
  }

  async scheduleMeetingForFirstUser(meetingData) {
    const users = await this.getAccountUsers();

    if (users.length === 0) {
      throw new Error('No users found in the account');
    }

    const hostUser = users.find(user => user.type === 2) || users[0]; // Prefer licensed users
    console.log(`📅 Scheduling meeting for: ${hostUser.email} (${hostUser.first_name} ${hostUser.last_name})`);

    return await this.scheduleMeeting(hostUser.email, meetingData);
  }

  formatMeetingTime(date) {
    return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
  }

  async deleteMeeting(meetingId, userEmail) {
    const token = await this.tokenManager.getValidToken();

    const response = await fetch(`https://api.zoom.us/v2/meetings/${meetingId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Failed to delete meeting: ${response.status} ${response.statusText} - ${errorData}`);
    }

    return { success: true, meetingId };
  }

  async getUserMeetings(userEmail) {
    const token = await this.tokenManager.getValidToken();

    const response = await fetch(`https://api.zoom.us/v2/users/${userEmail}/meetings`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Failed to get meetings: ${response.status} ${response.statusText} - ${errorData}`);
    }

    const data = await response.json();
    return data.meetings || [];
  }

  createMeetingInOneHour(options = {}) {
    const now = new Date();
    const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);

    return {
      topic: options.topic || 'Meeting scheduled via API',
      startTime: this.formatMeetingTime(oneHourFromNow),
      duration: options.duration || 60,
      timezone: options.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...options
    };
  }
}

export default ZoomScheduler;
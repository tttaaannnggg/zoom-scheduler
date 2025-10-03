class ZoomTokenManager {
  constructor(accountId, clientId, clientSecret) {
    if (!accountId || !clientId || !clientSecret) {
      throw new Error('Zoom credentials are required: accountId, clientId, clientSecret');
    }

    this.accountId = accountId;
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.token = null;
    this.expires = null;
    this.isRefreshing = false;
  }

  async getValidToken() {
    if (this.isRefreshing) {
      await this.waitForRefresh();
      return this.token;
    }

    if (!this.token || Date.now() >= this.expires) {
      await this.refreshToken();
    }

    return this.token;
  }

  async refreshToken() {
    if (this.isRefreshing) {
      return await this.waitForRefresh();
    }

    this.isRefreshing = true;

    try {
      const credentials = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');

      const response = await fetch('https://zoom.us/oauth/token', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: `grant_type=account_credentials&account_id=${this.accountId}`
      });

      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`Failed to get Zoom token: ${response.status} ${response.statusText} - ${errorData}`);
      }

      const data = await response.json();

      if (!data.access_token) {
        throw new Error('No access token received from Zoom');
      }

      this.token = data.access_token;
      this.expires = Date.now() + ((data.expires_in || 3600) - 300) * 1000;

      console.log(`Zoom token refreshed, expires in ${Math.round((this.expires - Date.now()) / 1000 / 60)} minutes`);

      return this.token;
    } catch (error) {
      this.token = null;
      this.expires = null;
      throw new Error(`Token refresh failed: ${error.message}`);
    } finally {
      this.isRefreshing = false;
    }
  }

  async waitForRefresh() {
    while (this.isRefreshing) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return this.token;
  }

  isTokenValid() {
    return this.token && Date.now() < this.expires;
  }

  getTokenInfo() {
    return {
      hasToken: !!this.token,
      isValid: this.isTokenValid(),
      expiresIn: this.expires ? Math.max(0, Math.round((this.expires - Date.now()) / 1000)) : 0,
      expiresAt: this.expires ? new Date(this.expires).toISOString() : null
    };
  }

  clearToken() {
    this.token = null;
    this.expires = null;
    console.log('Zoom token cleared');
  }
}

export default ZoomTokenManager;
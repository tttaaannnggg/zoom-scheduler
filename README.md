# Zoom Admin Scheduler

A Node.js CLI tool for managing Zoom meetings using Server-to-Server OAuth authentication.

## Features

- ✅ **Server-to-Server OAuth** - No user authorization flows needed
- ✅ **Token Management** - Automatic token refresh and caching
- ✅ **Meeting Scheduling** - Schedule meetings for any account user
- ✅ **User Management** - List and manage account users
- ✅ **CLI Interface** - Single command for all operations
- ✅ **Flexible Scheduling** - Custom times, topics, durations

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your Zoom credentials
   ```

3. **Test connection**
   ```bash
   npm test
   ```

4. **Use the CLI**
   ```bash
   npm run users          # List all users
   npm run cli help       # Show all commands
   ```

## CLI Usage

### List Users
```bash
npm run users
# or
node cli.js users
```

### Schedule Meetings
```bash
# Schedule for Room 10 in 2 hours
node cli.js schedule "room 10" --topic "Team Meeting" --hours 2

# Quick 30-minute call in 30 minutes
node cli.js schedule --topic "Quick Call" --minutes 30 --duration 30

# Schedule with specific options
node cli.js schedule "admin" --topic "Planning Session" --hours 1 --duration 90
```

### Manage Meetings
```bash
# List meetings for a user
node cli.js meetings "room 11"

# Delete a meeting
node cli.js delete 87482020023
```

### All Commands
```bash
node cli.js help
```

## Project Structure

```
├── cli.js                 # Main CLI interface
├── index.js              # Basic demo
├── src/
│   ├── lib/              # Core library
│   │   ├── zoomTokenManager.js
│   │   └── zoomScheduler.js
│   ├── examples/         # Example implementations
│   │   ├── scheduleMeeting.js
│   │   ├── scheduleRoom10.js
│   │   └── deleteMeetings.js
│   └── scripts/          # Utility scripts
│       ├── test.js
│       └── debug.js
├── docs/                 # Documentation
└── package.json
```

## Environment Variables

Create a `.env` file with your Zoom app credentials:

```env
ZOOM_ACCOUNT_ID=your_account_id
ZOOM_CLIENT_ID=your_client_id
ZOOM_CLIENT_SECRET=your_client_secret
```

## Zoom App Requirements

- **App Type**: Server-to-Server OAuth
- **Status**: Published/Activated
- **Required Scopes**:
  - `meeting:write:admin`
  - `user:read:admin`
  - `account:read:admin`

## Examples

See the `src/examples/` directory for standalone implementations of specific features.

## Scripts

- `npm start` - Run basic demo
- `npm test` - Test token manager
- `npm run debug` - Debug credentials
- `npm run users` - List account users
- `npm run cli help` - Show CLI help

## License

ISC
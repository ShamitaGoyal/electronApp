# Spotify Authentication Implementation

This document explains the complete Spotify OAuth 2.0 authentication flow with PKCE (Proof Key for Code Exchange) implemented in this Electron app.

## Architecture Overview

The authentication flow is split across multiple files for security and organization:

### Main Process (Backend - Node.js)
- **`utils/pkce.js`** - Generates PKCE verifier and challenge
- **`utils/authServer.js`** - Express server handling OAuth callback
- **`utils/tokenManager.js`** - Secure token storage and refresh logic
- **`utils/spotifyClient.js`** - Spotify API wrapper with auto token refresh
- **`main.js`** - IPC handlers exposing secure APIs to renderer

### Renderer Process (Frontend - Browser)
- **`preload.js`** - Secure bridge exposing APIs via contextBridge
- **`renderer.js`** - Frontend code using the exposed APIs

## Authentication Flow

1. **User Initiates Login**
   - Frontend calls `window.electronAPI.spotifyLogin()`
   - Main process starts local Express server on port 8888
   - Server generates PKCE verifier/challenge pair
   - Authorization URL is built with PKCE challenge
   - Browser opens Spotify login page

2. **User Authorizes on Spotify**
   - User logs in and grants permissions
   - Spotify redirects to `http://127.0.0.1:8888/callback?code=...`

3. **Token Exchange**
   - Express server receives authorization code
   - Exchanges code + PKCE verifier for access/refresh tokens
   - Tokens stored securely in main process memory
   - Success page shown to user

4. **API Calls**
   - Frontend calls `window.electronAPI.spotifyGetCurrentlyPlaying()`
   - Main process uses `spotifyClient.js` to make API call
   - `tokenManager.js` automatically refreshes token if expired
   - Response sent back to frontend via IPC

## Key Features

### Security
- ✅ PKCE prevents authorization code interception
- ✅ Tokens stored in main process (not renderer/localStorage)
- ✅ Context isolation prevents XSS attacks
- ✅ No client secret exposed to renderer

### Automatic Token Refresh
- ✅ Tokens automatically refreshed before expiry
- ✅ `getValidAccessToken()` always returns valid token
- ✅ Seamless API calls without manual refresh logic

### Clean API
- ✅ Simple IPC interface for frontend
- ✅ All complexity hidden in main process
- ✅ Error handling built-in

## API Reference

### Frontend APIs (via `window.electronAPI`)

```javascript
// Authentication
await window.electronAPI.spotifyLogin()
await window.electronAPI.spotifyGetAuthStatus()
await window.electronAPI.spotifyLogout()

// Spotify API
await window.electronAPI.spotifyGetCurrentlyPlaying()
await window.electronAPI.spotifyGetAudioFeatures(trackId)
await window.electronAPI.spotifyGetPlaybackState()
await window.electronAPI.spotifyGetValidToken()
```

## File Structure

```
my-electron-app/
├── utils/
│   ├── pkce.js              # PKCE generation
│   ├── authServer.js        # OAuth callback server
│   ├── tokenManager.js       # Token storage & refresh
│   └── spotifyClient.js     # Spotify API wrapper
├── main.js                   # IPC handlers
├── preload.js               # Secure API bridge
├── renderer.js              # Frontend code
└── index.js                 # Electron main entry
```

## Usage

The app automatically attempts to authenticate on startup. If not authenticated, it will:
1. Start the auth server
2. Open Spotify login page
3. Handle the callback
4. Start polling for currently playing track

The renderer polls every 5 seconds for the currently playing track and updates the UI automatically.

## Configuration

Update these constants in the respective files:
- `CLIENT_ID` - In `utils/authServer.js` and `utils/tokenManager.js`
- `CLIENT_SECRET` - In `utils/tokenManager.js` (main process only)
- `REDIRECT_URI` - In `utils/authServer.js` (must match Spotify app settings)

## Notes

- The auth server runs on `http://127.0.0.1:8888` (localhost only)
- Tokens are stored in memory and cleared on app quit
- Token refresh happens automatically with 60-second buffer before expiry
- All API calls go through the main process for security


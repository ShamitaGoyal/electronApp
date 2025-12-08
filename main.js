const { ipcMain, BrowserWindow, shell } = require('electron');
const { startAuthServer, stopAuthServer } = require('./utils/authServer');
const { getValidAccessToken, getAuthStatus, clearTokens } = require('./utils/tokenManager');
const { getCurrentlyPlaying, getAudioFeatures, getPlaybackState } = require('./utils/spotifyClient');

/**
 * IPC Handlers for Electron Main Process
 * 
 * These handlers allow the renderer process (frontend) to communicate with the main process
 * securely via IPC (Inter-Process Communication). This is the secure way to handle
 * authentication and API calls in Electron.
 */

// Window Controls
ipcMain.on('close-window', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  win.close();
});

ipcMain.on('minimize-window', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  win.minimize();
});

ipcMain.on('maximize-window', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win.isMaximized()) {
    win.unmaximize();
  } else {
    win.maximize();
  }
});

/**
 * IPC Handler: spotify-auth-login
 * 
 * Initiates the Spotify OAuth flow:
 * 1. Starts the local auth server
 * 2. Gets the authorization URL
 * 3. Opens the URL in the user's default browser
 * 4. Returns the auth URL to the renderer
 * 
 * The renderer can then monitor for authentication completion
 */
ipcMain.handle('spotify-auth-login', async () => {
  try {
    console.log('Starting Spotify authentication...');
    
    // Start the local authentication server
    // This returns a promise that resolves when authentication completes
    const authPromise = startAuthServer();
    
    // Get the auth URL (this waits for server to be ready)
    const { getAuthUrl } = require('./utils/authServer');
    const authUrl = await getAuthUrl();
    
    if (!authUrl) {
      throw new Error('Failed to get authorization URL');
    }
    
    console.log('Opening Spotify authorization URL in browser...');
    console.log('Auth URL:', authUrl);
    
    // Open the authorization URL in the user's default browser
    await shell.openExternal(authUrl);
    
    // Wait for the authentication to complete (user authorizes on Spotify)
    // This promise resolves when the /callback route completes
    const authResult = await authPromise;
    
    console.log('Authentication completed:', authResult.success ? 'Success' : 'Failed');
    
    return {
      success: true,
      message: 'Authentication successful'
    };
  } catch (error) {
    console.error('Authentication error:', error);
    const { stopAuthServer } = require('./utils/authServer');
    stopAuthServer(); // Clean up on error
    return {
      success: false,
      error: error.message
    };
  }
});

/**
 * IPC Handler: spotify-auth-status
 * 
 * Returns the current authentication status
 * Used by the frontend to check if user is logged in
 */
ipcMain.handle('spotify-auth-status', async () => {
  return getAuthStatus();
});

/**
 * IPC Handler: spotify-auth-logout
 * 
 * Clears all stored tokens and logs the user out
 */
ipcMain.handle('spotify-auth-logout', async () => {
  clearTokens();
  return { success: true };
});

/**
 * IPC Handler: spotify-get-currently-playing
 * 
 * Gets the currently playing track from Spotify
 * Automatically handles token refresh if needed
 */
ipcMain.handle('spotify-get-currently-playing', async () => {
  try {
    const data = await getCurrentlyPlaying();
    return { success: true, data };
  } catch (error) {
    console.error('Error getting currently playing:', error);
    return {
      success: false,
      error: error.message,
      data: null
    };
  }
});

/**
 * IPC Handler: spotify-get-audio-features
 * 
 * Gets audio features for a specific track
 * @param {string} trackId - Spotify track ID
 */
ipcMain.handle('spotify-get-audio-features', async (event, trackId) => {
  try {
    if (!trackId) {
      throw new Error('Track ID is required');
    }
    const data = await getAudioFeatures(trackId);
    return { success: true, data };
  } catch (error) {
    console.error('Error getting audio features:', error);
    return {
      success: false,
      error: error.message,
      data: null
    };
  }
});

/**
 * IPC Handler: spotify-get-playback-state
 * 
 * Gets the current playback state (device, volume, etc.)
 */
ipcMain.handle('spotify-get-playback-state', async () => {
  try {
    const data = await getPlaybackState();
    return { success: true, data };
  } catch (error) {
    console.error('Error getting playback state:', error);
    return {
      success: false,
      error: error.message,
      data: null
    };
  }
});

/**
 * IPC Handler: spotify-get-valid-token
 * 
 * Gets a valid access token, refreshing if necessary
 * This is a helper for the frontend if it needs direct token access
 */
ipcMain.handle('spotify-get-valid-token', async () => {
  try {
    const token = await getValidAccessToken();
    return { success: true, token };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      token: null
    };
  }
});

// Clean up auth server when app quits
require('electron').app.on('before-quit', () => {
  stopAuthServer();
});

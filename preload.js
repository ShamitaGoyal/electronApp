const { contextBridge, ipcRenderer } = require('electron');

/**
 * Preload Script - Secure API Bridge
 * 
 * This script runs in a privileged context and bridges the gap between
 * the renderer (frontend) and the main process (backend).
 * 
 * It exposes a secure API to the renderer process via contextBridge,
 * which allows the frontend to call Electron IPC handlers without
 * exposing Node.js APIs directly.
 */

contextBridge.exposeInMainWorld('electronAPI', {
  // Window Controls
  closeWindow: () => ipcRenderer.send('close-window'),
  minimizeWindow: () => ipcRenderer.send('minimize-window'),
  maximizeWindow: () => ipcRenderer.send('maximize-window'),

  // Spotify Authentication
  /**
   * Initiates Spotify OAuth login flow
   * Opens Spotify login page in user's browser
   * @returns {Promise<Object>} { success: boolean, message?: string, error?: string }
   */
  spotifyLogin: () => ipcRenderer.invoke('spotify-auth-login'),

  /**
   * Gets the current authentication status
   * @returns {Promise<Object>} { isAuthenticated: boolean, hasRefreshToken: boolean }
   */
  spotifyGetAuthStatus: () => ipcRenderer.invoke('spotify-auth-status'),

  /**
   * Logs out and clears all tokens
   * @returns {Promise<Object>} { success: boolean }
   */
  spotifyLogout: () => ipcRenderer.invoke('spotify-auth-logout'),

  // Spotify API Calls
  /**
   * Gets the currently playing track
   * @returns {Promise<Object>} { success: boolean, data?: Object, error?: string }
   */
  spotifyGetCurrentlyPlaying: () => ipcRenderer.invoke('spotify-get-currently-playing'),

  /**
   * Gets audio features for a track
   * @param {string} trackId - Spotify track ID
   * @returns {Promise<Object>} { success: boolean, data?: Object, error?: string }
   */
  spotifyGetAudioFeatures: (trackId) => ipcRenderer.invoke('spotify-get-audio-features', trackId),

  /**
   * Gets the current playback state
   * @returns {Promise<Object>} { success: boolean, data?: Object, error?: string }
   */
  spotifyGetPlaybackState: () => ipcRenderer.invoke('spotify-get-playback-state'),

  /**
   * Gets a valid access token (helper function)
   * @returns {Promise<Object>} { success: boolean, token?: string, error?: string }
   */
  spotifyGetValidToken: () => ipcRenderer.invoke('spotify-get-valid-token')
});

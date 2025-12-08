const { ipcMain } = require('electron');
const crypto = require('crypto');
const fetch = require('node-fetch');

/**
 * Token Manager
 * 
 * Manages Spotify access and refresh tokens securely in the Electron main process.
 * Tokens are stored in memory (not on disk) for better security.
 * 
 * This module handles:
 * - Storing tokens after authentication
 * - Refreshing expired access tokens automatically
 * - Providing a helper that always returns a valid access token
 */

// In-memory token storage (more secure than localStorage in renderer)
let accessToken = null;
let refreshToken = null;
let tokenExpiryTime = null;

// Spotify API credentials from environment variables
// These are loaded from .env file (see index.js)
const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET;

// Validate that required environment variables are set
if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error('ERROR: Spotify credentials are not set in .env file');
  console.error('Please create a .env file with SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET');
  console.error('See .env.example for reference');
}

/**
 * Stores tokens after successful authentication
 * @param {string} newAccessToken - Access token from Spotify
 * @param {string} newRefreshToken - Refresh token from Spotify
 * @param {number} expiresIn - Token expiry time in seconds (default 3600)
 */
function storeTokens(newAccessToken, newRefreshToken, expiresIn = 3600) {
  accessToken = newAccessToken;
  refreshToken = newRefreshToken;
  
  // Calculate expiry time (subtract 60 seconds as buffer to refresh before actual expiry)
  tokenExpiryTime = Date.now() + (expiresIn - 60) * 1000;
  
  console.log('Tokens stored successfully');
}

/**
 * Checks if the current access token is expired or about to expire
 * @returns {boolean} True if token is expired or missing
 */
function isTokenExpired() {
  if (!accessToken || !tokenExpiryTime) {
    return true;
  }
  
  // Check if token has expired (with 60 second buffer)
  return Date.now() >= tokenExpiryTime;
}

/**
 * Refreshes the access token using the refresh token
 * @returns {Promise<string>} New access token
 */
async function refreshAccessToken() {
  if (!refreshToken) {
    throw new Error('No refresh token available. Please authenticate again.');
  }

  try {
    // Prepare the request body for token refresh
    const params = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken
    });

    // Make the token refresh request
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        // Use Basic Auth with client credentials
        'Authorization': 'Basic ' + Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64')
      },
      body: params
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Token refresh failed: ${response.status} ${errorData.error || response.statusText}`);
    }

    const data = await response.json();
    
    // Update tokens
    accessToken = data.access_token;
    
    // Update expiry time
    const expiresIn = data.expires_in || 3600;
    tokenExpiryTime = Date.now() + (expiresIn - 60) * 1000;
    
    // Update refresh token if a new one is provided (Spotify sometimes issues new refresh tokens)
    if (data.refresh_token) {
      refreshToken = data.refresh_token;
    }
    
    console.log('Access token refreshed successfully');
    return accessToken;
    
  } catch (error) {
    console.error('Error refreshing token:', error);
    // Clear tokens on refresh failure
    accessToken = null;
    refreshToken = null;
    tokenExpiryTime = null;
    throw error;
  }
}

/**
 * Gets a valid access token, refreshing if necessary
 * This is the main function you should use - it always returns a valid token
 * @param {boolean} forceRefresh - Force a token refresh even if not expired
 * @returns {Promise<string>} Valid access token
 */
async function getValidAccessToken(forceRefresh = false) {
  // If forced refresh or token is expired, refresh it
  if (forceRefresh || isTokenExpired()) {
    if (!refreshToken) {
      throw new Error('No refresh token available. Please authenticate again.');
    }
    return await refreshAccessToken();
  }
  
  // Token is still valid, return it
  return accessToken;
}

/**
 * Clears all stored tokens (for logout)
 */
function clearTokens() {
  accessToken = null;
  refreshToken = null;
  tokenExpiryTime = null;
  console.log('Tokens cleared');
}

/**
 * Gets the current authentication status
 * @returns {Object} Status object with isAuthenticated and hasRefreshToken
 */
function getAuthStatus() {
  return {
    isAuthenticated: !!accessToken && !isTokenExpired(),
    hasRefreshToken: !!refreshToken
  };
}

module.exports = {
  storeTokens,
  getValidAccessToken,
  refreshAccessToken,
  clearTokens,
  getAuthStatus,
  isTokenExpired
};


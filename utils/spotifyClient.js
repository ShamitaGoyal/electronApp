const { getValidAccessToken } = require('./tokenManager');
const fetch = require('node-fetch');

/**
 * Spotify API Client Utility
 * 
 * This module provides a clean interface for making authenticated requests to the Spotify Web API.
 * It automatically handles token refresh, so you never need to worry about expired tokens.
 * 
 * All functions return promises that resolve with the API response data.
 */

const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

/**
 * Makes an authenticated request to the Spotify API
 * Automatically refreshes the token if it's expired
 * @param {string} endpoint - API endpoint (e.g., '/me/player/currently-playing')
 * @param {Object} options - Fetch options (method, body, etc.)
 * @returns {Promise<Object>} Response data from Spotify API
 */
async function spotifyRequest(endpoint, options = {}) {
    // Get a valid access token (will refresh if needed)
    const accessToken = await getValidAccessToken();

    if (!accessToken) {
        throw new Error('No access token available. Please authenticate first.');
    }

    // Build the full URL
    const url = endpoint.startsWith('http') ? endpoint : `${SPOTIFY_API_BASE}${endpoint}`;

    // Set up default headers
    const headers = {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...options.headers
    };

    // Make the request
    const response = await fetch(url, {
        ...options,
        headers
    });

    // Handle different response statuses
    if (response.status === 204) {
        // 204 No Content - successful but no body (e.g., no track playing)
        return null;
    }

    if (response.status === 401) {
        // Token expired - try refreshing once more
        const refreshedToken = await getValidAccessToken(true); // Force refresh
        if (!refreshedToken) {
            throw new Error('Authentication failed. Please log in again.');
        }

        // Retry the request with the new token
        headers['Authorization'] = `Bearer ${refreshedToken}`;
        const retryResponse = await fetch(url, {
            ...options,
            headers
        });

        if (!retryResponse.ok) {
            throw new Error(`Spotify API error: ${retryResponse.status} ${retryResponse.statusText}`);
        }

        return retryResponse.json();
    }

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
            `Spotify API error: ${response.status} ${response.statusText}. ${errorData.error?.message || ''}`
        );
    }

    // Parse and return JSON response
    return response.json();
}

/**
 * Gets the currently playing track
 * @returns {Promise<Object|null>} Currently playing track data, or null if nothing is playing
 */
async function getCurrentlyPlaying() {
    try {
        const data = await spotifyRequest('/me/player/currently-playing');
        return data;
    } catch (error) {
        console.error('Error fetching currently playing track:', error);
        throw error;
    }
}

/**
 * Gets the current playback state (includes device info, volume, etc.)
 * @returns {Promise<Object|null>} Playback state data, or null if no active device
 */
async function getPlaybackState() {
    try {
        const data = await spotifyRequest('/me/player');
        return data;
    } catch (error) {
        console.error('Error fetching playback state:', error);
        throw error;
    }
}

/**
 * Gets audio features for a specific track
 * @param {string} trackId - Spotify track ID
 * @returns {Promise<Object>} Audio features data (danceability, energy, tempo, etc.)
 */
async function getAudioFeatures(trackId) {
    if (!trackId) {
        throw new Error('Track ID is required');
    }

    try {
        const data = await spotifyRequest(`/audio-features/${trackId}`);
        return data;
    } catch (error) {
        console.error('Error fetching audio features:', error);
        throw error;
    }
}

/**
 * Gets audio features for multiple tracks
 * @param {string[]} trackIds - Array of Spotify track IDs (max 100)
 * @returns {Promise<Object>} Audio features data for all tracks
 */
async function getAudioFeaturesForTracks(trackIds) {
    if (!trackIds || trackIds.length === 0) {
        throw new Error('Track IDs array is required');
    }

    if (trackIds.length > 100) {
        throw new Error('Maximum 100 track IDs allowed');
    }

    try {
        const ids = trackIds.join(',');
        const data = await spotifyRequest(`/audio-features?ids=${ids}`);
        return data;
    } catch (error) {
        console.error('Error fetching audio features for tracks:', error);
        throw error;
    }
}

/**
 * Gets detailed information about a track
 * @param {string} trackId - Spotify track ID
 * @returns {Promise<Object>} Track details (name, artists, album, etc.)
 */
async function getTrack(trackId) {
    if (!trackId) {
        throw new Error('Track ID is required');
    }

    try {
        const data = await spotifyRequest(`/tracks/${trackId}`);
        return data;
    } catch (error) {
        console.error('Error fetching track:', error);
        throw error;
    }
}

module.exports = {
    spotifyRequest,
    getCurrentlyPlaying,
    getPlaybackState,
    getAudioFeatures,
    getAudioFeaturesForTracks,
    getTrack
};


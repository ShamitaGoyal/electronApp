/**
 * Spotify Player Data Manager
 * 
 * This module manages fetching and processing Spotify player data including:
 * - Currently playing track information
 * - Audio features (BPM/tempo)
 * - Album artwork color extraction
 * 
 * It acts like a React hook but is implemented as a vanilla JS module for Electron.
 * Polls Spotify every 3 seconds and returns structured data for the UI.
 */

const { extractColors } = require('./colorExtractor');

/**
 * Main function to fetch and process all Spotify player data
 * This is the equivalent of a React hook - it manages state and returns data
 * 
 * @returns {Promise<Object>} Structured player data object
 */
async function fetchPlayerData() {
  try {
    // Step 1: Fetch currently playing track from Spotify
    // This gets the basic track info: name, artist, album, album art URL
    const trackResult = await window.electronAPI.spotifyGetCurrentlyPlaying();
    
    // Check if we have valid track data
    if (!trackResult.success || !trackResult.data || !trackResult.data.item) {
      // No track currently playing
      return {
        track: null,
        artist: null,
        albumArt: null,
        bpm: null,
        colors: null,
        isPlaying: false
      };
    }
    
    const track = trackResult.data.item;
    const isPlaying = trackResult.data.is_playing || false;
    
    // Extract basic track information
    const trackName = track.name || 'Unknown Track';
    const artistName = track.artists && track.artists.length > 0
      ? track.artists.map(a => a.name).join(', ')
      : 'Unknown Artist';
    
    // Get album artwork URL (prefer medium/large size for better color extraction)
    const albumArtUrl = track.album && track.album.images && track.album.images.length > 0
      ? (track.album.images.find(img => img.height >= 300)?.url || track.album.images[0]?.url)
      : null;
    
    // Step 2: Fetch audio features to get BPM (tempo)
    // The tempo field in audio features gives us the BPM
    let bpm = null;
    let audioFeatures = null;
    
    if (track.id) {
      try {
        const featuresResult = await window.electronAPI.spotifyGetAudioFeatures(track.id);
        if (featuresResult.success && featuresResult.data) {
          audioFeatures = featuresResult.data;
          // Tempo is in BPM (beats per minute)
          bpm = audioFeatures.tempo || null;
        }
      } catch (error) {
        console.warn('Could not fetch audio features:', error);
        // Continue without BPM - we'll use default rotation speed
      }
    }
    
    // Step 3: Extract colors from album artwork
    // This creates a dynamic color palette based on the album art
    let colors = null;
    if (albumArtUrl) {
      try {
        // Extract dominant colors from the album artwork
        // This runs in the renderer process, so we can use the browser's canvas API
        colors = await extractColors(albumArtUrl, 3);
      } catch (error) {
        console.warn('Could not extract colors from album art:', error);
        // Continue without colors - we'll use default styling
      }
    }
    
    // Step 4: Return structured data object
    // This matches the structure expected by the UI components
    return {
      track: trackName,
      artist: artistName,
      albumArt: albumArtUrl,
      bpm: bpm,
      colors: colors,
      isPlaying: isPlaying,
      // Additional data that might be useful
      trackId: track.id,
      albumName: track.album?.name || null,
      audioFeatures: audioFeatures
    };
    
  } catch (error) {
    console.error('Error fetching player data:', error);
    // Return empty state on error
    return {
      track: null,
      artist: null,
      albumArt: null,
      bpm: null,
      colors: null,
      isPlaying: false,
      error: error.message
    };
  }
}

/**
 * Sets up polling for player data
 * Polls Spotify every 3 seconds and calls the callback with updated data
 * 
 * @param {Function} callback - Function to call with player data on each poll
 * @param {number} intervalMs - Polling interval in milliseconds (default: 3000)
 * @returns {Function} Cleanup function to stop polling
 */
function startPolling(callback, intervalMs = 3000) {
  let pollingInterval = null;
  let isPolling = false;
  
  // Initial fetch
  fetchPlayerData().then(callback).catch(error => {
    console.error('Error in initial player data fetch:', error);
    callback({
      track: null,
      artist: null,
      albumArt: null,
      bpm: null,
      colors: null,
      isPlaying: false,
      error: error.message
    });
  });
  
  // Set up interval polling
  pollingInterval = setInterval(async () => {
    // Prevent overlapping requests
    if (isPolling) {
      console.log('Skipping poll - previous request still in progress');
      return;
    }
    
    isPolling = true;
    try {
      const data = await fetchPlayerData();
      callback(data);
    } catch (error) {
      console.error('Error in polling:', error);
      callback({
        track: null,
        artist: null,
        albumArt: null,
        bpm: null,
        colors: null,
        isPlaying: false,
        error: error.message
      });
    } finally {
      isPolling = false;
    }
  }, intervalMs);
  
  // Return cleanup function
  return () => {
    if (pollingInterval) {
      clearInterval(pollingInterval);
      pollingInterval = null;
    }
  };
}

module.exports = {
  fetchPlayerData,
  startPolling
};


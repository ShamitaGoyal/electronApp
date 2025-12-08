// Import color extractor (runs in renderer/browser context)
// This will be loaded as a script tag in HTML since it uses browser APIs

// Window controls (moved to bottom-left player controls)
document.getElementById('minimize').addEventListener('click', () => {
  window.electronAPI.minimizeWindow();
});

document.getElementById('close').addEventListener('click', () => {
  window.electronAPI.closeWindow();
});

// DOM Elements
const vinyl = document.getElementById('vinyl');
const albumCover = document.getElementById('albumCover');
const songName = document.getElementById('songName');
const artistName = document.getElementById('artistName');
const musicPlayer = document.getElementById('musicPlayer');
const closeBtn = document.getElementById('close');
const minimizeBtn = document.getElementById('minimize');
const decorativeBtn1 = document.getElementById('decorative1');
const decorativeBtn2 = document.getElementById('decorative2');
const tonearmBar = document.querySelector('.tonearm-bar');
const tonearmHead = document.querySelector('.tonearm-head');

// Polling cleanup function
let stopPolling = null;

// Current player data state
let currentPlayerData = {
  track: null,
  artist: null,
  albumArt: null,
  colors: null,
  isPlaying: false
};

/**
 * Fetches and processes all Spotify player data
 * This is the main data fetching function that:
 * 1. Gets currently playing track
 * 2. Fetches audio features (BPM)
 * 3. Extracts colors from album art
 * 
 * @returns {Promise<Object>} Structured player data
 */
async function fetchPlayerData() {
  try {
    // Step 1: Fetch currently playing track from Spotify
    const trackResult = await window.electronAPI.spotifyGetCurrentlyPlaying();

    // Check if we have valid track data
    if (!trackResult.success || !trackResult.data || !trackResult.data.item) {
      return {
        track: null,
        artist: null,
        albumArt: null,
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

    // Step 2: Extract colors from album artwork
    // This creates a dynamic color palette based on the album art
    let colors = null;
    if (albumArtUrl && window.colorExtractor) {
      try {
        // Extract dominant colors from the album artwork
        colors = await window.colorExtractor.extractColors(albumArtUrl, 3);
      } catch (error) {
        console.warn('Could not extract colors from album art:', error);
      }
    }

    // Return structured data object
    return {
      track: trackName,
      artist: artistName,
      albumArt: albumArtUrl,
      colors: colors,
      isPlaying: isPlaying,
      trackId: track.id
    };

  } catch (error) {
    console.error('Error fetching player data:', error);
    return {
      track: null,
      artist: null,
      albumArt: null,
      colors: null,
      isPlaying: false,
      error: error.message
    };
  }
}

/**
 * Updates the UI with player data
 * This function:
 * 1. Updates text content (song name, artist)
 * 2. Updates album artwork
 * 3. Applies extracted colors to the UI
 * 
 * @param {Object} data - Player data object from fetchPlayerData
 */
function updateUI(data) {
  // Update song name
  if (data.track) {
    songName.textContent = data.track;
  } else {
    songName.textContent = 'No song playing';
  }

  // Update artist name
  if (data.artist) {
    artistName.textContent = data.artist;
  } else {
    artistName.textContent = '—';
  }

  // Update album cover
  if (data.albumArt) {
    albumCover.src = data.albumArt;
    albumCover.alt = data.track || 'Album Cover';
  } else {
    albumCover.src = 'https://via.placeholder.com/200';
    albumCover.alt = 'No album cover';
  }

  // Set default vinyl rotation speed (10 seconds per rotation)
  vinyl.style.animationDuration = '10s';

  // Apply extracted colors to the UI
  if (data.colors && data.colors.dominant) {
    const dominantColor = data.colors.dominant.hex;
    const palette = data.colors.palette;

    // Convert hex to RGB for opacity control
    const hexToRgb = (hex) => {
      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
      } : null;
    };

    // Apply colors to body background
    // Use the dominant color as the base, with palette colors for gradient
    if (palette.length >= 2) {
      const color1 = palette[0].hex;
      const color2 = palette[1].hex || palette[0].hex;
      const color3 = palette[2]?.hex || palette[0].hex;

      // Create a gradient using the extracted colors with the texture overlay
      // Use higher opacity (30-40%) to make colors more visible
      const rgb1 = hexToRgb(color1);
      const rgb2 = hexToRgb(color2);
      const rgb3 = hexToRgb(color3);

      if (rgb1 && rgb2 && rgb3) {
        // Multi-color gradient with texture overlay
        document.body.style.background = `
          radial-gradient(circle at 1px 1px, rgba(0, 0, 0, 0.05) 1px, transparent 0),
          linear-gradient(135deg, 
            rgba(${rgb1.r}, ${rgb1.g}, ${rgb1.b}, 0.35) 0%, 
            rgba(${rgb2.r}, ${rgb2.g}, ${rgb2.b}, 0.25) 50%,
            rgba(${rgb3.r}, ${rgb3.g}, ${rgb3.b}, 0.30) 100%
          ),
          #d4d4d4
        `;
        document.body.style.backgroundSize = '20px 20px, 100% 100%, 100% 100%';
      } else {
        // Fallback to simpler gradient
        document.body.style.background = `
          radial-gradient(circle at 1px 1px, rgba(0, 0, 0, 0.05) 1px, transparent 0),
          linear-gradient(135deg, ${color1}35 0%, ${color2}25 100%),
          #d4d4d4
        `;
        document.body.style.backgroundSize = '20px 20px, 100% 100%, 100% 100%';
      }
    } else if (dominantColor) {
      // Single color fallback
      const rgb = hexToRgb(dominantColor);
      if (rgb) {
        document.body.style.background = `
          radial-gradient(circle at 1px 1px, rgba(0, 0, 0, 0.05) 1px, transparent 0),
          rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.30),
          #d4d4d4
        `;
        document.body.style.backgroundSize = '20px 20px, 100% 100%, 100% 100%';
      }
    }

    // Apply glow effect to vinyl using dominant color
    if (dominantColor) {
      vinyl.style.boxShadow = `
        inset 0 0 30px rgba(0, 0, 0, 0.5),
        0 0 20px rgba(0, 0, 0, 0.3),
        0 0 40px ${dominantColor}40
      `;
    }

    // Apply colors to control buttons
    // Use the second color from palette for buttons (or dominant if only one)
    const buttonColor = palette.length >= 2 ? palette[1].hex : dominantColor;
    const buttonRgb = hexToRgb(buttonColor);

    if (buttonRgb && closeBtn && minimizeBtn) {
      // Large button (close) - use darker shade of the color
      closeBtn.style.background = `rgba(${buttonRgb.r}, ${buttonRgb.g}, ${buttonRgb.b}, 0.8)`;
      closeBtn.style.border = '2px solid #000'; // Guarantee black 2px border
      closeBtn.style.color = '#ffffff';

      // Small button (minimize) - use lighter shade
      minimizeBtn.style.background = `rgba(${buttonRgb.r}, ${buttonRgb.g}, ${buttonRgb.b}, 0.6)`;
      minimizeBtn.style.border = '2px solid #000'; // Guarantee black 2px border
      minimizeBtn.style.color = '#000000';

      // Update hover states with CSS variables
      const hoverRgb = {
        r: Math.max(0, buttonRgb.r - 30),
        g: Math.max(0, buttonRgb.g - 30),
        b: Math.max(0, buttonRgb.b - 30)
      };
      closeBtn.style.setProperty('--hover-bg', `rgba(${hoverRgb.r}, ${hoverRgb.g}, ${hoverRgb.b}, 0.9)`);

      const lightHoverRgb = {
        r: Math.min(255, buttonRgb.r + 40),
        g: Math.min(255, buttonRgb.g + 40),
        b: Math.min(255, buttonRgb.b + 40)
      };
      minimizeBtn.style.setProperty('--hover-bg', `rgba(${lightHoverRgb.r}, ${lightHoverRgb.g}, ${lightHoverRgb.b}, 0.7)`);
    }

    // Decorative buttons (top left) - always use #2a2a2a
    if (decorativeBtn1 && decorativeBtn2) {
      decorativeBtn1.style.background = '#2a2a2a';
      decorativeBtn1.style.border = '2px solid #000';
      decorativeBtn1.style.color = '#d4d4d4';

      decorativeBtn2.style.background = '#2a2a2a';
      decorativeBtn2.style.border = '2px solid #000';
      decorativeBtn2.style.color = '#d4d4d4';
    }

    // Apply colors to tonearm
    // Use the dominant color for tonearm
    const tonearmRgb = hexToRgb(dominantColor);
    if (tonearmRgb && tonearmBar && tonearmHead) {
      // Tonearm bar - use the color with some transparency
      tonearmBar.style.background = `rgba(${tonearmRgb.r}, ${tonearmRgb.g}, ${tonearmRgb.b}, 0.9)`;
      tonearmBar.style.borderColor = dominantColor;

      // Tonearm head - use darker shade
      const headRgb = {
        r: Math.max(0, tonearmRgb.r - 40),
        g: Math.max(0, tonearmRgb.g - 40),
        b: Math.max(0, tonearmRgb.b - 40)
      };
      tonearmHead.style.background = `rgba(${headRgb.r}, ${headRgb.g}, ${headRgb.b}, 0.95)`;
      tonearmHead.style.borderColor = dominantColor;
    }

    console.log('Applied colors to background, buttons, and tonearm:', {
      dominant: dominantColor,
      palette: palette.map(c => c.hex)
    });
  } else {
    // Reset to default styling
    document.body.style.background = `
      radial-gradient(circle at 1px 1px, rgba(0, 0, 0, 0.05) 1px, transparent 0),
      #d4d4d4
    `;
    document.body.style.backgroundSize = '20px 20px, 100% 100%';
    vinyl.style.boxShadow = `
      inset 0 0 30px rgba(0, 0, 0, 0.5),
      0 0 20px rgba(0, 0, 0, 0.3)
    `;

    // Reset control buttons to default
    if (closeBtn && minimizeBtn) {
      closeBtn.style.background = '#2a2a2a';
      closeBtn.style.border = '2px solid #000'; // Guarantee black 2px border
      closeBtn.style.color = '#d4d4d4';
      closeBtn.style.removeProperty('--hover-bg');

      minimizeBtn.style.background = '#d4d4d4';
      minimizeBtn.style.border = '2px solid #000'; // Guarantee black 2px border
      minimizeBtn.style.color = '#2a2a2a';
      minimizeBtn.style.removeProperty('--hover-bg');
    }

    // Reset decorative buttons to default (#2a2a2a)
    if (decorativeBtn1 && decorativeBtn2) {
      decorativeBtn1.style.background = '#2a2a2a';
      decorativeBtn1.style.border = '2px solid #000';
      decorativeBtn1.style.color = '#d4d4d4';

      decorativeBtn2.style.background = '#2a2a2a';
      decorativeBtn2.style.border = '2px solid #000';
      decorativeBtn2.style.color = '#d4d4d4';
    }

    // Reset tonearm to default
    if (tonearmBar && tonearmHead) {
      tonearmBar.style.background = '#2a2a2a';
      tonearmBar.style.borderColor = '#000';

      tonearmHead.style.background = '#1a1a1a';
      tonearmHead.style.borderColor = '#000';
    }
  }

  // Ensure vinyl is rotating
  if (data.isPlaying && !vinyl.classList.contains('playing')) {
    vinyl.classList.add('playing');
  } else if (!data.isPlaying) {
    vinyl.classList.remove('playing');
  }

  // Store current data for reference
  currentPlayerData = data;
}

/**
 * Starts polling for player data every 3 seconds
 * This continuously updates the UI with the latest track information
 */
function startPlayerPolling() {
  // Clear any existing polling
  if (stopPolling) {
    stopPolling();
  }

  // Initial fetch
  fetchPlayerData().then(updateUI).catch(error => {
    console.error('Error in initial player data fetch:', error);
    updateUI({
      track: null,
      artist: null,
      albumArt: null,
      colors: null,
      isPlaying: false
    });
  });

  // Set up interval polling (every 3 seconds)
  const intervalId = setInterval(async () => {
    try {
      const data = await fetchPlayerData();
      updateUI(data);
    } catch (error) {
      console.error('Error in polling:', error);
    }
  }, 3000); // Poll every 3 seconds

  // Return cleanup function
  stopPolling = () => {
    clearInterval(intervalId);
    stopPolling = null;
  };

  console.log('Started polling for player data (every 3 seconds)');
}

/**
 * Initializes the app
 * Checks authentication status and starts polling if authenticated
 */
async function init() {
  try {
    // Check if user is already authenticated
    const authStatus = await window.electronAPI.spotifyGetAuthStatus();

    if (authStatus.isAuthenticated) {
      console.log('User is authenticated, starting player data polling...');
      // Start polling for player data
      startPlayerPolling();
    } else {
      console.log('User not authenticated');
      // Show placeholder/default state
      updateUI({
        track: 'No song playing',
        artist: '—',
        albumArt: 'https://via.placeholder.com/200',
        colors: null,
        isPlaying: false
      });

      // Auto-login
      await login();
    }
  } catch (error) {
    console.error('Initialization error:', error);
    updateUI({
      track: 'Error',
      artist: 'Please try again',
      albumArt: 'https://via.placeholder.com/200',
      colors: null,
      isPlaying: false
    });
  }
}

/**
 * Initiates Spotify OAuth login
 */
async function login() {
  try {
    console.log('Initiating Spotify login...');
    const result = await window.electronAPI.spotifyLogin();

    if (result.success) {
      console.log('Login successful!');
      // Start polling
      startPlayerPolling();
    } else {
      console.error('Login failed:', result.error);
      updateUI({
        track: 'Login failed',
        artist: result.error || 'Please try again',
        albumArt: 'https://via.placeholder.com/200',
        colors: null,
        isPlaying: false
      });
    }
  } catch (error) {
    console.error('Login error:', error);
  }
}

// Wait for color extractor to load, then initialize
// The color extractor script is loaded before this one
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  // DOM already loaded
  init();
}

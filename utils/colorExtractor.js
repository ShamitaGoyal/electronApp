/**
 * Color Extraction Utility (Renderer Process)
 * 
 * Extracts dominant colors from album artwork images.
 * This runs in the browser/renderer process where we have access to canvas API.
 * 
 * The extracted colors are used to create dynamic UI themes that match the album artwork.
 */

/**
 * Extracts dominant colors from an image
 * @param {string} imageUrl - URL of the image to analyze
 * @param {number} colorCount - Number of colors to extract (default: 3)
 * @returns {Promise<Object>} Object containing dominant colors in various formats
 */
async function extractColors(imageUrl, colorCount = 3) {
    return new Promise((resolve, reject) => {
        // Create an image element to load the image
        const img = new Image();

        // Set crossOrigin to allow loading images from external sources (Spotify CDN)
        img.crossOrigin = 'anonymous';

        // Handle image load success
        img.onload = () => {
            try {
                // Create a canvas to analyze the image pixels
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');

                // Set canvas dimensions to match image
                canvas.width = img.width;
                canvas.height = img.height;

                // Draw the image onto the canvas
                ctx.drawImage(img, 0, 0);

                // Get image data (pixel array: RGBA values)
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const pixels = imageData.data;

                // Extract colors using sampling algorithm
                const colors = extractDominantColors(pixels, colorCount);

                // Format the results
                const result = {
                    // Primary dominant color (most common)
                    dominant: colors[0],
                    // Secondary colors (2nd and 3rd most common)
                    palette: colors.slice(0, colorCount),
                    // All extracted colors
                    all: colors
                };

                resolve(result);
            } catch (error) {
                console.error('Error extracting colors:', error);
                // Return default colors on error
                resolve(getDefaultColors());
            }
        };

        // Handle image load errors
        img.onerror = (error) => {
            console.error('Error loading image for color extraction:', error);
            // Return default colors on error
            resolve(getDefaultColors());
        };

        // Start loading the image
        img.src = imageUrl;
    });
}

/**
 * Extracts dominant colors from pixel data
 * Uses a simple but effective algorithm:
 * 1. Samples pixels (every Nth pixel for performance)
 * 2. Quantizes colors into buckets
 * 3. Finds the most frequent colors
 * 
 * @param {Uint8ClampedArray} pixels - Image pixel data (RGBA array)
 * @param {number} colorCount - Number of colors to extract
 * @returns {Array<Object>} Array of color objects with hex, rgb, and hsl values
 */
function extractDominantColors(pixels, colorCount) {
    // Sample every 10th pixel for performance (adjust based on image size)
    const sampleRate = 10;
    const colorBuckets = new Map();

    // Sample pixels and group similar colors
    for (let i = 0; i < pixels.length; i += 4 * sampleRate) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        // Skip transparent/very dark pixels
        const alpha = pixels[i + 3];
        if (alpha < 128) continue;

        // Quantize colors to reduce similar shades (group into buckets of 16)
        const quantizedR = Math.floor(r / 16) * 16;
        const quantizedG = Math.floor(g / 16) * 16;
        const quantizedB = Math.floor(b / 16) * 16;

        const key = `${quantizedR},${quantizedG},${quantizedB}`;

        // Count occurrences of each quantized color
        if (colorBuckets.has(key)) {
            colorBuckets.set(key, colorBuckets.get(key) + 1);
        } else {
            colorBuckets.set(key, 1);
        }
    }

    // Sort colors by frequency (most common first)
    const sortedColors = Array.from(colorBuckets.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, colorCount * 2) // Get more candidates, then filter
        .map(([key, count]) => {
            const [r, g, b] = key.split(',').map(Number);
            return {
                rgb: { r, g, b },
                hex: rgbToHex(r, g, b),
                hsl: rgbToHsl(r, g, b),
                count: count
            };
        });

    // Filter out very similar colors and return top N
    const uniqueColors = filterSimilarColors(sortedColors, colorCount);

    return uniqueColors;
}

/**
 * Filters out similar colors to get a diverse palette
 * @param {Array<Object>} colors - Array of color objects
 * @param {number} maxColors - Maximum number of colors to return
 * @returns {Array<Object>} Filtered array of unique colors
 */
function filterSimilarColors(colors, maxColors) {
    const result = [];

    for (const color of colors) {
        // Check if this color is too similar to any color already in result
        const isSimilar = result.some(existingColor => {
            const distance = colorDistance(color.rgb, existingColor.rgb);
            return distance < 30; // Threshold for "similar" colors
        });

        if (!isSimilar) {
            result.push(color);
            if (result.length >= maxColors) break;
        }
    }

    return result;
}

/**
 * Calculates the distance between two RGB colors
 * Used to determine if colors are similar
 * @param {Object} rgb1 - First color {r, g, b}
 * @param {Object} rgb2 - Second color {r, g, b}
 * @returns {number} Distance value (lower = more similar)
 */
function colorDistance(rgb1, rgb2) {
    const dr = rgb1.r - rgb2.r;
    const dg = rgb1.g - rgb2.g;
    const db = rgb1.b - rgb2.b;
    return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Converts RGB to hexadecimal color string
 * @param {number} r - Red component (0-255)
 * @param {number} g - Green component (0-255)
 * @param {number} b - Blue component (0-255)
 * @returns {string} Hex color string (e.g., "#FF5733")
 */
function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => {
        const hex = x.toString(16);
        return hex.length === 1 ? '0' + hex : hex;
    }).join('');
}

/**
 * Converts RGB to HSL (Hue, Saturation, Lightness)
 * Useful for creating color variations and themes
 * @param {number} r - Red component (0-255)
 * @param {number} g - Green component (0-255)
 * @param {number} b - Blue component (0-255)
 * @returns {Object} HSL color {h, s, l} where h is 0-360, s and l are 0-100
 */
function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;

    if (max === min) {
        h = s = 0; // achromatic
    } else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

        switch (max) {
            case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
            case g: h = ((b - r) / d + 2) / 6; break;
            case b: h = ((r - g) / d + 4) / 6; break;
        }
    }

    return {
        h: Math.round(h * 360),
        s: Math.round(s * 100),
        l: Math.round(l * 100)
    };
}

/**
 * Returns default colors when extraction fails
 * @returns {Object} Default color palette
 */
function getDefaultColors() {
    return {
        dominant: {
            rgb: { r: 42, g: 42, b: 42 },
            hex: '#2a2a2a',
            hsl: { h: 0, s: 0, l: 16 }
        },
        palette: [
            {
                rgb: { r: 42, g: 42, b: 42 },
                hex: '#2a2a2a',
                hsl: { h: 0, s: 0, l: 16 }
            }
        ],
        all: [
            {
                rgb: { r: 42, g: 42, b: 42 },
                hex: '#2a2a2a',
                hsl: { h: 0, s: 0, l: 16 }
            }
        ]
    };
}

// Export for use in renderer (browser context)
// This makes the extractColors function available globally
if (typeof window !== 'undefined') {
    window.colorExtractor = { extractColors };
}

// Also support Node.js module exports (for potential server-side use)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { extractColors };
}

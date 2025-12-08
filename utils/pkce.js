const crypto = require('crypto');

/**
 * PKCE (Proof Key for Code Exchange) Utility
 * 
 * Implementation based on Spotify's official PKCE documentation.
 * PKCE is a security extension for OAuth 2.0 that prevents authorization code interception attacks.
 * 
 * Flow:
 * 1. Generate a high-entropy random code verifier (43-128 characters)
 * 2. Hash the verifier with SHA256 to create the code challenge
 * 3. Send the challenge to Spotify during authorization
 * 4. Send the verifier when exchanging the code for tokens
 * 
 * This ensures that even if someone intercepts the authorization code, they can't exchange it
 * for tokens without the original verifier.
 */

/**
 * Generates a cryptographically secure random string for the code verifier
 * Based on Spotify's recommended implementation
 * @param {number} length - Length of the verifier (43-128 characters, default 64)
 * @returns {string} Random string containing A-Z, a-z, 0-9
 */
function generateCodeVerifier(length = 64) {
  // PKCE spec: verifier must be 43-128 characters
  // Spotify recommends 64 characters for good security/performance balance
  if (length < 43 || length > 128) {
    throw new Error('Code verifier length must be between 43 and 128 characters');
  }

  // Character set: A-Z, a-z, 0-9 (as per Spotify documentation)
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  
  // Generate cryptographically secure random bytes
  const randomBytes = crypto.randomBytes(length);
  
  // Map each byte to a character from the possible set
  let result = '';
  for (let i = 0; i < length; i++) {
    result += possible[randomBytes[i] % possible.length];
  }
  
  return result;
}

/**
 * Generates the code challenge from a code verifier using SHA256
 * Based on Spotify's recommended implementation
 * @param {string} verifier - The code verifier
 * @returns {Promise<string>} Base64URL-encoded SHA256 hash of the verifier
 */
async function generateCodeChallenge(verifier) {
  // Hash the verifier using SHA256
  const hash = crypto.createHash('sha256').update(verifier).digest();
  
  // Convert to base64 and make it URL-safe (base64URL encoding)
  // This matches Spotify's base64encode function: replace + with -, / with _, and remove =
  return hash
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

/**
 * Synchronous version of generateCodeChallenge (for compatibility)
 * @param {string} verifier - The code verifier
 * @returns {string} Base64URL-encoded SHA256 hash of the verifier
 */
function generateCodeChallengeSync(verifier) {
  // Hash the verifier using SHA256
  const hash = crypto.createHash('sha256').update(verifier).digest();
  
  // Convert to base64 and make it URL-safe (base64URL encoding)
  return hash
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

/**
 * Generates both verifier and challenge for PKCE flow
 * @returns {Object} Object containing verifier and challenge
 */
function generatePKCEPair() {
  // Generate 64-character code verifier (Spotify's recommended length)
  const codeVerifier = generateCodeVerifier(64);
  
  // Generate code challenge synchronously (we're in Node.js, so async not needed)
  const codeChallenge = generateCodeChallengeSync(codeVerifier);
  
  return {
    codeVerifier,
    codeChallenge
  };
}

module.exports = {
  generateCodeVerifier,
  generateCodeChallenge,
  generateCodeChallengeSync,
  generatePKCEPair
};

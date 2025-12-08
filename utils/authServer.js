const express = require('express');
const { generatePKCEPair } = require('./pkce');
const { storeTokens } = require('./tokenManager');
const fetch = require('node-fetch');

/**
 * Spotify OAuth Authentication Server
 * 
 * This Express server handles the OAuth callback from Spotify.
 * It runs locally on port 8888 and receives the authorization code after user login.
 * 
 * Flow:
 * 1. User clicks "Login with Spotify"
 * 2. App generates PKCE verifier/challenge and opens Spotify login page
 * 3. User authorizes on Spotify
 * 4. Spotify redirects to http://127.0.0.1:8888/callback?code=...
 * 5. This server receives the code, exchanges it for tokens
 * 6. Tokens are stored securely in the main process
 * 7. Server sends success response and closes
 */

// Spotify API credentials from environment variables
// These are loaded from .env file (see index.js)
const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const REDIRECT_URI = process.env.SPOTIFY_REDIRECT_URI || 'http://127.0.0.1:8888/callback';
const SCOPES = 'user-read-currently-playing user-read-playback-state';

// Validate that required environment variables are set
if (!CLIENT_ID) {
  console.error('ERROR: SPOTIFY_CLIENT_ID is not set in .env file');
  console.error('Please create a .env file with your Spotify credentials');
  console.error('See .env.example for reference');
}

let authServer = null;
let codeVerifier = null;
let authUrl = null;
let serverReadyPromise = null;
let authCompletePromise = null;
let resolveAuth = null;
let rejectAuth = null;

/**
 * Starts the local authentication server
 * @returns {Promise<Object>} Promise that resolves when authentication completes
 */
function startAuthServer() {
  // Always stop any existing server first to ensure clean state
  if (authServer) {
    stopAuthServer();
  }

  // Reset all state
  codeVerifier = null;
  authUrl = null;
  serverReadyPromise = null;
  authCompletePromise = null;
  resolveAuth = null;
  rejectAuth = null;

  // Create promise for authentication completion
  authCompletePromise = new Promise((resolve, reject) => {
    resolveAuth = resolve;
    rejectAuth = reject;
  });

  // Create promise for server ready
  serverReadyPromise = new Promise((resolve, reject) => {
    // Create Express app
    const app = express();

    // CORS headers for local development (must be before routes)
    app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
      next();
    });

    // Generate PKCE pair for this authentication session
    // IMPORTANT: Store the verifier in module scope so it persists for the callback
    // Using Spotify's recommended 64-character verifier length
    const pkcePair = generatePKCEPair();
    codeVerifier = pkcePair.codeVerifier;

    // Verify PKCE pair is valid (sanity check)
    const { generateCodeChallengeSync } = require('./pkce');
    const verifyChallenge = generateCodeChallengeSync(codeVerifier);
    if (verifyChallenge !== pkcePair.codeChallenge) {
      throw new Error('PKCE challenge verification failed - this should never happen!');
    }

    // PKCE pair generated successfully (64-char verifier as per Spotify recommendation)

    // Build the authorization URL with PKCE challenge
    authUrl = new URL('https://accounts.spotify.com/authorize');
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('client_id', CLIENT_ID);
    authUrl.searchParams.set('scope', SCOPES);
    authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
    authUrl.searchParams.set('code_challenge_method', 'S256'); // SHA256
    authUrl.searchParams.set('code_challenge', pkcePair.codeChallenge);

    console.log('Authorization URL generated with PKCE challenge');

    /**
     * Route: /auth/login
     * Returns the Spotify authorization URL and PKCE challenge
     * The frontend will use this to redirect the user to Spotify
     */
    app.get('/auth/login', (req, res) => {
      // Return the authorization URL
      res.json({
        authUrl: authUrl.toString(),
        codeChallenge: pkcePair.codeChallenge
      });
    });

    /**
     * Route: /auth/callback
     * This is where Spotify redirects after user authorization
     * We exchange the authorization code for access and refresh tokens
     */
    app.get('/callback', async (req, res) => {
      const { code, error } = req.query;

      // Handle authorization errors
      if (error) {
        const errorMessage = `Spotify authorization error: ${error}`;
        console.error(errorMessage);
        res.send(`
          <html>
            <body style="font-family: sans-serif; text-align: center; padding: 50px;">
              <h1>❌ Authentication Failed</h1>
              <p>Error: ${error}</p>
              <p>You can close this window.</p>
            </body>
          </html>
        `);
        rejectAuth(new Error(errorMessage));
        stopAuthServer();
        return;
      }

      // Missing authorization code
      if (!code) {
        const errorMessage = 'No authorization code received';
        console.error(errorMessage);
        res.send(`
          <html>
            <body style="font-family: sans-serif; text-align: center; padding: 50px;">
              <h1>❌ Authentication Failed</h1>
              <p>No authorization code received.</p>
              <p>You can close this window.</p>
            </body>
          </html>
        `);
        rejectAuth(new Error(errorMessage));
        stopAuthServer();
        return;
      }

      try {
        console.log('Exchanging authorization code for tokens...');

        // Verify we have the code verifier
        if (!codeVerifier) {
          throw new Error('Code verifier is missing. This should not happen.');
        }

        // Exchange authorization code for tokens
        // This is where we use the code verifier (PKCE)
        // Following Spotify's recommended implementation
        const tokenParams = new URLSearchParams();
        tokenParams.append('grant_type', 'authorization_code');
        tokenParams.append('code', code);
        tokenParams.append('redirect_uri', REDIRECT_URI);
        tokenParams.append('client_id', CLIENT_ID);
        tokenParams.append('code_verifier', codeVerifier); // PKCE: send the verifier to prove we have it

        const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: tokenParams.toString()
        });

        if (!tokenResponse.ok) {
          const errorText = await tokenResponse.text();
          let errorData;
          try {
            errorData = JSON.parse(errorText);
          } catch (e) {
            errorData = { error: errorText };
          }
          const errorMessage = `Token exchange failed: ${tokenResponse.status} ${errorData.error || errorData.error_description || tokenResponse.statusText}`;
          console.error(errorMessage, errorData);
          throw new Error(errorMessage);
        }

        const tokenData = await tokenResponse.json();

        if (!tokenData.access_token) {
          throw new Error('No access token received from Spotify');
        }

        console.log('Token exchange successful, storing tokens...');

        // Store tokens securely in the main process
        storeTokens(
          tokenData.access_token,
          tokenData.refresh_token,
          tokenData.expires_in
        );

        // Send success response to user
        res.send(`
          <html>
            <body style="font-family: sans-serif; text-align: center; padding: 50px;">
              <h1>✅ Authentication Successful!</h1>
              <p>You can close this window and return to the app.</p>
            </body>
          </html>
        `);

        // Resolve the authentication promise
        resolveAuth({
          success: true,
          accessToken: tokenData.access_token,
          expiresIn: tokenData.expires_in
        });

        // Stop the server after successful authentication
        setTimeout(() => {
          stopAuthServer();
        }, 2000); // Give user time to see the success message

      } catch (error) {
        console.error('Token exchange error:', error);
        const errorMessage = error.message || 'Unknown error occurred';
        res.send(`
          <html>
            <body style="font-family: sans-serif; text-align: center; padding: 50px;">
              <h1>❌ Authentication Failed</h1>
              <p>Error: ${errorMessage}</p>
              <p>You can close this window.</p>
            </body>
          </html>
        `);
        rejectAuth(error);
        stopAuthServer();
      }
    });

    // Start the server on port 8888
    const PORT = 8888;
    authServer = app.listen(PORT, '127.0.0.1', () => {
      console.log(`✅ Auth server started on http://127.0.0.1:${PORT}`);
      // Resolve server ready promise
      resolve();
    });

    // Handle server errors
    authServer.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        const errorMessage = `Port ${PORT} is already in use. Please close the application using it.`;
        console.error(errorMessage);
        reject(new Error(errorMessage));
        rejectAuth(new Error(errorMessage));
      } else {
        console.error('Auth server error:', error);
        reject(error);
        rejectAuth(error);
      }
    });
  });

  return authCompletePromise;
}

/**
 * Gets the authorization URL (server must be started first)
 * @returns {Promise<string>} Authorization URL
 */
async function getAuthUrl() {
  // Wait for server to be ready
  await serverReadyPromise;
  return authUrl.toString();
}

/**
 * Stops the authentication server
 */
function stopAuthServer() {
  if (authServer) {
    authServer.close(() => {
      console.log('Auth server stopped');
      authServer = null;
      codeVerifier = null;
      authUrl = null;
      serverReadyPromise = null;
      authCompletePromise = null;
      resolveAuth = null;
      rejectAuth = null;
    });
  }
}

module.exports = {
  startAuthServer,
  stopAuthServer,
  getAuthUrl
};

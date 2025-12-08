# Authentication Troubleshooting Guide

## Common Issues and Solutions

### 1. "Invalid redirect URI" Error

**Problem:** Spotify shows "Invalid redirect URI" error when you try to log in.

**Solution:**
- Go to [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
- Select your app
- Click "Edit Settings"
- Under "Redirect URIs", add: `http://127.0.0.1:8888/callback`
- Click "Add" and then "Save"
- Make sure there are no typos - it must be exactly `http://127.0.0.1:8888/callback`

### 2. "Port already in use" Error

**Problem:** Error message says port 8888 is already in use.

**Solution:**
- Close any other applications using port 8888
- Or change the port in `utils/authServer.js` (update both the PORT constant and REDIRECT_URI)
- Don't forget to update the redirect URI in Spotify dashboard if you change the port

### 3. "Invalid client" Error

**Problem:** Spotify says "Invalid client" when trying to authenticate.

**Solution:**
- Verify your Client ID in `utils/authServer.js` matches your Spotify app
- Make sure your Spotify app is not in "Development Mode" with user restrictions (or add your Spotify account to allowed users)

### 4. Authentication Page Opens But Nothing Happens

**Problem:** Browser opens Spotify login, you log in, but nothing happens.

**Possible Causes:**
- Check browser console for errors
- Check Electron main process console (where you ran `npm start`)
- Make sure the callback URL in Spotify dashboard matches exactly
- Verify the server is running (check console for "Auth server started" message)

### 5. "Token exchange failed" Error

**Problem:** You authorize on Spotify but get "Token exchange failed" error.

**Possible Causes:**
- PKCE verifier/challenge mismatch (should be handled automatically)
- Network connectivity issues
- Client ID/Secret mismatch
- Check the Electron console for detailed error messages

## Debugging Steps

1. **Check Electron Console:**
   - Look for error messages in the terminal where you ran `npm start`
   - Should see: "Auth server started on http://127.0.0.1:8888"
   - Should see: "Opening Spotify authorization URL in browser..."
   - Should see: "Exchanging authorization code for tokens..."

2. **Check Browser Console:**
   - Open browser DevTools (F12) when the Spotify login page opens
   - Look for any JavaScript errors
   - Check Network tab for failed requests

3. **Verify Spotify App Settings:**
   - Client ID matches in `utils/authServer.js` and `utils/tokenManager.js`
   - Redirect URI is exactly: `http://127.0.0.1:8888/callback`
   - App is not restricted or in development mode with user limits

4. **Test the Auth Server Manually:**
   - After starting the app, try visiting: `http://127.0.0.1:8888/auth/login`
   - Should return JSON with `authUrl` field
   - Copy the `authUrl` and open it in browser manually

## Quick Fixes

### Reset Everything
1. Stop the Electron app
2. Clear any stored tokens (they're in memory, so just restart)
3. Verify Spotify app settings
4. Restart the app

### Check Redirect URI Format
The redirect URI must be:
- Exactly: `http://127.0.0.1:8888/callback` (not `localhost`, not `https`)
- Added in Spotify dashboard under "Redirect URIs"
- Saved after adding

### Verify Client Credentials
- Client ID: Check `utils/authServer.js` line 22
- Client Secret: Check `utils/tokenManager.js` line 17
- Both should match your Spotify app


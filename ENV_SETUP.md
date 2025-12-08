# Environment Variables Setup

This app uses environment variables to store sensitive Spotify API credentials securely.

## Setup Instructions

1. **Copy the example file:**
   ```bash
   cp .env.example .env
   ```

2. **Edit `.env` and add your Spotify credentials:**
   ```env
   SPOTIFY_CLIENT_ID=your_actual_client_id
   SPOTIFY_CLIENT_SECRET=your_actual_client_secret
   SPOTIFY_REDIRECT_URI=http://127.0.0.1:8888/callback
   ```

3. **Get your credentials from:**
   - Go to https://developer.spotify.com/dashboard
   - Select your app (or create a new one)
   - Copy the Client ID and Client Secret
   - Make sure `http://127.0.0.1:8888/callback` is added to Redirect URIs

## Security

- ✅ `.env` is already in `.gitignore` - your credentials won't be committed
- ✅ `.env.example` is tracked (template only, no real credentials)
- ✅ Never commit your actual `.env` file to version control

## Files Using Environment Variables

- `utils/authServer.js` - Uses `SPOTIFY_CLIENT_ID` and `SPOTIFY_REDIRECT_URI`
- `utils/tokenManager.js` - Uses `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`
- `index.js` - Loads environment variables using `dotenv`

## Troubleshooting

If you see errors about missing credentials:
1. Make sure `.env` file exists in the project root
2. Check that all three variables are set in `.env`
3. Restart the app after creating/editing `.env`


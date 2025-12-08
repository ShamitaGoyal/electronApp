# Music Vinyl Spotify Player (Electron)

A minimalist vinyl-inspired Spotify client built with Electron. It shows the currently playing track, animates the vinyl, extracts album art colors for theming, and provides window controls inside the UI.

## Tech Stack
- Electron (frameless window, custom controls)
- Node.js + Express (local auth callback server)
- Spotify Web API (PKCE OAuth, currently playing, playback state)
- dotenv (env vars for credentials)
- node-fetch (Spotify HTTP calls in main process)
- Vanilla JS (renderer), HTML, CSS (gradient/glow/grain effects)
- Canvas-based color extraction (renderer)

## Features
- PKCE-based Spotify auth (no secrets in renderer; credentials loaded from `.env`)
- Currently playing track display with rotating vinyl
- Dynamic album art color extraction for background, controls, and tonearm
- Local polling of Spotify every 3 seconds
- Frameless window with custom controls

## Prerequisites
- Node.js 18+
- Spotify Developer account with a registered app
- Spotify Premium for playback endpoints

## Setup
1) Install deps:
```bash
npm install
```
2) Configure environment:
```bash
cp .env.example .env
# Fill in your Spotify credentials
SPOTIFY_CLIENT_ID=your_client_id
SPOTIFY_CLIENT_SECRET=your_client_secret
SPOTIFY_REDIRECT_URI=http://127.0.0.1:8888/callback
```
Ensure the redirect URI matches exactly in your Spotify app settings.

## Run the app
```bash
npm start
```
The app will launch, start the local auth server on `127.0.0.1:8888`, and open Spotify login in your browser. After login, the renderer begins polling and theming the UI.

## How it works (high level)
- `index.js` loads env vars and creates the Electron window.
- `utils/authServer.js` starts an Express server for the OAuth callback, using PKCE.
- `utils/tokenManager.js` stores tokens in memory and handles refresh.
- `renderer.js` polls Spotify (every 3s), updates the vinyl, applies album colors, and manages UI state.
- `utils/colorExtractor.js` (renderer) uses canvas to extract dominant colors from album art.

## Notes
- `.env` is ignored by git; `.env.example` is provided.
- If the remote repository changes, run `git pull origin main --no-rebase` before pushing.
- For troubleshooting, see `TROUBLESHOOTING.md`.


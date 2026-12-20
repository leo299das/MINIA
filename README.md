# MINIA Launcher (Desktop + Mobile + Website)

High-FPS Minecraft launcher for **Windows (Java + Rust Edition)** and **Android (Low-End Mobile)** featuring the official **MineMC Network (`play.minemc.sbs`)** integration.

## Repository Structure
- `electron/` & `src/` — Windows Desktop Launcher (Electron + React + Vite)
- `minia-mobile/` — Android Mobile App (Capacitor + React + Vite)
- `website/` — Official download landing page (`www.minemc.sbs`)
- `deploy/` — Nginx & VPS setup scripts for Cloudflare hosting (`www.minemc.sbs`)

## Quick Run (Desktop)
```bash
npm install
npm run start
```

## Build Installers
- **Windows EXEs (`MINIA-Launcher-Portable-1.0.0.exe`, `MINIA-Launcher-Setup-1.0.0.exe`)**:
  ```bash
  npm run dist:win
  ```
- **Android APK (`MINIA-Launcher-Mobile-1.0.0.apk`)**:
  ```bash
  cd minia-mobile
  npm install
  npm run cap:sync
  cd android && ./gradlew assembleDebug
  ```

## Hosting on VPS + Cloudflare (`www.minemc.sbs`)
1. Push this repo to GitHub and upload `MINIA-Launcher-Portable-1.0.0.exe`, `MINIA-Launcher-Setup-1.0.0.exe`, and `MINIA-Launcher-Mobile-1.0.0.apk` to GitHub Release `v1.0.0`.
2. In Cloudflare DNS for `minemc.sbs`, add:
   - `A` record `www` -> `<YOUR_VPS_IP>` (**Proxied** / Orange Cloud)
   - (Optional) `A` record `@` -> `<YOUR_VPS_IP>` (**Proxied** / Orange Cloud)
3. On your Ubuntu/Debian VPS, run:
   ```bash
   sudo bash deploy/vps-setup.sh <GITHUB_USER>/<REPO_NAME>
   ```

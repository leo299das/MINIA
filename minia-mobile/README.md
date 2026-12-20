# MINIA Launcher Mobile (Low-End Android + PWA)

Mobile edition of **MINIA Launcher** engineered for low-end Android phones (2–4 GB RAM) with unified **Java Edition** and **MINIA Native Engine** support.

## Features
- **Java + MINIA Native Dual Engine**: Switch between **MINIA Native Engine (26.3 Vulkan)** and **Java Edition (`1.11.2`, `1.20.4`, `26.4`)** inside one clean, self-contained app.
- **Low-End Device Optimizer**: One-tap `Ultra-Low Potato (2 GB RAM)`, `Low-End Balanced (3–4 GB RAM)`, and `Smooth High` presets; mobile renderers (`GL4ES`, `MobileGlues`, `Zink`), RAM slider (`384 MB–3072 MB`), and `options.txt` exporter.
- **Mods, Modpacks, Resource Packs & Shaders**: Direct Modrinth v2 browser and downloads directly into your MINIA instance folders.
- **MINIA Client & Mobile Touch Controls**: Dynamic Joystick / Classic D-Pad / Split Touch, Button Scale, Haptics, Controller Support, Dynamic Resolution Scale (`25%–100%`), Fair-Play PvP/HUD widgets, and `minia-client.cfg` exporter.
- **Partner Server (`play.minemc.sbs`)** & **Local Offline Accounts** with deterministic offline UUIDv3 + custom `.png` skin upload.

## Build Android APK
1. Sync web bundle into Android project:
   ```bash
   npm run cap:sync
   ```
2. Build APK in `android/`:
   ```bash
   gradle assembleDebug
   ```

## Run Mobile PWA / Phone Browser Preview
Run `Launch Mobile Preview.bat` or:
```bash
npm run dev -- --host
```

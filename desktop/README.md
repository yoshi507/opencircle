# OpenCircle Desktop

Electron wrapper that loads the live web app in a native window (mic/camera allowed).

## Download

Installers are published on the
[GitHub Releases page](https://github.com/yoshi507/opencircle/releases/latest):
Windows x64 + ARM64 (setup + portable), macOS Apple Silicon (arm64) +
Intel (x64) .dmg/.zip, Linux x64 + arm64 AppImage/.deb/.tar.gz (arm64 for
64-bit Raspberry Pi OS, candidate — Pi test pending).

Builds are **unsigned** (no Apple Developer ID / Windows code-signing
certificate yet):

- **macOS Gatekeeper**: drag to Applications, then right-click
  OpenCircle → Open the first time. If macOS still refuses:
  `xattr -dr com.apple.quarantine /Applications/OpenCircle.app`
- **Windows SmartScreen**: "Windows protected your PC" → More info →
  Run anyway.

## Build locally

```bash
cd desktop
npm install
npm run dist:win     # Windows x64 + arm64 .exe (setup + portable)
npm run dist:mac     # macOS arm64 + x64 .dmg/.zip (macOS only)
npm run dist:linux   # Linux x64 AppImage/.deb/.tar.gz
npm run dist:linux-arm64 # Linux arm64 (run on arm64, e.g. Raspberry Pi / CI arm runner)
```

Or push a `v*` tag / run the **Build native installers** GitHub Action,
which builds every platform and publishes the release.

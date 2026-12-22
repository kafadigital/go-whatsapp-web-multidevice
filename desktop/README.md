# GOWA Desktop (Windows)

This folder packages the existing GOWA Go server in an Electron desktop shell.

## Build locally

Requirements:
- Windows 10/11 x64
- Go version specified by `src/go.mod`
- Node.js 22+

From the repository root, build the backend:

```powershell
New-Item -ItemType Directory -Force desktop/build/backend | Out-Null
Push-Location src
$env:GOOS = "windows"
$env:GOARCH = "amd64"
go build -trimpath -ldflags="-s -w" -o ../desktop/build/backend/whatsapp.exe .
Pop-Location
```

Then package the Electron app:

```powershell
cd desktop
npm install
npm run dist
```

The output is in `desktop/dist`:
- NSIS installer: `GOWA Desktop Setup ...exe`
- Portable build: `GOWA-Desktop-Portable-...exe`

## Data and networking

GOWA binds to `127.0.0.1` on an available local port. Its working directory is under Electron's per-user application data directory, so SQLite databases, media and session state are not written into the installation directory. The dashboard is served by GOWA itself over localhost (not loaded as a `file://` page).

The first launch may need internet access because GOWA's dashboard updater downloads the compatible gowa-ui release. The backend executable is built from the same repository revision as this wrapper.

## GitHub Actions

Run **Build GOWA Desktop for Windows** from the Actions tab, or push changes to the `desktop-windows` branch. Download the `GOWA-Desktop-Windows` artifact from the completed workflow run.

## Notes

- This initial packaging targets Windows x64.
- Animated sticker conversion may require FFmpeg and webpmux on PATH; see the main GOWA README.
- This is an Electron wrapper around the upstream GOWA dashboard and API, not a separate WhatsApp client implementation.

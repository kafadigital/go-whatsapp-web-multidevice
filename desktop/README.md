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

## Automatic updates

The installed NSIS version checks the GitHub Releases feed shortly after startup. When a newer release is found, it downloads in the background and asks the user to restart GOWA Desktop to install it. Update checks and download failures do not stop the current app from running.

The updater uses releases in `kafadigital/go-whatsapp-web-multidevice` with tags named `desktop-v<version>`. To publish a new version, push a tag such as `desktop-v1.0.1`; the **Release GOWA Desktop** workflow builds Windows packages and publishes the installer plus the updater metadata to GitHub Releases. The package version is set from the tag by the workflow.

The portable executable is intended for one-off use and does not support the same reliable in-app replacement flow as the installed NSIS version. Portable users should download the newest portable executable from GitHub Releases manually.

## Data and networking

GOWA binds to `127.0.0.1` on an available local port. Its working directory is under Electron's per-user application data directory, so SQLite databases, media and session state are not written into the installation directory. The dashboard is served by GOWA itself over localhost (not loaded as a `file://` page).

The first launch may need internet access because GOWA's dashboard updater downloads the compatible gowa-ui release. The backend executable is built from the same repository revision as this wrapper.

## GitHub Actions

Run **Build GOWA Desktop for Windows** from the Actions tab, or push changes to the `desktop-windows` branch. Download the `GOWA-Desktop-Windows` artifact from the completed workflow run.

To publish an auto-update release, push a `desktop-vX.Y.Z` tag. The release workflow uploads the NSIS installer, portable executable and `latest.yml` metadata.

## Notes

- This initial packaging targets Windows x64.
- Animated sticker conversion may require FFmpeg and webpmux on PATH; see the main GOWA README.
- This is an Electron wrapper around the upstream GOWA dashboard and API, not a separate WhatsApp client implementation.

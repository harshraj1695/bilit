# Desktop releases

Pushes and pull requests run Linux and Windows checks. Linux checks TypeScript, lint, unit and database tests, Python mock printer tests and the Electron workflow under Xvfb. Windows tests the application and uploads a Windows installer on main. Each runner installs dependencies with Node 24 and npm ci, then rebuilds native modules for Electron after Node tests.

## Publish

1. Review the main CI results and test clean installation, upgrade, data preservation, backup restore and physical peripherals before distribution. Release builds run independently of CI.
2. Commit matching versions in package.json and package-lock.json. Protect main and release tags and restrict access to signing secrets.
3. Push a matching stable tag such as `v0.1.0`, or run **Native desktop release** from main or the matching tag with that version including the v. Manual execution from main can create the tag at the selected commit. An existing tag must point to that commit.

**Both triggers publish publicly on public repositories.** Only the final job requests repository write access. It waits for both native jobs, checks for both nonempty files, creates SHA256SUMS.txt and publishes the files with generated notes. Check downloaded files together with `sha256sum -c SHA256SUMS.txt`.

- `Billing-Setup-0.1.0-win-x64.exe` is an NSIS installer without the Python helper.
- `Billing-0.1.0-mac-arm64.dmg` includes the PyInstaller helper and libusb. Verification mounts the image, checks ARM64 binaries and runs an offline rendering and USB backend self-test. The desktop UI still uses system print queues.

## Signing and local builds

Configure GitHub Actions secrets CSC_LINK and CSC_KEY_PASSWORD for Windows. Use MAC_CSC_LINK and MAC_CSC_KEY_PASSWORD for macOS Developer ID signing and APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD and APPLE_TEAM_ID for notarization. Without credentials these workflows permit unsigned builds. OS security controls may block installation.

On each native machine run `npm ci`, `npm test`, `npm run native:electron` and `npm run test:e2e`. On Windows run `npm run package:win`. On Apple Silicon use a Python 3.12 virtual environment and Homebrew, then run the following from the project root.

```sh
brew install libusb
python -m pip install -r printing/requirements.txt
python -m unittest discover -s printing -v
bash scripts/mac-helper.sh build
npm run package:mac
bash scripts/mac-helper.sh verify "$(node -p 'require("./package.json").version')"
```

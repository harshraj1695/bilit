# Desktop releases

Open [GitHub Releases](https://github.com/harshraj1695/bilit/releases) and expand **Assets** under the desired tag. Download the EXE or DMG directly.

## Publish

1. Review changes and test installation, upgrades, data preservation and peripherals before merging. Protect main and release tags and restrict access to signing secrets.
2. Set a new stable version in package.json and package-lock.json together. For example, use `npm version patch --no-git-tag-version` for the next patch.
3. Push to main. Desktop CI runs Linux checks, then calls Native desktop release to build both installers in parallel. Once both pass, the final job creates the matching tag and publishes the release. Reusing a completed version leaves its files unchanged. Builds remain available in Actions.

The release workflow also accepts a matching vX.Y.Z tag push or manual dispatch from main or that tag. An existing tag must point to the build commit for new publication. Pull requests do not publish. Only the publishing job uses write access. Check downloaded files together with `sha256sum -c SHA256SUMS.txt`.

- `Billing-Setup-0.1.1-win-x64.exe` is an NSIS installer without the Python helper.
- `Billing-0.1.1-mac-arm64.dmg` includes the PyInstaller helper and libusb. Verification mounts the image, checks ARM64 binaries and runs an offline rendering and USB backend self-test. The desktop UI still uses system print queues.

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

# Release process

Target: Windows 10/11 x64; development: Node 24 on Ubuntu. Electron and npm dependencies are exact-pinned. CI caches npm downloads, never native node_modules across OS/ABI.

`ci.yml` checks Linux lint/typecheck/domain tests/build, rebuilds native dependencies for Electron, and runs Playwright Electron under Xvfb. Windows independently installs, tests, rebuilds native modules, runs the desktop workflow, and packages NSIS. Installer/checksum artifact is uploaded only after those steps pass.

`release.yml` triggers on a semantic version-shaped tag, compares it to package.json, runs Windows checks and creates a draft release with installer and SHA-256. Only that job requests contents:write. Optional signing secrets are passed as environment values, never committed. Publishing the draft is a separate release decision.

Local Windows packaging:

```powershell
npm ci
npm test
npm run native:electron
npm run test:e2e
npm run package:win
```

Expected name: `LalitaPOS-Setup-{version}-x64.exe`. NSIS allows a chosen installation directory. Application data is outside the install directory and uninstall does not silently delete it. Optional `npm run package:linux` builds AppImage. The current workspace has not executed Windows packaging, installer installation/upgrade or GitHub workflows.

Before production: finish the specified modules; review dependency advisories; review pinned Actions SHAs; test clean Windows install, upgrade and uninstall with persisted data; validate migrations from every supported schema; verify OS permissions and signing; test all intended physical printers/scanners; perform backup/restore and failure-injection exercises. Only schema 1 exists now, so there is no prior released migration fixture. No automatic updater is shipped.

For a new GitHub repository, replace the example URL with your repository URL, then run:

```sh
git add .
git commit -m "Add initial offline POS implementation"
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPOSITORY.git
git push -u origin main
```

After reviewing a successful Actions run, download `windows-installer` from that run's Artifacts section. To create the draft release for this version:

```sh
git tag v0.1.0
git push origin v0.1.0
```

The agent initialized Git locally but did not commit, add a remote, push code, create tags or publish a release.

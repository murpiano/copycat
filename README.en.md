<h1><img src="docs/logo.png" width="48" valign="middle"> Copycat</h1>

[Русский](README.md)&emsp;English

<p>
  <img src="docs/screenshot-1.png" width="100%" alt="Copycat clipboard history in the dark theme">
</p>

---

Copycat keeps copied text, images, and file references close at hand on Windows and macOS.

[![CI](https://github.com/murpiano/copycat/actions/workflows/ci.yml/badge.svg)](https://github.com/murpiano/copycat/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/murpiano/copycat?color=informational)](https://github.com/murpiano/copycat/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-informational)](LICENSE)

[Download](https://github.com/murpiano/copycat/releases/latest)&emsp;[Demo](https://murpiano.github.io/copycat/)

[What you can do](#what-you-can-do)&emsp;[Install](#install)&emsp;[For developers](#for-developers)&emsp;[System access](#system-access)&emsp;[Settings](#settings)&emsp;[Rough edges](#rough-edges)

## What you can do

Press the global shortcut (`Ctrl+F1` on Windows, `Command+F1` on macOS) to open your clipboard history, then search, star, categorize, reorder, rename, reopen, copy, or paste a card. Copycat captures text, images, and references to files and folders; you can also create a card yourself. Text cards accept up to 200,000 characters, and the 1,000 most recent non-starred cards are kept automatically while starred cards remain until you remove them. If a linked file moves, Copycat can find it again in a watched folder or let you select its new location. Choose Russian or English and a light or dark theme in Settings.

## Screenshots

<p>
  <img src="docs/screenshot-2.png" width="100%" alt="Copycat clipboard history in the light theme">
</p>

## How it works

### Clipboard capture

`src/main/clipboard/watcher.ts` checks for clipboard changes, and `capture-pipeline.ts` stores distinct text, images, and file references. `src/main/storage/items-repo.ts` prunes older non-starred cards at the retention limit; starred cards are exempt, so their stored previews can continue to grow.

### File links

`src/main/files/location-tracker.ts` watches folders containing linked cards and runs a periodic safety sweep. It can relink a moved file when the destination is already watched; otherwise the card needs the manual locate action.

### App data and interface

`src/main/storage/db.ts` owns the SQLite history, while generated image previews live beside it in the app's user-data folder. `src/preload/index.ts` exposes a narrow IPC surface to the React interface; the browser demo substitutes sample cards and does not access the operating-system clipboard or files.

## Install

[Download](https://github.com/murpiano/copycat/releases/latest)

### For users

Choose the file for your operating system and processor:

| System | Processor | File |
|---|---|---|
| Windows 10/11 | 64-bit (x64) | [Copycat-Setup.exe](https://github.com/murpiano/copycat/releases/latest/download/Copycat-Setup.exe) |
| Windows 7 SP1; Windows 10 32-bit (experimental; runtime unverified) | 32-bit and 64-bit (x86/x64) | [Copycat-Windows7-Setup.exe](https://github.com/murpiano/copycat/releases/latest/download/Copycat-Windows7-Setup.exe) |
| macOS 13 or later | Apple Silicon | [Copycat-arm64.dmg](https://github.com/murpiano/copycat/releases/latest/download/Copycat-arm64.dmg) |
| macOS 13 or later | Intel | [Copycat-x64.dmg](https://github.com/murpiano/copycat/releases/latest/download/Copycat-x64.dmg) |

After downloading, the same files work for online and offline installation. Use the legacy Windows installer for 32-bit PCs; it includes both x86 and x64 builds and does not send diagnostic reports. The installers pass automated build checks; installation and runtime behavior on physical Windows 7/10/11 systems remain unverified.

**Windows:** the installer is unsigned, so SmartScreen may warn on first launch. The main Windows installer supports automatic updates when online; update legacy installations manually using their separate installer.

**macOS:** the app is unsigned and not notarized, so macOS may require approval in **Privacy & Security**. The global shortcut needs Accessibility access. Install updates from the latest release; automatic updates are not active on macOS.

**Uninstall:** on Windows, remove Copycat through **Installed apps**. On macOS, move Copycat from Applications to the Trash. History and settings remain in `%APPDATA%\copycat` on Windows or `~/Library/Application Support/copycat` on macOS; remove that folder separately if you want to delete them.

### For developers

Requires Node.js 22 and npm. The installer builder is included in the project's npm dependencies.

```bash
git clone https://github.com/murpiano/copycat.git
cd copycat
npm ci
npm run build
```

Run `npm run dev` to start the app during development. The Electron bundles are written to `out/`.

Build installers on their target operating system:

| Build host | Command | Output |
|---|---|---|
| Windows | `npm run dist` | Windows 10/11 installer in `release/` |
| Windows | `npm run dist:legacy` | Windows 7 SP1 installer in `release/legacy/` |
| macOS | `npm run dist:mac` | Intel and Apple Silicon packages in `release/` |

The main Windows installer targets x64; the legacy installer includes x86 and x64. Published filenames stay the same between releases; the links above always download the latest stable version. The release workflows in [windows-release.yml](.github/workflows/windows-release.yml) and [macos-release.yml](.github/workflows/macos-release.yml) build the published artifacts.

## System access

| What it touches | Why |
|---|---|
| Clipboard and global hotkey | Reads clipboard changes while running; the configured shortcut opens the window. Copy and paste actions write a selected card back to the clipboard. |
| Linked files and folders | Opens a file picker when you add or relink a card, reads linked images for previews, and watches containing folders for moves. |
| App data | Writes history, settings, and generated image previews to the current user's data folder. |
| Login items | When you enable **Launch at startup**, registers Copycat to start at sign-in on Windows or macOS. |
| Network | Checks GitHub Releases for updates; sends crash reports to Sentry only after you enable them in Settings. |
| Windows PowerShell | Starts `powershell.exe` when placing file references on the Windows clipboard for paste into other apps. |

Cards and previews are stored locally. The browser demo uses sample data rather than your clipboard history.

## Requirements

Windows 10/11 (32-bit or 64-bit), or macOS 13 or later (Apple Silicon or Intel). A separate experimental installer targets Windows 7 SP1 (32-bit or 64-bit); runtime compatibility remains unverified.

## Settings

| What | Where |
|---|---|
| Windows settings and history | `%APPDATA%\copycat\settings.json` and `%APPDATA%\copycat\db.sqlite` |
| Windows generated previews | `%APPDATA%\copycat\previews\` |
| macOS settings and history | `~/Library/Application Support/copycat/settings.json` and `~/Library/Application Support/copycat/db.sqlite` |
| macOS generated previews | `~/Library/Application Support/copycat/previews/` |

## Rough edges

- Starred cards are not pruned, so a large collection of starred screenshots can grow the preview folder without a size cap.
- Automatic relinking finds moves only into folders Copycat already watches; other moves need the manual locate action.
- Reordering a very large starred or category view temporarily renders every card instead of using grid virtualization.
- macOS file clipboard support uses Finder's legacy path format. Its encoder and decoder have tests, but physical Finder paste has not been verified.

---

<a href="https://github.com/murpiano"><img src="resources/murpiano-signature.gif" alt="Authored by murpiano" height="95"></a>

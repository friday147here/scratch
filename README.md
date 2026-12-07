# Scratch Project Editor

A static, browser-based Scratch SB3 editor designed for GitHub Pages. It does not need a server or build step.

## Use

1. Serve the repository root with GitHub Pages (or open it through a local static web server).
2. Select a local `.sb3` file, or enter a public Scratch project ID/URL and choose **Load project**.
3. Edit sprite/stage properties, replace costume or sound files, or edit the raw `project.json`.
4. Choose **Download .sb3** and open the downloaded archive in Scratch to validate it.

The app reads and writes local project files in the browser. Public-project loading fetches project JSON and media directly from Scratch's public hosts, so browser CORS/network availability may vary. JSZip is loaded from jsDelivr to unpack and generate the SB3 archive; an internet connection is required for that library unless it is self-hosted.

## Supported edits

- Sprite and stage names; sprite position, size, direction, volume, and visibility.
- Direct JSON editing with validation before applying.
- Replace a referenced costume (PNG, SVG, JPEG, GIF, WebP) or sound (WAV, MP3, OGG, M4A). Existing project assets are preserved when exporting.

Projects are not uploaded or saved by this page. Keep a backup of important projects and check the exported result in Scratch before sharing.

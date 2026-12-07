A static, browser-based Scratch SB3 editor designed for GitHub Pages. It does not need a server or build step.

## Use

1. Serve the repository root with GitHub Pages (or open it through a local static web server).
2. Select a local `.sb3` file, or enter a public Scratch project ID/URL and choose **Load project**.
3. Edit sprite/stage properties, replace costume or sound files, or edit the raw `project.json`.
4. Choose **Download .sb3** and open the downloaded archive in Scratch to validate it.

Public-project loading first requests project JSON from Scratch's public JSON endpoints and then fetches every referenced asset. Scratch may return HTTP 403 or block cross-origin requests on some networks even for public projects; in that case, download the project from Scratch's editor with **File → Save to your computer** and open the `.sb3` locally.

## Supported edits

- Sprite and stage names; sprite position, size, direction, volume, and visibility.
- Direct JSON editing with validation before applying.
- Replace a referenced costume (PNG, SVG, JPEG, GIF, WebP) or sound (WAV, MP3, OGG, M4A). Existing project assets are preserved when exporting.

Projects are not uploaded or saved by this page. Keep a backup of important projects and check the exported result in Scratch before sharing.

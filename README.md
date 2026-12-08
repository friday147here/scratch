# springflake

A cheerful, browser-based workshop for Scratch projects. Open a local `.sb3` file or load a public Scratch project by URL/ID, review project-specific ideas and quick fixes, edit sprites and assets, and download an updated `.sb3`.

## Use

1. Serve the repository root with GitHub Pages (or open it through a local static web server).
2. Select an `.sb3` project file or enter a public Scratch project URL/ID.
3. Review the **Ideas & fixes** tab. Select any offered automatic fixes and choose **Apply selected fixes**. Creative ideas are suggestions for building in Scratch and do not modify the project.
4. Optionally edit sprite/stage properties, replace costume or sound files, or edit the raw `project.json`.
5. Choose **Download edited .sb3** and open the downloaded project in Scratch to validate it.

Springflake currently suggests common, deterministic fixes for sprites positioned outside the stage, out-of-range settings, and generic sprite names. It also offers project-specific creative prompts. It does not claim to use AI, and it never applies changes until you choose to apply them.

## Privacy and compatibility

Local project files are processed in your browser and are not uploaded or stored by this page. Loading a public project fetches project JSON and media from Scratch's public hosts, so browser CORS/network availability may vary. JSZip is loaded from jsDelivr to unpack and generate SB3 archives; an internet connection is required unless you self-host the library.

Keep a backup of important projects and check exported files in Scratch before sharing. Springflake edits Scratch project data and assets; it is an independent editor, not an official Scratch product.

# springflake

A cheerful, browser-based workshop for Scratch projects. Open a local `.sb3` file or load a public Scratch project by URL/ID, review project-specific ideas and quick fixes, edit sprites and assets, and download an updated `.sb3`.

## Public project loading

Springflake first checks Scratch metadata for a project token, then tries Scratch's token-enabled project endpoint and TurboWarp public-project endpoints. It also fetches assets from TurboWarp's asset service with Scratch's asset host as a fallback.

Public loading can still be affected by CORS, network filtering, project sharing settings, or third-party endpoint outages. If all public endpoints fail, download the `.sb3` from Scratch and upload it locally.

## Use

1. Select an `.sb3` project file or enter a public Scratch project URL/ID.
2. Review **Ideas & fixes**, apply selected quick fixes, or edit properties and media.
3. Choose **Download edited .sb3** and open it in Scratch to validate it.

Local project files are processed in your browser and are not uploaded or stored. Keep a backup of important projects.

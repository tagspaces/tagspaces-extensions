# Media Player

A TagSpaces extension for playing audio and video files, based on [Video.js](https://videojs.org) 10 (`@videojs/react`).

- `npm run dev` starts the Vite dev server, `npm run build` builds the extension into `build/`
- The extension menu and its About dialog come from the shared `../common/extension-ui` module
- Settings (auto-play, video output, loop mode, volume) are stored in the `viewerAudioVideoSettings` local storage key
- Chapters are read from `<file name>.chapters.vtt` in the `.ts` folder next to the file and shown on the time slider

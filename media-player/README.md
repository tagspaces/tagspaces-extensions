# Media Player

A TagSpaces extension for playing audio and video files, based on [Video.js](https://videojs.org) 10 (`@videojs/react`).

- `npm run dev` starts the Vite dev server, `npm run build` builds the extension into `build/`
- The extension menu and its About dialog come from the shared `../common/extension-ui` module
- Settings (auto-play, video output, loop mode, volume) are stored in the `viewerAudioVideoSettings` local storage key
- WebVTT files next to the media file, named after it without its extension (`movie.mp4` -> `movie…`):
  - `movie.chapters.vtt`: chapters, shown on the time slider. Falls back to the former location `.ts/movie.mp4.chapters.vtt`
  - `movie.vtt` and `movie.<lang>.vtt` (`<lang>` from the host's language, e.g. `movie.de.vtt`): subtitles, offered by the captions button of the video player

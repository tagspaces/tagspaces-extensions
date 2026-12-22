import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Alert, { type AlertColor } from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import AutoPlayIcon from '@mui/icons-material/PlayCircleOutlined';
import VideoOutputIcon from '@mui/icons-material/OndemandVideo';
import LoopAllIcon from '@mui/icons-material/Repeat';
import LoopOneIcon from '@mui/icons-material/RepeatOne';
import NoLoopIcon from '@mui/icons-material/ArrowRightAlt';
import ThumbnailIcon from '@mui/icons-material/Image';
import { I18nProvider } from '@videojs/react/i18n';
import {
  extractContainingDirectoryPath,
  extractFileName,
  getMetaDirectoryPath,
} from '@tagspaces/tagspaces-common/paths';
import {
  dirSeparator,
  isElectron,
  mediaProtocol,
} from '@tagspaces/tagspaces-common/AppConfig';
import {
  MainMenu,
  sendMessageToHost,
  type MainMenuItem,
} from '../../common/extension-ui';
import Player, { type SubtitlesSource } from './MediaPlayer';
import { captureFrame } from './captureFrame';
import { loadSettings, saveSettings, type Settings } from './settings';

const searchParams = new URLSearchParams(window.location.search);
const encrypted = searchParams.get('encrypted') === 'true';
const filePath = getFilePath(searchParams.get('file'));
// the player's control labels, in the host's language (de_DE -> de-DE)
const playerLocale =
  searchParams.get('locale')?.replace(/_/g, '-') || undefined;

function getFilePath(file: string | null): string {
  if (!file) return '';
  // Pass through any absolute URL the main app has already resolved
  // (https://, capacitor://, tsfile://, file:// …). Only raw paths
  // get the mediaProtocol prefix — needed for Electron's tsfile://
  // custom-protocol handler. On Capacitor iOS/Android the main app
  // sends capacitor:// / https:// URLs and we must not re-prefix.
  // Elsewhere (e.g. the test harness) a raw path is a URL path on the
  // extension's server and is used as it is.
  if (/^[a-z][a-z0-9+\-.]*:\/\//i.test(file) || !isElectron) return file;
  return (
    mediaProtocol +
    '://' +
    (file.startsWith('/') ? '' : '/') +
    encodeURIComponent(file)
      .replace(/%2F/g, '/')
      .replace(/%5C/g, '\\')
      .replace(/%3A/g, ':')
  );
}

// Match against the path only: the file can be an absolute URL with a query
// string (signed/cloud URLs) or a #fragment after the extension.
const pathOnly = filePath.split(/[?#]/)[0];
const isAudioFile = /\.(mp3|wav|wave|ogg|flac|aac|acc|m4a|opus)$/i.test(
  pathOnly,
);
// Extensions that denote a video container by convention. These are never
// switched to audio, even if no video dimensions are reported — e.g. Theora
// (.ogv) reports its size a tick after loadedmetadata, and some runtimes
// (Chromium) can't decode Theora at all.
const isVideoFile =
  /\.(mp4|m4v|mov|avi|wmv|flv|mpg|mpeg|ogv|3gp|3g2|mkv|ts|mts|m2ts|vob)$/i.test(
    pathOnly,
  );

const encodedFileName = filePath ? extractFileName(pathOnly) : '';
const fileName = decodeURIComponent(encodedFileName);

// Sidecar WebVTT files are looked up next to the file, by its name without
// the extension: movie.mp4 -> movie.chapters.vtt, movie.vtt, movie.de.vtt
const dirPath = extractContainingDirectoryPath(pathOnly);
const baseName = encodedFileName.includes('.')
  ? encodedFileName.slice(0, encodedFileName.lastIndexOf('.'))
  : encodedFileName;
const sidecar = (suffix: string) => dirPath + dirSeparator + baseName + suffix;

const chapters = filePath
  ? [
      sidecar('.chapters.vtt'),
      // the former location, in the TagSpaces metadata folder: .ts/movie.mp4.chapters.vtt
      getMetaDirectoryPath(dirPath) +
        dirSeparator +
        encodedFileName +
        '.chapters.vtt',
    ]
  : [];

// the language of the host, e.g. de_DE -> de
const language = playerLocale?.split('-')[0].toLowerCase();

function getSubtitles(defaultLabel: string): SubtitlesSource[] {
  if (!filePath) return [];
  const subtitles: SubtitlesSource[] = [];
  if (language) {
    subtitles.push({
      src: sidecar('.' + language + '.vtt'),
      srcLang: language,
      label:
        new Intl.DisplayNames([playerLocale!], { type: 'language' }).of(
          language,
        ) || language,
    });
  }
  subtitles.push({ src: sidecar('.vtt'), label: defaultLabel });
  return subtitles;
}

export default function App() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<Settings>(loadSettings);
  // not in the state: saving it must not re-render the player on every change
  const volume = useRef(settings.volume);
  // set when a file with an ambiguous extension (e.g. .webm) has no picture
  const [audioOnly, setAudioOnly] = useState(false);
  const [message, setMessage] = useState<{
    severity: AlertColor;
    text: string;
  } | null>(null);
  const [capturing, setCapturing] = useState(false);
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  // position to continue from, when the player is replaced by the audio or video one
  const resumeAt = useRef<{ time: number; playing: boolean } | null>(null);

  const isAudio = (enableVideoOutput: boolean) =>
    !enableVideoOutput || isAudioFile || audioOnly;
  const audio = isAudio(settings.enableVideoOutput);

  function updateSettings(change: Partial<Settings>) {
    const next = { ...settings, ...change, volume: volume.current };
    saveSettings(next);
    setSettings(next);
  }

  function setVideoOutput(enableVideoOutput: boolean) {
    const media = mediaRef.current;
    if (media && isAudio(enableVideoOutput) !== audio) {
      resumeAt.current = { time: media.currentTime, playing: !media.paused };
    }
    updateSettings({ enableVideoOutput });
  }

  function onLoadedMetadata(media: HTMLMediaElement) {
    if (
      !audio &&
      !isVideoFile &&
      media instanceof HTMLVideoElement &&
      media.videoWidth === 0 &&
      media.videoHeight === 0
    ) {
      // no picture: the audio player is rendered instead, which loads the file again
      setAudioOnly(true);
      return;
    }
    media.volume = volume.current;
    const resume = resumeAt.current;
    resumeAt.current = null;
    if (resume) {
      media.currentTime = resume.time;
      if (!resume.playing) return;
    } else if (!settings.autoPlay) {
      return;
    }
    // Started here instead of with the autoplay attribute, as a blocked
    // autoplay only shows as a rejected play()
    media.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        setMessage({ severity: 'info', text: t('autoPlayBlocked') });
      }
    });
  }

  function onVolumeChange(value: number) {
    volume.current = value;
    saveSettings({ ...settings, volume: value });
  }

  function onEnded() {
    if (settings.loop === 'loopAll') {
      // the host opens the next file of the folder
      sendMessageToHost({ command: 'playbackEnded', filepath: filePath });
    }
  }

  async function setThumbnail() {
    const media = mediaRef.current;
    if (!(media instanceof HTMLVideoElement)) return;
    setCapturing(true);
    try {
      const content = await captureFrame(media);
      sendMessageToHost({ command: 'thumbnailGenerated', content });
    } catch (error) {
      setMessage({
        severity: 'error',
        text: t('thumbnailError', {
          error: error instanceof Error ? error.message : String(error),
        }),
      });
    } finally {
      setCapturing(false);
    }
  }

  const menuItems: MainMenuItem[] = [
    {
      id: 'autoPlay',
      icon: <AutoPlayIcon />,
      name: t('autoPlay'),
      checked: settings.autoPlay,
      action: () => updateSettings({ autoPlay: !settings.autoPlay }),
    },
    {
      id: 'videoOutput',
      icon: <VideoOutputIcon />,
      name: t('videoOutput'),
      checked: settings.enableVideoOutput,
      action: () => setVideoOutput(!settings.enableVideoOutput),
      divider: true,
    },
    {
      id: 'loopAll',
      icon: <LoopAllIcon />,
      name: t('loopAll'),
      radio: true,
      checked: settings.loop === 'loopAll',
      action: () => updateSettings({ loop: 'loopAll' }),
    },
    {
      id: 'loopOne',
      icon: <LoopOneIcon />,
      name: t('loopOne'),
      radio: true,
      checked: settings.loop === 'loopOne',
      action: () => updateSettings({ loop: 'loopOne' }),
    },
    {
      id: 'noLoop',
      icon: <NoLoopIcon />,
      name: t('noLoop'),
      radio: true,
      checked: settings.loop === 'noLoop',
      action: () => updateSettings({ loop: 'noLoop' }),
      divider: true,
    },
    // a frame can only be taken from the video player
    ...(audio
      ? []
      : [
          {
            id: 'mediaPlayerThumbnail',
            icon: <ThumbnailIcon />,
            name: t('setThumbnail'),
            disabled: capturing,
            action: setThumbnail,
            divider: true,
          },
        ]),
  ];

  return (
    <>
      {encrypted ? (
        <div className="message">{t('encryptedFileUseDownload')}</div>
      ) : (
        filePath && (
          <I18nProvider locale={playerLocale}>
            <Player
              src={filePath}
              title={fileName}
              audio={audio}
              loop={settings.loop === 'loopOne'}
              chapters={chapters}
              subtitles={getSubtitles(t('subtitles'))}
              mediaRef={mediaRef}
              onLoadedMetadata={onLoadedMetadata}
              onVolumeChange={onVolumeChange}
              onEnded={onEnded}
            />
          </I18nProvider>
        )
      )}
      <MainMenu
        menuItems={menuItems}
        helpLink="https://docs.tagspaces.org/extensions/media-player"
      />
      <Snackbar
        open={message !== null}
        autoHideDuration={6000}
        onClose={() => setMessage(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert
          severity={message?.severity}
          variant="filled"
          onClose={() => setMessage(null)}
        >
          {message?.text}
        </Alert>
      </Snackbar>
    </>
  );
}

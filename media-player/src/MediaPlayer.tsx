import '@videojs/react/audio/skin.css';
import '@videojs/react/video/skin.css';
import './player.css';

import {
  useEffect,
  useRef,
  useState,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import { usePlayer } from '@videojs/react';
import { Audio, AudioPlayer, AudioSkin } from '@videojs/react/audio';
import { Video, VideoPlayer, VideoSkin } from '@videojs/react/video';
import { useEventListener } from '../../common/extension-ui';

/** The part of the player store used here; the fullscreen actions exist for video only */
type ControllableStore = {
  paused: boolean;
  play: () => Promise<void>;
  pause: () => void;
  isFullscreen?: boolean;
  requestFullscreen?: () => Promise<void>;
  exitFullscreen?: () => Promise<void>;
};

/**
 * Lets the host control the player: it calls togglePlay(), enterFullscreen()
 * and exitFullscreen() on the iframe window (see index.html), which dispatch
 * these window events.
 */
function HostControls() {
  const store = usePlayer() as unknown as ControllableStore;

  useEventListener('togglePlayPause', () => {
    if (store.paused) {
      store.play().catch(() => {});
    } else {
      store.pause();
    }
  });
  useEventListener('enterfullscreen', () => {
    store.requestFullscreen?.().catch(() => {});
  });
  useEventListener('exitfullscreen', () => {
    if (store.isFullscreen) store.exitFullscreen?.().catch(() => {});
  });
  return null;
}

export type SubtitlesSource = { src: string; srcLang?: string; label: string };

/**
 * A text track that tries its sources in turn and is left out when none of
 * them loads, so the player offers no tracks without cues.
 */
function FallbackTrack({
  kind,
  sources,
  srcLang,
  label,
}: {
  kind: 'chapters' | 'subtitles';
  sources: string[];
  srcLang?: string;
  label?: string;
}) {
  const [index, setIndex] = useState(0);
  const ref = useRef<HTMLTrackElement>(null);
  const src = sources[index];

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    // React does not report the load errors of <track> elements
    const onError = () => setIndex((i) => i + 1);
    element.addEventListener('error', onError);
    // Subtitles load only once they are shown: load the cues hidden, so a
    // missing file drops the track before the viewer can pick it
    if (kind === 'subtitles' && element.track.mode === 'disabled') {
      element.track.mode = 'hidden';
    }
    return () => element.removeEventListener('error', onError);
  }, [kind, src]);

  if (!src) return null;
  return (
    <track
      key={src}
      ref={ref}
      kind={kind}
      src={src}
      srcLang={srcLang}
      label={label}
      // chapters load only with default; subtitles stay off until picked
      default={kind === 'chapters'}
    />
  );
}

export type PlayerProps = {
  src: string;
  title: string;
  /** Renders the audio player, without a picture */
  audio: boolean;
  loop: boolean;
  /** WebVTT files with the chapters, shown on the time slider: the first that loads */
  chapters: string[];
  /** WebVTT subtitle files, offered in the video player's captions menu if they load */
  subtitles: SubtitlesSource[];
  mediaRef: RefObject<HTMLMediaElement | null>;
  onLoadedMetadata: (media: HTMLMediaElement) => void;
  onVolumeChange: (volume: number) => void;
  onEnded: () => void;
};

export default function Player({
  src,
  title,
  audio,
  loop,
  chapters,
  subtitles,
  mediaRef,
  onLoadedMetadata,
  onVolumeChange,
  onEnded,
}: PlayerProps) {
  const mediaProps = {
    src,
    loop,
    // CORS mode, so frames can be drawn to a canvas for the thumbnail
    crossOrigin: '',
    preload: 'auto',
    mediaRef: (media: HTMLMediaElement | null) => {
      mediaRef.current = media;
    },
    onLoadedMetadata: (event: SyntheticEvent<HTMLMediaElement>) =>
      onLoadedMetadata(event.currentTarget),
    onVolumeChange: (event: SyntheticEvent<HTMLMediaElement>) =>
      onVolumeChange(event.currentTarget.volume),
    onEnded,
    fallback: null,
  } as const;
  const chaptersTrack = <FallbackTrack kind="chapters" sources={chapters} />;

  if (audio) {
    return (
      <AudioPlayer title={title}>
        <HostControls />
        <AudioSkin className="player audio-player">
          <Audio {...mediaProps}>{chaptersTrack}</Audio>
        </AudioSkin>
      </AudioPlayer>
    );
  }
  return (
    <VideoPlayer title={title}>
      <HostControls />
      <VideoSkin className="player video-player">
        <Video {...mediaProps} playsInline>
          {chaptersTrack}
          {subtitles.map((subtitle) => (
            <FallbackTrack
              key={subtitle.src}
              kind="subtitles"
              sources={[subtitle.src]}
              srcLang={subtitle.srcLang}
              label={subtitle.label}
            />
          ))}
        </Video>
      </VideoSkin>
    </VideoPlayer>
  );
}

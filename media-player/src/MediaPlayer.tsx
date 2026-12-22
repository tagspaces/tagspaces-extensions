import '@videojs/react/audio/skin.css';
import '@videojs/react/video/skin.css';
import './player.css';

import type { RefObject, SyntheticEvent } from 'react';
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

export type PlayerProps = {
  src: string;
  title: string;
  /** Renders the audio player, without a picture */
  audio: boolean;
  loop: boolean;
  /** WebVTT file with the chapters of the file, shown on the time slider */
  chaptersSrc: string;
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
  chaptersSrc,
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
    children: <track kind="chapters" src={chaptersSrc} srcLang="en" default />,
  } as const;

  if (audio) {
    return (
      <AudioPlayer title={title}>
        <HostControls />
        <AudioSkin className="player audio-player">
          <Audio {...mediaProps} />
        </AudioSkin>
      </AudioPlayer>
    );
  }
  return (
    <VideoPlayer title={title}>
      <HostControls />
      <VideoSkin className="player video-player">
        <Video {...mediaProps} playsInline />
      </VideoSkin>
    </VideoPlayer>
  );
}

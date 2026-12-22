export type LoopMode = 'loopAll' | 'loopOne' | 'noLoop';

export type Settings = {
  autoPlay: boolean;
  enableVideoOutput: boolean;
  /** loopAll: play the next file of the folder, loopOne: repeat this file */
  loop: LoopMode;
  volume: number;
};

const STORAGE_KEY = 'viewerAudioVideoSettings';

const DEFAULT_SETTINGS: Settings = {
  autoPlay: true,
  enableVideoOutput: true,
  loop: 'loopAll',
  volume: 1,
};

export function loadSettings(): Settings {
  try {
    // keys missing in older or partial settings keep their defaults
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return { ...DEFAULT_SETTINGS, ...stored };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

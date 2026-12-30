/**
 * High-craft Sample Audio & Multi-Track Rotating Battle BGM Manager.
 * - Plays 4 rotating CC0 epic battle BGM tracks (auto-advances on track end + manual Skip button)
 * - Plays 12 studio-grade 44.1kHz stereo SFX
 * - Transparently supports both multi-file web mode AND single-file offline HTML (window.__INLINE_ASSETS__)
 */

const AUDIO_PREFS_KEY = 'ygo_synchro_audio_v3';

const BGM_MAX_GAIN = 0.6;
const SFX_MAX_GAIN = 0.78;

function resolveAsset(path) {
  return (window.__INLINE_ASSETS__ && window.__INLINE_ASSETS__[path]) || path;
}

export const BGM_PLAYLIST = [
  { id: 'bgm1', name: '疾驰星尘 · 史诗摇滚', src: './assets/audio/bgm.mp3' },
  { id: 'bgm2', name: '决胜时刻 · Boss 狂想', src: './assets/audio/bgm2.mp3' },
  { id: 'bgm3', name: '宿命对决 · 英雄战歌', src: './assets/audio/bgm3.mp3' },
  { id: 'bgm4', name: '极限同调 · 疾速交锋', src: './assets/audio/bgm4.mp3' },
];

const SFX_FILES = {
  draw: './assets/audio/draw.wav',
  place: './assets/audio/place.wav',
  summon: './assets/audio/summon.wav',
  synchro: './assets/audio/synchro.wav',
  chain: './assets/audio/chain.wav',
  attack: './assets/audio/attack.wav',
  destroy: './assets/audio/destroy.wav',
  damage: './assets/audio/damage.wav',
  heal: './assets/audio/heal.wav',
  victory: './assets/audio/victory.wav',
  defeat: './assets/audio/defeat.wav',
  click: './assets/audio/click.wav',
};

function loadAudioPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIO_PREFS_KEY) || '{}');
    return {
      bgmVol: typeof raw.bgmVol === 'number' ? raw.bgmVol : 0.16,
      sfxVol: typeof raw.sfxVol === 'number' ? raw.sfxVol : 0.36,
      bgmMuted: Boolean(raw.bgmMuted),
      sfxMuted: Boolean(raw.sfxMuted),
    };
  } catch {
    return { bgmVol: 0.16, sfxVol: 0.36, bgmMuted: false, sfxMuted: false };
  }
}

class AudioManager {
  constructor() {
    this.prefs = loadAudioPrefs();
    this.trackIndex = Math.floor(Math.random() * BGM_PLAYLIST.length);
    this.bgm = new Audio();
    this.bgm.loop = false; // Rotate through all 4 tracks automatically!
    this.bgm.preload = 'none';
    this.loadedTrackId = null;
    this.bgmStarted = false;
    this.inDuel = false;
    this.sfxPool = new Map();
    this.onTrackChange = null;

    this.bgm.addEventListener('ended', () => {
      if (this.inDuel && !this.prefs.bgmMuted && this.prefs.bgmVol > 0) {
        this.nextTrack(true);
      }
    });

    // Unlock audio smoothly on first user interaction
    const unlock = () => {
      if (this.inDuel && !this.bgmStarted && !this.prefs.bgmMuted && this.prefs.bgmVol > 0) {
        this.playBgm();
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  getCurrentTrack() {
    return BGM_PLAYLIST[this.trackIndex] || BGM_PLAYLIST[0];
  }

  loadCurrentTrackSrc() {
    const track = this.getCurrentTrack();
    const resolved = resolveAsset(track.src);
    if (this.loadedTrackId !== track.id) {
      this.bgm.src = resolved;
      this.loadedTrackId = track.id;
    }
  }

  savePrefs() {
    try {
      localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(this.prefs));
    } catch {}
  }

  syncBgmVolume() {
    const vol = this.prefs.bgmMuted ? 0 : Math.max(0, Math.min(1, this.prefs.bgmVol)) * BGM_MAX_GAIN;
    this.bgm.volume = vol;
    if (vol === 0 && !this.bgm.paused) {
      this.bgm.pause();
    } else if (vol > 0 && this.inDuel && this.bgm.paused) {
      this.playBgm();
    }
  }

  setBgmVolume(val) {
    this.prefs.bgmVol = Math.max(0, Math.min(1, Number(val)));
    if (this.prefs.bgmVol > 0) this.prefs.bgmMuted = false;
    this.savePrefs();
    this.syncBgmVolume();
  }

  setSfxVolume(val) {
    this.prefs.sfxVol = Math.max(0, Math.min(1, Number(val)));
    if (this.prefs.sfxVol > 0) this.prefs.sfxMuted = false;
    this.savePrefs();
  }

  toggleBgmMute() {
    this.prefs.bgmMuted = !this.prefs.bgmMuted;
    this.savePrefs();
    this.syncBgmVolume();
    return this.prefs.bgmMuted;
  }

  toggleSfxMute() {
    this.prefs.sfxMuted = !this.prefs.sfxMuted;
    this.savePrefs();
    return this.prefs.sfxMuted;
  }

  playBgm(rotateForNewDuel = false) {
    this.inDuel = true;
    if (rotateForNewDuel && this.bgmStarted) {
      this.trackIndex = (this.trackIndex + 1) % BGM_PLAYLIST.length;
    }
    this.loadCurrentTrackSrc();
    if (this.prefs.bgmMuted || this.prefs.bgmVol <= 0) return;
    this.bgm.volume = Math.max(0, Math.min(1, this.prefs.bgmVol)) * BGM_MAX_GAIN;
    const p = this.bgm.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        this.bgmStarted = true;
        this.onTrackChange?.(this.getCurrentTrack(), this.trackIndex);
      }).catch(() => {});
    }
  }

  nextTrack(autoPlay = true) {
    this.trackIndex = (this.trackIndex + 1) % BGM_PLAYLIST.length;
    this.bgm.pause();
    this.loadedTrackId = null;
    this.loadCurrentTrackSrc();
    this.bgm.currentTime = 0;
    this.onTrackChange?.(this.getCurrentTrack(), this.trackIndex);
    if (autoPlay && !this.prefs.bgmMuted && this.prefs.bgmVol > 0) {
      this.inDuel = true;
      this.bgm.volume = Math.max(0, Math.min(1, this.prefs.bgmVol)) * BGM_MAX_GAIN;
      this.bgm.play().catch(() => {});
    }
    return this.getCurrentTrack();
  }

  pauseBgm() {
    this.bgm.pause();
  }

  playSfx(name, rate = 1.0) {
    if (this.prefs.sfxMuted || this.prefs.sfxVol <= 0) return;
    const srcPath = SFX_FILES[name];
    if (!srcPath) return;

    let entry = this.sfxPool.get(name);
    if (!entry) {
      const resolved = resolveAsset(srcPath);
      entry = {
        list: [0, 1].map(() => {
          const a = new Audio(resolved);
          a.preload = 'auto';
          return a;
        }),
        idx: 0,
      };
      this.sfxPool.set(name, entry);
    }

    const audio = entry.list[entry.idx];
    entry.idx = (entry.idx + 1) % entry.list.length;
    try {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = Math.max(0, Math.min(1, this.prefs.sfxVol)) * SFX_MAX_GAIN;
      audio.playbackRate = rate;
      audio.play().catch(() => {});
    } catch {}
  }
}

export const YgoAudio = new AudioManager();

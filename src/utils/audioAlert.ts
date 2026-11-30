/**
 * Centralized Audio Alert Manager for Batchelor's Cafe POS
 *
 * Supports restaurant-configurable custom notification sounds (WAV, MP3, OGG)
 * with volume control, sound toggle, and continuous looping alarm for NEW QR orders.
 *
 * Loops until all NEW orders are accepted or dismissed.
 */

import {
  subscribeSoundSettings,
  getLocalSoundSettings,
} from '../services/soundSettingsService';
import { OrderNotificationSoundSettings, DEFAULT_SOUND_SETTINGS } from '../types/soundSettingsTypes';

let sharedAudioElement: HTMLAudioElement | null = null;
let isUnlocked = false;
let isAlertLooping = false;
let currentSoundSettings: OrderNotificationSoundSettings = getLocalSoundSettings();

const statusListeners = new Set<(unlocked: boolean) => void>();

function notifyListeners() {
  statusListeners.forEach((fn) => fn(isUnlocked));
}

export function isAudioUnlocked(): boolean {
  return isUnlocked;
}

export function subscribeAudioStatus(callback: (unlocked: boolean) => void): () => void {
  statusListeners.add(callback);
  callback(isAudioUnlocked());
  return () => {
    statusListeners.delete(callback);
  };
}

/**
 * Update the audio element source and volume whenever settings change
 */
function applySoundSettingsToAudioElement(audio: HTMLAudioElement) {
  try {
    const targetSrc = currentSoundSettings.soundUrl || DEFAULT_SOUND_SETTINGS.soundUrl;
    if (audio.src !== targetSrc && !audio.src.endsWith(targetSrc)) {
      const wasPlaying = isAlertLooping;
      audio.src = targetSrc;
      audio.load();
      if (wasPlaying && currentSoundSettings.isEnabled) {
        audio.play().catch(() => {});
      }
    }
    audio.volume = Math.max(0, Math.min(1, currentSoundSettings.volume ?? 0.9));
  } catch (err) {
    console.warn('Error applying sound settings to audio element:', err);
  }
}

/**
 * Initialize and return the singleton HTMLAudioElement
 */
export function getOrCreateAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;

  if (!sharedAudioElement) {
    try {
      sharedAudioElement = new Audio(currentSoundSettings.soundUrl || DEFAULT_SOUND_SETTINGS.soundUrl);
      sharedAudioElement.preload = 'auto';
      sharedAudioElement.loop = true;
      sharedAudioElement.volume = Math.max(0, Math.min(1, currentSoundSettings.volume ?? 0.9));

      // Handle loading errors by falling back to default WAV
      sharedAudioElement.onerror = () => {
        if (sharedAudioElement && sharedAudioElement.src !== DEFAULT_SOUND_SETTINGS.soundUrl) {
          console.warn('Custom sound failed to load, falling back to default sound.');
          sharedAudioElement.src = DEFAULT_SOUND_SETTINGS.soundUrl;
          sharedAudioElement.load();
        }
      };
    } catch (e) {
      console.warn('Could not initialize HTMLAudioElement:', e);
    }
  }
  return sharedAudioElement;
}

// Subscribe to real-time sound settings changes across devices
if (typeof window !== 'undefined') {
  try {
    subscribeSoundSettings('batchelors_cafe', (newSettings) => {
      currentSoundSettings = newSettings;
      if (sharedAudioElement) {
        applySoundSettingsToAudioElement(sharedAudioElement);
      }
    });
  } catch (err) {
    console.warn('Could not initialize sound settings subscription:', err);
  }
}

/**
 * Unlock Audio context/playback on staff interaction (e.g. clicking Enable Order Alerts)
 */
export async function unlockAudioContext(): Promise<boolean> {
  try {
    const audioEl = getOrCreateAudioElement();
    if (audioEl) {
      audioEl.load();
      const playPromise = audioEl.play();
      if (playPromise !== undefined) {
        await playPromise
          .then(() => {
            if (!isAlertLooping) {
              audioEl.pause();
              audioEl.currentTime = 0;
            }
          })
          .catch((err) => {
            console.warn('Audio unlock play was prevented by browser:', err);
          });
      }
    }

    isUnlocked = true;
    notifyListeners();
    return true;
  } catch (err) {
    console.warn('Could not unlock audio context:', err);
    return false;
  }
}

// Auto-register user interaction listeners for browser audio policy unlocking
if (typeof window !== 'undefined') {
  const autoUnlock = () => {
    unlockAudioContext().then((success) => {
      if (success) {
        window.removeEventListener('click', autoUnlock);
        window.removeEventListener('keydown', autoUnlock);
        window.removeEventListener('touchstart', autoUnlock);
      }
    });
  };
  window.addEventListener('click', autoUnlock, { passive: true });
  window.addEventListener('keydown', autoUnlock, { passive: true });
  window.addEventListener('touchstart', autoUnlock, { passive: true });
}

/**
 * Play a single one-shot preview chime (with optional custom URL and volume)
 */
export async function playOrderAlertPreview(customUrl?: string, volume?: number): Promise<void> {
  try {
    const previewSrc = customUrl || currentSoundSettings.soundUrl || DEFAULT_SOUND_SETTINGS.soundUrl;
    const previewVolume = volume !== undefined ? volume : (currentSoundSettings.volume ?? 0.9);

    const previewAudio = new Audio(previewSrc);
    previewAudio.volume = Math.max(0, Math.min(1, previewVolume));
    previewAudio.loop = false;

    const playPromise = previewAudio.play();
    if (playPromise !== undefined) {
      await playPromise
        .then(() => {
          isUnlocked = true;
          notifyListeners();
        })
        .catch((e) => {
          console.warn('Preview sound prevented by browser policy:', e);
          throw e;
        });
    }
  } catch (err) {
    console.warn('Error playing preview sound:', err);
    throw err;
  }
}

/**
 * Play a single one-shot test chime of the active sound
 */
export async function playOrderAlertChime() {
  await playOrderAlertPreview();
}

/**
 * Start continuous looping QR Order alert.
 * Uses the shared HTMLAudioElement with loop = true.
 * Continues ringing until stopped via stopQRAlert().
 */
export function startQRAlert() {
  // If sound is disabled in settings, do not ring
  if (!currentSoundSettings.isEnabled) {
    return;
  }

  if (isAlertLooping) return;
  isAlertLooping = true;

  const audioEl = getOrCreateAudioElement();
  if (audioEl) {
    applySoundSettingsToAudioElement(audioEl);
    audioEl.loop = true;
    audioEl.currentTime = 0;
    const playPromise = audioEl.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          isUnlocked = true;
          notifyListeners();
        })
        .catch((err) => {
          console.warn('Audio element play prevented by browser policy (staff must click Enable Order Alerts):', err);
        });
    }
  }
}

/**
 * Stop continuous looping QR Order alert immediately.
 * Pauses the shared audio element and resets currentTime to 0.
 */
export function stopQRAlert() {
  isAlertLooping = false;

  if (sharedAudioElement) {
    try {
      sharedAudioElement.pause();
      sharedAudioElement.currentTime = 0;
      sharedAudioElement.loop = false;
    } catch (e) {
      console.warn('Error pausing shared audio element:', e);
    }
  }
}

/**
 * Central QR Alert Synchronizer:
 * - If pendingNewCount > 0: Ensures continuous looping alarm is active.
 * - If pendingNewCount === 0: Immediately stops the alarm.
 */
export function syncQRAlert(pendingNewCount: number) {
  if (pendingNewCount > 0 && currentSoundSettings.isEnabled) {
    if (!isAlertLooping) {
      startQRAlert();
    }
  } else {
    if (isAlertLooping) {
      stopQRAlert();
    }
  }
}

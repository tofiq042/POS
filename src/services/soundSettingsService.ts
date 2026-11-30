import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { OrderNotificationSoundSettings, DEFAULT_SOUND_SETTINGS } from '../types/soundSettingsTypes';
import { removeUndefinedValues } from './firestoreService';

const SOUND_STORAGE_KEY_PREFIX = 'batchelors_cafe_sound_settings_';

/**
 * Load sound settings from local cache
 */
export function getLocalSoundSettings(restaurantId: string = 'batchelors_cafe'): OrderNotificationSoundSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SOUND_SETTINGS, restaurantId };
  try {
    const raw = localStorage.getItem(`${SOUND_STORAGE_KEY_PREFIX}${restaurantId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_SOUND_SETTINGS,
        ...parsed,
        restaurantId,
      };
    }
  } catch (e) {
    console.warn('Failed to parse sound settings from localStorage:', e);
  }
  return { ...DEFAULT_SOUND_SETTINGS, restaurantId };
}

/**
 * Save sound settings to local cache
 */
export function setLocalSoundSettings(settings: OrderNotificationSoundSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      `${SOUND_STORAGE_KEY_PREFIX}${settings.restaurantId}`,
      JSON.stringify(settings)
    );
  } catch (e) {
    console.warn('Failed to save sound settings to localStorage:', e);
  }
}

/**
 * Fetch sound settings from Firestore with local fallback
 */
export async function getSoundSettingsFromFirestore(
  restaurantId: string = 'batchelors_cafe'
): Promise<OrderNotificationSoundSettings> {
  try {
    const docRef = doc(db, 'restaurant_settings', `${restaurantId}_sound`);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as Partial<OrderNotificationSoundSettings>;
      const merged: OrderNotificationSoundSettings = {
        ...DEFAULT_SOUND_SETTINGS,
        ...data,
        restaurantId,
      };
      setLocalSoundSettings(merged);
      return merged;
    }
  } catch (error) {
    console.warn('Could not fetch sound settings from Firestore:', error);
  }
  return getLocalSoundSettings(restaurantId);
}

/**
 * Save sound settings to Firestore & localStorage
 */
export async function saveSoundSettingsToFirestore(
  settings: OrderNotificationSoundSettings
): Promise<void> {
  const cleanSettings = removeUndefinedValues({
    ...settings,
    updatedAt: new Date().toISOString(),
  });

  // 1. Save to local storage for immediate offline/client use
  setLocalSoundSettings(cleanSettings as OrderNotificationSoundSettings);

  // 2. Persist to Firestore scoped by restaurantId
  try {
    const docRef = doc(db, 'restaurant_settings', `${settings.restaurantId}_sound`);
    await setDoc(
      docRef,
      {
        ...cleanSettings,
        updatedAtTimestamp: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    console.error('Failed to save sound settings to Firestore:', error);
  }
}

/**
 * Real-time subscription to restaurant notification sound settings
 */
export function subscribeSoundSettings(
  restaurantId: string = 'batchelors_cafe',
  onUpdate: (settings: OrderNotificationSoundSettings) => void
): () => void {
  // Emit initial local value immediately
  onUpdate(getLocalSoundSettings(restaurantId));

  const docRef = doc(db, 'restaurant_settings', `${restaurantId}_sound`);
  return onSnapshot(
    docRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<OrderNotificationSoundSettings>;
        const merged: OrderNotificationSoundSettings = {
          ...DEFAULT_SOUND_SETTINGS,
          ...data,
          restaurantId,
        };
        setLocalSoundSettings(merged);
        onUpdate(merged);
      }
    },
    (err) => {
      console.warn('Sound settings subscription error:', err);
    }
  );
}

/**
 * Validate and read audio file as base64 data URL
 */
export function readAudioFileAsDataUrl(file: File): Promise<{
  dataUrl: string;
  fileType: string;
  fileSize: number;
  fileName: string;
}> {
  return new Promise((resolve, reject) => {
    const validTypes = ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/mp3', 'audio/mpeg', 'audio/ogg', 'audio/webm'];
    const validExtensions = ['.wav', '.mp3', '.ogg', '.webm'];

    const extMatch = validExtensions.some((ext) => file.name.toLowerCase().endsWith(ext));
    if (!validTypes.includes(file.type) && !extMatch) {
      return reject(
        new Error(
          `Unsupported audio format (${file.type || 'unknown'}). Please upload a WAV, MP3, or OGG file.`
        )
      );
    }

    const maxSizeBytes = 2.5 * 1024 * 1024; // 2.5 MB maximum
    if (file.size > maxSizeBytes) {
      return reject(
        new Error(
          `File size (${(file.size / 1024 / 1024).toFixed(2)} MB) exceeds maximum limit of 2.5 MB.`
        )
      );
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve({
          dataUrl: reader.result,
          fileType: file.type || 'audio/wav',
          fileSize: file.size,
          fileName: file.name,
        });
      } else {
        reject(new Error('Failed to read audio file into Data URL.'));
      }
    };
    reader.onerror = () => reject(new Error('File reader encountered an error.'));
    reader.readAsDataURL(file);
  });
}

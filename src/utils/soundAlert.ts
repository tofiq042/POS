/**
 * Audio Alert Bridge for Batchelor's Cafe POS
 * Proxies to centralized src/utils/audioAlert.ts
 */

export {
  isAudioUnlocked,
  subscribeAudioStatus,
  getOrCreateAudioElement,
  unlockAudioContext,
  playOrderAlertChime,
  startQRAlert,
  stopQRAlert,
  syncQRAlert,
} from './audioAlert';

export interface OrderNotificationSoundSettings {
  restaurantId: string;
  isEnabled: boolean;
  soundName: string;
  soundUrl: string; // URL path or base64 data URL
  soundType: 'default' | 'custom';
  fileType?: string;
  fileSize?: number;
  volume: number; // 0.0 to 1.0
  updatedAt: string;
}

export const DEFAULT_SOUND_SETTINGS: OrderNotificationSoundSettings = {
  restaurantId: 'batchelors_cafe',
  isEnabled: true,
  soundName: 'Swiggy Alert (Default WAV)',
  soundUrl: '/audio/swiggy_new_order.wav',
  soundType: 'default',
  fileType: 'audio/wav',
  volume: 0.9,
  updatedAt: new Date().toISOString(),
};

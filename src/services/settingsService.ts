import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  Timestamp
} from 'firebase/firestore';
import { db } from '../configs/firebase';
import type { AdminSettings, AlertThresholds, NotificationPreferences } from '../types/alert';
import { message } from 'antd';

const SETTINGS_DOC = 'adminSettings/global';

const DEFAULT_SETTINGS: Omit<AdminSettings, 'id' | 'lastUpdated' | 'updatedBy'> = {
  thresholds: {
    pH: {
      min: 6.5,
      max: 8.5
    },
    tds: {
      max: 500
    },
    turbidity: {
      max: 5
    }
  },
  notificationPreferences: {
    email: true,
    push: false,
    alertTypes: ['pH', 'tds', 'turbidity']
  },
  retentionPolicyDays: 90,
  mqttRefreshInterval: 5000
};

export const settingsService = {
  // Get current settings
  getSettings: async (): Promise<AdminSettings> => {
    try {
      const docRef = doc(db, SETTINGS_DOC);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        // Initialize with default settings if not exists
        const initialSettings: AdminSettings = {
          id: 'global',
          ...DEFAULT_SETTINGS,
          lastUpdated: Timestamp.now(),
          updatedBy: 'system'
        };
        await setDoc(docRef, initialSettings);
        return initialSettings;
      }

      return { id: docSnap.id, ...docSnap.data() } as AdminSettings;
    } catch (error) {
      console.error('Error fetching settings:', error);
      message.error('Failed to fetch settings');
      throw error;
    }
  },

  // Update thresholds
  updateThresholds: async (thresholds: AlertThresholds, userId: string) => {
    try {
      const docRef = doc(db, SETTINGS_DOC);
      await updateDoc(docRef, {
        thresholds,
        lastUpdated: Timestamp.now(),
        updatedBy: userId
      });
    } catch (error) {
      console.error('Error updating thresholds:', error);
      throw error;
    }
  },

  // Update notification preferences
  updateNotificationPreferences: async (
    preferences: NotificationPreferences,
    userId: string
  ) => {
    try {
      const docRef = doc(db, SETTINGS_DOC);
      await updateDoc(docRef, {
        notificationPreferences: preferences,
        lastUpdated: Timestamp.now(),
        updatedBy: userId
      });
    } catch (error) {
      console.error('Error updating notification preferences:', error);
      throw error;
    }
  },

  // Update MQTT refresh interval
  updateMqttRefreshInterval: async (interval: number, userId: string) => {
    try {
      const docRef = doc(db, SETTINGS_DOC);
      await updateDoc(docRef, {
        mqttRefreshInterval: interval,
        lastUpdated: Timestamp.now(),
        updatedBy: userId
      });
    } catch (error) {
      console.error('Error updating MQTT refresh interval:', error);
      throw error;
    }
  },

  // Update retention policy
  updateRetentionPolicy: async (days: number, userId: string) => {
    try {
      const docRef = doc(db, SETTINGS_DOC);
      await updateDoc(docRef, {
        retentionPolicyDays: days,
        lastUpdated: Timestamp.now(),
        updatedBy: userId
      });
    } catch (error) {
      console.error('Error updating retention policy:', error);
      throw error;
    }
  }
};
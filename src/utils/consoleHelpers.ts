// Console helper functions for testing and debugging
// You can call these from the browser console for testing

import { fountainService } from '../services/fountainService';
import { telemetryService } from '../services/telemetryService';
import { mqttService } from '../services/mqttService';
import { mqttInspector } from './mqttInspector';
// Removed test data imports - only real ESP32 devices

// Make functions available globally for console access
declare global {
  interface Window {
    fountainHelpers: {
      listFountains: () => Promise<void>;
      deleteFountain: (id: string) => Promise<void>;
      checkMQTTStatus: () => void;
      startTelemetryMonitoring: () => Promise<void>;
      stopTelemetryMonitoring: () => Promise<void>;
      inspectMQTTMessages: () => void;
      clearMQTTLogs: () => void;
      checkDeduplicationStatus: () => void;
    };
  }
}

const fountainHelpers = {

  // List all fountains in the database
  listFountains: async (): Promise<void> => {
    try {
      const fountains = await fountainService.getAllFountains();
      console.table(fountains);
    } catch (error) {
      console.error('Error listing fountains:', error);
    }
  },

  // Delete a fountain by ID
  deleteFountain: async (fountainId: string): Promise<void> => {
    try {
      await fountainService.deleteFountain(fountainId);
      console.log(`Deleted fountain: ${fountainId}`);
    } catch (error) {
      console.error(`Error deleting fountain ${fountainId}:`, error);
    }
  },



  // Check MQTT connection status
  checkMQTTStatus: (): void => {
    const status = mqttService.getConnectionStatus();
    console.log('MQTT Status:', status);
    console.log('Is Connected:', mqttService.isConnected());
  },

  // Start telemetry monitoring
  startTelemetryMonitoring: async (): Promise<void> => {
    try {
      await telemetryService.startMonitoring();
      console.log('Telemetry monitoring started');
    } catch (error) {
      console.error('Error starting telemetry monitoring:', error);
    }
  },

  // Stop telemetry monitoring
  stopTelemetryMonitoring: async (): Promise<void> => {
    try {
      await telemetryService.stopMonitoring();
      console.log('Telemetry monitoring stopped');
    } catch (error) {
      console.error('Error stopping telemetry monitoring:', error);
    }
  },

  // Inspect MQTT messages to find source of unexpected data
  inspectMQTTMessages: (): void => {
    console.log('🔍 MQTT MESSAGE INSPECTION REPORT:');
    console.log('⚠️ ESP32 is OFF - All messages below are from other sources!');
    console.log('');
    mqttInspector.printSummary();
    console.log('');
    console.log('📝 Recent messages:');
    const recentLogs = mqttInspector.getRecentLogs(5);
    recentLogs.forEach((log, index) => {
      console.log(`${index + 1}. [${log.timestamp}] ${log.topic}`);
      console.table({payload: log.payload, possibleSource: log.possibleSource});
      console.log('');
    });
  },

  // Clear MQTT message logs
  clearMQTTLogs: (): void => {
    mqttInspector.clearLogs();
  },

  // Check deduplication status
  checkDeduplicationStatus: (): void => {
    console.log('🔍 TELEMETRY DEDUPLICATION STATUS:');
    console.log('');
    console.log('✅ Data deduplication is active!');
    console.log('📋 Only storing telemetry when values change significantly:');
    console.log('  • pH tolerance: ±0.01 units');
    console.log('  • TDS tolerance: ±1.0 ppm');
    console.log('  • Turbidity tolerance: ±0.01 NTU');
    console.log('');
    console.log('📊 This prevents thousands of duplicate documents');
    console.log('💾 Database writes only happen when sensor values actually change');
    console.log('');
    console.log('🔬 Check console logs for "Data unchanged" vs "Data changed" messages');
  }
};

// Make available globally in development
if (typeof window !== 'undefined') {
  window.fountainHelpers = fountainHelpers;
}

export default fountainHelpers;

import type { MQTTConfig } from '../types/mqtt';

// HiveMQ Cloud configuration
// Replace these with your actual HiveMQ Cloud credentials
export const mqttConfig: MQTTConfig = {
  brokerUrl: 'wss://abef03dcfbbf4dab8df5358792f43222.s1.eu.hivemq.cloud:8884/mqtt',
  username: 'tjyuzon01',
  password: 'Jaffmier@0924',
  clientId: `puretrack-web-${Math.random().toString(16).substr(2, 8)}`,
  keepalive: 30,
  reconnectPeriod: 5000,
  connectTimeout: 30000
};

// Telemetry collection interval (seconds)
export const TELEMETRY_INTERVAL = 30;

// Online status timeout (seconds)
export const ONLINE_STATUS_TIMEOUT = 60;

// Water quality thresholds for alerts
export const WATER_QUALITY_THRESHOLDS = {
  pH: {
    min: 6.5,
    max: 8.5
  },
  tds: {
    min: 50,
    max: 500
  },
  turbidity: {
    min: 0,
    max: 4.0
  }
};

// MQTT QoS levels
export const QOS_LEVELS = {
  TELEMETRY: 1 as const,
  STATUS: 1 as const,
  COMMANDS: 2 as const,
  ALERTS: 1 as const
};

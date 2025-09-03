export interface MQTTConfig {
  brokerUrl: string;
  username?: string;
  password?: string;
  clientId: string;
  keepalive: number;
  reconnectPeriod: number;
  connectTimeout: number;
}

export interface MQTTSubscription {
  topic: string;
  qos: 0 | 1 | 2;
}

export interface MQTTConnectionStatus {
  connected: boolean;
  connecting: boolean;
  error: string | null;
  lastConnected: string | null;
  reconnectAttempts: number;
}

export interface MQTTMessage {
  topic: string;
  payload: string;
  qos: 0 | 1 | 2;
  retain: boolean;
  timestamp: string;
}

// MQTT Topics structure
export interface MQTTTopics {
  telemetry: (fountainId: string) => string;
  status: (fountainId: string) => string;
  command: (fountainId: string) => string;
  alerts: string;
  heartbeat: (fountainId: string) => string;
}

export const MQTT_TOPICS: MQTTTopics = {
  telemetry: (fountainId: string) => `fountains/${fountainId}/telemetry`,
  status: (fountainId: string) => `fountains/${fountainId}/status`,
  command: (fountainId: string) => `fountains/${fountainId}/command`,
  alerts: 'system/alerts',
  heartbeat: (fountainId: string) => `fountains/${fountainId}/heartbeat`
};

export interface DeviceCommand {
  command: 'start_reading' | 'stop_reading' | 'calibrate' | 'reset' | 'maintenance_mode';
  parameters?: Record<string, any>;
  timestamp: string;
  requestId: string;
}

export interface DeviceStatus {
  fountainId: string;
  online: boolean;
  lastSeen: string;
  firmware: string;
  batteryLevel?: number;
  signalStrength?: number;
  error?: string;
}

// MQTT payload structure
export interface MQTTTelemetryPayload {
  fountainId: string;
  timestamp: string;
  pH: number;
  tds: number;
  turbidity: number;
  deviceId?: string;
}

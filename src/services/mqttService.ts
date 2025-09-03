import mqtt from 'mqtt';
import type { MqttClient } from 'mqtt';
import type { 
  MQTTConnectionStatus, 
  MQTTMessage, 
  MQTTSubscription, 
  DeviceCommand
} from '../types/mqtt';
import { MQTT_TOPICS } from '../types/mqtt';
import type { MQTTTelemetryPayload } from '../types/mqtt';
import { mqttConfig, QOS_LEVELS } from '../configs/mqtt';
import { mqttInspector } from '../utils/mqttInspector';

export class MQTTService {
  private client: MqttClient | null = null;
  private connectionStatus: MQTTConnectionStatus = {
    connected: false,
    connecting: false,
    error: null,
    lastConnected: null,
    reconnectAttempts: 0
  };
  private messageHandlers: Map<string, (message: MQTTMessage) => void> = new Map();
  private subscriptions: Set<string> = new Set();

  constructor() {
    this.initializeClient();
  }

  private initializeClient(): void {
    try {
      this.connectionStatus.connecting = true;
      this.connectionStatus.error = null;

      this.client = mqtt.connect(mqttConfig.brokerUrl, {
        username: mqttConfig.username,
        password: mqttConfig.password,
        clientId: mqttConfig.clientId,
        keepalive: mqttConfig.keepalive,
        reconnectPeriod: mqttConfig.reconnectPeriod,
        connectTimeout: mqttConfig.connectTimeout,
        clean: true,
        rejectUnauthorized: true
      });

      this.setupEventHandlers();
    } catch (error) {
      console.error('Failed to initialize MQTT client:', error);
      this.connectionStatus.connecting = false;
      this.connectionStatus.error = error instanceof Error ? error.message : 'Unknown error';
    }
  }

  private setupEventHandlers(): void {
    if (!this.client) return;

    this.client.on('connect', () => {
      console.log('Connected to MQTT broker');
      this.connectionStatus.connected = true;
      this.connectionStatus.connecting = false;
      this.connectionStatus.error = null;
      this.connectionStatus.lastConnected = new Date().toISOString();
      this.connectionStatus.reconnectAttempts = 0;

      // Resubscribe to topics after reconnection
      this.resubscribeToTopics();
    });

    this.client.on('disconnect', () => {
      console.log('Disconnected from MQTT broker');
      this.connectionStatus.connected = false;
      this.connectionStatus.connecting = false;
    });

    this.client.on('reconnect', () => {
      console.log('Reconnecting to MQTT broker...');
      this.connectionStatus.connecting = true;
      this.connectionStatus.reconnectAttempts++;
    });

    this.client.on('error', (error) => {
      console.error('MQTT connection error:', error);
      this.connectionStatus.connected = false;
      this.connectionStatus.connecting = false;
      this.connectionStatus.error = error.message;
    });

    this.client.on('message', (topic, payload, packet) => {
      const message: MQTTMessage = {
        topic,
        payload: payload.toString(),
        qos: packet.qos,
        retain: packet.retain,
        timestamp: new Date().toISOString()
      };

      // Log and inspect the message
      mqttInspector.logMessage(topic, payload.toString());

      this.handleMessage(message);
    });
  }

  private handleMessage(message: MQTTMessage): void {
    // Route message to appropriate handler
    const handlers = Array.from(this.messageHandlers.entries());
    
    for (const [pattern, handler] of handlers) {
      if (this.topicMatches(pattern, message.topic)) {
        try {
          handler(message);
        } catch (error) {
          console.error(`Error handling message for topic ${message.topic}:`, error);
        }
      }
    }
  }

  private topicMatches(pattern: string, topic: string): boolean {
    // Convert MQTT wildcards to regex
    const regexPattern = pattern
      .replace(/\+/g, '[^/]+')  // + matches single level
      .replace(/#/g, '.*');     // # matches multiple levels
    
    return new RegExp(`^${regexPattern}$`).test(topic);
  }

  private resubscribeToTopics(): void {
    if (!this.client?.connected) return;

    for (const topic of this.subscriptions) {
      this.client.subscribe(topic, { qos: QOS_LEVELS.TELEMETRY }, (error) => {
        if (error) {
          console.error(`Failed to resubscribe to ${topic}:`, error);
        }
      });
    }
  }

  // Public API methods
  public subscribe(subscription: MQTTSubscription, handler: (message: MQTTMessage) => void): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.client) {
        reject(new Error('MQTT client not initialized'));
        return;
      }

      this.client.subscribe(subscription.topic, { qos: subscription.qos }, (error) => {
        if (error) {
          console.error(`Failed to subscribe to ${subscription.topic}:`, error);
          reject(error);
        } else {
          console.log(`Subscribed to ${subscription.topic}`);
          this.subscriptions.add(subscription.topic);
          this.messageHandlers.set(subscription.topic, handler);
          resolve();
        }
      });
    });
  }

  public unsubscribe(topic: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.client) {
        reject(new Error('MQTT client not initialized'));
        return;
      }

      this.client.unsubscribe(topic, (error) => {
        if (error) {
          console.error(`Failed to unsubscribe from ${topic}:`, error);
          reject(error);
        } else {
          console.log(`Unsubscribed from ${topic}`);
          this.subscriptions.delete(topic);
          this.messageHandlers.delete(topic);
          resolve();
        }
      });
    });
  }

  public publish(topic: string, payload: string | object, qos: 0 | 1 | 2 = 1): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.client) {
        reject(new Error('MQTT client not initialized'));
        return;
      }

      const message = typeof payload === 'string' ? payload : JSON.stringify(payload);

      this.client.publish(topic, message, { qos }, (error) => {
        if (error) {
          console.error(`Failed to publish to ${topic}:`, error);
          reject(error);
        } else {
          console.log(`Published to ${topic}`);
          resolve();
        }
      });
    });
  }

  // Specialized methods for fountain operations
  public subscribeToFountainTelemetry(fountainId: string, handler: (data: MQTTTelemetryPayload) => void): Promise<void> {
    const topic = MQTT_TOPICS.telemetry(fountainId);
    
    return this.subscribe(
      { topic, qos: QOS_LEVELS.TELEMETRY },
      (message) => {
        try {
          const telemetryData: MQTTTelemetryPayload = JSON.parse(message.payload);
          handler(telemetryData);
        } catch (error) {
          console.error('Failed to parse telemetry data:', error);
        }
      }
    );
  }

  public subscribeToAllFountainTelemetry(handler: (data: MQTTTelemetryPayload) => void): Promise<void> {
    const topic = 'fountains/+/telemetry';
    
    return this.subscribe(
      { topic, qos: QOS_LEVELS.TELEMETRY },
      (message) => {
        try {
          const telemetryData: MQTTTelemetryPayload = JSON.parse(message.payload);
          handler(telemetryData);
        } catch (error) {
          console.error('Failed to parse telemetry data:', error);
        }
      }
    );
  }

  public sendDeviceCommand(fountainId: string, command: DeviceCommand): Promise<void> {
    const topic = MQTT_TOPICS.command(fountainId);
    return this.publish(topic, command, QOS_LEVELS.COMMANDS);
  }

  public getConnectionStatus(): MQTTConnectionStatus {
    return { ...this.connectionStatus };
  }

  public isConnected(): boolean {
    return this.connectionStatus.connected;
  }

  public disconnect(): Promise<void> {
    return new Promise((resolve) => {
      if (this.client) {
        this.client.end(false, {}, () => {
          console.log('MQTT client disconnected');
          this.connectionStatus.connected = false;
          this.connectionStatus.connecting = false;
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  public reconnect(): void {
    if (this.client) {
      this.client.reconnect();
    } else {
      this.initializeClient();
    }
  }
}

// Singleton instance
export const mqttService = new MQTTService();

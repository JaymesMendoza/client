// MQTT Message Inspector - to identify sources of unexpected data

export interface MQTTMessageLog {
  timestamp: string;
  topic: string;
  payload: string;
  possibleSource: string;
  isExpected: boolean;
}

class MQTTInspector {
  private messageLogs: MQTTMessageLog[] = [];
  private maxLogs = 50;

  public logMessage(topic: string, payload: string): void {
    const log: MQTTMessageLog = {
      timestamp: new Date().toISOString(),
      topic,
      payload,
      possibleSource: this.identifyPossibleSource(topic, payload),
      isExpected: this.isExpectedMessage(topic, payload)
    };

    this.messageLogs.unshift(log);
    
    // Keep only recent logs
    if (this.messageLogs.length > this.maxLogs) {
      this.messageLogs = this.messageLogs.slice(0, this.maxLogs);
    }

    // Log unexpected messages prominently
    if (!log.isExpected) {
      console.warn('🚨 UNEXPECTED MQTT MESSAGE:');
      console.warn('🏷️ Topic:', topic);
      console.warn('📦 Payload:', payload);
      console.warn('🔍 Possible Source:', log.possibleSource);
      console.warn('⚠️ Your ESP32 is OFF - this data is from elsewhere!');
    }
  }

  private identifyPossibleSource(topic: string, payload: string): string {
    // Try to identify the source of the message
    
    if (topic.includes('fountain-001')) {
      return 'Previous ESP32 session (retained messages) or Another device using same ID';
    }
    
    if (payload.includes('deviceId')) {
      try {
        const data = JSON.parse(payload);
        if (data.deviceId) {
          return `Device ID: ${data.deviceId}`;
        }
      } catch (e) {
        // Not JSON
      }
    }

    if (topic.startsWith('fountains/') && topic.includes('/telemetry')) {
      return 'Water fountain device or simulator';
    }

    if (topic.startsWith('fountains/') && topic.includes('/status')) {
      return 'Device status update';
    }

    if (topic.startsWith('fountains/') && topic.includes('/heartbeat')) {
      return 'Device heartbeat/keepalive';
    }

    return 'Unknown source - could be retained messages, another device, or test data';
  }

  private isExpectedMessage(_topic: string, _payload: string): boolean {
    // Since ESP32 is OFF, no messages should be expected
    // All messages are unexpected when ESP32 is turned off
    return false;
  }

  public getRecentLogs(count: number = 10): MQTTMessageLog[] {
    return this.messageLogs.slice(0, count);
  }

  public getAllLogs(): MQTTMessageLog[] {
    return [...this.messageLogs];
  }

  public clearLogs(): void {
    this.messageLogs = [];
    console.log('📝 MQTT message logs cleared');
  }

  public printSummary(): void {
    console.log('📊 MQTT MESSAGE SUMMARY:');
    console.log(`Total messages: ${this.messageLogs.length}`);
    
    const topicCounts = this.messageLogs.reduce((acc, log) => {
      acc[log.topic] = (acc[log.topic] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    console.log('🏷️ Topics and counts:');
    Object.entries(topicCounts).forEach(([topic, count]) => {
      console.log(`  ${topic}: ${count} messages`);
    });

    const sources = [...new Set(this.messageLogs.map(log => log.possibleSource))];
    console.log('🔍 Possible sources identified:');
    sources.forEach(source => {
      console.log(`  - ${source}`);
    });
  }
}

export const mqttInspector = new MQTTInspector();

// Make available globally for debugging
declare global {
  interface Window {
    mqttInspector: typeof mqttInspector;
  }
}

if (typeof window !== 'undefined') {
  window.mqttInspector = mqttInspector;
}

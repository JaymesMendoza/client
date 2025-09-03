import { mqttService } from './mqttService';
import { fountainService } from './fountainService';
import type { MQTTTelemetryPayload } from '../types/mqtt';
import type { TelemetryData, Alert, AlertSeverity } from '../types/fountain';
import { WATER_QUALITY_THRESHOLDS, ONLINE_STATUS_TIMEOUT } from '../configs/mqtt';

export class TelemetryService {
  private isMonitoring = false;
  private fountainHeartbeats: Map<string, Date> = new Map();
  private onlineCheckInterval: NodeJS.Timeout | null = null;
  private alertCallbacks: Set<(alert: Alert) => void> = new Set();
  private lastTelemetryValues: Map<string, { pH: number; tds: number; turbidity: number }> = new Map();

  constructor() {
    this.setupHeartbeatMonitoring();
  }

  public async startMonitoring(): Promise<void> {
    if (this.isMonitoring) {
      console.log('Telemetry monitoring already started');
      return;
    }

    try {
      // Initialize last known values for existing fountains
      await this.initializeLastTelemetryValues();

      // Subscribe to all fountain telemetry
      await mqttService.subscribeToAllFountainTelemetry((data) => {
        this.handleTelemetryData(data);
      });

      // Subscribe to fountain status updates
      await mqttService.subscribe(
        { topic: 'fountains/+/status', qos: 1 },
        (message) => {
          this.handleStatusUpdate(message.topic, message.payload).catch(error => {
            console.error('Error in status update handler:', error);
          });
        }
      );

      // Subscribe to heartbeat messages
      await mqttService.subscribe(
        { topic: 'fountains/+/heartbeat', qos: 1 },
        (message) => {
          this.handleHeartbeat(message.topic, message.payload);
        }
      );

      this.isMonitoring = true;
      console.log('Telemetry monitoring started');
    } catch (error) {
      console.error('Failed to start telemetry monitoring:', error);
      throw new Error('Failed to start telemetry monitoring');
    }
  }

  public async stopMonitoring(): Promise<void> {
    if (!this.isMonitoring) {
      console.log('Telemetry monitoring not running');
      return;
    }

    try {
      // Unsubscribe from MQTT topics
      await mqttService.unsubscribe('fountains/+/telemetry');
      await mqttService.unsubscribe('fountains/+/status');
      await mqttService.unsubscribe('fountains/+/heartbeat');

      // Clear heartbeat monitoring
      if (this.onlineCheckInterval) {
        clearInterval(this.onlineCheckInterval);
        this.onlineCheckInterval = null;
      }

      this.fountainHeartbeats.clear();
      this.isMonitoring = false;
      console.log('Telemetry monitoring stopped');
    } catch (error) {
      console.error('Failed to stop telemetry monitoring:', error);
      throw new Error('Failed to stop telemetry monitoring');
    }
  }

  private async handleTelemetryData(mqttData: MQTTTelemetryPayload): Promise<void> {
    try {
      console.log('🔍 MQTT TELEMETRY RECEIVED:');
      console.log('📊 Data:', mqttData);
      console.log('🕒 Timestamp:', mqttData.timestamp);
      console.log('📡 Device ID:', mqttData.deviceId || 'Not specified');
      console.log('🌐 Source: Unknown (ESP32 is OFF - investigating source)');

      // Ensure fountain exists before processing telemetry (only for real ESP32 devices)
      await this.ensureFountainExists(mqttData.fountainId, mqttData);

      // Check if telemetry data has actually changed
      const hasDataChanged = this.hasDataChanged(mqttData.fountainId, {
        pH: mqttData.pH,
        tds: mqttData.tds,
        turbidity: mqttData.turbidity
      });

      if (!hasDataChanged) {
        console.log(`📋 Data unchanged for ${mqttData.fountainId} - skipping database write`);
        // Still update heartbeat even if data hasn't changed
        this.updateHeartbeat(mqttData.fountainId);
        return;
      }

      console.log(`📝 Data changed for ${mqttData.fountainId} - storing new reading`);

      // Convert MQTT data to Firestore format
      const telemetryData: TelemetryData = {
        timestamp: mqttData.timestamp,
        pH: mqttData.pH,
        tds: mqttData.tds,
        turbidity: mqttData.turbidity,
        isOnline: true // Device is online if sending data
      };

      // Store in Firestore only when data has changed
      await fountainService.addTelemetryData(mqttData.fountainId, telemetryData);

      // Update the last known values
      this.updateLastTelemetryValues(mqttData.fountainId, {
        pH: mqttData.pH,
        tds: mqttData.tds,
        turbidity: mqttData.turbidity
      });

      // Update heartbeat
      this.updateHeartbeat(mqttData.fountainId);

      // Check for threshold breaches and generate alerts
      await this.checkThresholds(mqttData.fountainId, telemetryData);

      console.log(`✅ Telemetry data processed and stored for fountain ${mqttData.fountainId}`);
    } catch (error) {
      console.error('Error handling telemetry data:', error);
    }
  }

  private async handleStatusUpdate(topic: string, payload: string): Promise<void> {
    try {
      const fountainId = this.extractFountainIdFromTopic(topic);
      const statusData = JSON.parse(payload);

      console.log(`Status update for fountain ${fountainId}:`, statusData);

      // Only process status updates for existing fountains (no auto-creation from status updates)
      const existingFountain = await fountainService.getFountain(fountainId);
      if (!existingFountain) {
        console.log(`Status update ignored - ESP32 device ${fountainId} not yet registered. Waiting for telemetry data...`);
        return;
      }

      // Ensure isOnline is a boolean, default to false if undefined
      const isOnline = typeof statusData.online === 'boolean' ? statusData.online : false;

      // Update fountain online status in Firestore
      await fountainService.updateFountainOnlineStatus(fountainId, isOnline);

      if (isOnline) {
        this.updateHeartbeat(fountainId);
      }
    } catch (error) {
      console.error('Error handling status update:', error);
    }
  }

  private handleHeartbeat(topic: string, _payload: string): void {
    try {
      const fountainId = this.extractFountainIdFromTopic(topic);
      console.log(`Heartbeat received from fountain ${fountainId}`);
      this.updateHeartbeat(fountainId);
    } catch (error) {
      console.error('Error handling heartbeat:', error);
    }
  }

  private extractFountainIdFromTopic(topic: string): string {
    const parts = topic.split('/');
    return parts[1]; // fountains/{fountainId}/...
  }

  private async ensureFountainExists(fountainId: string, telemetryData?: any): Promise<void> {
    try {
      // Check if fountain already exists
      const existingFountain = await fountainService.getFountain(fountainId);
      
      if (!existingFountain && telemetryData) {
        console.log(`Real ESP32 device discovered: ${fountainId}`);
        
        // Only auto-create when we have real telemetry data from ESP32
        // This ensures we only register actual hardware devices
        const fountainData = {
          name: `ESP32 Water Fountain ${fountainId}`,
          locationName: 'Auto-discovered ESP32 Device',
          installedAt: new Date().toISOString(),
          status: 'active' as const,
          isOnline: true,
          lastUpdated: new Date().toISOString()
        };

        await fountainService.createFountain(fountainData, fountainId);
        console.log(`✅ ESP32 device registered: ${fountainId}`);
        console.log(`📊 Device data: pH=${telemetryData.pH}, TDS=${telemetryData.tds}, Turbidity=${telemetryData.turbidity}`);
      }
    } catch (error) {
      console.error(`Error ensuring fountain exists for ${fountainId}:`, error);
      // Don't throw here - we want to continue processing even if auto-creation fails
    }
  }

  private updateHeartbeat(fountainId: string): void {
    this.fountainHeartbeats.set(fountainId, new Date());
  }

  private hasDataChanged(fountainId: string, newData: { pH: number; tds: number; turbidity: number }): boolean {
    const lastData = this.lastTelemetryValues.get(fountainId);
    
    if (!lastData) {
      // First time receiving data for this fountain
      return true;
    }

    // Define tolerance levels for each parameter to avoid storing tiny fluctuations
    const TOLERANCE = {
      pH: 0.01,      // 0.01 pH units
      tds: 1.0,      // 1 ppm
      turbidity: 0.01 // 0.01 NTU
    };

    // Check if any parameter has changed significantly
    const pHChanged = Math.abs(newData.pH - lastData.pH) > TOLERANCE.pH;
    const tdsChanged = Math.abs(newData.tds - lastData.tds) > TOLERANCE.tds;
    const turbidityChanged = Math.abs(newData.turbidity - lastData.turbidity) > TOLERANCE.turbidity;

    const hasChanged = pHChanged || tdsChanged || turbidityChanged;

    if (hasChanged) {
      console.log(`🔍 Data changes detected for ${fountainId}:`);
      if (pHChanged) console.log(`  pH: ${lastData.pH} → ${newData.pH}`);
      if (tdsChanged) console.log(`  TDS: ${lastData.tds} → ${newData.tds}`);
      if (turbidityChanged) console.log(`  Turbidity: ${lastData.turbidity} → ${newData.turbidity}`);
    }

    return hasChanged;
  }

  private updateLastTelemetryValues(fountainId: string, data: { pH: number; tds: number; turbidity: number }): void {
    this.lastTelemetryValues.set(fountainId, { ...data });
  }

  private async initializeLastTelemetryValues(): Promise<void> {
    try {
      console.log('🔄 Initializing last telemetry values...');
      
      // Get all existing fountains
      const fountains = await fountainService.getAllFountains();
      
      // Load the latest telemetry for each fountain
      for (const fountain of fountains) {
        try {
          const latestTelemetry = await fountainService.getLatestTelemetry(fountain.fountainId);
          
          if (latestTelemetry) {
            this.lastTelemetryValues.set(fountain.fountainId, {
              pH: latestTelemetry.pH,
              tds: latestTelemetry.tds,
              turbidity: latestTelemetry.turbidity
            });
            console.log(`📊 Loaded last values for ${fountain.fountainId}: pH=${latestTelemetry.pH}, TDS=${latestTelemetry.tds}, Turbidity=${latestTelemetry.turbidity}`);
          }
        } catch (error) {
          console.log(`⚠️ No previous telemetry found for ${fountain.fountainId}`);
        }
      }
      
      console.log(`✅ Initialized telemetry values for ${fountains.length} fountains`);
    } catch (error) {
      console.error('Error initializing last telemetry values:', error);
    }
  }

  private setupHeartbeatMonitoring(): void {
    // Check for offline fountains every minute
    this.onlineCheckInterval = setInterval(() => {
      this.checkOfflineFountains();
    }, 60000);
  }

  private async checkOfflineFountains(): Promise<void> {
    const now = new Date();
    const offlineThreshold = ONLINE_STATUS_TIMEOUT * 1000; // Convert to milliseconds

    for (const [fountainId, lastHeartbeat] of this.fountainHeartbeats.entries()) {
      const timeSinceLastHeartbeat = now.getTime() - lastHeartbeat.getTime();

      if (timeSinceLastHeartbeat > offlineThreshold) {
        console.log(`Fountain ${fountainId} appears to be offline`);
        
        try {
          // Update fountain status to offline
          await fountainService.updateFountainOnlineStatus(fountainId, false);

          // Generate offline alert
          const alert: Alert = {
            id: `offline-${fountainId}-${Date.now()}`,
            fountainId,
            type: 'offline',
            severity: 'high',
            message: `Fountain ${fountainId} has gone offline`,
            parameter: 'connectivity',
            value: 0,
            threshold: 1,
            timestamp: now.toISOString(),
            acknowledged: false
          };

          this.triggerAlert(alert);
          
          // Remove from heartbeat tracking
          this.fountainHeartbeats.delete(fountainId);
        } catch (error) {
          console.error(`Error updating offline status for fountain ${fountainId}:`, error);
        }
      }
    }
  }

  private async checkThresholds(fountainId: string, telemetryData: TelemetryData): Promise<void> {
    const thresholds = WATER_QUALITY_THRESHOLDS;
    const alerts: Alert[] = [];

    // Check pH levels
    if (telemetryData.pH < thresholds.pH.min || telemetryData.pH > thresholds.pH.max) {
      const isLow = telemetryData.pH < thresholds.pH.min;
      alerts.push({
        id: `ph-${fountainId}-${Date.now()}`,
        fountainId,
        type: 'threshold_breach',
        severity: this.calculateSeverity('pH', telemetryData.pH, thresholds.pH),
        message: `pH level ${isLow ? 'below' : 'above'} safe range: ${telemetryData.pH}`,
        parameter: 'pH',
        value: telemetryData.pH,
        threshold: isLow ? thresholds.pH.min : thresholds.pH.max,
        timestamp: telemetryData.timestamp,
        acknowledged: false
      });
    }

    // Check TDS levels
    if (telemetryData.tds < thresholds.tds.min || telemetryData.tds > thresholds.tds.max) {
      const isLow = telemetryData.tds < thresholds.tds.min;
      alerts.push({
        id: `tds-${fountainId}-${Date.now()}`,
        fountainId,
        type: 'threshold_breach',
        severity: this.calculateSeverity('tds', telemetryData.tds, thresholds.tds),
        message: `TDS level ${isLow ? 'below' : 'above'} safe range: ${telemetryData.tds} ppm`,
        parameter: 'tds',
        value: telemetryData.tds,
        threshold: isLow ? thresholds.tds.min : thresholds.tds.max,
        timestamp: telemetryData.timestamp,
        acknowledged: false
      });
    }

    // Check turbidity levels
    if (telemetryData.turbidity < thresholds.turbidity.min || telemetryData.turbidity > thresholds.turbidity.max) {
      const isLow = telemetryData.turbidity < thresholds.turbidity.min;
      alerts.push({
        id: `turbidity-${fountainId}-${Date.now()}`,
        fountainId,
        type: 'threshold_breach',
        severity: this.calculateSeverity('turbidity', telemetryData.turbidity, thresholds.turbidity),
        message: `Turbidity level ${isLow ? 'below' : 'above'} safe range: ${telemetryData.turbidity} NTU`,
        parameter: 'turbidity',
        value: telemetryData.turbidity,
        threshold: isLow ? thresholds.turbidity.min : thresholds.turbidity.max,
        timestamp: telemetryData.timestamp,
        acknowledged: false
      });
    }

    // Trigger alerts
    for (const alert of alerts) {
      this.triggerAlert(alert);
    }
  }

  private calculateSeverity(_parameter: string, value: number, threshold: { min: number; max: number }): AlertSeverity {
    const range = threshold.max - threshold.min;
    const deviation = Math.max(
      Math.abs(value - threshold.min),
      Math.abs(value - threshold.max)
    );
    const percentageDeviation = (deviation / range) * 100;

    if (percentageDeviation > 50) return 'critical';
    if (percentageDeviation > 25) return 'high';
    if (percentageDeviation > 10) return 'medium';
    return 'low';
  }

  private triggerAlert(alert: Alert): void {
    console.log('Alert triggered:', alert);
    
    // Notify all registered alert callbacks
    for (const callback of this.alertCallbacks) {
      try {
        callback(alert);
      } catch (error) {
        console.error('Error in alert callback:', error);
      }
    }
  }

  // Public methods for alert management
  public onAlert(callback: (alert: Alert) => void): () => void {
    this.alertCallbacks.add(callback);
    
    // Return unsubscribe function
    return () => {
      this.alertCallbacks.delete(callback);
    };
  }

  public isMonitoringActive(): boolean {
    return this.isMonitoring;
  }

  public getFountainHeartbeats(): Map<string, Date> {
    return new Map(this.fountainHeartbeats);
  }

  // Device command methods
  public async sendCalibrationCommand(fountainId: string): Promise<void> {
    try {
      await mqttService.sendDeviceCommand(fountainId, {
        command: 'calibrate',
        timestamp: new Date().toISOString(),
        requestId: `cal-${Date.now()}`
      });
      console.log(`Calibration command sent to fountain ${fountainId}`);
    } catch (error) {
      console.error('Failed to send calibration command:', error);
      throw new Error('Failed to send calibration command');
    }
  }

  public async sendMaintenanceModeCommand(fountainId: string, enable: boolean): Promise<void> {
    try {
      await mqttService.sendDeviceCommand(fountainId, {
        command: 'maintenance_mode',
        parameters: { enable },
        timestamp: new Date().toISOString(),
        requestId: `maint-${Date.now()}`
      });
      console.log(`Maintenance mode ${enable ? 'enabled' : 'disabled'} for fountain ${fountainId}`);
    } catch (error) {
      console.error('Failed to send maintenance mode command:', error);
      throw new Error('Failed to send maintenance mode command');
    }
  }
}

// Singleton instance
export const telemetryService = new TelemetryService();

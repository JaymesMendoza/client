import { useState, useEffect, useCallback } from 'react';
import { fountainService } from '../services/fountainService';
import { telemetryService } from '../services/telemetryService';
import { analyticsService } from '../services/analyticsService';
import { alertService } from '../services/alertService';
import type { 
  FountainData, 
  TelemetryData, 
  Alert, 
  AnalyticsData,
  WaterQualityAssessment 
} from '../types/fountain';

export interface UseFountainDataReturn {
  // Fountain data
  fountains: FountainData[];
  selectedFountain: FountainData | null;
  
  // Telemetry data
  telemetryData: TelemetryData[];
  latestTelemetry: TelemetryData | null;
  
  // Analytics
  analytics: AnalyticsData | null;
  waterQuality: WaterQualityAssessment | null;
  
  // Alerts
  alerts: Alert[];
  unacknowledgedAlerts: Alert[];
  
  // Loading states
  loading: {
    fountains: boolean;
    telemetry: boolean;
    analytics: boolean;
    alerts: boolean;
  };
  
  // Error states
  errors: {
    fountains: string | null;
    telemetry: string | null;
    analytics: string | null;
    alerts: string | null;
  };
  
  // Actions
  selectFountain: (fountainId: string | null) => void;
  refreshData: () => Promise<void>;
  acknowledgeAlert: (alertId: string, acknowledgedBy: string) => Promise<void>;
  
  // Telemetry monitoring
  startMonitoring: () => Promise<void>;
  stopMonitoring: () => Promise<void>;
  isMonitoring: boolean;
}

export const useFountainData = (autoStart: boolean = true): UseFountainDataReturn => {
  // State
  const [fountains, setFountains] = useState<FountainData[]>([]);
  const [selectedFountain, setSelectedFountain] = useState<FountainData | null>(null);
  const [telemetryData, setTelemetryData] = useState<TelemetryData[]>([]);
  const [latestTelemetry, setLatestTelemetry] = useState<TelemetryData | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [waterQuality, setWaterQuality] = useState<WaterQualityAssessment | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isMonitoring, setIsMonitoring] = useState(false);

  // Loading states
  const [loading, setLoading] = useState({
    fountains: true,
    telemetry: false,
    analytics: false,
    alerts: false
  });

  // Error states
  const [errors, setErrors] = useState({
    fountains: null as string | null,
    telemetry: null as string | null,
    analytics: null as string | null,
    alerts: null as string | null
  });

  // Load fountains data
  const loadFountains = useCallback(async () => {
    try {
      setLoading(prev => ({ ...prev, fountains: true }));
      setErrors(prev => ({ ...prev, fountains: null }));
      
      const fountainsData = await fountainService.getAllFountains();
      setFountains(fountainsData);
    } catch (error) {
      console.error('Error loading fountains:', error);
      setErrors(prev => ({ 
        ...prev, 
        fountains: error instanceof Error ? error.message : 'Failed to load fountains' 
      }));
    } finally {
      setLoading(prev => ({ ...prev, fountains: false }));
    }
  }, []);

  // Load telemetry data for selected fountain
  const loadTelemetryData = useCallback(async (fountainId: string) => {
    try {
      setLoading(prev => ({ ...prev, telemetry: true }));
      setErrors(prev => ({ ...prev, telemetry: null }));
      
      const [telemetryHistory, latest] = await Promise.all([
        fountainService.getTelemetryData(fountainId, 100),
        fountainService.getLatestTelemetry(fountainId)
      ]);
      
      setTelemetryData(telemetryHistory);
      setLatestTelemetry(latest);
    } catch (error) {
      console.error('Error loading telemetry data:', error);
      setErrors(prev => ({ 
        ...prev, 
        telemetry: error instanceof Error ? error.message : 'Failed to load telemetry data' 
      }));
    } finally {
      setLoading(prev => ({ ...prev, telemetry: false }));
    }
  }, []);

  // Load analytics data for selected fountain
  const loadAnalytics = useCallback(async (fountainId: string) => {
    try {
      setLoading(prev => ({ ...prev, analytics: true }));
      setErrors(prev => ({ ...prev, analytics: null }));
      
      const [analyticsData, qualityAssessment] = await Promise.all([
        fountainService.calculateAnalytics(fountainId, 7),
        analyticsService.assessWaterQuality(fountainId)
      ]);
      
      setAnalytics(analyticsData);
      setWaterQuality(qualityAssessment);
    } catch (error) {
      console.error('Error loading analytics:', error);
      setErrors(prev => ({ 
        ...prev, 
        analytics: error instanceof Error ? error.message : 'Failed to load analytics' 
      }));
    } finally {
      setLoading(prev => ({ ...prev, analytics: false }));
    }
  }, []);

  // Load alerts
  const loadAlerts = useCallback(async (fountainId?: string) => {
    try {
      setLoading(prev => ({ ...prev, alerts: true }));
      setErrors(prev => ({ ...prev, alerts: null }));
      
      const alertsData = await alertService.getAlerts(fountainId, undefined, undefined, 50);
      setAlerts(alertsData);
    } catch (error) {
      console.error('Error loading alerts:', error);
      setErrors(prev => ({ 
        ...prev, 
        alerts: error instanceof Error ? error.message : 'Failed to load alerts' 
      }));
    } finally {
      setLoading(prev => ({ ...prev, alerts: false }));
    }
  }, []);

  // Select fountain and load its data
  const selectFountain = useCallback(async (fountainId: string | null) => {
    if (!fountainId) {
      setSelectedFountain(null);
      setTelemetryData([]);
      setLatestTelemetry(null);
      setAnalytics(null);
      setWaterQuality(null);
      return;
    }

    const fountain = fountains.find(f => f.fountainId === fountainId);
    if (!fountain) {
      console.error('Fountain not found:', fountainId);
      return;
    }

    setSelectedFountain(fountain);
    
    // Load data for selected fountain
    await Promise.all([
      loadTelemetryData(fountainId),
      loadAnalytics(fountainId),
      loadAlerts(fountainId)
    ]);
  }, [fountains, loadTelemetryData, loadAnalytics, loadAlerts]);

  // Refresh all data
  const refreshData = useCallback(async () => {
    await loadFountains();
    
    if (selectedFountain) {
      await Promise.all([
        loadTelemetryData(selectedFountain.fountainId),
        loadAnalytics(selectedFountain.fountainId),
        loadAlerts(selectedFountain.fountainId)
      ]);
    } else {
      await loadAlerts();
    }
  }, [selectedFountain, loadFountains, loadTelemetryData, loadAnalytics, loadAlerts]);

  // Acknowledge alert
  const acknowledgeAlert = useCallback(async (alertId: string, acknowledgedBy: string) => {
    try {
      await alertService.acknowledgeAlert(alertId, acknowledgedBy);
      
      // Update local alerts state
      setAlerts(prev => prev.map(alert => 
        alert.id === alertId 
          ? { ...alert, acknowledged: true, acknowledgedBy, acknowledgedAt: new Date().toISOString() }
          : alert
      ));
    } catch (error) {
      console.error('Error acknowledging alert:', error);
      throw error;
    }
  }, []);

  // Start telemetry monitoring
  const startMonitoring = useCallback(async () => {
    try {
      if (!telemetryService.isMonitoringActive()) {
        await telemetryService.startMonitoring();
      }
      setIsMonitoring(true);
    } catch (error) {
      console.error('Error starting monitoring:', error);
      throw error;
    }
  }, []);

  // Stop telemetry monitoring
  const stopMonitoring = useCallback(async () => {
    try {
      await telemetryService.stopMonitoring();
      setIsMonitoring(false);
    } catch (error) {
      console.error('Error stopping monitoring:', error);
      throw error;
    }
  }, []);

  // Setup real-time subscriptions
  useEffect(() => {
    let unsubscribeFountains: (() => void) | undefined;
    let unsubscribeTelemetry: (() => void) | undefined;
    let unsubscribeAlerts: (() => void) | undefined;

    const setupSubscriptions = () => {
      // Subscribe to fountains updates
      unsubscribeFountains = fountainService.subscribeFountains((updatedFountains) => {
        setFountains(updatedFountains);
        
        // Update selected fountain if it was modified
        if (selectedFountain) {
          const updatedSelected = updatedFountains.find(f => f.fountainId === selectedFountain.fountainId);
          if (updatedSelected) {
            setSelectedFountain(updatedSelected);
          }
        }
      });

      // Subscribe to telemetry updates for selected fountain
      if (selectedFountain) {
        unsubscribeTelemetry = fountainService.subscribeTelemetry(
          selectedFountain.fountainId,
          50,
          (telemetry) => {
            setTelemetryData(telemetry);
            setLatestTelemetry(telemetry.length > 0 ? telemetry[0] : null);
          }
        );
      }

      // Subscribe to alerts
      unsubscribeAlerts = alertService.subscribeToAlerts((alertsData) => {
        setAlerts(alertsData);
      }, selectedFountain?.fountainId);
    };

    setupSubscriptions();

    return () => {
      unsubscribeFountains?.();
      unsubscribeTelemetry?.();
      unsubscribeAlerts?.();
    };
  }, [selectedFountain]);

  // Initialize data loading
  useEffect(() => {
    loadFountains();
    loadAlerts();
    
    if (autoStart) {
      startMonitoring().catch(console.error);
    }
  }, [loadFountains, loadAlerts, autoStart, startMonitoring]);

  // Setup alert notifications
  useEffect(() => {
    const unsubscribeAlertNotifications = telemetryService.onAlert((alert) => {
      // Add new alert to the state
      setAlerts(prev => [alert, ...prev.slice(0, 49)]); // Keep last 50 alerts
    });

    return unsubscribeAlertNotifications;
  }, []);

  // Computed values
  const unacknowledgedAlerts = alerts.filter(alert => !alert.acknowledged);

  return {
    // Data
    fountains,
    selectedFountain,
    telemetryData,
    latestTelemetry,
    analytics,
    waterQuality,
    alerts,
    unacknowledgedAlerts,
    
    // States
    loading,
    errors,
    
    // Actions
    selectFountain,
    refreshData,
    acknowledgeAlert,
    
    // Monitoring
    startMonitoring,
    stopMonitoring,
    isMonitoring
  };
};

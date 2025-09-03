import { Timestamp } from 'firebase/firestore';

export interface FountainData {
  fountainId: string;
  name: string;
  locationName: string;
  installedAt: string; // ISO string
  status: FountainStatus;
  isOnline: boolean;
  lastUpdated: string; // ISO string
}

export interface FountainDocument extends Omit<FountainData, 'installedAt' | 'lastUpdated'> {
  installedAt: Timestamp;
  lastUpdated: Timestamp;
}

export type FountainStatus = 'active' | 'inactive';

export interface TelemetryData {
  timestamp: string; // ISO string
  pH: number;
  tds: number; // Total Dissolved Solids
  turbidity: number;
  isOnline: boolean;
}

export interface TelemetryDocument extends Omit<TelemetryData, 'timestamp'> {
  timestamp: Timestamp;
}

export interface TelemetryReading {
  fountainId: string;
  timestamp: string;
  pH: number;
  tds: number;
  turbidity: number;
  isOnline: boolean;
}

export interface WaterQualityAssessment {
  fountainId: string;
  timestamp: string;
  overallScore: number; // 0-100, higher is better
  status: 'excellent' | 'good' | 'fair' | 'poor' | 'critical';
  recommendations: string[];
  alerts: Alert[];
}

// DSS Analytics interfaces
export interface WaterQualityThresholds {
  pH: {
    min: number;
    max: number;
  };
  tds: {
    min: number;
    max: number;
  };
  turbidity: {
    min: number;
    max: number;
  };
}

export interface Alert {
  id: string;
  fountainId: string;
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  parameter: string; // 'pH' | 'tds' | 'turbidity' | 'connectivity'
  value: number;
  threshold: number;
  timestamp: string;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
}

export type AlertType = 'threshold_breach' | 'offline' | 'anomaly' | 'maintenance';
export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface AnalyticsData {
  fountainId: string;
  timeRange: {
    start: string;
    end: string;
  };
  averages: {
    pH: number;
    tds: number;
    turbidity: number;
  };
  trends: {
    pH: TrendDirection;
    tds: TrendDirection;
    turbidity: TrendDirection;
  };
  uptime: number; // percentage
  alertCount: number;
}

export type TrendDirection = 'increasing' | 'decreasing' | 'stable';

// Firestore converter types
export interface FountainConverter {
  toFirestore: (fountain: FountainData) => FountainDocument;
  fromFirestore: (snapshot: any) => FountainData;
}

export interface TelemetryConverter {
  toFirestore: (telemetry: TelemetryData) => TelemetryDocument;
  fromFirestore: (snapshot: any) => TelemetryData;
}

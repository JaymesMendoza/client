import type { Timestamp } from 'firebase/firestore';

export type AlertType = 'pH' | 'tds' | 'turbidity';
export type AlertSeverity = 'critical' | 'warning' | 'resolved';
export type AlertStatus = 'new' | 'acknowledged' | 'resolved';

export interface Alert {
  id: string;
  type: AlertType;
  triggeredAt: Timestamp;
  severity: AlertSeverity;
  fountainId: string;
  fountainName: string;
  status: AlertStatus;
  value: number;
  threshold: number;
  message: string;
  acknowledgedBy?: string;
  resolvedBy?: string;
  resolvedAt?: Timestamp;
  notes?: string;
}

export interface AlertThresholds {
  pH: {
    min: number;
    max: number;
  };
  tds: {
    max: number;
  };
  turbidity: {
    max: number;
  };
}

export interface NotificationPreferences {
  email: boolean;
  push: boolean;
  alertTypes: AlertType[];
}

export interface AdminSettings {
  id: string;
  thresholds: AlertThresholds;
  notificationPreferences: NotificationPreferences;
  retentionPolicyDays: number;
  mqttRefreshInterval: number;
  lastUpdated: Timestamp;
  updatedBy: string;
}

export interface AlertStats {
  total: number;
  critical: number;
  warning: number;
  resolved: number;
}

export interface FountainAlertSummary {
  total: number;
  unresolved: number;
  critical: number;
  warning: number;
}
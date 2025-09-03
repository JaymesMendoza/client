import { 
  collection,
  doc,
  query,
  where,
  orderBy,
  onSnapshot,
  updateDoc,
  deleteDoc,
  getDocs,
  Timestamp,
  QueryConstraint
} from 'firebase/firestore';
import { db } from '../configs/firebase';
import type { Alert, AlertStatus, AlertSeverity, AlertStats, FountainAlertSummary } from '../types/alert';
import { message } from 'antd';

const ALERTS_COLLECTION = 'alerts';

export const alertService = {
  // Get real-time alerts with optional filters
  subscribeToAlerts: (
    onUpdate: (alerts: Alert[]) => void,
    filters?: {
      severity?: AlertSeverity;
      fountainId?: string;
      status?: AlertStatus;
    }
  ) => {
    const constraints: QueryConstraint[] = [
      orderBy('triggeredAt', 'desc')
    ];

    if (filters?.severity) {
      constraints.push(where('severity', '==', filters.severity));
    }
    if (filters?.fountainId) {
      constraints.push(where('fountainId', '==', filters.fountainId));
    }
    if (filters?.status) {
      constraints.push(where('status', '==', filters.status));
    }

    const q = query(collection(db, ALERTS_COLLECTION), ...constraints);

    return onSnapshot(q, 
      (snapshot) => {
        const alerts = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Alert[];
        onUpdate(alerts);
      },
      (error) => {
        console.error('Error fetching alerts:', error);
        message.error('Failed to fetch alerts');
      }
    );
  },

  // Get fountain-specific alert summary
  getFountainAlertSummary: async (fountainId: string): Promise<FountainAlertSummary> => {
    try {
      const q = query(
        collection(db, ALERTS_COLLECTION),
        where('fountainId', '==', fountainId)
      );
      const snapshot = await getDocs(q);
      const alerts = snapshot.docs.map(doc => doc.data() as Alert);

      return {
        total: alerts.length,
        unresolved: alerts.filter(a => a.status !== 'resolved').length,
        critical: alerts.filter(a => a.severity === 'critical' && a.status !== 'resolved').length,
        warning: alerts.filter(a => a.severity === 'warning' && a.status !== 'resolved').length,
      };
    } catch (error) {
      console.error('Error getting fountain alert summary:', error);
      throw error;
    }
  },

  // Subscribe to fountain alert summary
  subscribeFountainAlertSummary: (
    fountainId: string,
    onUpdate: (summary: FountainAlertSummary) => void
  ) => {
    const q = query(
      collection(db, ALERTS_COLLECTION),
      where('fountainId', '==', fountainId)
    );

    return onSnapshot(q, 
      (snapshot) => {
        const alerts = snapshot.docs.map(doc => doc.data() as Alert);
        const summary: FountainAlertSummary = {
          total: alerts.length,
          unresolved: alerts.filter(a => a.status !== 'resolved').length,
          critical: alerts.filter(a => a.severity === 'critical' && a.status !== 'resolved').length,
          warning: alerts.filter(a => a.severity === 'warning' && a.status !== 'resolved').length,
        };
        onUpdate(summary);
      },
      (error) => {
        console.error('Error subscribing to fountain alerts:', error);
        message.error('Failed to subscribe to fountain alerts');
      }
    );
  },

  // Acknowledge an alert
  acknowledgeAlert: async (alertId: string, userId: string) => {
    try {
      await updateDoc(doc(db, ALERTS_COLLECTION, alertId), {
        status: 'acknowledged',
        acknowledgedBy: userId,
      });
      message.success('Alert acknowledged successfully');
    } catch (error) {
      console.error('Error acknowledging alert:', error);
      message.error('Failed to acknowledge alert');
      throw error;
    }
  },

  // Resolve an alert
  resolveAlert: async (alertId: string, userId: string, notes?: string) => {
    try {
      await updateDoc(doc(db, ALERTS_COLLECTION, alertId), {
        status: 'resolved',
        resolvedBy: userId,
        resolvedAt: Timestamp.now(),
        severity: 'resolved',
        notes: notes || '',
      });
      message.success('Alert resolved successfully');
    } catch (error) {
      console.error('Error resolving alert:', error);
      message.error('Failed to resolve alert');
      throw error;
    }
  },

  // Delete an alert
  deleteAlert: async (alertId: string) => {
    try {
      await deleteDoc(doc(db, ALERTS_COLLECTION, alertId));
      message.success('Alert deleted successfully');
    } catch (error) {
      console.error('Error deleting alert:', error);
      message.error('Failed to delete alert');
      throw error;
    }
  },

  // Get alert statistics
  getAlertStats: async (): Promise<AlertStats> => {
    try {
      const snapshot = await getDocs(collection(db, ALERTS_COLLECTION));
      const alerts = snapshot.docs.map(doc => doc.data() as Alert);
      
      return {
        total: alerts.length,
        critical: alerts.filter(a => a.severity === 'critical' && a.status !== 'resolved').length,
        warning: alerts.filter(a => a.severity === 'warning' && a.status !== 'resolved').length,
        resolved: alerts.filter(a => a.status === 'resolved').length,
      };
    } catch (error) {
      console.error('Error fetching alert stats:', error);
      message.error('Failed to fetch alert statistics');
      throw error;
    }
  }
};
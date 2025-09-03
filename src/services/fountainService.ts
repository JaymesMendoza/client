import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  onSnapshot,
  Timestamp,

  DocumentSnapshot
} from 'firebase/firestore';
import { db } from '../configs/firebase';
import type {
  FountainData,
  FountainDocument,
  TelemetryData,
  TelemetryDocument,
  AnalyticsData,
  FountainStatus
} from '../types/fountain';

export class FountainService {
  private readonly fountainsCollection = 'fountains';
  private readonly telemetrySubcollection = 'telemetry';


  // Firestore converters
  private fountainConverter = {
    toFirestore: (fountain: FountainData): FountainDocument => ({
      ...fountain,
      installedAt: Timestamp.fromDate(new Date(fountain.installedAt)),
      lastUpdated: Timestamp.fromDate(new Date(fountain.lastUpdated))
    }),
    fromFirestore: (snapshot: DocumentSnapshot): FountainData => {
      const data = snapshot.data() as FountainDocument;
      if (!data) {
        throw new Error('Document data is undefined');
      }
      return {
        ...data,
        installedAt: data.installedAt?.toDate?.()?.toISOString() || new Date().toISOString(),
        lastUpdated: data.lastUpdated?.toDate?.()?.toISOString() || new Date().toISOString()
      };
    }
  };

  private telemetryConverter = {
    toFirestore: (telemetry: TelemetryData): TelemetryDocument => ({
      ...telemetry,
      timestamp: Timestamp.fromDate(new Date(telemetry.timestamp))
    }),
    fromFirestore: (snapshot: DocumentSnapshot): TelemetryData => {
      const data = snapshot.data() as TelemetryDocument;
      if (!data) {
        throw new Error('Telemetry document data is undefined');
      }
      return {
        ...data,
        timestamp: data.timestamp?.toDate?.()?.toISOString() || new Date().toISOString()
      };
    }
  };

  // Fountain CRUD operations
  public async createFountain(
    fountainData: Omit<FountainData, 'fountainId'>, 
    customId?: string
  ): Promise<string> {
    try {
      if (customId) {
        // Create fountain with custom ID (for auto-discovery)
        const newFountain: FountainData = {
          ...fountainData,
          fountainId: customId,
          lastUpdated: new Date().toISOString()
        };

        const docRef = doc(db, this.fountainsCollection, customId);
        await setDoc(docRef, this.fountainConverter.toFirestore(newFountain));

        console.log('Fountain created with custom ID:', customId);
        return customId;
      } else {
        // Create fountain with auto-generated ID
        const newFountain: FountainData = {
          ...fountainData,
          fountainId: '', // Will be set after creation
          lastUpdated: new Date().toISOString()
        };

        const docRef = await addDoc(
          collection(db, this.fountainsCollection),
          this.fountainConverter.toFirestore(newFountain)
        );

        // Update the document with its own ID as fountainId
        await updateDoc(docRef, { fountainId: docRef.id });

        console.log('Fountain created with ID:', docRef.id);
        return docRef.id;
      }
    } catch (error) {
      console.error('Error creating fountain:', error);
      throw new Error('Failed to create fountain');
    }
  }

  public async getFountain(fountainId: string): Promise<FountainData | null> {
    try {
      const docRef = doc(db, this.fountainsCollection, fountainId);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        return this.fountainConverter.fromFirestore(docSnap);
      } else {
        return null;
      }
    } catch (error) {
      console.error('Error getting fountain:', error);
      throw new Error('Failed to get fountain');
    }
  }

  public async getAllFountains(): Promise<FountainData[]> {
    try {
      const querySnapshot = await getDocs(collection(db, this.fountainsCollection));
      return querySnapshot.docs.map(doc => this.fountainConverter.fromFirestore(doc));
    } catch (error) {
      console.error('Error getting fountains:', error);
      throw new Error('Failed to get fountains');
    }
  }

  public async updateFountain(fountainId: string, updates: Partial<FountainData>): Promise<void> {
    try {
      const docRef = doc(db, this.fountainsCollection, fountainId);
      
      // Filter out undefined values
      const cleanUpdates = Object.fromEntries(
        Object.entries(updates).filter(([_, value]) => value !== undefined)
      );
      
      const updateData = {
        ...cleanUpdates,
        lastUpdated: Timestamp.now()
      };

      // Convert date strings to Timestamps if present
      if (updates.installedAt) {
        (updateData as any).installedAt = Timestamp.fromDate(new Date(updates.installedAt));
      }

      await updateDoc(docRef, updateData);
      console.log('Fountain updated:', fountainId);
    } catch (error) {
      console.error('Error updating fountain:', error);
      throw new Error('Failed to update fountain');
    }
  }

  public async deleteFountain(fountainId: string): Promise<void> {
    try {
      const docRef = doc(db, this.fountainsCollection, fountainId);
      await deleteDoc(docRef);
      console.log('Fountain deleted:', fountainId);
    } catch (error) {
      console.error('Error deleting fountain:', error);
      throw new Error('Failed to delete fountain');
    }
  }

  public async updateFountainStatus(fountainId: string, status: FountainStatus): Promise<void> {
    try {
      await this.updateFountain(fountainId, { status });
    } catch (error) {
      console.error('Error updating fountain status:', error);
      throw new Error('Failed to update fountain status');
    }
  }

  public async updateFountainOnlineStatus(fountainId: string, isOnline: boolean): Promise<void> {
    try {
      await this.updateFountain(fountainId, { 
        isOnline, 
        lastUpdated: new Date().toISOString() 
      });
    } catch (error) {
      console.error('Error updating fountain online status:', error);
      throw new Error('Failed to update fountain online status');
    }
  }

  // Telemetry operations
  public async addTelemetryData(fountainId: string, telemetryData: TelemetryData): Promise<string> {
    try {
      // Add to telemetry subcollection
      const telemetryRef = collection(db, this.fountainsCollection, fountainId, this.telemetrySubcollection);
      const docRef = await addDoc(telemetryRef, this.telemetryConverter.toFirestore(telemetryData));

      // Update fountain's last updated timestamp and online status
      await this.updateFountainOnlineStatus(fountainId, telemetryData.isOnline);

      console.log('Telemetry data added:', docRef.id);
      return docRef.id;
    } catch (error) {
      console.error('Error adding telemetry data:', error);
      throw new Error('Failed to add telemetry data');
    }
  }

  public async getTelemetryData(
    fountainId: string,
    limitCount: number = 100,
    startAfterDoc?: DocumentSnapshot
  ): Promise<TelemetryData[]> {
    try {
      const telemetryRef = collection(db, this.fountainsCollection, fountainId, this.telemetrySubcollection);
      let telemetryQuery = query(
        telemetryRef,
        orderBy('timestamp', 'desc'),
        limit(limitCount)
      );

      if (startAfterDoc) {
        telemetryQuery = query(
          telemetryRef,
          orderBy('timestamp', 'desc'),
          startAfter(startAfterDoc),
          limit(limitCount)
        );
      }

      const querySnapshot = await getDocs(telemetryQuery);
      return querySnapshot.docs.map(doc => this.telemetryConverter.fromFirestore(doc));
    } catch (error) {
      console.error('Error getting telemetry data:', error);
      throw new Error('Failed to get telemetry data');
    }
  }

  public async getTelemetryDataByDateRange(
    fountainId: string,
    startDate: Date,
    endDate: Date
  ): Promise<TelemetryData[]> {
    try {
      const telemetryRef = collection(db, this.fountainsCollection, fountainId, this.telemetrySubcollection);
      const telemetryQuery = query(
        telemetryRef,
        where('timestamp', '>=', Timestamp.fromDate(startDate)),
        where('timestamp', '<=', Timestamp.fromDate(endDate)),
        orderBy('timestamp', 'desc')
      );

      const querySnapshot = await getDocs(telemetryQuery);
      return querySnapshot.docs.map(doc => this.telemetryConverter.fromFirestore(doc));
    } catch (error) {
      console.error('Error getting telemetry data by date range:', error);
      throw new Error('Failed to get telemetry data by date range');
    }
  }

  public async getLatestTelemetry(fountainId: string): Promise<TelemetryData | null> {
    try {
      const telemetryData = await this.getTelemetryData(fountainId, 1);
      return telemetryData.length > 0 ? telemetryData[0] : null;
    } catch (error) {
      console.error('Error getting latest telemetry:', error);
      throw new Error('Failed to get latest telemetry');
    }
  }

  // Real-time subscriptions
  public subscribeFountains(callback: (fountains: FountainData[]) => void): () => void {
    const unsubscribe = onSnapshot(
      collection(db, this.fountainsCollection),
      (snapshot) => {
        const fountains = snapshot.docs.map(doc => this.fountainConverter.fromFirestore(doc));
        callback(fountains);
      },
      (error) => {
        console.error('Error in fountains subscription:', error);
      }
    );

    return unsubscribe;
  }

  public subscribeFountain(fountainId: string, callback: (fountain: FountainData | null) => void): () => void {
    const docRef = doc(db, this.fountainsCollection, fountainId);
    const unsubscribe = onSnapshot(
      docRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const fountain = this.fountainConverter.fromFirestore(snapshot);
          callback(fountain);
        } else {
          callback(null);
        }
      },
      (error) => {
        console.error('Error in fountain subscription:', error);
      }
    );

    return unsubscribe;
  }

  public subscribeTelemetry(
    fountainId: string,
    limitCount: number = 50,
    callback: (telemetry: TelemetryData[]) => void
  ): () => void {
    const telemetryRef = collection(db, this.fountainsCollection, fountainId, this.telemetrySubcollection);
    const telemetryQuery = query(
      telemetryRef,
      orderBy('timestamp', 'desc'),
      limit(limitCount)
    );

    const unsubscribe = onSnapshot(
      telemetryQuery,
      (snapshot) => {
        const telemetry = snapshot.docs.map(doc => this.telemetryConverter.fromFirestore(doc));
        callback(telemetry);
      },
      (error) => {
        console.error('Error in telemetry subscription:', error);
      }
    );

    return unsubscribe;
  }

  // Analytics methods
  public async calculateAnalytics(fountainId: string, days: number = 7): Promise<AnalyticsData> {
    try {
      const endDate = new Date();
      const startDate = new Date(endDate.getTime() - (days * 24 * 60 * 60 * 1000));

      const telemetryData = await this.getTelemetryDataByDateRange(fountainId, startDate, endDate);

      if (telemetryData.length === 0) {
        throw new Error('No telemetry data available for analysis');
      }

      // Calculate averages
      const averages = {
        pH: telemetryData.reduce((sum, reading) => sum + reading.pH, 0) / telemetryData.length,
        tds: telemetryData.reduce((sum, reading) => sum + reading.tds, 0) / telemetryData.length,
        turbidity: telemetryData.reduce((sum, reading) => sum + reading.turbidity, 0) / telemetryData.length
      };

      // Calculate trends (simplified - could be improved with regression analysis)
      const firstHalf = telemetryData.slice(telemetryData.length / 2);
      const secondHalf = telemetryData.slice(0, telemetryData.length / 2);

      const firstHalfAvg = {
        pH: firstHalf.reduce((sum, reading) => sum + reading.pH, 0) / firstHalf.length,
        tds: firstHalf.reduce((sum, reading) => sum + reading.tds, 0) / firstHalf.length,
        turbidity: firstHalf.reduce((sum, reading) => sum + reading.turbidity, 0) / firstHalf.length
      };

      const secondHalfAvg = {
        pH: secondHalf.reduce((sum, reading) => sum + reading.pH, 0) / secondHalf.length,
        tds: secondHalf.reduce((sum, reading) => sum + reading.tds, 0) / secondHalf.length,
        turbidity: secondHalf.reduce((sum, reading) => sum + reading.turbidity, 0) / secondHalf.length
      };

      const trends = {
        pH: secondHalfAvg.pH > firstHalfAvg.pH ? 'increasing' as const : 
             secondHalfAvg.pH < firstHalfAvg.pH ? 'decreasing' as const : 'stable' as const,
        tds: secondHalfAvg.tds > firstHalfAvg.tds ? 'increasing' as const : 
             secondHalfAvg.tds < firstHalfAvg.tds ? 'decreasing' as const : 'stable' as const,
        turbidity: secondHalfAvg.turbidity > firstHalfAvg.turbidity ? 'increasing' as const : 
                   secondHalfAvg.turbidity < firstHalfAvg.turbidity ? 'decreasing' as const : 'stable' as const
      };

      // Calculate uptime
      const onlineReadings = telemetryData.filter(reading => reading.isOnline).length;
      const uptime = (onlineReadings / telemetryData.length) * 100;

      // Get alert count (would need to implement alerts collection)
      const alertCount = 0; // Placeholder

      return {
        fountainId,
        timeRange: {
          start: startDate.toISOString(),
          end: endDate.toISOString()
        },
        averages,
        trends,
        uptime,
        alertCount
      };
    } catch (error) {
      console.error('Error calculating analytics:', error);
      throw new Error('Failed to calculate analytics');
    }
  }
}

// Singleton instance
export const fountainService = new FountainService();

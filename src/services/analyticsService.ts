import { fountainService } from './fountainService';
import type { TelemetryData, TrendDirection, Alert, AlertSeverity } from '../types/fountain';
import { WATER_QUALITY_THRESHOLDS } from '../configs/mqtt';

export interface AnomalyDetectionResult {
  isAnomaly: boolean;
  score: number; // 0-1, higher means more anomalous
  parameter: 'pH' | 'tds' | 'turbidity';
  expectedRange: { min: number; max: number };
  actualValue: number;
  severity: AlertSeverity;
}

export interface ForecastResult {
  parameter: 'pH' | 'tds' | 'turbidity';
  currentValue: number;
  predictedValue: number;
  confidence: number; // 0-1
  trendDirection: TrendDirection;
  hoursAhead: number;
}

export interface WaterQualityAssessment {
  fountainId: string;
  timestamp: string;
  overallScore: number; // 0-100, higher is better
  status: 'excellent' | 'good' | 'fair' | 'poor' | 'critical';
  recommendations: string[];
  alerts: Alert[];
}

export interface SystemOptimizationSuggestion {
  fountainId: string;
  type: 'calibration' | 'maintenance' | 'replacement' | 'monitoring_frequency';
  priority: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  estimatedImpact: string;
  costEstimate?: number;
}

export class AnalyticsService {

  private readonly anomalyThreshold = 0.7; // 70% confidence threshold

  // Anomaly Detection using Statistical Methods
  public async detectAnomalies(fountainId: string, hours: number = 24): Promise<AnomalyDetectionResult[]> {
    try {
      const endDate = new Date();
      const startDate = new Date(endDate.getTime() - (hours * 60 * 60 * 1000));
      
      const telemetryData = await fountainService.getTelemetryDataByDateRange(fountainId, startDate, endDate);
      
      if (telemetryData.length < 10) {
        return []; // Not enough data for anomaly detection
      }

      const anomalies: AnomalyDetectionResult[] = [];
      const parameters: Array<'pH' | 'tds' | 'turbidity'> = ['pH', 'tds', 'turbidity'];

      for (const param of parameters) {
        const values = telemetryData.map(reading => reading[param]);
        const latestValue = values[0]; // Most recent reading
        
        // Calculate statistical parameters
        const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
        const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
        const stdDev = Math.sqrt(variance);
        
        // Z-score based anomaly detection
        const zScore = Math.abs((latestValue - mean) / stdDev);
        const anomalyScore = Math.min(zScore / 3, 1); // Normalize to 0-1
        
        // Determine expected range (±2 standard deviations)
        const expectedRange = {
          min: mean - (2 * stdDev),
          max: mean + (2 * stdDev)
        };

        const isAnomaly = anomalyScore > this.anomalyThreshold;
        
        if (isAnomaly) {
          anomalies.push({
            isAnomaly: true,
            score: anomalyScore,
            parameter: param,
            expectedRange,
            actualValue: latestValue,
            severity: this.calculateAnomalySeverity(anomalyScore)
          });
        }
      }

      return anomalies;
    } catch (error) {
      console.error('Error detecting anomalies:', error);
      throw new Error('Failed to detect anomalies');
    }
  }

  // Simple Linear Regression for Forecasting
  public async forecastValues(fountainId: string, hoursAhead: number = 6): Promise<ForecastResult[]> {
    try {
      const endDate = new Date();
      const startDate = new Date(endDate.getTime() - (48 * 60 * 60 * 1000)); // 48 hours of data
      
      const telemetryData = await fountainService.getTelemetryDataByDateRange(fountainId, startDate, endDate);
      
      if (telemetryData.length < 20) {
        throw new Error('Insufficient data for forecasting');
      }

      const forecasts: ForecastResult[] = [];
      const parameters: Array<'pH' | 'tds' | 'turbidity'> = ['pH', 'tds', 'turbidity'];

      for (const param of parameters) {
        const values = telemetryData.map(reading => reading[param]);
        const timestamps = telemetryData.map(reading => new Date(reading.timestamp).getTime());
        
        // Simple linear regression
        const { slope, intercept, correlation } = this.linearRegression(timestamps, values);
        
        // Forecast future value
        const futureTimestamp = endDate.getTime() + (hoursAhead * 60 * 60 * 1000);
        const predictedValue = slope * futureTimestamp + intercept;
        
        // Determine trend direction
        let trendDirection: TrendDirection;
        if (Math.abs(slope) < 0.001) {
          trendDirection = 'stable';
        } else {
          trendDirection = slope > 0 ? 'increasing' : 'decreasing';
        }

        forecasts.push({
          parameter: param,
          currentValue: values[0], // Most recent value
          predictedValue: Math.max(0, predictedValue), // Ensure non-negative
          confidence: Math.abs(correlation),
          trendDirection,
          hoursAhead
        });
      }

      return forecasts;
    } catch (error) {
      console.error('Error forecasting values:', error);
      throw new Error('Failed to forecast values');
    }
  }

  // Water Quality Assessment
  public async assessWaterQuality(fountainId: string): Promise<WaterQualityAssessment> {
    try {
      const latestTelemetry = await fountainService.getLatestTelemetry(fountainId);
      
      if (!latestTelemetry) {
        throw new Error('No telemetry data available');
      }

      const thresholds = WATER_QUALITY_THRESHOLDS;
      const scores: number[] = [];
      const recommendations: string[] = [];
      const alerts: Alert[] = [];

      // pH Score (0-100)
      const pHScore = this.calculateParameterScore(
        latestTelemetry.pH,
        thresholds.pH.min,
        thresholds.pH.max,
        7.0, // optimal pH
        'pH'
      );
      scores.push(pHScore.score);
      if (pHScore.recommendation) recommendations.push(pHScore.recommendation);
      if (pHScore.alert) alerts.push(pHScore.alert);

      // TDS Score (0-100)
      const tdsScore = this.calculateParameterScore(
        latestTelemetry.tds,
        thresholds.tds.min,
        thresholds.tds.max,
        250, // optimal TDS
        'tds'
      );
      scores.push(tdsScore.score);
      if (tdsScore.recommendation) recommendations.push(tdsScore.recommendation);
      if (tdsScore.alert) alerts.push(tdsScore.alert);

      // Turbidity Score (0-100)
      const turbidityScore = this.calculateParameterScore(
        latestTelemetry.turbidity,
        thresholds.turbidity.min,
        thresholds.turbidity.max,
        1.0, // optimal turbidity
        'turbidity'
      );
      scores.push(turbidityScore.score);
      if (turbidityScore.recommendation) recommendations.push(turbidityScore.recommendation);
      if (turbidityScore.alert) alerts.push(turbidityScore.alert);

      // Overall score (weighted average)
      const overallScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;

      // Determine status
      let status: WaterQualityAssessment['status'];
      if (overallScore >= 90) status = 'excellent';
      else if (overallScore >= 75) status = 'good';
      else if (overallScore >= 60) status = 'fair';
      else if (overallScore >= 40) status = 'poor';
      else status = 'critical';

      return {
        fountainId,
        timestamp: latestTelemetry.timestamp,
        overallScore: Math.round(overallScore),
        status,
        recommendations,
        alerts
      };
    } catch (error) {
      console.error('Error assessing water quality:', error);
      throw new Error('Failed to assess water quality');
    }
  }

  // System Optimization Suggestions
  public async generateOptimizationSuggestions(fountainId: string): Promise<SystemOptimizationSuggestion[]> {
    try {
      const analytics = await fountainService.calculateAnalytics(fountainId, 7);
      const anomalies = await this.detectAnomalies(fountainId, 24);
      const qualityAssessment = await this.assessWaterQuality(fountainId);
      
      const suggestions: SystemOptimizationSuggestion[] = [];

      // Low uptime suggestions
      if (analytics.uptime < 90) {
        suggestions.push({
          fountainId,
          type: 'maintenance',
          priority: analytics.uptime < 70 ? 'high' : 'medium',
          description: `Fountain uptime is ${analytics.uptime.toFixed(1)}%. Investigate connectivity or hardware issues.`,
          estimatedImpact: 'Improve reliability and data collection accuracy',
          costEstimate: 500
        });
      }

      // Frequent anomalies
      if (anomalies.length > 2) {
        suggestions.push({
          fountainId,
          type: 'calibration',
          priority: 'high',
          description: `Multiple anomalies detected (${anomalies.length}). Sensors may need calibration.`,
          estimatedImpact: 'Improve measurement accuracy and reduce false alarms',
          costEstimate: 200
        });
      }

      // Poor water quality
      if (qualityAssessment.overallScore < 60) {
        suggestions.push({
          fountainId,
          type: 'maintenance',
          priority: qualityAssessment.status === 'critical' ? 'critical' : 'high',
          description: `Water quality score is ${qualityAssessment.overallScore}/100. Immediate attention required.`,
          estimatedImpact: 'Ensure water safety and regulatory compliance',
          costEstimate: 1000
        });
      }

      // Trend-based suggestions
      if (analytics.trends.pH === 'decreasing' || analytics.trends.pH === 'increasing') {
        suggestions.push({
          fountainId,
          type: 'monitoring_frequency',
          priority: 'medium',
          description: `pH trend is ${analytics.trends.pH}. Consider increasing monitoring frequency.`,
          estimatedImpact: 'Early detection of water quality issues'
        });
      }

      // Age-based replacement suggestions
      const installDate = new Date(analytics.timeRange.start);
      const daysSinceInstall = (Date.now() - installDate.getTime()) / (1000 * 60 * 60 * 24);
      
      if (daysSinceInstall > 1825) { // 5 years
        suggestions.push({
          fountainId,
          type: 'replacement',
          priority: 'low',
          description: 'System is over 5 years old. Consider upgrading to newer sensors.',
          estimatedImpact: 'Improved accuracy, better connectivity, and enhanced features',
          costEstimate: 5000
        });
      }

      return suggestions.sort((a, b) => {
        const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
        return priorityOrder[b.priority] - priorityOrder[a.priority];
      });
    } catch (error) {
      console.error('Error generating optimization suggestions:', error);
      throw new Error('Failed to generate optimization suggestions');
    }
  }

  // What-if Scenario Simulation
  public async simulateScenario(
    fountainId: string,
    scenario: {
      parameterChanges: { pH?: number; tds?: number; turbidity?: number };
      durationHours: number;
    }
  ): Promise<{
    waterQualityImpact: WaterQualityAssessment;
    alertsGenerated: Alert[];
    recommendations: string[];
  }> {
    try {
      const latestTelemetry = await fountainService.getLatestTelemetry(fountainId);
      
      if (!latestTelemetry) {
        throw new Error('No baseline telemetry data available');
      }

      // Create simulated telemetry data
      const simulatedTelemetry: TelemetryData = {
        ...latestTelemetry,
        pH: scenario.parameterChanges.pH ?? latestTelemetry.pH,
        tds: scenario.parameterChanges.tds ?? latestTelemetry.tds,
        turbidity: scenario.parameterChanges.turbidity ?? latestTelemetry.turbidity,
        timestamp: new Date().toISOString()
      };

      // Assess simulated water quality
      const waterQualityImpact = await this.assessWaterQualityFromTelemetry(fountainId, simulatedTelemetry);
      
      // Generate potential alerts
      const alertsGenerated = this.generateAlertsFromTelemetry(fountainId, simulatedTelemetry);
      
      // Generate scenario-specific recommendations
      const recommendations = this.generateScenarioRecommendations(
        latestTelemetry,
        simulatedTelemetry,
        scenario.durationHours
      );

      return {
        waterQualityImpact,
        alertsGenerated,
        recommendations
      };
    } catch (error) {
      console.error('Error simulating scenario:', error);
      throw new Error('Failed to simulate scenario');
    }
  }

  // Helper methods
  private linearRegression(x: number[], y: number[]): { slope: number; intercept: number; correlation: number } {
    const n = x.length;
    const sumX = x.reduce((sum, val) => sum + val, 0);
    const sumY = y.reduce((sum, val) => sum + val, 0);
    const sumXY = x.reduce((sum, val, i) => sum + val * y[i], 0);
    const sumXX = x.reduce((sum, val) => sum + val * val, 0);
    const sumYY = y.reduce((sum, val) => sum + val * val, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    const correlation = (n * sumXY - sumX * sumY) / 
      Math.sqrt((n * sumXX - sumX * sumX) * (n * sumYY - sumY * sumY));

    return { slope, intercept, correlation };
  }

  private calculateAnomalySeverity(score: number): AlertSeverity {
    if (score > 0.9) return 'critical';
    if (score > 0.8) return 'high';
    if (score > 0.7) return 'medium';
    return 'low';
  }

  private calculateParameterScore(
    value: number,
    min: number,
    max: number,
    optimal: number,
    parameter: string
  ): { score: number; recommendation?: string; alert?: Alert } {
    let score = 100;
    let recommendation: string | undefined;
    let alert: Alert | undefined;

    // Check if value is within acceptable range
    if (value < min || value > max) {
      score = 0;
      const direction = value < min ? 'below' : 'above';
      recommendation = `${parameter.toUpperCase()} is ${direction} acceptable range. Immediate action required.`;
      
      alert = {
        id: `sim-${parameter}-${Date.now()}`,
        fountainId: 'simulation',
        type: 'threshold_breach',
        severity: 'high',
        message: recommendation,
        parameter,
        value,
        threshold: value < min ? min : max,
        timestamp: new Date().toISOString(),
        acknowledged: false
      };
    } else {
      // Calculate score based on distance from optimal value
      const range = max - min;
      const distanceFromOptimal = Math.abs(value - optimal);
      const maxAcceptableDistance = range / 2;
      
      score = Math.max(0, 100 - (distanceFromOptimal / maxAcceptableDistance) * 100);
      
      if (score < 80) {
        recommendation = `${parameter.toUpperCase()} could be optimized. Current: ${value}, Optimal: ${optimal}`;
      }
    }

    return { score, recommendation, alert };
  }

  private async assessWaterQualityFromTelemetry(fountainId: string, telemetry: TelemetryData): Promise<WaterQualityAssessment> {
    // Similar to assessWaterQuality but uses provided telemetry data
    const thresholds = WATER_QUALITY_THRESHOLDS;
    const scores: number[] = [];
    const recommendations: string[] = [];
    const alerts: Alert[] = [];

    // Calculate scores for each parameter
    const pHScore = this.calculateParameterScore(telemetry.pH, thresholds.pH.min, thresholds.pH.max, 7.0, 'pH');
    scores.push(pHScore.score);
    if (pHScore.recommendation) recommendations.push(pHScore.recommendation);
    if (pHScore.alert) alerts.push({ ...pHScore.alert, fountainId });

    const tdsScore = this.calculateParameterScore(telemetry.tds, thresholds.tds.min, thresholds.tds.max, 250, 'tds');
    scores.push(tdsScore.score);
    if (tdsScore.recommendation) recommendations.push(tdsScore.recommendation);
    if (tdsScore.alert) alerts.push({ ...tdsScore.alert, fountainId });

    const turbidityScore = this.calculateParameterScore(telemetry.turbidity, thresholds.turbidity.min, thresholds.turbidity.max, 1.0, 'turbidity');
    scores.push(turbidityScore.score);
    if (turbidityScore.recommendation) recommendations.push(turbidityScore.recommendation);
    if (turbidityScore.alert) alerts.push({ ...turbidityScore.alert, fountainId });

    const overallScore = scores.reduce((sum, score) => sum + score, 0) / scores.length;

    let status: WaterQualityAssessment['status'];
    if (overallScore >= 90) status = 'excellent';
    else if (overallScore >= 75) status = 'good';
    else if (overallScore >= 60) status = 'fair';
    else if (overallScore >= 40) status = 'poor';
    else status = 'critical';

    return {
      fountainId,
      timestamp: telemetry.timestamp,
      overallScore: Math.round(overallScore),
      status,
      recommendations,
      alerts
    };
  }

  private generateAlertsFromTelemetry(fountainId: string, telemetry: TelemetryData): Alert[] {
    const alerts: Alert[] = [];
    const thresholds = WATER_QUALITY_THRESHOLDS;

    // Check each parameter against thresholds
    if (telemetry.pH < thresholds.pH.min || telemetry.pH > thresholds.pH.max) {
      alerts.push({
        id: `sim-ph-${Date.now()}`,
        fountainId,
        type: 'threshold_breach',
        severity: 'high',
        message: `pH level out of range: ${telemetry.pH}`,
        parameter: 'pH',
        value: telemetry.pH,
        threshold: telemetry.pH < thresholds.pH.min ? thresholds.pH.min : thresholds.pH.max,
        timestamp: telemetry.timestamp,
        acknowledged: false
      });
    }

    if (telemetry.tds < thresholds.tds.min || telemetry.tds > thresholds.tds.max) {
      alerts.push({
        id: `sim-tds-${Date.now()}`,
        fountainId,
        type: 'threshold_breach',
        severity: 'medium',
        message: `TDS level out of range: ${telemetry.tds} ppm`,
        parameter: 'tds',
        value: telemetry.tds,
        threshold: telemetry.tds < thresholds.tds.min ? thresholds.tds.min : thresholds.tds.max,
        timestamp: telemetry.timestamp,
        acknowledged: false
      });
    }

    if (telemetry.turbidity < thresholds.turbidity.min || telemetry.turbidity > thresholds.turbidity.max) {
      alerts.push({
        id: `sim-turbidity-${Date.now()}`,
        fountainId,
        type: 'threshold_breach',
        severity: 'medium',
        message: `Turbidity level out of range: ${telemetry.turbidity} NTU`,
        parameter: 'turbidity',
        value: telemetry.turbidity,
        threshold: telemetry.turbidity < thresholds.turbidity.min ? thresholds.turbidity.min : thresholds.turbidity.max,
        timestamp: telemetry.timestamp,
        acknowledged: false
      });
    }

    return alerts;
  }

  private generateScenarioRecommendations(
    baseline: TelemetryData,
    simulated: TelemetryData,
    durationHours: number
  ): string[] {
    const recommendations: string[] = [];
    
    const pHChange = Math.abs(simulated.pH - baseline.pH);
    const tdsChange = Math.abs(simulated.tds - baseline.tds);
    const turbidityChange = Math.abs(simulated.turbidity - baseline.turbidity);

    if (pHChange > 0.5) {
      recommendations.push(`Significant pH change detected (${pHChange.toFixed(2)}). Monitor closely and consider water treatment adjustments.`);
    }

    if (tdsChange > 50) {
      recommendations.push(`TDS changed by ${tdsChange.toFixed(0)} ppm. This may indicate filtration system issues or contamination.`);
    }

    if (turbidityChange > 1.0) {
      recommendations.push(`Turbidity increased by ${turbidityChange.toFixed(2)} NTU. Check for sediment or filtration problems.`);
    }

    if (durationHours > 24) {
      recommendations.push('Extended duration scenario. Consider implementing automated response protocols.');
    }

    if (recommendations.length === 0) {
      recommendations.push('Parameter changes are within acceptable ranges. Continue normal monitoring.');
    }

    return recommendations;
  }
}

// Singleton instance
export const analyticsService = new AnalyticsService();

# Decision Support System (DSS) Implementation Guide

## 🚀 Overview

This Decision Support System (DSS) is designed to monitor water fountain telemetry in real-time using ESP32 sensors, HiveMQ MQTT, Firebase Firestore, and a React Admin dashboard. The system provides comprehensive analytics, anomaly detection, alerting, and decision-making capabilities.

## 🏗️ System Architecture

### Data Flow Architecture
```
ESP32 Sensors → HiveMQ MQTT → React Dashboard
       ↓              ↓              ↓
   [pH, TDS, Turbidity] → [Real-time messaging] → [Firestore Database]
       ↓              ↓              ↓
   [Telemetry Data] → [Analytics Engine] → [Decision Support]
```

### Technology Stack
- **Frontend**: React 18+ with TypeScript
- **UI Library**: Ant Design (antd)
- **Backend**: Firebase (Auth, Firestore, Hosting)
- **MQTT Broker**: HiveMQ Cloud
- **Build Tool**: Vite
- **Analytics**: Custom algorithms for anomaly detection and forecasting

## 📊 Data Model

### Firestore Collections Structure

#### 1. Fountains Collection
```typescript
fountains/{fountainId} {
  "fountainId": "fountain-001",
  "name": "Main Campus Fountain",
  "locationName": "Building 1",
  "installedAt": "2025-08-24T12:00:00Z",
  "status": "active" | "inactive",
  "isOnline": true,
  "lastUpdated": "2025-08-24T12:00:00Z"
}
```

#### 2. Telemetry Subcollection
```typescript
fountains/{fountainId}/telemetry/{timestampDocId} {
  "timestamp": "2025-08-24T12:00:00Z",
  "pH": 7.2,
  "tds": 320,
  "turbidity": 1.5,
  "isOnline": true
}
```

#### 3. Alerts Collection
```typescript
alerts/{alertId} {
  "fountainId": "fountain-001",
  "type": "threshold_breach" | "offline" | "anomaly" | "maintenance",
  "severity": "low" | "medium" | "high" | "critical",
  "message": "pH level above safe range: 9.2",
  "parameter": "pH" | "tds" | "turbidity" | "connectivity",
  "value": 9.2,
  "threshold": 8.5,
  "timestamp": "2025-08-24T12:00:00Z",
  "acknowledged": false
}
```

## 🔧 Setup Instructions

### 1. Environment Configuration

Create a `.env` file with your HiveMQ credentials:

```env
VITE_HIVEMQ_BROKER_URL=wss://your-hivemq-cluster.s1.eu.hivemq.cloud:8884/mqtt
VITE_HIVEMQ_USERNAME=your-username
VITE_HIVEMQ_PASSWORD=your-password
```

### 2. Firebase Setup

1. **Create Firebase Project**: Go to [Firebase Console](https://console.firebase.google.com)
2. **Enable Firestore**: Create database in production mode
3. **Enable Authentication**: Set up Email/Password authentication
4. **Deploy Security Rules**: Use the `firestore.rules` file provided

### 3. HiveMQ Configuration

1. **Create HiveMQ Cloud Cluster**: Sign up at [HiveMQ Cloud](https://www.hivemq.com/mqtt-cloud-broker/)
2. **Note Connection Details**: WebSocket Secure endpoint, username, password
3. **Update MQTT Config**: Update `src/configs/mqtt.ts` with your credentials

### 4. Installation & Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

## 📡 MQTT Topics Structure

### Publishing Topics (ESP32 → Broker)
- `fountains/{fountainId}/telemetry` - Sensor readings
- `fountains/{fountainId}/status` - Device status updates
- `fountains/{fountainId}/heartbeat` - Keep-alive messages

### Subscribing Topics (Broker → Dashboard)
- `fountains/+/telemetry` - All fountain telemetry
- `fountains/+/status` - All fountain statuses
- `system/alerts` - System-wide alerts

### Command Topics (Dashboard → ESP32)
- `fountains/{fountainId}/command` - Device commands (calibration, maintenance)

## 🧠 Decision Support Features

### 1. Real-time Monitoring
- **Live Telemetry**: Real-time pH, TDS, and turbidity readings
- **Online Status**: Device connectivity monitoring with heartbeat
- **Historical Data**: Time-series storage for trend analysis

### 2. Analytics Engine

#### Anomaly Detection
```typescript
// Statistical anomaly detection using Z-score
const anomalies = await analyticsService.detectAnomalies(fountainId, 24);
```

#### Trend Forecasting
```typescript
// Linear regression-based forecasting
const forecasts = await analyticsService.forecastValues(fountainId, 6);
```

#### Water Quality Assessment
```typescript
// Overall water quality scoring (0-100)
const assessment = await analyticsService.assessWaterQuality(fountainId);
```

### 3. Alerting System

#### Automatic Threshold Alerts
- pH range: 6.5 - 8.5
- TDS range: 50 - 500 ppm
- Turbidity range: 0 - 4.0 NTU

#### Alert Severity Levels
- **Critical**: Immediate safety concerns
- **High**: Significant water quality issues
- **Medium**: Moderate deviations
- **Low**: Minor notifications

### 4. Optimization Suggestions
```typescript
// Generate maintenance and optimization recommendations
const suggestions = await analyticsService.generateOptimizationSuggestions(fountainId);
```

### 5. What-if Scenario Simulation
```typescript
// Simulate parameter changes and assess impact
const simulation = await analyticsService.simulateScenario(fountainId, {
  parameterChanges: { pH: 9.0 },
  durationHours: 2
});
```

## 🎛️ Admin Dashboard Features

### Fountain Management
- **CRUD Operations**: Create, view, update, delete fountains
- **Status Control**: Activate/deactivate fountains
- **Real-time Monitoring**: Live status and telemetry display

### Device Control
- **Remote Calibration**: Send calibration commands to ESP32
- **Maintenance Mode**: Enable/disable maintenance mode
- **Status Updates**: Monitor device health and connectivity

### Analytics Dashboard
- **Live Charts**: Real-time telemetry visualization
- **Trend Analysis**: Historical data trends
- **Alert Management**: View, acknowledge, and resolve alerts
- **Performance Metrics**: Uptime, quality scores, and KPIs

## 🔄 Data Processing Pipeline

### 1. Data Collection (ESP32 Layer)
```cpp
// ESP32 publishes telemetry every 30 seconds
{
  "fountainId": "fountain-001",
  "timestamp": "2025-08-24T12:00:00Z",
  "pH": 7.2,
  "tds": 320,
  "turbidity": 1.5
}
```

### 2. Communication Layer (MQTT)
- **QoS 1**: Guaranteed delivery for telemetry
- **QoS 2**: Exactly once delivery for commands
- **Heartbeat**: 30-second intervals
- **Offline Detection**: 60-second timeout

### 3. Data Storage (Firestore)
- **Live Snapshot**: Latest values in fountain document
- **Historical Records**: Time-series in telemetry subcollection
- **Real-time Subscriptions**: Live updates to dashboard

### 4. Analytics Processing
- **Anomaly Detection**: Z-score analysis on rolling window
- **Trend Analysis**: Linear regression on historical data
- **Quality Scoring**: Multi-parameter weighted assessment
- **Threshold Monitoring**: Real-time alert generation

### 5. Decision Support
- **Automated Alerts**: Threshold breach notifications
- **Optimization Recommendations**: Maintenance and calibration suggestions
- **Scenario Planning**: What-if analysis capabilities
- **Reporting**: Performance metrics and analytics

## 📈 Key Performance Indicators (KPIs)

### System Health
- **Uptime**: Percentage of online time
- **Data Quality**: Completeness and accuracy metrics
- **Response Time**: Alert generation and notification speed

### Water Quality Metrics
- **Compliance Rate**: Percentage within acceptable ranges
- **Anomaly Frequency**: Number of detected anomalies
- **Quality Score**: Overall water quality assessment (0-100)

### Operational Efficiency
- **Alert Resolution Time**: Average time to acknowledge alerts
- **Maintenance Frequency**: Scheduled vs. reactive maintenance
- **Cost Optimization**: Operational cost reduction metrics

## 🛠️ Customization and Extension

### Adding New Parameters
1. **Update Types**: Add parameter to `TelemetryData` interface
2. **Update Thresholds**: Add limits to `WATER_QUALITY_THRESHOLDS`
3. **Update Analytics**: Include in anomaly detection and scoring
4. **Update UI**: Add to dashboard displays and forms

### Custom Alert Rules
```typescript
// Create custom alert rules for specific conditions
await alertService.createAlertRule({
  name: "Custom pH Alert",
  parameter: "pH",
  condition: "above",
  threshold: 8.0,
  severity: "medium"
});
```

### Integration with External Systems
- **REST APIs**: Export data to external systems
- **Webhooks**: Real-time notifications to third-party services
- **Database Export**: Scheduled data exports for analysis

## 🔒 Security Considerations

### Firebase Security Rules
- **Authentication Required**: All operations require valid user
- **Role-based Access**: Admin vs. user permissions
- **Data Validation**: Input validation and sanitization

### MQTT Security
- **TLS Encryption**: All MQTT communication encrypted
- **Authentication**: Username/password authentication
- **Topic ACLs**: Restricted topic access per device

### Environment Security
- **Secrets Management**: Environment variables for credentials
- **CORS Configuration**: Restricted cross-origin requests
- **Input Validation**: Sanitization of all user inputs

## 📋 Maintenance and Monitoring

### Daily Operations
- **System Health Check**: Monitor online status and connectivity
- **Alert Review**: Acknowledge and resolve critical alerts
- **Data Quality**: Verify telemetry data integrity

### Weekly Analysis
- **Trend Review**: Analyze weekly patterns and anomalies
- **Performance Metrics**: Review KPIs and system performance
- **Maintenance Planning**: Schedule calibration and maintenance

### Monthly Reporting
- **Compliance Report**: Water quality compliance metrics
- **System Performance**: Uptime, reliability, and efficiency metrics
- **Optimization Opportunities**: Identify improvement areas

## 🚨 Troubleshooting

### Common Issues

#### MQTT Connection Issues
- Verify HiveMQ credentials in environment variables
- Check network connectivity and firewall settings
- Validate WebSocket URL format

#### Firestore Permission Errors
- Verify user authentication status
- Check Firestore security rules
- Validate user roles and permissions

#### Telemetry Data Missing
- Check ESP32 device connectivity
- Verify MQTT topic structure
- Monitor device heartbeat messages

#### Alert System Not Working
- Verify alert service initialization
- Check threshold configurations
- Monitor alert callback registrations

### Debug Mode
Enable debug logging by setting environment variable:
```env
VITE_DEBUG_MODE=true
```

## 📞 Support and Resources

### Documentation
- [Firebase Documentation](https://firebase.google.com/docs)
- [HiveMQ Documentation](https://docs.hivemq.com/)
- [Ant Design Documentation](https://ant.design/docs/react/introduce)

### Community
- GitHub Issues for bug reports
- Discussion forums for questions
- Community Discord for real-time support

---

## 🎯 Next Steps

1. **Deploy to Production**: Set up Firebase hosting and deploy
2. **Configure ESP32 Devices**: Set up actual hardware sensors
3. **Monitoring Dashboard**: Implement comprehensive monitoring
4. **Mobile App**: Develop mobile companion app
5. **AI/ML Integration**: Advanced predictive analytics
6. **Regulatory Compliance**: Ensure water quality standards compliance

This implementation provides a robust foundation for water quality monitoring with real-time decision support capabilities. The modular architecture allows for easy expansion and customization based on specific requirements.

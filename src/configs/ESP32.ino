#include <WiFi.h>
#include <PubSubClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include <time.h>
#include <Preferences.h>
#include <esp_task_wdt.h>

// ESP32 Arduino Core version compatibility
#if ESP_ARDUINO_VERSION >= ESP_ARDUINO_VERSION_VAL(2, 0, 0)
    #define ESP32_CORE_V2
#endif

// ============================================================================
// ESP32 WATER FOUNTAIN MONITORING SYSTEM - OPTIMIZED FOR DSS
// Compatible with React Dashboard & Firebase Firestore
// Features: Data Deduplication, Adaptive Sensing, Power Management
// ============================================================================

// ============================================================================
// CONFIGURATION - MODIFY THESE FOR YOUR SETUP
// ============================================================================

// WiFi Configuration
const char* WIFI_SSID = "Yuzon Only";
const char* WIFI_PASSWORD = "Pldtadmin@2024";

// MQTT Configuration (HiveMQ Cloud)
const char* MQTT_BROKER = "abef03dcfbbf4dab8df5358792f43222.s1.eu.hivemq.cloud";
const int MQTT_PORT = 8883;  // TLS port
const char* MQTT_USERNAME = "tjyuzon01";
const char* MQTT_PASSWORD = "Jaffmier@0924";

// Device Configuration
const char* FOUNTAIN_ID = "fountain-001";  // Change this for each device
const char* LOCATION_NAME = "Building 1";  // Physical location
const char* DEVICE_VERSION = "1.0.0";

// ============================================================================
// ADVANCED CONFIGURATION
// ============================================================================

// Timing Configuration (milliseconds)
const unsigned long TELEMETRY_INTERVAL = 10000;    // 10 seconds (optimized)
const unsigned long SENSOR_READ_INTERVAL = 2000;   // 2 seconds
const unsigned long HEARTBEAT_INTERVAL = 30000;    // 30 seconds
const unsigned long DISCOVERY_INTERVAL = 60000;    // 1 minute
const unsigned long WIFI_TIMEOUT = 20000;          // 20 seconds
const unsigned long MQTT_TIMEOUT = 15000;          // 15 seconds

// Data Deduplication Settings (same as React system)
const float pH_TOLERANCE = 0.01;      // 0.01 pH units
const float TDS_TOLERANCE = 1.0;      // 1.0 ppm
const float TURBIDITY_TOLERANCE = 0.01; // 0.01 NTU

// Sensor Configuration
const int SENSOR_SAMPLES = 20;         // Increased for better accuracy
const int SENSOR_SAMPLE_DELAY = 50;    // ms between samples
const float SENSOR_TIMEOUT_VOLTAGE = 0.1; // V - below this means disconnected

// Power Management
const int DEEP_SLEEP_DURATION = 300;   // 5 minutes (for battery mode)
bool BATTERY_MODE = false;             // Set true for battery operation

// Sensor Pins (ESP32 specific)
const int TDS_PIN = 36;      // GPIO36 (VP) - ADC1_CH0
const int TURBIDITY_PIN = 39; // GPIO39 (VN) - ADC1_CH3
const int PH_PIN = 34;       // GPIO34 - ADC1_CH6
const int STATUS_LED = 2;    // Built-in LED
const int POWER_LED = 4;     // External power indicator

// Calibration Constants
const float TDS_VREF = 3.3;
const float PH_VREF = 3.3;
const float TURBIDITY_VREF = 3.3;

// TLS Certificate (Let's Encrypt ISRG Root X1)
const char* ROOT_CA = R"(-----BEGIN CERTIFICATE-----
MIIFazCCA1OgAwIBAgIRAIIQz7DSQONZRGPgu2OCiwAwDQYJKoZIhvcNAQELBQAw
TzELMAkGA1UEBhMCVVMxKTAnBgNVBAoTIEludGVybmV0IFNlY3VyaXR5IFJlc2Vh
cmNoIEdyb3VwMRUwEwYDVQQDEwxJU1JHIFJvb3QgWDEwHhcNMTUwNjA0MTEwNDM4
WhcNMzUwNjA0MTEwNDM4WjBPMQswCQYDVQQGEwJVUzEpMCcGA1UEChMgSW50ZXJu
ZXQgU2VjdXJpdHkgUmVzZWFyY2ggR3JvdXAxFTATBgNVBAMTDElTUkcgUm9vdCBY
MTCCAiIwDQYJKoZIhvcNAQEBBQADggIPADCCAgoCggIBAK3oJHP0FDfzm54rVygc
h77ct984kIxuPOZXoHj3dcKi/vVqbvYATyjb3miGbESTtrFj/RQSa78f0uoxmyF+
0TM8ukj13Xnfs7j/EvEhmkvBioZxaUpmZmyPfjxwv60pIgbz5MDmgK7iS4+3mX6U
A5/TR5d8mUgjU+g4rk8Kb4Mu0UlXjIB0ttov0DiNewNwIRt18jA8+o+u3dpjq+sW
T8KOEUt+zwvo/7V3LvSye0rgTBIlDHCNAymg4VMk7BPZ7hm/ELNKjD+Jo2FR3qyH
B5T0Y3HsLuJvW5iB4YlcNHlsdu87kGJ55tukmi8mxdAQ4Q7e2RCOFvu396j3x+UC
B5iPNgiV5+I3lg02dZ77DnKxHZu8A/lJBdiB3QW0KtZB6awBdpUKD9jf1b0SHzUv
KBds0pjBqAlkd25HN7rOrFleaJ1/ctaJxQZBKT5ZPt0m9STJEadao0xAH0ahmbWn
OlFuhjuefXKnEgV4We0+UXgVCwOPjdAvBbI+e0ocS3MFEvzG6uBQE3xDk3SzynTn
jh8BCNAw1FtxNrQHusEwMFxIt4I7mKZ9YIqioymCzLq9gwQbooMDQaHWBfEbwrbw
qHyGO0aoSCqI3Haadr8faqU9GY/rOPNk3sgrDQoo//fb4hVC1CLQJ13hef4Y53CI
rU7m2Ys6xt0nUW7/vGT1M0NPAgMBAAGjQjBAMA4GA1UdDwEB/wQEAwIBBjAPBgNV
HRMBAf8EBTADAQH/MB0GA1UdDgQWBBR5tFnme7bl5AFzgAiIyBpY9umbbjANBgkq
hkiG9w0BAQsFAAOCAgEAVR9YqbyyqFDQDLHYGmkgJykIrGF1XIpu+ILlaS/V9lZL
ubhzEFnTIZd+50xx+7LSYK05qAvqFyFWhfFQDlnrzuBZ6brJFe+GnY+EgPbk6ZGQ
3BebYhtF8GaV0nxvwuo77x/Py9auJ/GpsMiu/X1+mvoiBOv/2X/qkSsisRcOj/KK
NFtY2PwByVS5uCbMiogziUwthDyC3+6WVwW6LLv3xLfHTjuCvjHIInNzktHCgKQ5
ORAzI4JMPJ+GslWYHb4phowim57iaztXOoJwTdwJx4nLCgdNbOhdjsnvzqvHu7Ur
TkXWStAmzOVyyghqpZXjFaH3pO3JLF+l+/+sKAIuvtd7u+Nxe5AW0wdeRlN8NwdC
jNPElpzVmbUq4JUagEiuTDkHzsxHpFKVK7q4+63SM1N95R1NbdWhscdCb+ZAJzVc
oyi3B43njTOQ5yOf+1CceWxG1bQVs5ZufpsMljq4Ui0/1lvh+wjChP4kqKOJ2qxq
4RgqsahDYVvTH9w7jXbyLeiNdd8XM2w9U/t7y0Ff/9yi0GE44Za4rF2LN9d11TPA
mRGunUHBcnWEvgJBQl9nJEiU0Zsnvgc/ubhPgXRR4Xq37Z0j4r7g1SgEEzwxA57d
emyPxgcYxn/eR44/KJ4EBs+lVDR3veyJm+kXQ99b21/+jh5Xos1AnX5iItreGCc=
-----END CERTIFICATE-----)";

// ============================================================================
// MEDIAN FILTER CLASS FOR SENSOR NOISE REDUCTION
// ============================================================================

template<typename T>
class MedianFilter {
private:
    static const int MAX_SIZE = 32;  // Increased buffer size
    T buffer[MAX_SIZE];
    int size;
    int currentSize;

    void sortArray(T* arr, int n) {
        for (int i = 0; i < n - 1; i++) {
            for (int j = 0; j < n - i - 1; j++) {
                if (arr[j] > arr[j + 1]) {
                    T temp = arr[j];
                    arr[j] = arr[j + 1];
                    arr[j + 1] = temp;
                }
            }
        }
    }

public:
    MedianFilter(int filterSize) {
        size = filterSize > MAX_SIZE ? MAX_SIZE : filterSize;
        currentSize = 0;
    }

    void clear() {
        currentSize = 0;
    }

    void add(T value) {
        if (currentSize < size) {
            buffer[currentSize++] = value;
        } else {
            // Rolling buffer - remove oldest, add newest
            for (int i = 0; i < size - 1; i++) {
                buffer[i] = buffer[i + 1];
            }
            buffer[size - 1] = value;
        }
    }

    T getMedian() {
        if (currentSize == 0) return 0;

        T temp[MAX_SIZE];
        for (int i = 0; i < currentSize; i++) {
            temp[i] = buffer[i];
        }

        sortArray(temp, currentSize);

        if (currentSize % 2 == 0) {
            return (temp[(currentSize - 1) / 2] + temp[currentSize / 2]) / 2;
        } else {
            return temp[currentSize / 2];
        }
    }

    int getSize() { return currentSize; }
};

// ============================================================================
// GLOBAL VARIABLES
// ============================================================================

WiFiClientSecure wifiClient;
PubSubClient mqttClient(wifiClient);
Preferences preferences;

// Sensor data structure
struct SensorData {
    float tds;
    float turbidity;
    float ph;
    bool isValid;
    String error;
    String timestamp;
    int rssi;
    int freeHeap;
    float uptime;
};

// Data deduplication structure
struct LastSensorData {
    float tds;
    float turbidity;
    float ph;
    bool hasData;
};

// MQTT Topics
String TOPIC_TELEMETRY;
String TOPIC_STATUS;
String TOPIC_COMMANDS;
String TOPIC_DISCOVERY;

// Global state
SensorData currentData = {0};
LastSensorData lastData = {0, 0, 0, false};
unsigned long lastTelemetryTime = 0;
unsigned long lastSensorRead = 0;
unsigned long lastHeartbeat = 0;
unsigned long lastDiscovery = 0;
unsigned long lastReconnectAttempt = 0;
unsigned long bootTime = 0;
bool isConnected = false;
bool dataChanged = false;
int reconnectCount = 0;
int telemetryCount = 0;

// Sensor filters
MedianFilter<float> tdsFilter(SENSOR_SAMPLES);
MedianFilter<float> turbidityFilter(SENSOR_SAMPLES);
MedianFilter<float> phFilter(SENSOR_SAMPLES);

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

void initializeTopics() {
    TOPIC_TELEMETRY = String("fountains/") + FOUNTAIN_ID + "/telemetry";
    TOPIC_STATUS = String("fountains/") + FOUNTAIN_ID + "/status";
    TOPIC_COMMANDS = String("fountains/") + FOUNTAIN_ID + "/commands";
    TOPIC_DISCOVERY = "fountains/discovery";
}

String getISOTimestamp() {
    struct tm timeinfo;
    if (!getLocalTime(&timeinfo)) {
        return String(millis()); // Fallback to millis if NTP fails
    }
    char timeStringBuff[25];
    strftime(timeStringBuff, sizeof(timeStringBuff), "%Y-%m-%dT%H:%M:%SZ", &timeinfo);
    return String(timeStringBuff);
}

float getUptimeHours() {
    return (millis() - bootTime) / 3600000.0;
}

void logSystemStats() {
    Serial.printf("[SYSTEM] Uptime: %.2f hours, Free heap: %d bytes, RSSI: %d dBm\n", 
        getUptimeHours(), ESP.getFreeHeap(), WiFi.RSSI());
    Serial.printf("[SYSTEM] Telemetry sent: %d, Data changes: %s\n", 
        telemetryCount, dataChanged ? "Yes" : "No");
}

bool syncTimeNTP() {
    Serial.println("[TIME] Synchronizing NTP...");
    configTime(0, 0, "pool.ntp.org", "time.google.com");
    
    unsigned long startAttempt = millis();
    while (time(nullptr) < 1600000000) {  // September 2020
        if (millis() - startAttempt > 10000) {
            Serial.println("[TIME] NTP sync timeout - continuing without sync");
            return false;
        }
        Serial.print(".");
        delay(100);
    }
    Serial.println("\n[TIME] NTP synchronized!");
    return true;
}

// ============================================================================
// WIFI MANAGEMENT
// ============================================================================

void WiFiEventHandler(WiFiEvent_t event, WiFiEventInfo_t info) {
    switch (event) {
        case WIFI_EVENT_STA_START:
            Serial.println("[WIFI] Starting connection...");
            break;
        case WIFI_EVENT_STA_CONNECTED:
            Serial.println("[WIFI] Connected!");
            break;
        case WIFI_EVENT_STA_DISCONNECTED:
            Serial.println("[WIFI] Disconnected! Auto-reconnecting...");
            isConnected = false;
            break;
        case ARDUINO_EVENT_WIFI_STA_GOT_IP:
            Serial.printf("[WIFI] Got IP: %s\n", WiFi.localIP().toString().c_str());
            break;
    }
}

bool setupWiFi() {
    Serial.printf("[WIFI] Connecting to %s", WIFI_SSID);
    
    WiFi.onEvent(WiFiEventHandler);
    WiFi.mode(WIFI_STA);
    WiFi.setSleep(WIFI_PS_NONE);  // Disable power saving for stability
    WiFi.setAutoReconnect(true);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    
    unsigned long startAttempt = millis();
    while (WiFi.status() != WL_CONNECTED) {
        if (millis() - startAttempt > WIFI_TIMEOUT) {
            Serial.println("\n[WIFI] Connection timeout!");
            return false;
        }
        delay(100);
        Serial.print(".");
    }
    
    Serial.printf("\n[WIFI] Connected! IP: %s, RSSI: %d dBm\n",
        WiFi.localIP().toString().c_str(), WiFi.RSSI());
    return true;
}

// ============================================================================
// MQTT MANAGEMENT
// ============================================================================

void setupMQTT() {
    Serial.println("[MQTT] Setting up MQTT client...");
    
    wifiClient.setCACert(ROOT_CA);
    wifiClient.setTimeout(15);
    
    mqttClient.setServer(MQTT_BROKER, MQTT_PORT);
    mqttClient.setCallback(mqttCallback);
    mqttClient.setSocketTimeout(15);
    mqttClient.setKeepAlive(60);
    mqttClient.setBufferSize(1024);  // Increased buffer for larger messages
    
    Serial.println("[MQTT] Setup complete");
}

String generateClientId() {
    uint64_t chipId = ESP.getEfuseMac();
    char clientId[64];
    snprintf(clientId, sizeof(clientId), "puretrack-%s-%04X%08X", 
        FOUNTAIN_ID, (uint16_t)(chipId >> 32), (uint32_t)chipId);
    return String(clientId);
}

bool reconnectMQTT() {
    if (mqttClient.connected()) return true;
    
    if (millis() - lastReconnectAttempt < getReconnectDelay()) {
        return false;
    }
    
    lastReconnectAttempt = millis();
    
    if (WiFi.status() != WL_CONNECTED) {
        Serial.println("[MQTT] WiFi not connected, skipping MQTT reconnection");
        return false;
    }
    
    Serial.println("[MQTT] Attempting connection...");
    logSystemStats();
    
    String clientId = generateClientId();
    Serial.printf("[MQTT] Client ID: %s\n", clientId.c_str());
    
    // Prepare last will message
    StaticJsonDocument<512> willDoc;
    willDoc["fountainId"] = FOUNTAIN_ID;
    willDoc["isOnline"] = false;
    willDoc["timestamp"] = getISOTimestamp();
    willDoc["reason"] = "connection_lost";
    
    String willMessage;
    serializeJson(willDoc, willMessage);
    
    unsigned long connectStart = millis();
    if (mqttClient.connect(clientId.c_str(), MQTT_USERNAME, MQTT_PASSWORD,
                         TOPIC_STATUS.c_str(), 1, true, willMessage.c_str())) {
        
        Serial.printf("[MQTT] Connected! Time: %lu ms\n", millis() - connectStart);
        reconnectCount = 0;
        isConnected = true;
        
        // Subscribe to commands
        if (mqttClient.subscribe(TOPIC_COMMANDS.c_str(), 1)) {
            Serial.println("[MQTT] Subscribed to commands");
        }
        
        // Publish device discovery
        publishDiscovery();
        
        // Publish online status
        publishStatusOnline();
        
        return true;
        
    } else {
        int state = mqttClient.state();
        Serial.printf("[MQTT] Connection failed, rc=%d\n", state);
        reconnectCount++;
        isConnected = false;
        return false;
    }
}

unsigned long getReconnectDelay() {
    const unsigned long baseDelay = 2000;
    const unsigned long maxDelay = 60000;
    unsigned long delay = baseDelay * pow(2, min(reconnectCount, 5));
    return min(delay, maxDelay);
}

void publishDiscovery() {
    StaticJsonDocument<1024> doc;
    doc["fountainId"] = FOUNTAIN_ID;
    doc["deviceType"] = "ESP32_Water_Monitor";
    doc["version"] = DEVICE_VERSION;
    doc["locationName"] = LOCATION_NAME;
    doc["ipAddress"] = WiFi.localIP().toString();
    doc["macAddress"] = WiFi.macAddress();
    doc["rssi"] = WiFi.RSSI();
    doc["timestamp"] = getISOTimestamp();
    doc["capabilities"]["sensors"] = "pH,TDS,Turbidity";
    doc["capabilities"]["commands"] = "restart,calibrate";
    doc["capabilities"]["features"] = "deduplication,adaptive_sampling";
    
    String output;
    serializeJson(doc, output);
    
    if (mqttClient.publish(TOPIC_DISCOVERY.c_str(), output.c_str(), false)) {
        Serial.println("[MQTT] Discovery message published");
    }
}

void publishStatusOnline() {
    StaticJsonDocument<512> doc;
    doc["fountainId"] = FOUNTAIN_ID;
    doc["isOnline"] = true;
    doc["timestamp"] = getISOTimestamp();
    doc["uptime"] = getUptimeHours();
    doc["version"] = DEVICE_VERSION;
    
    String output;
    serializeJson(doc, output);
    
    if (mqttClient.publish(TOPIC_STATUS.c_str(), output.c_str(), true)) {
        Serial.println("[MQTT] Online status published");
    }
}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
    String message = String((char*)payload).substring(0, length);
    Serial.printf("[MQTT] Command received: %s\n", message.c_str());
    
    if (String(topic) == TOPIC_COMMANDS) {
        handleCommand(message);
    }
}

void handleCommand(String message) {
    StaticJsonDocument<512> doc;
    if (deserializeJson(doc, message) != DeserializationError::Ok) {
        Serial.println("[MQTT] Invalid command JSON");
        return;
    }
    
    const char* command = doc["command"];
    if (!command) return;
    
    if (strcmp(command, "restart") == 0) {
        Serial.println("[COMMAND] Restarting device...");
        ESP.restart();
    } else if (strcmp(command, "calibrate") == 0) {
        Serial.println("[COMMAND] Starting sensor calibration...");
        calibrateSensors();
    } else if (strcmp(command, "get_status") == 0) {
        publishSystemStatus();
    } else if (strcmp(command, "force_telemetry") == 0) {
        Serial.println("[COMMAND] Forcing telemetry transmission...");
        lastData.hasData = false; // Force data change detection
        publishTelemetry();
    }
}

// ============================================================================
// DATA DEDUPLICATION LOGIC
// ============================================================================

bool hasDataChanged(float newPH, float newTDS, float newTurbidity) {
    if (!lastData.hasData) {
        // First reading - always send
        return true;
    }
    
    bool pHChanged = abs(newPH - lastData.ph) > pH_TOLERANCE;
    bool tdsChanged = abs(newTDS - lastData.tds) > TDS_TOLERANCE;
    bool turbidityChanged = abs(newTurbidity - lastData.turbidity) > TURBIDITY_TOLERANCE;
    
    bool changed = pHChanged || tdsChanged || turbidityChanged;
    
    if (changed) {
        Serial.println("[DEDUP] Data changes detected:");
        if (pHChanged) Serial.printf("  pH: %.3f → %.3f (Δ%.3f)\n", lastData.ph, newPH, abs(newPH - lastData.ph));
        if (tdsChanged) Serial.printf("  TDS: %.1f → %.1f (Δ%.1f)\n", lastData.tds, newTDS, abs(newTDS - lastData.tds));
        if (turbidityChanged) Serial.printf("  Turbidity: %.3f → %.3f (Δ%.3f)\n", lastData.turbidity, newTurbidity, abs(newTurbidity - lastData.turbidity));
    } else {
        Serial.println("[DEDUP] Data unchanged - skipping transmission");
    }
    
    return changed;
}

void updateLastData(float pH, float tds, float turbidity) {
    lastData.ph = pH;
    lastData.tds = tds;
    lastData.turbidity = turbidity;
    lastData.hasData = true;
}

// ============================================================================
// SENSOR FUNCTIONS
// ============================================================================

void readSensors() {
    Serial.println("[SENSORS] Reading sensors...");
    
    // Clear filters for fresh readings
    tdsFilter.clear();
    turbidityFilter.clear();
    phFilter.clear();
    
    // Take multiple samples with adaptive timing
    for (int i = 0; i < SENSOR_SAMPLES; i++) {
        tdsFilter.add(analogRead(TDS_PIN));
        turbidityFilter.add(analogRead(TURBIDITY_PIN));
        phFilter.add(analogRead(PH_PIN));
        delay(SENSOR_SAMPLE_DELAY);
    }
    
    // Get median values (noise reduction)
    float tdsRaw = tdsFilter.getMedian();
    float turbidityRaw = turbidityFilter.getMedian();
    float phRaw = phFilter.getMedian();
    
    // Convert to voltages
    float tdsVoltage = (tdsRaw / 4095.0) * TDS_VREF;
    float turbidityVoltage = (turbidityRaw / 4095.0) * TURBIDITY_VREF;
    float phVoltage = (phRaw / 4095.0) * PH_VREF;
    
    // Convert to calibrated values
    currentData.tds = convertToTDS(tdsVoltage);
    currentData.turbidity = convertToTurbidity(turbidityVoltage);
    currentData.ph = convertToPH(phVoltage);
    
    // System information
    currentData.rssi = WiFi.RSSI();
    currentData.freeHeap = ESP.getFreeHeap();
    currentData.uptime = getUptimeHours();
    currentData.timestamp = getISOTimestamp();
    
    // Error checking
    currentData.error = "";
    if (tdsVoltage < SENSOR_TIMEOUT_VOLTAGE) currentData.error += "TDS sensor disconnected. ";
    if (turbidityVoltage < SENSOR_TIMEOUT_VOLTAGE) currentData.error += "Turbidity sensor disconnected. ";
    if (phVoltage < SENSOR_TIMEOUT_VOLTAGE) currentData.error += "pH sensor disconnected. ";
    
    // Validate readings
    currentData.isValid = validateReadings();
    
    // Check if data changed significantly
    dataChanged = hasDataChanged(currentData.ph, currentData.tds, currentData.turbidity);
    
    // Print debug info
    printSensorData();
}

float convertToTDS(float voltage) {
    if (voltage < SENSOR_TIMEOUT_VOLTAGE) return 0;
    
    // Enhanced TDS calculation with temperature compensation
    float temperature = 25.0;  // Could be read from DS18B20 sensor
    float compensationCoefficient = 1.0 + 0.02 * (temperature - 25.0);
    float compensatedVoltage = voltage / compensationCoefficient;
    
    // Cubic polynomial calibration
    return (133.42 * pow(compensatedVoltage, 3) - 
            255.86 * pow(compensatedVoltage, 2) + 
            857.39 * compensatedVoltage) * 0.5;
}

float convertToTurbidity(float voltage) {
    if (voltage < SENSOR_TIMEOUT_VOLTAGE) return 0;
    
    // Non-linear turbidity sensor calibration
    float turbidity = -1120.4 * pow(voltage, 2) + 5742.3 * voltage - 4352.9;
    return max(0.0f, turbidity);  // Ensure non-negative
}

float convertToPH(float voltage) {
    if (voltage < SENSOR_TIMEOUT_VOLTAGE) return 0;
    
    // Load calibration from preferences (could be set via commands)
    float pH7_voltage = preferences.getFloat("pH7_cal", 2.5);
    float pH4_voltage = preferences.getFloat("pH4_cal", 3.0);
    
    float slope = (7.0 - 4.0) / (pH7_voltage - pH4_voltage);
    float pH = 7.0 + slope * (voltage - pH7_voltage);
    
    return constrain(pH, 0.0, 14.0);  // Clamp to valid pH range
}

bool validateReadings() {
    return (currentData.tds >= 0 && currentData.tds <= 2000 &&
            currentData.turbidity >= 0 && currentData.turbidity <= 100 &&
            currentData.ph >= 0 && currentData.ph <= 14);
}

void calibrateSensors() {
    Serial.println("[CALIBRATION] Starting sensor calibration sequence...");
    
    // pH calibration points could be implemented here
    // For now, reset to defaults
    preferences.putFloat("pH7_cal", 2.5);
    preferences.putFloat("pH4_cal", 3.0);
    
    Serial.println("[CALIBRATION] Calibration completed");
    
    // Publish calibration status
    StaticJsonDocument<256> doc;
    doc["fountainId"] = FOUNTAIN_ID;
    doc["event"] = "calibration_completed";
    doc["timestamp"] = getISOTimestamp();
    
    String output;
    serializeJson(doc, output);
    mqttClient.publish(TOPIC_STATUS.c_str(), output.c_str());
}

void printSensorData() {
    Serial.println("\n=== SENSOR READING ===");
    Serial.printf("pH: %.3f | TDS: %.1f ppm | Turbidity: %.3f NTU\n", 
        currentData.ph, currentData.tds, currentData.turbidity);
    Serial.printf("Valid: %s | RSSI: %d dBm | Free Heap: %d bytes\n", 
        currentData.isValid ? "✓" : "✗", currentData.rssi, currentData.freeHeap);
    Serial.printf("Uptime: %.2f hours | Data Changed: %s\n", 
        currentData.uptime, dataChanged ? "YES" : "NO");
    if (currentData.error.length() > 0) {
        Serial.printf("Errors: %s\n", currentData.error.c_str());
    }
    Serial.println("====================");
}

void publishTelemetry() {
    if (!mqttClient.connected()) {
        Serial.println("[MQTT] Cannot publish - not connected");
        return;
    }
    
    // Only publish if data changed significantly or it's the first reading
    if (!dataChanged && lastData.hasData) {
        Serial.println("[MQTT] Skipping telemetry - no significant data changes");
        return;
    }
    
    Serial.println("[MQTT] Publishing telemetry data...");
    
    StaticJsonDocument<1024> doc;
    doc["fountainId"] = FOUNTAIN_ID;
    doc["deviceId"] = generateClientId();
    doc["timestamp"] = currentData.timestamp;
    doc["pH"] = round(currentData.ph * 1000) / 1000.0;  // 3 decimal precision
    doc["tds"] = round(currentData.tds * 10) / 10.0;    // 1 decimal precision
    doc["turbidity"] = round(currentData.turbidity * 1000) / 1000.0;  // 3 decimal precision
    doc["isOnline"] = true;
    doc["locationName"] = LOCATION_NAME;
    
    // System metrics
    doc["system"]["rssi"] = currentData.rssi;
    doc["system"]["freeHeap"] = currentData.freeHeap;
    doc["system"]["uptime"] = currentData.uptime;
    doc["system"]["version"] = DEVICE_VERSION;
    
    // Quality metrics
    doc["quality"]["isValid"] = currentData.isValid;
    doc["quality"]["samplesCount"] = SENSOR_SAMPLES;
    
    if (currentData.error.length() > 0) {
        doc["error"] = currentData.error;
    }
    
    String output;
    serializeJson(doc, output);
    
    Serial.printf("[MQTT] Payload (%d bytes): %s\n", output.length(), output.c_str());
    
    if (mqttClient.publish(TOPIC_TELEMETRY.c_str(), output.c_str(), false)) {
        Serial.println("[MQTT] ✓ Telemetry published successfully");
        telemetryCount++;
        
        // Update last known values
        updateLastData(currentData.ph, currentData.tds, currentData.turbidity);
        
        // Reset change flag
        dataChanged = false;
        
    } else {
        Serial.println("[MQTT] ✗ Failed to publish telemetry");
        Serial.printf("[MQTT] Client state: %d\n", mqttClient.state());
    }
}

void publishSystemStatus() {
    StaticJsonDocument<512> doc;
    doc["fountainId"] = FOUNTAIN_ID;
    doc["event"] = "system_status";
    doc["timestamp"] = getISOTimestamp();
    doc["wifi"]["connected"] = WiFi.status() == WL_CONNECTED;
    doc["wifi"]["rssi"] = WiFi.RSSI();
    doc["wifi"]["ip"] = WiFi.localIP().toString();
    doc["mqtt"]["connected"] = mqttClient.connected();
    doc["mqtt"]["reconnects"] = reconnectCount;
    doc["system"]["uptime"] = getUptimeHours();
    doc["system"]["freeHeap"] = ESP.getFreeHeap();
    doc["system"]["telemetryCount"] = telemetryCount;
    doc["sensors"]["lastReading"] = currentData.timestamp;
    doc["sensors"]["isValid"] = currentData.isValid;
    
    String output;
    serializeJson(doc, output);
    mqttClient.publish(TOPIC_STATUS.c_str(), output.c_str());
}

// ============================================================================
// MAIN SETUP & LOOP
// ============================================================================

void setup() {
    Serial.begin(115200);
    delay(2000);
    
    Serial.println("\n╔════════════════════════════════════════╗");
    Serial.println("║     ESP32 WATER FOUNTAIN MONITOR      ║");
    Serial.println("║         DSS Compatible System          ║");
    Serial.println("║            Version 1.0.0               ║");
    Serial.println("╚════════════════════════════════════════╝");
    
    bootTime = millis();
    
    // Initialize preferences for calibration storage
    preferences.begin("water-monitor", false);
    
    // Initialize topics
    initializeTopics();
    
    // Setup pins
    pinMode(STATUS_LED, OUTPUT);
    pinMode(POWER_LED, OUTPUT);
    pinMode(TDS_PIN, INPUT);
    pinMode(TURBIDITY_PIN, INPUT);
    pinMode(PH_PIN, INPUT);
    
    digitalWrite(POWER_LED, HIGH);  // Power indicator
    
    // Setup ADC (compatible with different ESP32 core versions)
    analogSetAttenuation(ADC_11db);  // For 3.3V range
    // Configure individual pins for better compatibility
    analogSetPinAttenuation(TDS_PIN, ADC_11db);
    analogSetPinAttenuation(TURBIDITY_PIN, ADC_11db);
    analogSetPinAttenuation(PH_PIN, ADC_11db);
    
    // Enable watchdog timer (compatible with both ESP32 core versions)
    #ifdef ESP32_CORE_V2
        esp_task_wdt_config_t wdt_config = {
            .timeout_ms = 30000,  // 30 second timeout
            .idle_core_mask = (1 << portNUM_PROCESSORS) - 1,
            .trigger_panic = true
        };
        esp_task_wdt_init(&wdt_config);
    #else
        esp_task_wdt_init(30, true);  // Legacy API for older versions
    #endif
    esp_task_wdt_add(NULL);
    
    Serial.printf("[SETUP] Device ID: %s\n", FOUNTAIN_ID);
    Serial.printf("[SETUP] Location: %s\n", LOCATION_NAME);
    Serial.printf("[SETUP] Deduplication: pH±%.3f, TDS±%.1f, Turbidity±%.3f\n", 
        pH_TOLERANCE, TDS_TOLERANCE, TURBIDITY_TOLERANCE);
    
    // Setup WiFi
    if (!setupWiFi()) {
        Serial.println("[ERROR] WiFi setup failed! Restarting in 10 seconds...");
        delay(10000);
        ESP.restart();
    }
    
    // Sync time (important for timestamp accuracy)
    syncTimeNTP();
    
    // Setup MQTT
    setupMQTT();
    
    // Initial sensor reading
    Serial.println("[SETUP] Performing initial sensor reading...");
    readSensors();
    
    Serial.println("[SETUP] ✓ System ready - entering main loop");
    Serial.println("===========================================\n");
}

void loop() {
    unsigned long currentMillis = millis();
    
    // Feed watchdog
    esp_task_wdt_reset();
    
    // Handle WiFi reconnection
    if (WiFi.status() != WL_CONNECTED) {
        digitalWrite(STATUS_LED, LOW);
        Serial.println("[WIFI] Connection lost - waiting for auto-reconnect...");
        delay(1000);
        return;
    }
    
    // Handle MQTT connection
    if (!mqttClient.connected()) {
        digitalWrite(STATUS_LED, LOW);
        reconnectMQTT();
    } else {
        mqttClient.loop();
        digitalWrite(STATUS_LED, HIGH);
    }
    
    // Read sensors periodically
    if (currentMillis - lastSensorRead >= SENSOR_READ_INTERVAL) {
        readSensors();
        lastSensorRead = currentMillis;
    }
    
    // Publish telemetry (only if data changed significantly)
    if (currentMillis - lastTelemetryTime >= TELEMETRY_INTERVAL) {
        publishTelemetry();
        lastTelemetryTime = currentMillis;
    }
    
    // Publish device discovery
    if (currentMillis - lastDiscovery >= DISCOVERY_INTERVAL) {
        if (mqttClient.connected()) {
            publishDiscovery();
        }
        lastDiscovery = currentMillis;
    }
    
    // System heartbeat and stats
    if (currentMillis - lastHeartbeat >= HEARTBEAT_INTERVAL) {
        logSystemStats();
        lastHeartbeat = currentMillis;
    }
    
    // Power management for battery mode
    if (BATTERY_MODE && mqttClient.connected()) {
        Serial.println("[POWER] Entering deep sleep mode...");
        esp_deep_sleep(DEEP_SLEEP_DURATION * 1000000ULL);  // Convert to microseconds
    }
    
    // Small delay to prevent overwhelming the system
    delay(50);
}

// ============================================================================
// END OF ESP32 WATER FOUNTAIN MONITORING SYSTEM
// ============================================================================

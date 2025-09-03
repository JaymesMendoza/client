#include <WiFi.h>
#include <PubSubClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include <time.h>
// ============================================================================
// MEDIAN FILTER IMPLEMENTATION
// ============================================================================

template<typename T>
class MedianFilter {
private:
    static const int MAX_SIZE = 16;  // Maximum buffer size
    T buffer[MAX_SIZE];
    int size;
    int currentSize;

    // Helper function to sort array for median calculation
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
        }
    }

    T getMedian() {
        if (currentSize == 0) return 0;

        // Create temporary array for sorting
        T temp[MAX_SIZE];
        for (int i = 0; i < currentSize; i++) {
            temp[i] = buffer[i];
        }

        // Sort the array
        sortArray(temp, currentSize);

        // Return median value
        if (currentSize % 2 == 0) {
            // If even number of elements, average the two middle values
            return (temp[(currentSize - 1) / 2] + temp[currentSize / 2]) / 2;
        } else {
            // If odd number of elements, return the middle value
            return temp[currentSize / 2];
        }
    }
};

// ============================================================================
// CONFIGURATION
// ============================================================================

// NOTE: Set these values in a separate config.h file for production
// Example config.h:
/*
#define WIFI_SSID "your_ssid"
#define WIFI_PASSWORD "your_password"
#define MQTT_USERNAME "your_username"
#define MQTT_PASSWORD "your_password"
#define FOUNTAIN_ID "fountain-001"
#define LOCATION_NAME "Building 1"
*/

// WiFi Configuration
const char* WIFI_SSID = "Yuzon Only";
const char* WIFI_PASSWORD = "Pldtadmin@2024";

// MQTT Configuration (HiveMQ Cloud)
const char* MQTT_BROKER = "abef03dcfbbf4dab8df5358792f43222.s1.eu.hivemq.cloud";
const int MQTT_PORT = 8883;  // TLS port
const char* MQTT_USERNAME = "tjyuzon01";  // Removed trailing space
const char* MQTT_PASSWORD = "Jaffmier@0924";
const char* FOUNTAIN_ID = "fountain-001";
const char* LOCATION_NAME = "Building 1";

// MQTT Topics
const String TOPIC_TELEMETRY = String("fountains/") + FOUNTAIN_ID + "/telemetry";
const String TOPIC_STATUS = String("fountains/") + FOUNTAIN_ID + "/status";
const String TOPIC_DISCOVERY = "fountains/discovery";
const String TOPIC_COMMANDS = String("fountains/") + FOUNTAIN_ID + "/commands";

// Timing Configuration (milliseconds)
const unsigned long TELEMETRY_INTERVAL = 5000;     // 5 seconds
const unsigned long SENSOR_READ_INTERVAL = 2000;    // 2 seconds
const unsigned long HEARTBEAT_INTERVAL = 30000;     // 30 seconds
const unsigned long WIFI_TIMEOUT = 15000;          // 15 seconds
const unsigned long NTP_TIMEOUT = 10000;           // 10 seconds
const unsigned long MY_MQTT_SOCKET_TIMEOUT = 15;   // 15 seconds
const int MY_MQTT_KEEPALIVE = 30;                 // 30 seconds

// Sensor Configuration
const int SENSOR_SAMPLES = 16;           // Number of samples for averaging
const int SENSOR_SAMPLE_DELAY = 20;      // ms between samples
const float SENSOR_TIMEOUT_VOLTAGE = 0.1; // V - below this means disconnected

// Sensor Pins
const int TDS_PIN = 36;      // GPIO36 (VP)
const int TURBIDITY_PIN = 39; // GPIO39 (VN)
const int PH_PIN = 34;       // GPIO34
const int STATUS_LED = 2;    // Built-in LED

// Calibration Constants
const float TDS_VREF = 3.3;
const float PH_VREF = 3.3;
const float TURBIDITY_VREF = 3.3;

// Let's Encrypt ISRG Root X1 Certificate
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
// GLOBAL VARIABLES
// ============================================================================

WiFiClientSecure wifiClient;
PubSubClient mqttClient(wifiClient);

// Sensor data structure
struct SensorData {
    float tds;
    float turbidity;
    float ph;
    bool isValid;
    String error;
};

// Global state
SensorData currentData = {0};
unsigned long lastTelemetryTime = 0;
unsigned long lastSensorRead = 0;
unsigned long lastHeartbeat = 0;
unsigned long lastReconnectAttempt = 0;
bool isConnected = false;
int reconnectCount = 0;
MedianFilter<float> tdsFilter(SENSOR_SAMPLES);
MedianFilter<float> turbidityFilter(SENSOR_SAMPLES);
MedianFilter<float> phFilter(SENSOR_SAMPLES);

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

void logHeapAndWifi() {
    Serial.printf("[SYSTEM] Free heap: %d bytes, RSSI: %d dBm\n", 
        ESP.getFreeHeap(), WiFi.RSSI());
}

String getISOTimestamp() {
    struct tm timeinfo;
    if (!getLocalTime(&timeinfo)) {
        Serial.println("[TIME] Failed to obtain time");
        return "";
    }
    char timeStringBuff[25];
    strftime(timeStringBuff, sizeof(timeStringBuff), "%Y-%m-%dT%H:%M:%SZ", &timeinfo);
    return String(timeStringBuff);
}

bool syncTimeNTP() {
    Serial.println("[TIME] Synchronizing NTP...");
    configTime(0, 0, "pool.ntp.org", "time.google.com");
    
    unsigned long startAttempt = millis();
    while (time(nullptr) < 1600000000) {  // September 2020
        if (millis() - startAttempt > NTP_TIMEOUT) {
            Serial.println("[TIME] NTP sync timeout!");
            return false;
        }
        Serial.print(".");
        delay(100);
    }
    Serial.println("\n[TIME] NTP synchronized!");
    return true;
}

// ============================================================================
// WIFI FUNCTIONS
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
            Serial.println("[WIFI] Disconnected! Reconnecting...");
            WiFi.reconnect();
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
    WiFi.setSleep(false);  // Disable modem sleep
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
// MQTT FUNCTIONS
// ============================================================================

void setupMQTT() {
    Serial.println("[MQTT] Setting up MQTT client...");
    
    // Configure TLS
    Serial.println("[MQTT] Configuring TLS...");
    wifiClient.setCACert(ROOT_CA);
    wifiClient.setTimeout(MY_MQTT_SOCKET_TIMEOUT);  // Already in seconds
    
    // Configure MQTT
    Serial.printf("[MQTT] Configuring broker: %s:%d\n", MQTT_BROKER, MQTT_PORT);
    mqttClient.setServer(MQTT_BROKER, MQTT_PORT);
    mqttClient.setCallback(mqttCallback);
    mqttClient.setSocketTimeout(MY_MQTT_SOCKET_TIMEOUT);
    mqttClient.setKeepAlive(MY_MQTT_KEEPALIVE);
    
    Serial.println("[MQTT] Setup complete, will attempt connection in loop...");
}

String generateClientId() {
    uint64_t chipId = ESP.getEfuseMac();  // Get unique chip ID
    char clientId[50];
    snprintf(clientId, sizeof(clientId), "esp32-%s-%04X%08X", 
        FOUNTAIN_ID, (uint16_t)(chipId >> 32), (uint32_t)chipId);
    return String(clientId);
}

void prepareMQTTLastWill(char* buffer, size_t size) {
    StaticJsonDocument<512> doc;
    doc["fountainId"] = FOUNTAIN_ID;
    doc["isOnline"] = false;
    doc["locationName"] = LOCATION_NAME;
    doc["timestamp"] = getISOTimestamp();
    doc["pH"] = 0;
    doc["tds"] = 0;
    doc["turbidity"] = 0;
    serializeJson(doc, buffer, size);
}

bool reconnectMQTT() {
    if (!mqttClient.connected() && 
        (millis() - lastReconnectAttempt > getReconnectDelay())) {
        
        Serial.println("\n[MQTT] Attempting connection...");
        Serial.printf("[MQTT] Username: %s\n", MQTT_USERNAME);
        Serial.printf("[MQTT] Broker: %s:%d\n", MQTT_BROKER, MQTT_PORT);
        logHeapAndWifi();
        
        String clientId = generateClientId();
        Serial.printf("[MQTT] Client ID: %s\n", clientId.c_str());
        
        // Prepare last will message
        char willMessage[512];
        prepareMQTTLastWill(willMessage, sizeof(willMessage));
        Serial.printf("[MQTT] Will Message: %s\n", willMessage);
        
        // Check WiFi before attempting MQTT connection
        if (WiFi.status() != WL_CONNECTED) {
            Serial.println("[MQTT] WiFi not connected, skipping MQTT connection");
            return false;
        }

        // Try to connect with a timeout
        unsigned long connectStart = millis();
        Serial.println("[MQTT] Attempting broker connection...");
        
        if (mqttClient.connect(clientId.c_str(), MQTT_USERNAME, MQTT_PASSWORD,
                             TOPIC_STATUS.c_str(), 1, true, willMessage)) {
            Serial.println("[MQTT] Connected successfully!");
            Serial.printf("[MQTT] Connection time: %lu ms\n", millis() - connectStart);
            reconnectCount = 0;
            isConnected = true;
            
            // Subscribe to commands
            if (mqttClient.subscribe(TOPIC_COMMANDS.c_str(), 1)) {
                Serial.println("[MQTT] Subscribed to commands topic");
            } else {
                Serial.println("[MQTT] Failed to subscribe to commands topic");
            }
            
            // Publish online status
            Serial.println("[MQTT] Publishing online status...");
            publishStatusOnline();
            
            // Publish immediate telemetry
            Serial.println("[MQTT] Publishing initial telemetry...");
            publishTelemetry();
            
        } else {
            int state = mqttClient.state();
            Serial.printf("[MQTT] Connection failed, rc=%d ", state);
            switch (state) {
                case -4: Serial.println("(MQTT_CONNECTION_TIMEOUT) - Check broker address and port"); break;
                case -3: Serial.println("(MQTT_CONNECTION_LOST) - Check network stability"); break;
                case -2: Serial.println("(MQTT_CONNECT_FAILED) - Check TLS/SSL settings"); break;
                case -1: Serial.println("(MQTT_DISCONNECTED) - Not connected"); break;
                case 1: Serial.println("(MQTT_CONNECT_BAD_PROTOCOL) - Check MQTT version"); break;
                case 2: Serial.println("(MQTT_CONNECT_BAD_CLIENT_ID) - Check client ID"); break;
                case 3: Serial.println("(MQTT_CONNECT_UNAVAILABLE) - Broker rejected connection"); break;
                case 4: Serial.println("(MQTT_CONNECT_BAD_CREDENTIALS) - Check username/password"); break;
                case 5: Serial.println("(MQTT_CONNECT_UNAUTHORIZED) - Check permissions"); break;
                default: Serial.printf("(Unknown error %d)\n", state); break;
            }
            Serial.printf("[MQTT] Retry in %lu ms\n", getReconnectDelay());
            reconnectCount++;
            isConnected = false;
        }
        lastReconnectAttempt = millis();
    }
    return mqttClient.connected();
}

unsigned long getReconnectDelay() {
    const unsigned long baseDelay = 1000;  // Start with 1 second
    const unsigned long maxDelay = 30000;  // Max 30 seconds
    unsigned long delay = baseDelay * (1 << reconnectCount);
    return min(delay, maxDelay);
}

void publishStatusOnline() {
    StaticJsonDocument<512> doc;
    doc["fountainId"] = FOUNTAIN_ID;
    doc["isOnline"] = true;
    doc["locationName"] = LOCATION_NAME;
    doc["timestamp"] = getISOTimestamp();
    
    String output;
    serializeJson(doc, output);
    
    if (!mqttClient.publish(TOPIC_STATUS.c_str(), output.c_str(), true)) {
        Serial.println("[MQTT] Failed to publish online status");
    }
}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
    Serial.printf("[MQTT] Message received on %s\n", topic);
    
    // Convert payload to string
    String message = String((char*)payload).substring(0, length);
    Serial.printf("[MQTT] Payload: %s\n", message.c_str());
    
    // Handle commands here
    if (String(topic) == TOPIC_COMMANDS) {
        handleCommand(message);
    }
}

void handleCommand(String message) {
    StaticJsonDocument<512> doc;
    DeserializationError error = deserializeJson(doc, message);
    
    if (error) {
        Serial.printf("[MQTT] Failed to parse command: %s\n", error.c_str());
        return;
    }
    
    // Handle command logic here
    // Example: {"command": "restart"}
    const char* command = doc["command"];
    if (command) {
        if (strcmp(command, "restart") == 0) {
            ESP.restart();
        }
        // Add more commands as needed
    }
}

// ============================================================================
// SENSOR FUNCTIONS
// ============================================================================

void readSensors() {
    // Reset filters
    tdsFilter.clear();
    turbidityFilter.clear();
    phFilter.clear();
    
    // Take multiple readings
    for (int i = 0; i < SENSOR_SAMPLES; i++) {
        tdsFilter.add(analogRead(TDS_PIN));
        turbidityFilter.add(analogRead(TURBIDITY_PIN));
        phFilter.add(analogRead(PH_PIN));
        delay(SENSOR_SAMPLE_DELAY);
    }
    
    // Get median values
    float tdsRaw = tdsFilter.getMedian();
    float turbidityRaw = turbidityFilter.getMedian();
    float phRaw = phFilter.getMedian();
    
    // Convert to voltages
    float tdsVoltage = (tdsRaw / 4095.0) * TDS_VREF;
    float turbidityVoltage = (turbidityRaw / 4095.0) * TURBIDITY_VREF;
    float phVoltage = (phRaw / 4095.0) * PH_VREF;
    
    // Check for disconnected sensors
    currentData.error = "";
    if (tdsVoltage < SENSOR_TIMEOUT_VOLTAGE) {
        currentData.error += "TDS sensor disconnected. ";
    }
    if (turbidityVoltage < SENSOR_TIMEOUT_VOLTAGE) {
        currentData.error += "Turbidity sensor disconnected. ";
    }
    if (phVoltage < SENSOR_TIMEOUT_VOLTAGE) {
        currentData.error += "pH sensor disconnected. ";
    }
    
    // Convert to actual values
    currentData.tds = convertToTDS(tdsVoltage);
    currentData.turbidity = convertToTurbidity(turbidityVoltage);
    currentData.ph = convertToPH(phVoltage);
    
    // Validate readings
    currentData.isValid = validateReadings();
    
    // Debug output
    printSensorData();
}

float convertToTDS(float voltage) {
    if (voltage < SENSOR_TIMEOUT_VOLTAGE) return 0;
    
    float temperature = 25.0;  // Fixed temperature for now
    float compensationCoefficient = 1.0 + 0.02 * (temperature - 25.0);
    float compensatedVoltage = voltage / compensationCoefficient;
    
    return (133.42 * compensatedVoltage * compensatedVoltage * compensatedVoltage - 
            255.86 * compensatedVoltage * compensatedVoltage + 
            857.39 * compensatedVoltage) * 0.5;
}

float convertToTurbidity(float voltage) {
    if (voltage < SENSOR_TIMEOUT_VOLTAGE) return 0;
    return -1120.4 * voltage * voltage + 5742.3 * voltage - 4352.9;
}

float convertToPH(float voltage) {
    if (voltage < SENSOR_TIMEOUT_VOLTAGE) return 0;
    
    const float pH7_voltage = 2.5;  // Voltage at pH 7
    const float pH4_voltage = 3.0;  // Voltage at pH 4
    const float slope = (7.0 - 4.0) / (pH7_voltage - pH4_voltage);
    return 7.0 + slope * (voltage - pH7_voltage);
}

bool validateReadings() {
    bool valid = currentData.tds >= 0 && currentData.tds <= 1000 &&
                currentData.turbidity >= 0 && currentData.turbidity <= 10 &&
                currentData.ph >= 0 && currentData.ph <= 14;
    
    if (!valid && currentData.error.length() == 0) {
        currentData.error = "Readings out of valid range";
    }
    
    return valid;
}

void printSensorData() {
    Serial.println("\n=== Sensor Readings ===");
    Serial.printf("TDS: %.2f ppm\n", currentData.tds);
    Serial.printf("Turbidity: %.2f NTU\n", currentData.turbidity);
    Serial.printf("pH: %.2f\n", currentData.ph);
    Serial.printf("Valid: %s\n", currentData.isValid ? "Yes" : "No");
    if (currentData.error.length() > 0) {
        Serial.printf("Error: %s\n", currentData.error.c_str());
    }
    Serial.printf("Time: %s\n", getISOTimestamp().c_str());
    Serial.println("=====================");
}

void publishTelemetry() {
    if (!mqttClient.connected()) {
        Serial.println("[MQTT] Cannot publish telemetry - not connected");
        return;
    }
    
    Serial.println("[MQTT] Preparing telemetry data...");
    StaticJsonDocument<512> doc;
    doc["fountainId"] = FOUNTAIN_ID;
    doc["timestamp"] = getISOTimestamp();
    doc["pH"] = currentData.ph;
    doc["tds"] = currentData.tds;
    doc["turbidity"] = currentData.turbidity;
    doc["isOnline"] = true;
    doc["locationName"] = LOCATION_NAME;
    
    if (currentData.error.length() > 0) {
        doc["error"] = currentData.error;
    }
    
    String output;
    serializeJson(doc, output);
    Serial.printf("[MQTT] Telemetry payload (%d bytes): %s\n", output.length(), output.c_str());
    
    Serial.printf("[MQTT] Publishing to topic: %s\n", TOPIC_TELEMETRY.c_str());
    if (!mqttClient.publish(TOPIC_TELEMETRY.c_str(), output.c_str(), true)) {
        Serial.println("[MQTT] Failed to publish telemetry!");
        Serial.printf("[MQTT] Client state: %d\n", mqttClient.state());
        Serial.printf("[MQTT] Free heap: %d\n", ESP.getFreeHeap());
    } else {
        Serial.println("[MQTT] Telemetry published successfully");
    }
}

// ============================================================================
// SETUP & LOOP
// ============================================================================

void setup() {
    Serial.begin(115200);
    delay(1000);
    Serial.println("\n=== Water Fountain Monitor Starting ===");
    
    // Initialize pins
    pinMode(STATUS_LED, OUTPUT);
    pinMode(TDS_PIN, INPUT);
    pinMode(TURBIDITY_PIN, INPUT);
    pinMode(PH_PIN, INPUT);
    
    // Setup WiFi
    if (!setupWiFi()) {
        Serial.println("[SETUP] WiFi setup failed! Restarting...");
        ESP.restart();
    }
    
    // Sync time (required for TLS)
    if (!syncTimeNTP()) {
        Serial.println("[SETUP] NTP sync failed! Restarting...");
        ESP.restart();
    }
    
    // Setup MQTT
    setupMQTT();
    
    // Initial sensor reading
    readSensors();
    
    Serial.println("=== Setup Complete ===");
}

void loop() {
    unsigned long currentMillis = millis();
    
    // Handle WiFi connection
    if (WiFi.status() != WL_CONNECTED) {
        digitalWrite(STATUS_LED, LOW);
        Serial.println("[WIFI] Connection lost, reconnecting...");
        WiFi.reconnect();
        return;  // Skip other operations until WiFi is back
    }
    
    // Handle MQTT connection
    if (!mqttClient.connected()) {
        digitalWrite(STATUS_LED, LOW);
        reconnectMQTT();
    } else {
        mqttClient.loop();
        digitalWrite(STATUS_LED, HIGH);
    }
    
    // Read sensors
    if (currentMillis - lastSensorRead >= SENSOR_READ_INTERVAL) {
        readSensors();
        lastSensorRead = currentMillis;
    }
    
    // Publish telemetry
    if (currentMillis - lastTelemetryTime >= TELEMETRY_INTERVAL) {
        publishTelemetry();
        lastTelemetryTime = currentMillis;
    }
    
    // Print system stats periodically
    if (currentMillis - lastHeartbeat >= HEARTBEAT_INTERVAL) {
        logHeapAndWifi();
        lastHeartbeat = currentMillis;
    }
    
    // Small delay to prevent watchdog issues
    delay(10);
}

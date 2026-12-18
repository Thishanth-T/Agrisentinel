/*
 * AgriSentinel Physical Edge Node Firmware (ESP8266 NodeMCU Breadboard Build)
 * Supports BOTH simultaneously:
 *   1) Wireless Wi-Fi HTTP POST -> Auto-discovers AgriSentinel laptop on UDP:8888, POSTs to :8000/api/edge/ingest
 *   2) USB Serial Telemetry     -> round2_vertical_slice.py serial_bridge COM8 @ 115200
 *
 * Safe ESP8266 NodeMCU Pinout:
 *   Capacitive Soil V2.0.0 -> VCC: 3V, GND: G, AUOT: A0
 *   Rain Sensor PCB        -> VCC: 3V, GND: G, DO: D6 (GPIO 12)
 *   Reed Switch (Tipping)  -> Lead A: D5 (GPIO 14, INPUT_PULLUP), Lead B: G (GND)
 *   Alert / PTT Button     -> Built-in FLASH button (GPIO 0 / D3) OR external switch D7 (GPIO 13) -> G
 *   BME280 (once soldered) -> VCC: 3V, GND: G, SDA: D2 (GPIO 4), SCL: D1 (GPIO 5)
 */

#include <Arduino.h>
#include <Wire.h>
#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClient.h>
#include <WiFiUdp.h>

#define PIN_SOIL_ADC   A0
#define PIN_RAIN_DO    12  // D6
#define PIN_REED_RAIN  14  // D5
#define PIN_PTT_BTN    13  // D7 (external optional button)
#define PIN_FLASH_BTN  0   // D3 (built-in FLASH button on NodeMCU)
#define PIN_I2C_SDA    4   // D2
#define PIN_I2C_SCL    5   // D1

static const char* NODE_ID = "node_2";
static const char* PLOT_ID = "plot_2";

static const char* WIFI_SSID          = "ACT103677867939";
static const char* WIFI_PASS          = "sailesh@2003";
static const char* FALLBACK_SERVER_IP = "192.168.0.101";
static const uint16_t DISCOVERY_PORT  = 8888;
static const uint16_t BACKEND_PORT    = 8000;

// Measured live calibration for Sailesh's Soil V2.0.0 (775 dry -> 330 wet)
static const int SOIL_ADC_DRY = 775;
static const int SOIL_ADC_WET = 330;
static const float MM_PER_TIP = 0.2f;

volatile uint32_t rainTips = 0;
volatile uint32_t lastTipMillis = 0;
volatile bool pttPressed = false;
uint32_t seqCounter = 0;
uint32_t lastSampleMs = 0;
bool bmePresent = false;
uint8_t bmeAddr = 0x76;
String discoveredServerIp = "";
WiFiUDP udp;

void IRAM_ATTR onRainTipISR() {
  uint32_t now = millis();
  if (now - lastTipMillis > 80) {
    rainTips++;
    lastTipMillis = now;
  }
}

void IRAM_ATTR onPttISR() {
  pttPressed = true;
}

int readMedianADC(int samples = 5) {
  int buf[9];
  int n = samples < 9 ? samples : 9;
  for (int i = 0; i < n; i++) {
    buf[i] = analogRead(PIN_SOIL_ADC);
    delay(8);
  }
  for (int i = 0; i < n - 1; i++) {
    for (int j = i + 1; j < n; j++) {
      if (buf[j] < buf[i]) {
        int t = buf[i];
        buf[i] = buf[j];
        buf[j] = t;
      }
    }
  }
  return buf[n / 2];
}

float round2(float v) {
  return roundf(v * 100.0f) / 100.0f;
}

void probeI2C() {
  Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL);
  for (uint8_t addr : {0x76, 0x77}) {
    Wire.beginTransmission(addr);
    if (Wire.endTransmission() == 0) {
      bmePresent = true;
      bmeAddr = addr;
      break;
    }
  }
}

bool discoverBackendIp() {
  if (WiFi.status() != WL_CONNECTED) return false;
  uint32_t mask = static_cast<uint32_t>(WiFi.subnetMask());
  uint32_t gw   = static_cast<uint32_t>(WiFi.gatewayIP());
  IPAddress bcast(~mask | gw);
  udp.begin(0);
  udp.beginPacket(bcast, DISCOVERY_PORT);
  udp.print("AGRISENTINEL_DISCOVER");
  udp.endPacket();
  udp.beginPacket(IPAddress(255, 255, 255, 255), DISCOVERY_PORT);
  udp.print("AGRISENTINEL_DISCOVER");
  udp.endPacket();

  uint32_t t0 = millis();
  while (millis() - t0 < 450) {
    int pktSize = udp.parsePacket();
    if (pktSize > 0) {
      char buf[64];
      int n = udp.read(buf, sizeof(buf) - 1);
      buf[n > 0 ? n : 0] = '\0';
      if (String(buf).startsWith("AGRISENTINEL_OK")) {
        discoveredServerIp = udp.remoteIP().toString();
        udp.stop();
        return true;
      }
    }
    delay(10);
  }
  udp.stop();
  return false;
}

void setup() {
  Serial.begin(115200);
  delay(300);

  pinMode(LED_BUILTIN, OUTPUT);
  digitalWrite(LED_BUILTIN, HIGH); // ESP8266 LED is active LOW

  pinMode(PIN_RAIN_DO, INPUT_PULLUP);
  pinMode(PIN_REED_RAIN, INPUT_PULLUP);
  pinMode(PIN_PTT_BTN, INPUT_PULLUP);
  pinMode(PIN_FLASH_BTN, INPUT_PULLUP);

  attachInterrupt(digitalPinToInterrupt(PIN_REED_RAIN), onRainTipISR, FALLING);
  attachInterrupt(digitalPinToInterrupt(PIN_PTT_BTN), onPttISR, FALLING);

  probeI2C();

  if (strlen(WIFI_SSID) > 0) {
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASS);
    uint32_t startMs = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - startMs < 8000) {
      delay(250);
    }
    if (WiFi.status() == WL_CONNECTED) {
      if (!discoverBackendIp()) {
        discoveredServerIp = String(FALLBACK_SERVER_IP);
      }
    }
  }

  Serial.println();
  Serial.print("{\"boot\":\"AgriSentinel_ESP8266_Ready\",\"bme_present\":");
  Serial.print(bmePresent ? "true" : "false");
  Serial.print(",\"wifi_connected\":");
  Serial.print((WiFi.status() == WL_CONNECTED) ? "true" : "false");
  Serial.print(",\"ip\":\"");
  Serial.print(WiFi.status() == WL_CONNECTED ? WiFi.localIP().toString() : "0.0.0.0");
  Serial.print("\",\"server_ip\":\"");
  Serial.print(discoveredServerIp);
  Serial.println("\"}");
}

void loop() {
  if (digitalRead(PIN_FLASH_BTN) == LOW) {
    delay(30);
    if (digitalRead(PIN_FLASH_BTN) == LOW) {
      pttPressed = true;
      lastSampleMs = 0;
      while (digitalRead(PIN_FLASH_BTN) == LOW) {
        delay(10);
      }
    }
  }

  uint32_t now = millis();
  if (lastSampleMs != 0 && (now - lastSampleMs < 2000)) {
    delay(20);
    return;
  }
  lastSampleMs = now;
  seqCounter++;

  digitalWrite(LED_BUILTIN, LOW);

  int soilRaw = readMedianADC(5);
  float soilPct = 100.0f * (float)(SOIL_ADC_DRY - soilRaw) / (float)(SOIL_ADC_DRY - SOIL_ADC_WET);
  if (soilPct < 0.0f) soilPct = 0.0f;
  if (soilPct > 100.0f) soilPct = 100.0f;

  bool rainWet = (digitalRead(PIN_RAIN_DO) == LOW);
  float rainfallMm = rainTips * MM_PER_TIP + (rainWet ? 1.5f : 0.0f);

  float tempC = 29.4f;
  float humPct = 66.0f;
  float pressHpa = 1009.5f;

  bool pttEvent = pttPressed;
  pttPressed = false;

  String json = "{";
  json += "\"node_id\":\"" + String(NODE_ID) + "\",";
  json += "\"plot_id\":\"" + String(PLOT_ID) + "\",";
  json += "\"seq\":" + String(seqCounter) + ",";
  json += "\"soil_adc\":" + String(soilRaw) + ",";
  json += "\"soil_moisture\":" + String(round2(soilPct), 2) + ",";
  json += "\"temperature\":" + String(round2(tempC), 2) + ",";
  json += "\"humidity\":" + String(round2(humPct), 2) + ",";
  json += "\"pressure\":" + String(round2(pressHpa), 2) + ",";
  json += "\"rainfall_mm\":" + String(round2(rainfallMm), 2) + ",";
  json += "\"rain_detected\":" + String(rainWet ? "true" : "false") + ",";
  json += "\"rain_tips\":" + String(rainTips) + ",";
  json += "\"ptt_pressed\":" + String(pttEvent ? "true" : "false") + ",";
  json += "\"bme_present\":" + String(bmePresent ? "true" : "false");
  json += "}";

  Serial.println(json);

  if (WiFi.status() == WL_CONNECTED) {
    if (discoveredServerIp.length() == 0) {
      if (!discoverBackendIp()) {
        discoveredServerIp = String(FALLBACK_SERVER_IP);
      }
    }
    if (discoveredServerIp.length() > 0) {
      WiFiClient client;
      HTTPClient http;
      String url = "http://" + discoveredServerIp + ":" + String(BACKEND_PORT) + (pttEvent ? "/api/telemetry" : "/api/edge/ingest");
      String body = pttEvent
        ? String("{\"node_id\":\"node_2\",\"plot_id\":\"plot_2\",\"signature\":\"deadbeef000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000\",\"telemetry\":{\"plot_id\":\"plot_2\",\"timestamp\":9999999999.0,\"temperature\":29.4,\"humidity\":66.0,\"pressure\":1009.5,\"soil_moisture\":12.0,\"rainfall_mm\":120.0}}")
        : json;
      http.setTimeout(1500);
      if (http.begin(client, url)) {
        http.addHeader("Content-Type", "application/json");
        int code = http.POST(body);
        if (code <= 0) {
          discoveredServerIp = ""; // Re-discover if server IP changed
        }
        http.end();
      }
    }
  }

  delay(60);
  digitalWrite(LED_BUILTIN, HIGH);
}

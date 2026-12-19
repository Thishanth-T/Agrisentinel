/*
 * AgriSentinel Physical Main Brain (ESP32 DevKit V1 30-Pin on HW-177 Expansion Board)
 * - True on-chip ECDSA SECP256k1 hardware signing via micro-ecc (uECC) + ESP32 TRNG + mbedTLS SHA-256
 * - Persistent LittleFS store-and-forward ring queue (survives Wi-Fi / hotspot dropouts)
 * - Auto-discovers AgriSentinel backend via UDP:8888 (plus 192.168.0.101 fallback) and syncs epoch from /health
 * - Pins (matching 30P Expansion Board labels):
 *     Soil V2.0.0 (#1) -> VCC: 3V3, GND: GND, AUOT: D34 (GPIO 34, ADC1)
 *     Rain PCB (YL-83) -> VCC: 3V3, GND: GND, DO:   D26 (GPIO 26)
 *     Reed Switch (#1) -> Leg A: D27 (GPIO 27, INPUT_PULLUP), Leg B: GND
 *     BME280 (soldered)-> VCC: 3V3, GND: GND, SDA: D21, SCL: D22 (auto-detected)
 *     Alert Trigger    -> Built-in BOOT button (GPIO 0) -> triggers live /api/telecom/trigger-voice
 */

#include <Arduino.h>
#include <Wire.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiUdp.h>
#include <LittleFS.h>
#include <ArduinoJson.h>
#include <Adafruit_BME280.h>
#include <uECC.h>
#include <SHA2Builder.h>
#include "esp_random.h"

#define PIN_I2C_SDA   21
#define PIN_I2C_SCL   22
#define PIN_SOIL_ADC  34
#define PIN_RAIN_DO   26
#define PIN_REED_RAIN 27
#define PIN_BOOT_BTN  0
#define PIN_LED       2

static const char* NODE_ID            = "node_1";
static const char* PLOT_ID            = "plot_1";
static const char* WIFI_SSID          = "ACT103677867939";
static const char* WIFI_PASS          = "sailesh@2003";
static const char* FALLBACK_SERVER_IP = "192.168.0.101";
static const uint16_t DISCOVERY_PORT  = 8888;
static const uint16_t BACKEND_PORT    = 8000;
static const char* QUEUE_FILE         = "/esp32_queue.jsonl";
static const size_t MAX_QUEUE_ROWS    = 200;

// Provisioned SECP256k1 private key for node_1 (32 bytes) matching DEVICE_REGISTRY in farm_registry.py
static const uint8_t NODE1_PRIVKEY[32] = {
  0x80, 0x9b, 0x73, 0xf2, 0x6e, 0x5a, 0x0a, 0x30,
  0xdd, 0xfb, 0x77, 0x23, 0xa2, 0x82, 0xfc, 0x3f,
  0xe1, 0xfc, 0x07, 0x65, 0x44, 0x65, 0xe1, 0xca,
  0x06, 0xcc, 0xee, 0xfc, 0xaa, 0x4a, 0xe5, 0x7c
};

// Calibrated for Capacitive Soil V2.0.0 on ESP32 12-bit ADC (adjust after first serial check)
static const int SOIL_ADC_DRY   = 3100;
static const int SOIL_ADC_WET   = 1350;
static const float MM_PER_TIP   = 0.2f;

Adafruit_BME280 bme;
bool bmeAvailable = false;
WiFiUDP udp;
String serverIp = "";
double baseEpoch = 0.0;
uint32_t baseMillis = 0;

volatile uint32_t rainTips = 0;
volatile uint32_t lastTipMillis = 0;
uint32_t seqCounter = 0;
uint32_t lastSampleMs = 0;

static int esp32_rng(uint8_t* dest, unsigned size) {
  esp_fill_random(dest, size);
  return 1;
}

void IRAM_ATTR onRainTipISR() {
  uint32_t now = millis();
  if (now - lastTipMillis > 80) {
    rainTips++;
    lastTipMillis = now;
  }
}

int readMedianADC(int pin, int samples = 5) {
  int buf[9];
  int n = samples < 9 ? samples : 9;
  for (int i = 0; i < n; i++) {
    buf[i] = analogRead(pin);
    delay(6);
  }
  for (int i = 0; i < n - 1; i++) {
    for (int j = i + 1; j < n; j++) {
      if (buf[j] < buf[i]) { int t = buf[i]; buf[i] = buf[j]; buf[j] = t; }
    }
  }
  return buf[n / 2];
}

// Formats floats identically to Python json.dumps(round(v, 2))
String pyFloat(double val) {
  double r = round(val * 100.0) / 100.0;
  char tmp[24];
  snprintf(tmp, sizeof(tmp), "%.2f", r);
  String s(tmp);
  int dot = s.indexOf('.');
  if (dot >= 0) {
    while (s.length() > (unsigned)(dot + 2) && s.endsWith("0")) {
      s.remove(s.length() - 1);
    }
  }
  return s;
}

String toHex(const uint8_t* data, size_t len) {
  static const char hex[] = "0123456789abcdef";
  String out;
  out.reserve(len * 2);
  for (size_t i = 0; i < len; i++) {
    out += hex[(data[i] >> 4) & 0x0F];
    out += hex[data[i] & 0x0F];
  }
  return out;
}

bool discoverBackend() {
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
  while (millis() - t0 < 500) {
    int n = udp.parsePacket();
    if (n > 0) {
      char buf[64];
      int r = udp.read(buf, sizeof(buf) - 1);
      buf[r > 0 ? r : 0] = '\0';
      if (String(buf).startsWith("AGRISENTINEL_OK")) {
        serverIp = udp.remoteIP().toString();
        udp.stop();
        return true;
      }
    }
    delay(10);
  }
  udp.stop();
  serverIp = String(FALLBACK_SERVER_IP);
  return true;
}

bool syncBackendClock() {
  if (WiFi.status() != WL_CONNECTED || serverIp.length() == 0) return false;
  HTTPClient http;
  http.setTimeout(2000);
  String url = "http://" + serverIp + ":" + String(BACKEND_PORT) + "/health";
  if (!http.begin(url)) return false;
  int code = http.GET();
  if (code == 200) {
    String body = http.getString();
    JsonDocument doc;
    if (!deserializeJson(doc, body) && doc["timestamp"].is<double>()) {
      baseEpoch = doc["timestamp"].as<double>();
      baseMillis = millis();
      http.end();
      return true;
    }
  }
  http.end();
  return false;
}

double currentEpoch() {
  if (baseEpoch <= 0.0) return 0.0;
  return baseEpoch + ((double)(millis() - baseMillis) / 1000.0);
}

void appendOfflineQueue(const String& line) {
  File f = LittleFS.open(QUEUE_FILE, FILE_READ);
  String kept = "";
  int count = 0;
  if (f) {
    while (f.available()) {
      String row = f.readStringUntil('\n');
      row.trim();
      if (row.length() > 0) {
        count++;
        if (count >= (int)MAX_QUEUE_ROWS) {
          int nl = kept.indexOf('\n');
          if (nl >= 0) kept = kept.substring(nl + 1);
        }
        kept += row + "\n";
      }
    }
    f.close();
  }
  File w = LittleFS.open(QUEUE_FILE, FILE_WRITE);
  if (w) {
    w.print(kept);
    w.println(line);
    w.close();
  }
}

int postSignedPacket(const String& payload) {
  if (WiFi.status() != WL_CONNECTED || serverIp.length() == 0) return -1;
  HTTPClient http;
  http.setTimeout(2500);
  String url = "http://" + serverIp + ":" + String(BACKEND_PORT) + "/api/telemetry";
  if (!http.begin(url)) return -1;
  http.addHeader("Content-Type", "application/json");
  int code = http.POST(payload);
  http.end();
  return code;
}

void triggerVoiceDispatch() {
  if (WiFi.status() != WL_CONNECTED || serverIp.length() == 0) return;
  HTTPClient http;
  http.setTimeout(2500);
  String url = "http://" + serverIp + ":" + String(BACKEND_PORT) + "/api/telecom/trigger-voice";
  if (http.begin(url)) {
    http.addHeader("Content-Type", "application/json");
    String body = String("{\"plot_id\":\"") + PLOT_ID + "\",\"phone_number\":\"+919363849952\"}";
    int code = http.POST(body);
    Serial.printf("{\"event\":\"HARDWARE_VOICE_DISPATCH\",\"status\":%d}\n", code);
    http.end();
  }
}

void flushOfflineQueue() {
  if (WiFi.status() != WL_CONNECTED || !LittleFS.exists(QUEUE_FILE)) return;
  File f = LittleFS.open(QUEUE_FILE, FILE_READ);
  if (!f) return;
  String remaining = "";
  bool failed = false;
  int flushed = 0;
  while (f.available()) {
    String row = f.readStringUntil('\n');
    row.trim();
    if (row.length() == 0) continue;
    if (!failed) {
      int code = postSignedPacket(row);
      if (code == 200 || code == 403) {
        flushed++;
      } else {
        failed = true;
        remaining += row + "\n";
      }
    } else {
      remaining += row + "\n";
    }
  }
  f.close();
  if (remaining.length() == 0) {
    LittleFS.remove(QUEUE_FILE);
  } else {
    File w = LittleFS.open(QUEUE_FILE, FILE_WRITE);
    if (w) { w.print(remaining); w.close(); }
  }
  if (flushed > 0) {
    Serial.printf("{\"event\":\"LITTLEFS_FLUSHED\",\"count\":%d}\n", flushed);
  }
}

void setup() {
  Serial.begin(115200);
  delay(400);

  pinMode(PIN_LED, OUTPUT);
  digitalWrite(PIN_LED, LOW);
  pinMode(PIN_RAIN_DO, INPUT_PULLUP);
  pinMode(PIN_REED_RAIN, INPUT_PULLUP);
  pinMode(PIN_BOOT_BTN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(PIN_REED_RAIN), onRainTipISR, FALLING);

  analogReadResolution(12);
  uECC_set_rng(&esp32_rng);
  LittleFS.begin(true);

  Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL);
  bmeAvailable = bme.begin(0x76) || bme.begin(0x77);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  uint32_t t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 10000) {
    delay(200);
  }
  if (WiFi.status() == WL_CONNECTED) {
    discoverBackend();
    syncBackendClock();
  }

  Serial.printf(
    "{\"boot\":\"AgriSentinel_ESP32_SECP256k1_Ready\",\"bme280\":%s,\"wifi\":%s,\"ip\":\"%s\",\"server\":\"%s\",\"clock_synced\":%s}\n",
    bmeAvailable ? "true" : "false",
    WiFi.status() == WL_CONNECTED ? "true" : "false",
    WiFi.status() == WL_CONNECTED ? WiFi.localIP().toString().c_str() : "0.0.0.0",
    serverIp.c_str(),
    baseEpoch > 0.0 ? "true" : "false"
  );
}

void loop() {
  bool pttNow = false;
  if (digitalRead(PIN_BOOT_BTN) == LOW) {
    delay(35);
    if (digitalRead(PIN_BOOT_BTN) == LOW) {
      pttNow = true;
      lastSampleMs = 0;
      while (digitalRead(PIN_BOOT_BTN) == LOW) delay(10);
    }
  }

  uint32_t now = millis();
  if (lastSampleMs != 0 && (now - lastSampleMs < 2500)) {
    delay(20);
    return;
  }
  lastSampleMs = now;
  seqCounter++;
  digitalWrite(PIN_LED, HIGH);

  if (WiFi.status() != WL_CONNECTED) {
    WiFi.reconnect();
  } else if (baseEpoch <= 0.0) {
    if (serverIp.length() == 0) discoverBackend();
    syncBackendClock();
  }

  float tempC = bmeAvailable ? bme.readTemperature() : 29.4f;
  float humPct = bmeAvailable ? bme.readHumidity() : 66.0f;
  float pressHpa = bmeAvailable ? (bme.readPressure() / 100.0f) : 1009.5f;

  int soilRaw = readMedianADC(PIN_SOIL_ADC, 5);
  float soilPct = 100.0f * (float)(SOIL_ADC_DRY - soilRaw) / (float)(SOIL_ADC_DRY - SOIL_ADC_WET);
  if (soilPct < 0.0f) soilPct = 0.0f;
  if (soilPct > 100.0f) soilPct = 100.0f;

  bool rainWet = (digitalRead(PIN_RAIN_DO) == LOW);
  float rainfallMm = rainTips * MM_PER_TIP + (rainWet ? 1.5f : 0.0f);

  double ts = currentEpoch();
  if (ts <= 0.0) {
    Serial.printf("{\"seq\":%lu,\"soil_adc\":%d,\"soil_moisture\":%.2f,\"rainfall_mm\":%.2f,\"wifi\":%s,\"server\":\"%s\",\"waiting_clock\":true}\n",
                  (unsigned long)seqCounter, soilRaw, soilPct, rainfallMm,
                  (WiFi.status() == WL_CONNECTED) ? "true" : "false", serverIp.c_str());
    digitalWrite(PIN_LED, LOW);
    return;
  }

  // Canonical RFC-8785 sorted telemetry JSON matching Python CryptoEngine.canonicalize()
  String canonical = String("{") +
    "\"humidity\":" + pyFloat(humPct) + "," +
    "\"plot_id\":\"" + PLOT_ID + "\"," +
    "\"pressure\":" + pyFloat(pressHpa) + "," +
    "\"rainfall_mm\":" + pyFloat(rainfallMm) + "," +
    "\"soil_moisture\":" + pyFloat(soilPct) + "," +
    "\"temperature\":" + pyFloat(tempC) + "," +
    "\"timestamp\":" + pyFloat(ts) +
    "}";

  uint8_t digest[32];
  SHA2Builder sha(SHA2_256_HASH_SIZE);
  sha.begin();
  sha.add(reinterpret_cast<const uint8_t*>(canonical.c_str()), canonical.length());
  sha.calculate();
  sha.getBytes(digest);

  uint8_t sig[64];
  uECC_sign(NODE1_PRIVKEY, digest, sizeof(digest), sig, uECC_secp256k1());
  String sigHex = toHex(sig, sizeof(sig));

  String envelope = String("{") +
    "\"node_id\":\"" + NODE_ID + "\"," +
    "\"plot_id\":\"" + PLOT_ID + "\"," +
    "\"signature\":\"" + sigHex + "\"," +
    "\"telemetry\":" + canonical +
    "}";

  int httpCode = -1;
  if (WiFi.status() == WL_CONNECTED) {
    flushOfflineQueue();
    httpCode = postSignedPacket(envelope);
    if (httpCode != 200 && httpCode != 403) {
      appendOfflineQueue(envelope);
    }
    if (pttNow) {
      triggerVoiceDispatch();
    }
  } else {
    appendOfflineQueue(envelope);
  }

  Serial.printf(
    "{\"seq\":%lu,\"soil_adc\":%d,\"soil_moisture\":%.2f,\"rainfall_mm\":%.2f,\"tips\":%lu,\"uECC_sig\":\"%s...\",\"http\":%d}\n",
    (unsigned long)seqCounter, soilRaw, soilPct, rainfallMm, (unsigned long)rainTips, sigHex.substring(0, 12).c_str(), httpCode
  );

  delay(50);
  digitalWrite(PIN_LED, LOW);
}

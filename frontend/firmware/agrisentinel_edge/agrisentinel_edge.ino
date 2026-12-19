/*
 * AgriSentinel Physical Edge Node Firmware (HackWithAditya Round 2)
 * Hardware: ESP32 NodeMCU 30-Pin (CP2102) + BME280 + Capacitive Soil v1.2
 *           + 12mm Reed Switch Tipping Bucket + SIM800L + 16mm Red PTT Button
 *
 * Wiring Summary (ADC1 only so Wi-Fi never blocks analog soil/battery reads):
 *   BME280       -> VCC: 3.3V, GND: GND, SDA: GPIO 21, SCL: GPIO 22
 *   Soil v1.2    -> VCC: 5V (VIN), GND: GND, AOUT: GPIO 34 (ADC1_CH6)
 *   Reed Switch  -> Lead A: GPIO 27 (INPUT_PULLUP), Lead B: GND
 *   Rain PCB     -> DO: GPIO 26, VCC: 3.3V, GND: GND
 *   16mm Button  -> Pin 1: GPIO 25 (INPUT_PULLUP), Pin 2: GND
 *   SIM800L      -> TXD: GPIO 16 (RX2), RXD: GPIO 17 (TX2 via 1k/2k divider)
 *                   VCC: Dedicated 4.0V LM2596 + 2x 1000uF caps across VCC-GND
 *   VBAT Sense   -> 18650+ via 100k/100k divider to GPIO 36 (ADC1_CH0)
 */

#include <Arduino.h>
#include <Wire.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <LittleFS.h>
#include <Adafruit_BME280.h>

#define PIN_I2C_SDA       21
#define PIN_I2C_SCL       22
#define PIN_SOIL_ADC      34
#define PIN_VBAT_ADC      36
#define PIN_RAIN_DO       26
#define PIN_REED_RAIN     27
#define PIN_PTT_BTN       25
#define PIN_SIM_RX        16
#define PIN_SIM_TX        17

static const char* NODE_ID         = "node_1";
static const char* PLOT_ID         = "plot_1";
static const char* WIFI_SSID       = "HackWithAditya_Local";
static const char* WIFI_PASS       = "agrisentinel2026";
static const char* BRIDGE_URL      = "http://192.168.1.100:8085/edge/ingest";
static const char* SMS_TARGET      = "+919363849952";
static const char* QUEUE_FILE      = "/ring_queue.jsonl";
static const size_t MAX_QUEUE_ROWS = 200;

static const int SOIL_ADC_DRY      = 2950;
static const int SOIL_ADC_WET      = 1280;
static const float MM_PER_TIP      = 0.2f;

Adafruit_BME280 bme;
bool bmeAvailable = false;
HardwareSerial sim800(2);

volatile uint32_t rainTips         = 0;
volatile uint32_t lastTipMillis    = 0;
volatile bool pttPressed           = false;
uint32_t seqCounter                = 0;
uint32_t lastSampleMs              = 0;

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

int readMedianADC(int pin, int samples = 5) {
  int buf[9];
  int n = min(samples, 9);
  for (int i = 0; i < n; i++) {
    buf[i] = analogRead(pin);
    delay(8);
  }
  for (int i = 0; i < n - 1; i++) {
    for (int j = i + 1; j < n; j++) {
      if (buf[j] < buf[i]) { int t = buf[i]; buf[i] = buf[j]; buf[j] = t; }
    }
  }
  return buf[n / 2];
}

float round2(float v) {
  return roundf(v * 100.0f) / 100.0f;
}

void sendSim800SMS(const String& phone, const String& msg) {
  sim800.println("AT+CMGF=1");
  delay(200);
  sim800.print("AT+CMGS=\"");
  sim800.print(phone);
  sim800.println("\"");
  delay(300);
  sim800.print(msg);
  delay(100);
  sim800.write(26);
  delay(1500);
}

void appendOfflineQueue(const String& jsonLine) {
  File f = LittleFS.open(QUEUE_FILE, FILE_READ);
  int lines = 0;
  String kept = "";
  if (f) {
    while (f.available()) {
      String line = f.readStringUntil('\n');
      line.trim();
      if (line.length() > 0) {
        lines++;
        if (lines >= (int)MAX_QUEUE_ROWS - 1) {
          int firstNl = kept.indexOf('\n');
          if (firstNl >= 0) kept = kept.substring(firstNl + 1);
        }
        kept += line + "\n";
      }
    }
    f.close();
  }
  File w = LittleFS.open(QUEUE_FILE, FILE_WRITE);
  if (w) {
    w.print(kept);
    w.println(jsonLine);
    w.close();
  }
}

bool postToBridge(const String& payload) {
  if (WiFi.status() != WL_CONNECTED) return false;
  HTTPClient http;
  http.setTimeout(2500);
  http.begin(BRIDGE_URL);
  http.addHeader("Content-Type", "application/json");
  int code = http.POST(payload);
  http.end();
  return (code >= 200 && code < 300);
}

void flushOfflineQueue() {
  if (WiFi.status() != WL_CONNECTED || !LittleFS.exists(QUEUE_FILE)) return;
  File f = LittleFS.open(QUEUE_FILE, FILE_READ);
  if (!f) return;
  String remaining = "";
  bool failed = false;
  while (f.available()) {
    String line = f.readStringUntil('\n');
    line.trim();
    if (line.length() == 0) continue;
    if (!failed && postToBridge(line)) {
      Serial.println("{\"event\":\"FLUSHED_OFFLINE_PACKET\"}");
    } else {
      failed = true;
      remaining += line + "\n";
    }
  }
  f.close();
  if (remaining.length() == 0) {
    LittleFS.remove(QUEUE_FILE);
  } else {
    File w = LittleFS.open(QUEUE_FILE, FILE_WRITE);
    if (w) { w.print(remaining); w.close(); }
  }
}

void setup() {
  Serial.begin(115200);
  sim800.begin(9600, SERIAL_8N1, PIN_SIM_RX, PIN_SIM_TX);
  analogReadResolution(12);

  pinMode(PIN_RAIN_DO, INPUT_PULLUP);
  pinMode(PIN_REED_RAIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(PIN_REED_RAIN), onRainTipISR, FALLING);

  pinMode(PIN_PTT_BTN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(PIN_PTT_BTN), onPttISR, FALLING);

  LittleFS.begin(true);
  Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL);
  bmeAvailable = bme.begin(0x76) || bme.begin(0x77);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  uint32_t t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 5000) delay(150);

  Serial.printf("{\"event\":\"BOOT\",\"bme280\":%s,\"wifi\":%s}\n",
                bmeAvailable ? "true" : "false",
                WiFi.status() == WL_CONNECTED ? "true" : "false");
}

void loop() {
  uint32_t now = millis();
  if (pttPressed || (now - lastSampleMs >= 4000)) {
    bool isPtt = pttPressed;
    pttPressed = false;
    lastSampleMs = now;
    seqCounter++;

    float temp = bmeAvailable ? round2(bme.readTemperature()) : 29.40f;
    float hum  = bmeAvailable ? round2(bme.readHumidity())    : 52.00f;
    float pres = bmeAvailable ? round2(bme.readPressure() / 100.0f) : 1011.50f;

    int rawSoil = readMedianADC(PIN_SOIL_ADC, 5);
    float soilPct = constrain(map(rawSoil, SOIL_ADC_DRY, SOIL_ADC_WET, 0, 100), 0, 100);

    noInterrupts();
    uint32_t tips = rainTips;
    rainTips = 0;
    interrupts();
    float rainMm = round2(tips * MM_PER_TIP);
    if (digitalRead(PIN_RAIN_DO) == LOW && rainMm == 0.0f) {
      rainMm = 1.0f; // Bench raindrop PCB contact detected
    }

    int rawBat = readMedianADC(PIN_VBAT_ADC, 5);
    float vbat = round2((rawBat / 4095.0f) * 3.3f * 2.0f * 1.08f);

    char frame[320];
    snprintf(frame, sizeof(frame),
      "{\"node_id\":\"%s\",\"plot_id\":\"%s\",\"seq\":%lu,\"ptt\":%s,"
      "\"temperature\":%.2f,\"humidity\":%.2f,\"pressure\":%.2f,"
      "\"soil_moisture\":%.2f,\"rainfall_mm\":%.2f,\"vbat\":%.2f}",
      NODE_ID, PLOT_ID, (unsigned long)seqCounter, isPtt ? "true" : "false",
      temp, hum, pres, soilPct, rainMm, vbat
    );

    Serial.println(frame);

    if (isPtt || soilPct < 18.0f || rainMm >= 70.0f) {
      String sms = String("[AgriSentinel] Plot1 ALERT: SM=") + String(soilPct, 1) +
                   "%, T=" + String(temp, 1) + "C, Rain=" + String(rainMm, 1) + "mm.";
      sendSim800SMS(SMS_TARGET, sms);
    }

    if (WiFi.status() == WL_CONNECTED) {
      flushOfflineQueue();
      if (!postToBridge(String(frame))) appendOfflineQueue(String(frame));
    } else {
      appendOfflineQueue(String(frame));
    }
  }
}

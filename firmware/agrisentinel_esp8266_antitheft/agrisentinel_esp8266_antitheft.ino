#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClient.h>

const char* WIFI_SSID = "vivo Y11 5G";
const char* WIFI_PASS = "11111111";

const char* BACKEND_IP = "10.79.219.88";
const int BACKEND_PORT = 8000;
const char* ESP32CAM_IP = "10.79.219.100"; // Update to your ESP32-CAM IP if using Wi-Fi capture

const int PIN_PIR = D5; // GPIO14
const int PIN_CAM_TRIG = D6; // GPIO12 (optional 1-wire trigger to ESP32-CAM)

unsigned long lastAlertMs = 0;

void setup() {
  Serial.begin(115200);
  pinMode(PIN_PIR, INPUT);
  pinMode(PIN_CAM_TRIG, OUTPUT);
  digitalWrite(PIN_CAM_TRIG, LOW);

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("Connecting WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(400);
    Serial.print(".");
  }
  Serial.println("\nConnected! IP: " + WiFi.localIP().toString());
}

void triggerCamAndAlert() {
  WiFiClient client;
  HTTPClient http;

  // 1. Trigger ESP32-CAM via GPIO pulse + HTTP /capture
  digitalWrite(PIN_CAM_TRIG, HIGH);
  String camUrl = "http://" + String(ESP32CAM_IP) + "/capture";
  if (http.begin(client, camUrl)) {
    http.setTimeout(2500);
    int code = http.GET();
    Serial.printf("ESP32-CAM /capture -> HTTP %d\n", code);
    http.end();
  }
  digitalWrite(PIN_CAM_TRIG, LOW);

  // 2. Log anti-theft / breach event for Node 2 (plot_2)
  String alertUrl = "http://" + String(BACKEND_IP) + ":" + String(BACKEND_PORT) + "/api/speaker/play?plot_id=plot_2&mode=breach";
  if (http.begin(client, alertUrl)) {
    http.setTimeout(3000);
    int code = http.POST("");
    Serial.printf("Backend anti-theft alert -> HTTP %d\n", code);
    http.end();
  }
}

void loop() {
  int motion = digitalRead(PIN_PIR);
  if (motion == HIGH && (millis() - lastAlertMs > 10000)) {
    lastAlertMs = millis();
    Serial.println("{\"event\":\"PIR_MOTION_DETECTED\",\"node\":\"esp8266_node2\"}");
    if (WiFi.status() == WL_CONNECTED) {
      triggerCamAndAlert();
    }
  }
  delay(150);
}

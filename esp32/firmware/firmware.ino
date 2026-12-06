// Rack node: ESP32 + MPU6050 + DHT11 + RC522 + LEDs + buzzer -> MQTT -> ThingsBoard
// Libraries: PubSubClient, MFRC522, ArduinoJson (v7), DHT sensor library + Adafruit Unified Sensor

#include <Wire.h>
#include <SPI.h>
#include <WiFi.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <MFRC522.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <NimBLEDevice.h>   // NimBLE-Arduino 2.x
#include <time.h>

// Credentials live in secrets.h (copy secrets.example.h)
#include "secrets.h"

const char* FIRMWARE_VERSION = "1.3.1";

const int PIN_SDA = 21;
const int PIN_SCL = 22;
const int PIN_BUZZER = 25;
const int PIN_LED_GREEN = 27;
const int PIN_LED_YELLOW = 26;
const int PIN_LED_RED = 33;
const int PIN_RFID_SS = 5;
const int PIN_RFID_RST = 4;
const int PIN_SCK = 18;
const int PIN_MISO = 19;
const int PIN_MOSI = 23;
const int PIN_DHT = 32;   // 3-pin DHT11 module (pull-up already on the board)

// ThingsBoard shared attributes are the source of truth; these are only the fallback
// until the first value arrives (received values are cached in flash).
float tiltWarnDeg = 3.0;
float tiltAlarmDeg = 5.0;
float impactThresholdG = 3.0;
const float HYST_DEG = 0.5;

// Allowed ranges for received thresholds (keep in sync with web/src/app/racks/schemas/thresholds-schema.ts)
const float TILT_MIN_DEG = 1.0;
const float TILT_MAX_DEG = 90.0;
const float TILT_MIN_GAP_DEG = 1.0;
const float IMPACT_MIN_G = 1.5;
const float IMPACT_MAX_G = 4.0;

const float TILT_FILTER_ALPHA = 0.05;
const unsigned long TILT_HOLD_MS = 800;   // tilt must persist this long to raise the level

const bool BUZZER_ACTIVE = true;

const unsigned long SAMPLE_MS = 20;
const unsigned long PUBLISH_MS = 5000;    // ThingsBoard free plan: do not go below 3000 ms
const unsigned long RECONNECT_MS = 5000;
const unsigned long IMPACT_COOLDOWN_MS = 2000;
const unsigned long RFID_POLL_MS = 300;
const unsigned long DHT_READ_MS = 2000;       // the DHT11 can't be read faster
const unsigned long WIFI_RETRY_MS = 10000;    // forced reconnect if auto-reconnect hasn't recovered
const unsigned long SERVICE_REQUEST_MS = 30000;   // time to confirm a state change with a badge
const unsigned long ASSIGN_WINDOW_MS = 30000;     // time to read the rack tag after assignRack
const unsigned long CARD_COOLDOWN_MS = 2000;      // the same card is ignored for this long
const unsigned int MAX_REASON_LENGTH = 60;
const unsigned long BLE_STATUS_MS = 1000;      // the BLE status is rebuilt this often and notified if it changed
const unsigned long BLE_HEARTBEAT_MS = 5000;   // and notified at least this often
const unsigned long MPU_ERROR_LOG_MS = 5000;   // a failing MPU is logged at most this often

// Own GATT service: status (read, notify) and command (write), both compact JSON
const char* BLE_SERVICE_UUID = "7a1e0001-4b5d-4c8a-9f3e-2d6c8b1a5e90";
const char* BLE_STATUS_UUID = "7a1e0002-4b5d-4c8a-9f3e-2d6c8b1a5e90";
const char* BLE_COMMAND_UUID = "7a1e0003-4b5d-4c8a-9f3e-2d6c8b1a5e90";
const uint16_t BLE_MTU = 185;   // fits the status JSON in one notification

const uint8_t MPU_ADDR = 0x68;
const uint8_t REG_PWR_MGMT_1 = 0x6B;
const uint8_t REG_ACCEL_CONFIG = 0x1C;
const uint8_t REG_ACCEL_XOUT_H = 0x3B;
const float ACCEL_LSB_PER_G = 8192.0;     // +-4 g range

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);
MFRC522 rfid(PIN_RFID_SS, PIN_RFID_RST);
DHT dht(PIN_DHT, DHT11);
Preferences prefs;

// Ambient readings from the DHT11; NAN until the first valid read (and not published while NAN)
float ambientTempC = NAN, humidity = NAN;

bool wifiWasConnected = false;
unsigned long wifiLostAt = 0, lastWifiRetry = 0;

float ax = 0, ay = 0, az = 1, tiltX = 0, tiltY = 0, tilt = 0;
const char* statusText = "ok";
int level = 0;   // 0 = ok, 1 = warning, 2 = alarm
int lastLevel = 0;
String rackUid = "";

// Service state: owned by the node, cached in NVS and published to ThingsBoard
const int SVC_OPERATIONAL = 0, SVC_INSPECTION = 1, SVC_DAMAGED = 2, SVC_MAINTENANCE = 3, SVC_COUNT = 4;
const char* SERVICE_NAMES[SVC_COUNT] = {"operational", "inspection", "damaged", "maintenance"};
int serviceState = SVC_OPERATIONAL;

// Only one pending change at a time; it is applied when a valid operator badge is read
bool requestActive = false;
int requestTo = SVC_OPERATIONAL;
String requestChannel = "", requestReason = "";
const char* requestStatus = "none";   // none | waiting | applied | expired | cancelled
long long requestTs = 0;              // epoch ms of the last status change, 0 without NTP
unsigned long requestStartedAt = 0;

String operatorUids = "";   // comma-separated badge UIDs (shared attribute operator_uids), cached in NVS

// Rack tag assignment window, opened by the assignRack RPC
bool assignActive = false;
const char* assignStatus = "idle";   // idle | waiting | done | expired
unsigned long assignStartedAt = 0;

// BLE: writes arrive on the NimBLE task; the loop handles them so MQTT and the state stay single-threaded
NimBLEServer* bleServer = nullptr;
NimBLECharacteristic* bleStatus = nullptr;
portMUX_TYPE bleMux = portMUX_INITIALIZER_UNLOCKED;
char bleInbox[200];
volatile bool bleInboxFull = false;
String bleLastStatus = "";
String bleCommandError = "";   // result of the last command, empty when it worked
int bleCommandCount = 0;       // lets the app match the status to the command it wrote
int bleClients = 0;
unsigned long lastBleCheck = 0, lastBleNotify = 0;

String lastCardUid = "";
unsigned long lastCardAt = 0;

// Low-pass filtered acceleration, used only for tilt
float fAx = 0, fAy = 0, fAz = 1;
unsigned long riseSince = 0;

bool buzzerEnabled = true;
bool alarmSilenced = false;   // re-armed when the rack is back to ok

double vibSum = 0;
int vibCount = 0;

unsigned long lastSample = 0, lastPublish = 0, lastReconnect = 0, lastImpact = 0, lastRfid = 0, lastDht = 0;
unsigned long lastMpuError = 0;

// Calibration: the node can be mounted in any orientation. With the rack plumb and the node fixed,
// the gravity direction at rest is stored as "up" and all angles are measured relative to it:
//   tilt = total angle from vertical, tilt_x = front/back, tilt_y = side
const unsigned long CALIB_DURATION_MS = 2000;
const unsigned long CALIB_START_DELAY_MS = 3000;   // time to step away after boot / RFID tap
const unsigned long CALIB_RETRY_MS = 5000;
const float CALIB_MAX_STD_G = 0.04;                // reject if the rack is moving
const float CALIB_MAG_TOL_G = 0.15;                // |a| must be ~1 g
const float CALIB_MIN_HORIZ = 0.3;

float refU[3] = {0, 0, 1};   // up
float refF[3] = {1, 0, 0};   // front
float refS[3] = {0, 1, 0};   // side = U x F
bool calibrated = false;
long long calibTs = 0;       // epoch ms, 0 until NTP syncs
const char* calibStatus = "none";   // none | scheduled | running | ok | failed

bool calibScheduled = false, calibRunning = false, calibRetry = false;
unsigned long calibStartAt = 0, calibWindowStart = 0;
int calibN = 0;
double calibSum[3], calibSumSq[3];

void buzzerOn()  { if (BUZZER_ACTIVE) digitalWrite(PIN_BUZZER, HIGH); else tone(PIN_BUZZER, 2000); }
void buzzerOff() { if (BUZZER_ACTIVE) digitalWrite(PIN_BUZZER, LOW);  else noTone(PIN_BUZZER); }

void setLeds(bool g, bool y, bool r) {
  digitalWrite(PIN_LED_GREEN, g);
  digitalWrite(PIN_LED_YELLOW, y);
  digitalWrite(PIN_LED_RED, r);
}

// Works without network. Priority: tilt alarm (except in maintenance) > pending change or
// assign window > service state > offline (blinking yellow) > tilt level
void updateIndicators(unsigned long now) {
  bool maintenance = serviceState == SVC_MAINTENANCE;
  if (level == 2 && !maintenance) {
    setLeds(false, false, true);
    if (buzzerEnabled && !alarmSilenced) buzzerOn(); else buzzerOff();
    return;
  }

  buzzerOff();
  bool slow = (now / 500) % 2;
  if (requestActive) {
    int step = (now / 150) % 3;   // green -> yellow -> red chase: waiting for a badge
    setLeds(step == 0, step == 1, step == 2);
  } else if (assignActive) {
    setLeds((now / 100) % 2, false, false);
  } else if (serviceState == SVC_INSPECTION) {
    setLeds(slow, !slow, false);
  } else if (serviceState == SVC_DAMAGED) {
    setLeds(false, false, (now / 1000) % 2);
  } else if (maintenance) {
    setLeds(false, slow, !slow);
  } else if (!mqtt.connected()) {
    setLeds(false, slow, false);
  } else if (level == 1) {
    setLeds(false, true, false);
  } else {
    setLeds(true, false, false);
  }
}

void actuatorsTest() {
  setLeds(true, false, false);  delay(400);
  setLeds(false, true, false);  delay(400);
  setLeds(false, false, true);  delay(400);
  setLeds(false, false, false);
  buzzerOn(); delay(200); buzzerOff();
}

void mpuWrite(uint8_t reg, uint8_t value) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(reg);
  Wire.write(value);
  Wire.endTransmission();
}

bool mpuReadRaw(int16_t *raw) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(REG_ACCEL_XOUT_H);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(MPU_ADDR, (uint8_t)14) != 14) return false;
  for (int i = 0; i < 7; i++) {
    uint8_t hi = Wire.read();
    uint8_t lo = Wire.read();
    raw[i] = (int16_t)((hi << 8) | lo);
  }
  return true;
}

float dot3(const float* a, const float* b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

void cross3(const float* a, const float* b, float* out) {
  out[0] = a[1] * b[2] - a[2] * b[1];
  out[1] = a[2] * b[0] - a[0] * b[2];
  out[2] = a[0] * b[1] - a[1] * b[0];
}

bool normalize3(float* v) {
  float n = sqrt(dot3(v, v));
  if (n < 1e-6) return false;
  v[0] /= n; v[1] /= n; v[2] /= n;
  return true;
}

bool buildFrame(const float* gravity, float* u, float* f, float* s) {
  for (int i = 0; i < 3; i++) u[i] = gravity[i];
  if (!normalize3(u)) return false;

  // Front = sensor Z axis (board normal) projected on the horizontal plane.
  // If the board lies flat that projection vanishes, so use the X axis instead.
  const float axisZ[3] = {0, 0, 1};
  const float axisX[3] = {1, 0, 0};
  const float* axis = axisZ;
  float d = dot3(axisZ, u);
  if (sqrt(fmax(0.0f, 1.0f - d * d)) < CALIB_MIN_HORIZ) { axis = axisX; d = dot3(axisX, u); }
  for (int i = 0; i < 3; i++) f[i] = axis[i] - d * u[i];
  if (!normalize3(f)) return false;

  cross3(u, f, s);
  return normalize3(s);
}

void saveCalibration() {
  prefs.putFloat("ux", refU[0]); prefs.putFloat("uy", refU[1]); prefs.putFloat("uz", refU[2]);
  prefs.putFloat("fx", refF[0]); prefs.putFloat("fy", refF[1]); prefs.putFloat("fz", refF[2]);
  prefs.putLong64("calib_ts", calibTs);
}

void loadCalibration() {
  if (!prefs.isKey("ux")) return;
  float u[3] = {prefs.getFloat("ux"), prefs.getFloat("uy"), prefs.getFloat("uz")};
  float f[3] = {prefs.getFloat("fx"), prefs.getFloat("fy"), prefs.getFloat("fz")};
  float s[3];
  cross3(u, f, s);
  if (!normalize3(s)) return;
  for (int i = 0; i < 3; i++) { refU[i] = u[i]; refF[i] = f[i]; refS[i] = s[i]; }
  calibTs = prefs.getLong64("calib_ts", 0);
  calibrated = true;
  calibStatus = "ok";
}

long long nowEpochMs() {
  time_t t = time(nullptr);
  return t > 1700000000 ? (long long)t * 1000LL : 0;
}

void publishState() {
  if (!mqtt.connected()) return;
  char payload[200];
  snprintf(payload, sizeof(payload),
           "{\"calibrated\":%s,\"calib_status\":\"%s\",\"calib_ts\":%lld,\"buzzer_enabled\":%s}",
           calibrated ? "true" : "false", calibStatus, calibTs, buzzerEnabled ? "true" : "false");
  bool ok = mqtt.publish("v1/devices/me/attributes", payload);
  Serial.printf("%s %s\n", ok ? "TX" : "TX FAILED", payload);
}

// Returns false if a calibration is already scheduled or running.
// With retry, a rejected calibration (rack moving) is attempted again automatically.
bool startCalibration(unsigned long delayMs, bool retry) {
  if (calibRunning || calibScheduled) return false;
  calibScheduled = true;
  calibRetry = retry;
  calibStartAt = millis() + delayMs;
  calibStatus = "scheduled";
  Serial.printf("Calibration scheduled in %lu ms (keep the rack still and plumb)\n", delayMs);
  publishState();
  return true;
}

void calibAddSample(float x, float y, float z) {
  calibSum[0] += x;  calibSumSq[0] += x * x;
  calibSum[1] += y;  calibSumSq[1] += y * y;
  calibSum[2] += z;  calibSumSq[2] += z * z;
  calibN++;
}

void finishCalibration() {
  calibRunning = false;
  bool success = false;

  if (calibN >= 10) {
    float mean[3];
    double variance = 0;
    for (int i = 0; i < 3; i++) {
      mean[i] = calibSum[i] / calibN;
      variance += calibSumSq[i] / calibN - (double)mean[i] * mean[i];
    }
    float stdG = sqrt(fmax(0.0, variance));
    float mag = sqrt(dot3(mean, mean));
    float u[3], f[3], s[3];

    if (stdG > CALIB_MAX_STD_G) {
      Serial.printf("Calibration rejected: rack moving (std=%.3f g)\n", stdG);
    } else if (fabs(mag - 1.0) > CALIB_MAG_TOL_G) {
      Serial.printf("Calibration rejected: |a|=%.2f g (expected ~1 g)\n", mag);
    } else if (!buildFrame(mean, u, f, s)) {
      Serial.println("Calibration rejected: invalid frame");
    } else {
      for (int i = 0; i < 3; i++) { refU[i] = u[i]; refF[i] = f[i]; refS[i] = s[i]; }
      fAx = mean[0]; fAy = mean[1]; fAz = mean[2];
      riseSince = 0;
      calibrated = true;
      calibTs = nowEpochMs();
      saveCalibration();
      success = true;
      Serial.printf("Calibration OK: up=(%.3f, %.3f, %.3f) front=(%.3f, %.3f, %.3f)\n",
                    u[0], u[1], u[2], f[0], f[1], f[2]);
    }
  } else {
    Serial.println("Calibration rejected: not enough samples");
  }

  calibStatus = success ? "ok" : "failed";
  if (!success && calibRetry) {
    calibScheduled = true;
    calibStartAt = millis() + CALIB_RETRY_MS;
  }
  publishState();

  if (success) { buzzerOn(); delay(120); buzzerOff(); }
}

void connectWifi() {
  Serial.printf("Connecting to WiFi '%s'", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);   // DHCP is the default; a new lease is requested on every reconnect
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
    delay(500);
    Serial.print(".");
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\nWiFi OK, IP: %s, RSSI: %d dBm\n", WiFi.localIP().toString().c_str(), WiFi.RSSI());
  } else {
    Serial.println("\nWiFi not connected yet (will keep retrying).");
  }
  wifiWasConnected = WiFi.status() == WL_CONNECTED;
  wifiLostAt = millis();
}

// Never blocks: logs connection changes and forces a reconnect if the automatic one takes too long
void maintainWifi(unsigned long now) {
  bool connected = WiFi.status() == WL_CONNECTED;

  if (connected != wifiWasConnected) {
    wifiWasConnected = connected;
    if (connected) {
      Serial.printf("WiFi reconnected after %lu s, IP: %s, RSSI: %d dBm\n",
                    (now - wifiLostAt) / 1000, WiFi.localIP().toString().c_str(), WiFi.RSSI());
    } else {
      wifiLostAt = now;
      lastWifiRetry = now;
      Serial.println("WiFi lost: local detection keeps running, reconnecting...");
    }
  }

  if (!connected && now - lastWifiRetry >= WIFI_RETRY_MS) {
    lastWifiRetry = now;
    Serial.printf("WiFi still down after %lu s, retrying\n", (now - wifiLostAt) / 1000);
    WiFi.reconnect();
  }
}

// The read takes a few ms; at most one MPU sample every 2 s is skipped
void readDht() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (isnan(t) || isnan(h)) {
    Serial.println("DHT11 read failed (check wiring on GPIO 32)");
    return;
  }
  ambientTempC = t;
  humidity = h;
}

void publishRackUid() {
  if (rackUid.length() == 0) return;
  char payload[64];
  snprintf(payload, sizeof(payload), "{\"rack_uid\":\"%s\"}", rackUid.c_str());
  bool ok = mqtt.publish("v1/devices/me/attributes", payload);
  Serial.printf("%s %s\n", ok ? "TX" : "TX FAILED", payload);
}

void publishDeviceInfo() {
  char payload[160];
  snprintf(payload, sizeof(payload),
           "{\"mac\":\"%s\",\"ip\":\"%s\",\"firmware_version\":\"%s\"}",
           WiFi.macAddress().c_str(), WiFi.localIP().toString().c_str(), FIRMWARE_VERSION);
  bool ok = mqtt.publish("v1/devices/me/attributes", payload);
  Serial.printf("%s %s\n", ok ? "TX" : "TX FAILED", payload);
}

void applyThresholds(JsonVariantConst attrs) {
  float warn = attrs["tilt_warn_deg"].is<float>() ? attrs["tilt_warn_deg"].as<float>() : tiltWarnDeg;
  float alarm = attrs["tilt_alarm_deg"].is<float>() ? attrs["tilt_alarm_deg"].as<float>() : tiltAlarmDeg;
  float impact = attrs["impact_g"].is<float>() ? attrs["impact_g"].as<float>() : impactThresholdG;

  bool tiltValid = warn >= TILT_MIN_DEG && alarm <= TILT_MAX_DEG && alarm - warn >= TILT_MIN_GAP_DEG;
  bool impactValid = impact >= IMPACT_MIN_G && impact <= IMPACT_MAX_G;

  if (tiltValid) {
    tiltWarnDeg = warn;
    tiltAlarmDeg = alarm;
    prefs.putFloat("warn", tiltWarnDeg);
    prefs.putFloat("alarm", tiltAlarmDeg);
  }
  if (impactValid) {
    impactThresholdG = impact;
    prefs.putFloat("impact", impactThresholdG);
  }
  if (!tiltValid || !impactValid) Serial.println("Thresholds out of range, ignored");
  Serial.printf("Thresholds: warn=%.1f alarm=%.1f impact=%.1f\n", tiltWarnDeg, tiltAlarmDeg, impactThresholdG);
}

void requestSharedAttributes() {
  bool ok = mqtt.publish("v1/devices/me/attributes/request/1",
                         "{\"sharedKeys\":\"tilt_warn_deg,tilt_alarm_deg,impact_g,operator_uids\"}");
  Serial.println(ok ? "TX shared attributes request" : "TX FAILED shared attributes request");
}

int countUids(const String& list) {
  if (list.length() == 0) return 0;
  int count = 1;
  for (unsigned int i = 0; i < list.length(); i++) if (list[i] == ',') count++;
  return count;
}

void applyOperatorUids(JsonVariantConst attrs) {
  if (!attrs["operator_uids"].is<const char*>()) return;
  String uids = attrs["operator_uids"].as<const char*>();
  uids.toUpperCase();
  uids.replace(" ", "");
  uids.replace(":", "");
  if (uids != operatorUids) {
    operatorUids = uids;
    prefs.putString("ops", operatorUids);
  }
  Serial.printf("Operator badges: %d\n", countUids(operatorUids));
}

bool isOperatorUid(const String& uid) {
  if (operatorUids.length() == 0) return false;
  return ("," + operatorUids + ",").indexOf("," + uid + ",") >= 0;
}

// ---------- Access feedback ----------

void beepShort() { buzzerOn(); delay(80); buzzerOff(); }
void beepAccepted() { buzzerOn(); delay(250); buzzerOff(); }
void beepRejected() {
  for (int i = 0; i < 2; i++) { buzzerOn(); delay(80); buzzerOff(); delay(80); }
}

void publishAccess(const String& uid, bool granted, const char* action) {
  Serial.printf("Access %s for %s (%s)\n", granted ? "granted" : "denied", uid.c_str(), action);
  if (!mqtt.connected()) return;
  char payload[128];
  snprintf(payload, sizeof(payload), "{\"access\":{\"uid\":\"%s\",\"granted\":%s,\"action\":\"%s\"}}",
           uid.c_str(), granted ? "true" : "false", action);
  bool ok = mqtt.publish("v1/devices/me/telemetry", payload);
  Serial.printf("%s %s\n", ok ? "TX" : "TX FAILED", payload);
}

// ---------- Service state ----------

int serviceStateFromName(const char* name) {
  for (int i = 0; i < SVC_COUNT; i++) if (strcmp(name, SERVICE_NAMES[i]) == 0) return i;
  return -1;
}

void publishServiceState() {
  if (!mqtt.connected()) return;
  JsonDocument doc;
  doc["service_state"] = SERVICE_NAMES[serviceState];
  JsonObject request = doc["service_request"].to<JsonObject>();
  request["to"] = SERVICE_NAMES[requestTo];
  request["channel"] = requestChannel;
  request["status"] = requestStatus;
  request["ts"] = requestTs;
  doc["assign_status"] = assignStatus;

  char payload[256];
  serializeJson(doc, payload, sizeof(payload));
  bool ok = mqtt.publish("v1/devices/me/attributes", payload);
  Serial.printf("%s %s\n", ok ? "TX" : "TX FAILED", payload);
}

// The last applied change is kept in NVS until ThingsBoard receives it, so it survives a network outage
void publishPendingServiceEvent() {
  if (!mqtt.connected() || !prefs.isKey("evt")) return;
  String payload = prefs.getString("evt");
  bool ok = mqtt.publish("v1/devices/me/telemetry", payload.c_str());
  Serial.printf("%s %s\n", ok ? "TX" : "TX FAILED", payload.c_str());
  if (ok) prefs.remove("evt");
}

void queueServiceEvent(int from, const String& badgeUid) {
  JsonDocument doc;
  JsonObject event;
  long long ts = nowEpochMs();   // without NTP ThingsBoard uses the arrival time
  if (ts > 0) {
    doc["ts"] = ts;
    event = doc["values"]["service_event"].to<JsonObject>();
  } else {
    event = doc["service_event"].to<JsonObject>();
  }
  event["from"] = SERVICE_NAMES[from];
  event["to"] = SERVICE_NAMES[serviceState];
  event["badge_uid"] = badgeUid;
  event["channel"] = requestChannel;
  event["reason"] = requestReason;

  String payload;
  serializeJson(doc, payload);
  prefs.putString("evt", payload);
  publishPendingServiceEvent();
}

// Used by the RPC and by BLE. Returns false with the reason in error.
bool startServiceRequest(const char* toName, const char* reason, const char* channel, String& error) {
  int to = serviceStateFromName(toName);
  if (to < 0) { error = "unknown state"; return false; }
  if (to == serviceState) { error = "already in that state"; return false; }

  requestActive = true;
  requestTo = to;
  requestChannel = channel;
  requestReason = String(reason).substring(0, MAX_REASON_LENGTH);
  requestStatus = "waiting";
  requestTs = nowEpochMs();
  requestStartedAt = millis();
  Serial.printf("Service change to '%s' requested via %s: waiting for a badge (%lu s)\n",
                SERVICE_NAMES[to], channel, SERVICE_REQUEST_MS / 1000);
  publishServiceState();
  return true;
}

void finishServiceRequest(const char* status) {
  requestActive = false;
  requestStatus = status;
  requestTs = nowEpochMs();
  publishServiceState();
}

bool cancelServiceRequest() {
  if (!requestActive) return false;
  Serial.println("Service change cancelled");
  finishServiceRequest("cancelled");
  return true;
}

void applyServiceRequest(const String& badgeUid) {
  int from = serviceState;
  serviceState = requestTo;
  prefs.putInt("svc", serviceState);
  Serial.printf("Service state: %s -> %s (badge %s)\n", SERVICE_NAMES[from], SERVICE_NAMES[serviceState], badgeUid.c_str());
  if (serviceState == SVC_MAINTENANCE) buzzerOff();
  queueServiceEvent(from, badgeUid);
  finishServiceRequest("applied");
  beepAccepted();
}

// ---------- Rack tag assignment ----------

void openAssignWindow() {
  assignActive = true;
  assignStatus = "waiting";
  assignStartedAt = millis();
  Serial.printf("Assign window open: read the rack tag (%lu s)\n", ASSIGN_WINDOW_MS / 1000);
  publishServiceState();
}

void finishAssign(const char* status) {
  assignActive = false;
  assignStatus = status;
  publishServiceState();
}

void assignRackTag(const String& uid) {
  bool changed = uid != rackUid;
  if (changed) {
    rackUid = uid;
    prefs.putString("uid", rackUid);
    if (mqtt.connected()) publishRackUid();
  }
  Serial.printf("Rack assigned: %s%s\n", rackUid.c_str(), changed ? "" : " (unchanged)");
  finishAssign("done");
  beepAccepted();
  if (changed) startCalibration(CALIB_START_DELAY_MS, true);   // new rack: take a new plumb reference
}

void checkTimeouts(unsigned long now) {
  if (requestActive && now - requestStartedAt >= SERVICE_REQUEST_MS) {
    Serial.println("Service change expired: no valid badge");
    finishServiceRequest("expired");
  }
  if (assignActive && now - assignStartedAt >= ASSIGN_WINDOW_MS) {
    Serial.println("Assign window expired");
    finishAssign("expired");
  }
}

// Dashboard widgets may send the params as a JSON string instead of an object
JsonVariantConst rpcParams(JsonDocument& doc, JsonDocument& parsed) {
  JsonVariantConst params = doc["params"];
  if (params.is<const char*>() && !deserializeJson(parsed, params.as<const char*>())) return parsed.as<JsonVariantConst>();
  return params;
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  String t(topic);

  if (t == "v1/devices/me/attributes" || t.startsWith("v1/devices/me/attributes/response/")) {
    JsonDocument attrsDoc;
    if (deserializeJson(attrsDoc, payload, length)) return;
    // The answer to our request wraps the values in "shared"; live updates arrive flat
    JsonVariantConst attrs = attrsDoc.as<JsonVariantConst>();
    if (t != "v1/devices/me/attributes") attrs = attrsDoc["shared"].as<JsonVariantConst>();
    if (attrs["tilt_warn_deg"].is<float>() || attrs["tilt_alarm_deg"].is<float>() || attrs["impact_g"].is<float>()) {
      applyThresholds(attrs);
    }
    applyOperatorUids(attrs);
    return;
  }

  const String prefix = "v1/devices/me/rpc/request/";
  if (!t.startsWith(prefix)) return;
  String requestId = t.substring(prefix.length());

  JsonDocument doc;
  if (deserializeJson(doc, payload, length)) return;
  const char* method = doc["method"] | "";
  Serial.printf("RPC %s (id %s)\n", method, requestId.c_str());

  String reply = "{\"ok\":true}";
  if (strcmp(method, "silenceAlarm") == 0) {
    alarmSilenced = true;
    buzzerOff();
  } else if (strcmp(method, "setBuzzer") == 0) {
    buzzerEnabled = doc["params"].as<bool>();
    if (!buzzerEnabled) buzzerOff();
    prefs.putBool("buzz", buzzerEnabled);
    publishState();
  } else if (strcmp(method, "calibrate") == 0) {
    // The result is reported later in the calib_* client attributes
    if (startCalibration(1000, false)) reply = "{\"ok\":true,\"calibrating\":true}";
    else reply = "{\"ok\":false,\"error\":\"calibration in progress\"}";
  } else if (strcmp(method, "requestServiceState") == 0) {
    // The result is reported later in the service_request client attribute
    JsonDocument parsed;
    JsonVariantConst params = rpcParams(doc, parsed);
    const char* channel = params["channel"] | "thingsboard";
    if (strcmp(channel, "mobile") != 0 && strcmp(channel, "web") != 0) channel = "thingsboard";
    String error;
    if (startServiceRequest(params["to"] | "", params["reason"] | "", channel, error)) {
      reply = "{\"ok\":true,\"pending\":true,\"expires_in\":" + String(SERVICE_REQUEST_MS / 1000) + "}";
    } else {
      reply = "{\"ok\":false,\"error\":\"" + error + "\"}";
    }
  } else if (strcmp(method, "cancelServiceRequest") == 0) {
    if (!cancelServiceRequest()) reply = "{\"ok\":false,\"error\":\"no pending request\"}";
  } else if (strcmp(method, "assignRack") == 0) {
    // The result is reported later in the assign_status client attribute and rack_uid
    openAssignWindow();
    reply = "{\"ok\":true,\"waiting\":true,\"expires_in\":" + String(ASSIGN_WINDOW_MS / 1000) + "}";
  } else {
    reply = "{\"ok\":false,\"error\":\"unknown method\"}";
  }

  // Two-way RPC: always answer, or the dashboard reports a timeout
  String respTopic = "v1/devices/me/rpc/response/" + requestId;
  mqtt.publish(respTopic.c_str(), reply.c_str());
}

void connectMqtt() {
  if (WiFi.status() != WL_CONNECTED) return;
  Serial.print("Connecting to ThingsBoard MQTT... ");
  // Client id derived from the MAC so several nodes never kick each other out
  String mac = WiFi.macAddress();
  mac.replace(":", "");
  String clientId = "rack-node-" + mac;
  if (mqtt.connect(clientId.c_str(), TB_TOKEN, NULL)) {
    Serial.println("connected.");
    configTime(0, 0, "pool.ntp.org", "time.google.com");
    mqtt.subscribe("v1/devices/me/rpc/request/+");   // without this, commands never arrive
    mqtt.subscribe("v1/devices/me/attributes");
    mqtt.subscribe("v1/devices/me/attributes/response/+");
    requestSharedAttributes();
    publishDeviceInfo();
    publishRackUid();
    publishState();
    publishServiceState();
    publishPendingServiceEvent();
  } else {
    Serial.printf("failed, rc=%d\n", mqtt.state());   // rc=5 means wrong token
  }
}

void publishTelemetry() {
  char ambient[64] = "";
  if (!isnan(ambientTempC) && !isnan(humidity)) {
    snprintf(ambient, sizeof(ambient), ",\"temperature\":%.1f,\"humidity\":%.1f", ambientTempC, humidity);
  }

  char payload[320];
  snprintf(payload, sizeof(payload),
           "{\"tilt_x\":%.2f,\"tilt_y\":%.2f,\"tilt\":%.2f,\"vib_rms\":%.3f,"
           "\"ax\":%.3f,\"ay\":%.3f,\"az\":%.3f%s,"
           "\"status\":\"%s\",\"rssi\":%d}",
           tiltX, tiltY, tilt, vibCount > 0 ? sqrt(vibSum / vibCount) : 0.0,
           ax, ay, az, ambient, statusText, WiFi.RSSI());
  bool ok = mqtt.publish("v1/devices/me/telemetry", payload);
  Serial.printf("%s %s\n", ok ? "TX" : "TX FAILED", payload);
}

void publishImpact(float g) {
  char payload[64];
  snprintf(payload, sizeof(payload), "{\"impact\":true,\"impact_g\":%.2f}", g);
  bool ok = mqtt.publish("v1/devices/me/telemetry", payload);
  Serial.printf("%s %s\n", ok ? "TX" : "TX FAILED", payload);
}

void handleRfid() {
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;

  String uid = "";
  for (byte i = 0; i < rfid.uid.size; i++) {
    if (rfid.uid.uidByte[i] < 0x10) uid += "0";
    uid += String(rfid.uid.uidByte[i], HEX);
  }
  uid.toUpperCase();
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();

  unsigned long now = millis();
  if (uid == lastCardUid && now - lastCardAt < CARD_COOLDOWN_MS) return;
  lastCardUid = uid;
  lastCardAt = now;

  // Validated against the cached list, so it works without network
  bool isOperator = isOperatorUid(uid);
  Serial.printf("Card %s (%s)\n", uid.c_str(), isOperator ? "operator badge" : "not a badge");

  if (isOperator && requestActive) {
    publishAccess(uid, true, "service_change");
    applyServiceRequest(uid);
  } else if (assignActive) {
    // A badge never becomes a rack tag
    if (isOperator) beepRejected();
    else assignRackTag(uid);
  } else if (isOperator) {
    beepShort();
    publishAccess(uid, true, "none");
  } else if (uid == rackUid) {
    beepShort();   // this rack's own tag: nothing to do
  } else {
    beepRejected();
    publishAccess(uid, false, "none");
  }
}

// ---------- Bluetooth (BLE) ----------

class BleCommandCallbacks : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic* characteristic, NimBLEConnInfo& connInfo) override {
    NimBLEAttValue value = characteristic->getValue();
    size_t length = min((size_t)value.length(), sizeof(bleInbox) - 1);
    portENTER_CRITICAL(&bleMux);
    memcpy(bleInbox, value.data(), length);
    bleInbox[length] = '\0';
    bleInboxFull = true;   // a newer command replaces one the loop hasn't read yet
    portEXIT_CRITICAL(&bleMux);
  }
};

// RackSense-XXXX with the last 4 hex digits of the Wi-Fi MAC (the one published in the mac attribute)
String bleDeviceName() {
  uint64_t mac = ESP.getEfuseMac();
  char name[20];
  snprintf(name, sizeof(name), "RackSense-%02X%02X", (uint8_t)(mac >> 32), (uint8_t)(mac >> 40));
  return String(name);
}

void setupBle() {
  String name = bleDeviceName();
  NimBLEDevice::init(name.c_str());
  NimBLEDevice::setMTU(BLE_MTU);

  bleServer = NimBLEDevice::createServer();   // advertising restarts by itself after a disconnect
  NimBLEService* service = bleServer->createService(BLE_SERVICE_UUID);
  bleStatus = service->createCharacteristic(BLE_STATUS_UUID, NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY);
  NimBLECharacteristic* command = service->createCharacteristic(BLE_COMMAND_UUID, NIMBLE_PROPERTY::WRITE);
  command->setCallbacks(new BleCommandCallbacks());
  service->start();

  // The name and a 128-bit UUID don't fit together in 31 bytes: the UUID goes in the scan response
  NimBLEAdvertisementData advData;
  advData.setFlags(BLE_HS_ADV_F_DISC_GEN | BLE_HS_ADV_F_BREDR_UNSUP);
  advData.setName(name.c_str());
  NimBLEAdvertisementData scanData;
  scanData.addServiceUUID(NimBLEUUID(BLE_SERVICE_UUID));
  NimBLEAdvertising* advertising = NimBLEDevice::getAdvertising();
  advertising->setAdvertisementData(advData);
  advertising->setScanResponseData(scanData);
  advertising->start();

  Serial.printf("BLE advertising as %s\n", name.c_str());
}

// { s, t, svc, req: { to, st, ch, exp }, c, err, wifi }
String bleStatusJson() {
  JsonDocument doc;
  doc["s"] = statusText;
  doc["t"] = serialized(String(tilt, 1));
  doc["svc"] = SERVICE_NAMES[serviceState];
  if (strcmp(requestStatus, "none") != 0) {
    JsonObject request = doc["req"].to<JsonObject>();
    request["to"] = SERVICE_NAMES[requestTo];
    request["st"] = requestStatus;
    request["ch"] = requestChannel;
    if (requestActive) {
      unsigned long elapsed = millis() - requestStartedAt;
      request["exp"] = elapsed >= SERVICE_REQUEST_MS ? 0 : (SERVICE_REQUEST_MS - elapsed + 999) / 1000;
    }
  }
  doc["c"] = bleCommandCount;
  if (bleCommandError.length()) doc["err"] = bleCommandError;
  doc["wifi"] = WiFi.status() == WL_CONNECTED;

  String json;
  serializeJson(doc, json);
  return json;
}

// { "cmd": "request", "to": "maintenance", "reason": "..." } or { "cmd": "cancel" }
void handleBleCommand(const char* json) {
  Serial.printf("BLE command: %s\n", json);
  bleCommandCount++;
  String error;

  JsonDocument doc;
  if (deserializeJson(doc, json)) {
    error = "invalid command";
  } else {
    const char* cmd = doc["cmd"] | "";
    if (strcmp(cmd, "request") == 0) {
      startServiceRequest(doc["to"] | "", doc["reason"] | "", "ble", error);
    } else if (strcmp(cmd, "cancel") == 0) {
      if (!cancelServiceRequest()) error = "no pending request";
    } else {
      error = "unknown command";
    }
  }

  bleCommandError = error;
  if (error.length()) Serial.printf("BLE command rejected: %s\n", error.c_str());
}

void updateBle(unsigned long now) {
  char command[sizeof(bleInbox)];
  bool hasCommand = false;
  portENTER_CRITICAL(&bleMux);
  if (bleInboxFull) {
    memcpy(command, bleInbox, sizeof(bleInbox));
    bleInboxFull = false;
    hasCommand = true;
  }
  portEXIT_CRITICAL(&bleMux);
  if (hasCommand) handleBleCommand(command);

  int clients = bleServer->getConnectedCount();
  if (clients != bleClients) {
    Serial.printf("BLE %s (%d connected)\n", clients > bleClients ? "client connected" : "client disconnected", clients);
    bleClients = clients;
  }

  if (!hasCommand && now - lastBleCheck < BLE_STATUS_MS) return;
  lastBleCheck = now;

  String status = bleStatusJson();
  if (status == bleLastStatus && now - lastBleNotify < BLE_HEARTBEAT_MS) return;
  bleStatus->setValue((const uint8_t*)status.c_str(), status.length());
  if (clients > 0) bleStatus->notify();
  bleLastStatus = status;
  lastBleNotify = now;
}

void processSample(unsigned long now, const int16_t* raw);

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n=== Rack node ===");

  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_LED_GREEN, OUTPUT);
  pinMode(PIN_LED_YELLOW, OUTPUT);
  pinMode(PIN_LED_RED, OUTPUT);
  buzzerOff();
  setLeds(false, false, false);
  actuatorsTest();

  Wire.begin(PIN_SDA, PIN_SCL);
  mpuWrite(REG_PWR_MGMT_1, 0x00);
  delay(100);
  mpuWrite(REG_ACCEL_CONFIG, 0x08);   // +-4 g
  int16_t raw[7];
  Serial.println(mpuReadRaw(raw) ? "MPU read OK" : "MPU read FAILED (check wiring)");

  SPI.begin(PIN_SCK, PIN_MISO, PIN_MOSI, PIN_RFID_SS);
  rfid.PCD_Init();

  dht.begin();

  prefs.begin("rack", false);
  rackUid = prefs.getString("uid", "");
  Serial.printf("Stored rack_uid: %s\n", rackUid.length() ? rackUid.c_str() : "(none)");

  tiltWarnDeg = prefs.getFloat("warn", tiltWarnDeg);
  tiltAlarmDeg = prefs.getFloat("alarm", tiltAlarmDeg);
  impactThresholdG = prefs.getFloat("impact", impactThresholdG);
  Serial.printf("Cached thresholds: warn=%.1f alarm=%.1f impact=%.1f\n", tiltWarnDeg, tiltAlarmDeg, impactThresholdG);

  buzzerEnabled = prefs.getBool("buzz", true);

  serviceState = prefs.getInt("svc", SVC_OPERATIONAL);
  if (serviceState < 0 || serviceState >= SVC_COUNT) serviceState = SVC_OPERATIONAL;
  operatorUids = prefs.isKey("ops") ? prefs.getString("ops") : "";
  Serial.printf("Service state: %s, cached operator badges: %d\n", SERVICE_NAMES[serviceState], countUids(operatorUids));

  loadCalibration();
  if (calibrated) {
    Serial.println("Calibration loaded from flash");
  } else {
    Serial.println("No calibration stored: calibrating automatically (keep the rack still)");
    startCalibration(CALIB_START_DELAY_MS, true);
  }

  mqtt.setServer(TB_HOST, TB_PORT);
  mqtt.setBufferSize(1024);   // room for operator_uids in the shared attributes response
  mqtt.setSocketTimeout(3);
  mqtt.setCallback(onMqttMessage);

  setupBle();   // before Wi-Fi, which can block up to 15 s
  connectWifi();
  connectMqtt();
  Serial.printf("Free heap with WiFi, MQTT and BLE: %u bytes\n", ESP.getFreeHeap());
}

void loop() {
  unsigned long now = millis();

  maintainWifi(now);
  checkTimeouts(now);
  updateBle(now);

  if (!mqtt.connected()) {
    if (now - lastReconnect >= RECONNECT_MS) {
      lastReconnect = now;
      connectMqtt();
    }
  } else {
    mqtt.loop();
  }

  if (now - lastRfid >= RFID_POLL_MS) {
    lastRfid = now;
    handleRfid();
  }

  if (now - lastDht >= DHT_READ_MS) {
    lastDht = now;
    readDht();
  }

  if (now - lastSample >= SAMPLE_MS) {
    lastSample = now;

    int16_t raw[7];
    if (mpuReadRaw(raw)) {
      processSample(now, raw);
    } else {
      // Keep publishing (RSSI, DHT11) and serving MQTT/BLE; the last tilt values stay as they were
      if (now - lastMpuError >= MPU_ERROR_LOG_MS) {
        lastMpuError = now;
        Serial.println("MPU read FAILED (check wiring): keeping the last values");
      }
      updateIndicators(now);
    }
  }

  if (now - lastPublish >= PUBLISH_MS) {
    lastPublish = now;
    if (mqtt.connected()) publishTelemetry();
    vibSum = 0;
    vibCount = 0;
  }
}

void processSample(unsigned long now, const int16_t* raw) {
  ax = raw[0] / ACCEL_LSB_PER_G;
  ay = raw[1] / ACCEL_LSB_PER_G;
  az = raw[2] / ACCEL_LSB_PER_G;

  // Calibration is non-blocking: the loop keeps serving MQTT/RPC while it averages
  if (calibScheduled && !calibRunning && (long)(now - calibStartAt) >= 0) {
    calibScheduled = false;
    calibRunning = true;
    calibWindowStart = now;
    calibN = 0;
    for (int i = 0; i < 3; i++) { calibSum[i] = 0; calibSumSq[i] = 0; }
    calibStatus = "running";
    Serial.println("Calibrating...");
    publishState();
  }
  if (calibRunning) {
    calibAddSample(ax, ay, az);
    if (now - calibWindowStart >= CALIB_DURATION_MS) finishCalibration();
  }

  // Tilt uses low-pass filtered acceleration so short knocks barely move it
  fAx += TILT_FILTER_ALPHA * (ax - fAx);
  fAy += TILT_FILTER_ALPHA * (ay - fAy);
  fAz += TILT_FILTER_ALPHA * (az - fAz);

  float g[3] = {fAx, fAy, fAz};
  if (normalize3(g) && sqrt(fAx * fAx + fAy * fAy + fAz * fAz) > 0.2) {   // skip free fall
    float gu = dot3(g, refU), gf = dot3(g, refF), gs = dot3(g, refS);
    tilt = atan2(sqrt(gf * gf + gs * gs), gu) * 180.0 / PI;
    tiltX = atan2(gf, gu) * 180.0 / PI;
    tiltY = atan2(gs, gu) * 180.0 / PI;
  }

  // Vibration and impacts use the raw (unfiltered) acceleration
  float mag = sqrt(ax * ax + ay * ay + az * az);
  vibSum += (mag - 1.0) * (mag - 1.0);
  vibCount++;

  if (mag >= impactThresholdG && now - lastImpact >= IMPACT_COOLDOWN_MS) {
    lastImpact = now;
    if (mqtt.connected()) publishImpact(mag);
  }

  // Level changes use hysteresis; raising it requires TILT_HOLD_MS of sustained tilt
  int target = level;
  if (target == 2 && tilt < tiltAlarmDeg - HYST_DEG) target = 1;
  if (target == 1 && tilt < tiltWarnDeg - HYST_DEG) target = 0;
  if (target < 2 && tilt >= tiltAlarmDeg) target = 2;
  if (target < 1 && tilt >= tiltWarnDeg) target = 1;

  if (target < level) {
    level = target;
    riseSince = 0;
  } else if (target > level) {
    if (riseSince == 0) riseSince = now;
    if (now - riseSince >= TILT_HOLD_MS) { level = target; riseSince = 0; }
  } else {
    riseSince = 0;
  }
  statusText = (level == 2) ? "alarm" : (level == 1) ? "warning" : "ok";

  // Publish right away on status changes so the dashboard and alarms react without waiting
  if (level != lastLevel) {
    lastLevel = level;
    if (mqtt.connected()) publishTelemetry();
  }

  if (level == 0) alarmSilenced = false;

  updateIndicators(now);
}

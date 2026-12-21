#pragma once
#include <WiFi.h>
#include <NetworkClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <cJSON.h>
#include <esp_random.h>
#include "google_roots.h"

namespace spark {
constexpr char ROOT[] = "projects/luast25-vlu/databases/(default)/documents";
constexpr uint32_t SEND_INTERVAL = 60000;
constexpr uint8_t CAPACITY = 16;
struct Packet {
  char id[33];
  char frame[145];
  char utc[25];
  uint8_t node;
};
static QueueHandle_t pending;
static Preferences store;
static String key, email, password, token;
static uint32_t signedAt;
static volatile bool synced = false;

static String field(cJSON *json, const char *name) {
  const char *s = cJSON_GetStringValue(cJSON_GetObjectItemCaseSensitive(json, name));
  return s ? String(s) : String();
}

static bool validConfig(cJSON *json) {
  String ssid = field(json,"ssid");
  String pass = field(json,"wifi");
  return ssid.length() && ssid.length() <= 32 && pass.length() >= 8 && pass.length() <= 63 &&
    field(json,"key").length() >= 30 && field(json,"email").endsWith("@luast25-vlu.invalid") &&
    field(json,"password").length() >= 20;
}

static void configure() {
  if (!Serial.available()) return;
  String line = Serial.readStringUntil('\n');
  if (!line.startsWith("GW01:") || line.length() > 900) return;
  cJSON *json = cJSON_Parse(line.c_str()+5);
  bool ok = validConfig(json) && store.putString("config",line.substring(5)) > 0;
  cJSON_Delete(json);
  Serial.println(ok ? "GW01:SAVED" : "GW01:INVALID");
  if (ok) {
    Serial.flush();
    delay(200);
    ESP.restart();
  }
}

static int request(const String &url, const String &payload, String &body, bool authorized) {
  NetworkClientSecure client;
  client.setCACert(ROOTS);
  client.setHandshakeTimeout(12);
  HTTPClient http;
  http.setConnectTimeout(12000);
  http.setTimeout(15000);
  if (!http.begin(client,url)) return -1;
  http.addHeader("Content-Type","application/json");
  if (authorized) http.addHeader("Authorization","Bearer "+token);
  int status = payload.isEmpty() ? http.GET() : http.POST(payload);
  if (status == 200) body = http.getString();
  http.end();
  if (status == 401) token.clear();
  return status;
}

static bool login() {
  if (token.length() && millis()-signedAt < 3000000UL) return true;
  String reply;
  String data = "{\"email\":\"" + email + "\",\"password\":\"" + password + "\",\"returnSecureToken\":true}";
  int status = request("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key="+key,data,reply,false);
  cJSON *json = cJSON_Parse(reply.c_str());
  token = field(json,"idToken");
  cJSON_Delete(json);
  signedAt = millis();
  Serial.printf("INFO: AUTH HTTP %d\n",status);
  return token.length() > 0;
}

static bool matchesStored(const String &name, const Packet &p) {
  String response;
  if (request("https://firestore.googleapis.com/v1/"+name,"",response,true) != 200) return false;
  cJSON *doc = cJSON_Parse(response.c_str());
  cJSON *fields = cJSON_GetObjectItem(doc,"fields");
  bool same = field(cJSON_GetObjectItem(fields,"rawFrame"),"stringValue") == p.frame &&
    field(cJSON_GetObjectItem(fields,"measuredAt"),"timestampValue") == p.utc &&
    field(cJSON_GetObjectItem(fields,"nodeId"),"integerValue") == String(p.node);
  cJSON_Delete(doc);
  return same;
}

static bool upload(const Packet &p) {
  if (!login()) return false;
  String name = String(ROOT) + "/loraGateways/GW01/loraReceipts/" + p.id;
  String payload = "{\"writes\":[{\"update\":{\"name\":\"" + name +
    "\",\"fields\":{\"nodeId\":{\"integerValue\":\"" + String(p.node) +
    "\"},\"rawFrame\":{\"stringValue\":\"" + p.frame +
    "\"},\"measuredAt\":{\"timestampValue\":\"" + p.utc +
    "\"}}},\"updateTransforms\":[{\"fieldPath\":\"receivedAt\",\"setToServerValue\":\"REQUEST_TIME\"}],"
    "\"currentDocument\":{\"exists\":false}}]}";
  String reply;
  int status = request(String("https://firestore.googleapis.com/v1/")+ROOT+":commit",payload,reply,true);
  cJSON *json = cJSON_Parse(reply.c_str());
  bool ok = status == 200 && field(json,"commitTime").length() &&
    cJSON_GetArraySize(cJSON_GetObjectItem(json,"writeResults")) == 1;
  cJSON_Delete(json);
  if (!ok && (status == 409 || status == 400 || status == 403)) ok = matchesStored(name,p);
  Serial.printf("INFO: GW01 NODE%u HTTP %d %s %s\n",p.node,status,ok ? "SAVED" : "RETRY",p.id);
  return ok;
}

static void networkTask(void *) {
  if (!store.begin("lora-gw01",false)) {
    Serial.println("ERROR: NVS");
    vTaskDelete(nullptr);
    return;
  }
  cJSON *config = cJSON_Parse(store.getString("config","").c_str());
  while (!validConfig(config)) {
    Serial.println("GW01:SETUP");
    configure();
    delay(1000);
  }
  key = field(config,"key");
  email = field(config,"email");
  password = field(config,"password");
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(field(config,"ssid").c_str(),field(config,"wifi").c_str());
  cJSON_Delete(config);
  configTime(0,0,"time.google.com","pool.ntp.org");
  uint32_t lastTry = millis()-30000UL;
  uint32_t lastWifi = millis();
  Packet packet;
  for (;;) {
    configure();
    if (WiFi.status() != WL_CONNECTED && millis()-lastWifi >= 30000UL) {
      Serial.println("INFO: WIFI RETRY");
      WiFi.reconnect();
      lastWifi = millis();
    }
    if (!synced && time(nullptr)>1704067200) {
      synced = true;
      Serial.println("INFO: CLOCK READY");
    }
    if (synced && WiFi.status() == WL_CONNECTED && millis()-lastTry >= 30000UL &&
        xQueuePeek(pending,&packet,0) == pdTRUE) {
      if (upload(packet)) xQueueReceive(pending,&packet,0);
      else lastTry = millis();
    }
    delay(200);
  }
}
}

static void startSpark() {
  using namespace spark;
  pending = xQueueCreate(CAPACITY,sizeof(Packet));
  if (!pending || xTaskCreate(networkTask,"spark",16384,nullptr,1,nullptr) != pdPASS)
    Serial.println("ERROR: SPARK TASK");
}

static void queueReading(byte index, const String &frame) {
  using namespace spark;
  static uint32_t last[4] = {};
  if (!pending || !synced || (last[index] && millis()-last[index]<SEND_INTERVAL)) return;
  Packet p{};
  p.node = index+1;
  frame.toCharArray(p.frame,sizeof(p.frame));
  time_t now = time(nullptr);
  struct tm utc;
  gmtime_r(&now,&utc);
  strftime(p.utc,sizeof(p.utc),"%Y-%m-%dT%H:%M:%SZ",&utc);
  for (int i=0; i<4; i++) snprintf(p.id+i*8,9,"%08lx",(unsigned long)esp_random());
  if (xQueueSend(pending,&p,0) == pdTRUE) last[index] = millis();
  else Serial.println("ERROR: QUEUE FULL, USB ONLY");
}

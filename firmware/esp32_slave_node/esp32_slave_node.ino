/*
 * Luagao ST25 Dong Tien — ESP32 LoRa Slave Node (NODE1..NODE4)
 * Ported tu Slave_NODE.ino sang ESP32 (HardwareSerial Serial2).
 *
 * Huong dan nap cho 4 Slave:
 *   NODE_ID = 1 -> Dia chi 0x0011, lenh 'a', phan hoi 'A' (Khu A)
 *   NODE_ID = 2 -> Dia chi 0x0012, lenh 'b', phan hoi 'B' (Khu Thi nghiem)
 *   NODE_ID = 3 -> Dia chi 0x0013, lenh 'c', phan hoi 'C' (Khu B)
 *   NODE_ID = 4 -> Dia chi 0x0014, lenh 'd', phan hoi 'D' (Khu C)
 *
 * Khi han xong 8 cam bien that, doi USE_SIMULATED_SENSORS thanh 0 va dien
 * ham doc driver cam bien that vao readRealSensors().
 */

#include <Arduino.h>
#include <math.h>

// ==========================================
// 1. CAU HINH SLAVE NODE
// ==========================================

#define NODE_ID 1                // Doi thanh 1, 2, 3 hoac 4 cho tung Slave
#define USE_SIMULATED_SENSORS 1  // 1: test truyen thong | 0: doc cam bien that

static_assert(NODE_ID >= 1 && NODE_ID <= 4, "NODE_ID chi nhan gia tri 1..4");

constexpr uint8_t PIN_LORA_RX = 16;  // Noi voi TX cua module LoRa
constexpr uint8_t PIN_LORA_TX = 17;  // Noi voi RX cua module LoRa
constexpr uint8_t PIN_M0      = 25;
constexpr uint8_t PIN_M1      = 26;
constexpr uint8_t PIN_AUX     = 27;

// Goi y chan ADC1 an toan (khong xung dot khi bat WiFi)
constexpr uint8_t PIN_ADC_SOIL = 32;
constexpr uint8_t PIN_ADC_PH   = 33;
constexpr uint8_t PIN_ADC_UV   = 34;
constexpr uint8_t PIN_ADC_GAS  = 35;

constexpr uint32_t USB_BAUD       = 9600;
constexpr uint32_t LORA_BAUD      = 9600;
constexpr uint32_t AUX_TIMEOUT_MS = 5000;

constexpr uint8_t MASTER_ADDH  = 0x00;
constexpr uint8_t MASTER_ADDL  = 0x01;
constexpr uint8_t LORA_CHANNEL = 0x17;

constexpr char REQUEST_CHAR  = static_cast<char>('a' + NODE_ID - 1);
constexpr char RESPONSE_CHAR = static_cast<char>('A' + NODE_ID - 1);

HardwareSerial LoRa(2);

struct SensorReading {
  float airTemp;      // -10..80 C (DHT22)
  float airHumidity;  // 0..100 %  (DHT22)
  int   soil;         // 0..100 %
  float ph;           // 0..14 pH
  float waterTemp;    // 0..60 C
  long  lux;          // 0..200000 lux
  float uv;           // 0..20
  int   gas;          // 0..1023 (ADC 10-bit quy doi tu ESP32 12-bit)
  float pm25;         // 0..1000 ug/m3
};

// ==========================================
// 2. TIEN ICH AN TOAN & QUY DOI ADC ESP32
// ==========================================

bool waitAUX(uint32_t timeoutMs = AUX_TIMEOUT_MS) {
  const uint32_t start = millis();
  while (digitalRead(PIN_AUX) == LOW) {
    if (millis() - start >= timeoutMs) {
      return false;
    }
    yield();
  }
  return true;
}

// ESP32 ADC mac dinh 12-bit (0..4095) -> quy doi ve 10-bit (0..1023) khop Web
int scaleEsp32AdcTo10Bit(int raw12Bit) {
  return constrain(raw12Bit >> 2, 0, 1023);
}

float clampFinite(float value, float minVal, float maxVal, float fallback) {
  if (isnan(value) || isinf(value)) return fallback;
  if (value < minVal) return minVal;
  if (value > maxVal) return maxVal;
  return value;
}

void sanitizeReading(SensorReading &r) {
  r.airTemp     = clampFinite(r.airTemp,     -10.0f, 80.0f, 28.0f);
  r.airHumidity = clampFinite(r.airHumidity,   0.0f, 100.0f, 75.0f);
  r.soil        = constrain(r.soil, 0, 100);
  r.ph          = clampFinite(r.ph,            0.0f, 14.0f, 6.20f);
  r.waterTemp   = clampFinite(r.waterTemp,     0.0f, 60.0f, 25.0f);
  r.lux         = constrain(r.lux, 0L, 200000L);
  r.uv          = clampFinite(r.uv,            0.0f, 20.0f, 0.0f);
  r.gas         = constrain(r.gas, 0, 1023);
  r.pm25        = clampFinite(r.pm25,          0.0f, 1000.0f, 15.0f);
}

// ==========================================
// 3. DOC CAM BIEN (GIA LAP HOAC CAM BIEN THAT)
// ==========================================

#if USE_SIMULATED_SENSORS
void readSensors(SensorReading &r) {
  r.airTemp     = random(200, 401) / 10.0f;
  r.airHumidity = random(300, 901) / 10.0f;
  r.soil        = random(0, 101);
  r.ph          = random(400, 1001) / 100.0f;
  r.waterTemp   = random(150, 351) / 10.0f;
  r.lux         = random(0L, 100001L);
  r.uv          = random(0, 121) / 10.0f;
  r.gas         = random(0, 1024);
  r.pm25        = random(0, 501) / 10.0f;
}
#else
void readSensors(SensorReading &r) {
  // Thay cac gia tri mac dinh duoi day bang thu vien cam bien thuc te:
  // - DHT22 (airTemp, airHumidity)
  // - DS18B20 (waterTemp)
  // - BH1750 qua I2C GPIO21/22 (lux)
  // - Cam bien PM2.5 GP2Y1010 / PMS5003 (pm25)
  // - Hieu chuan 2 diem cho pH (4.01 & 6.86) va nguong kho-uot cho soil
  r.airTemp     = 28.5f;
  r.airHumidity = 76.0f;
  r.soil        = map(constrain(analogRead(PIN_ADC_SOIL), 0, 4095), 4095, 0, 0, 100);
  r.ph          = 6.20f;
  r.waterTemp   = 25.5f;
  r.lux         = 45000L;
  r.uv          = constrain((analogRead(PIN_ADC_UV) / 4095.0f) * 12.0f, 0.0f, 20.0f);
  r.gas         = scaleEsp32AdcTo10Bit(analogRead(PIN_ADC_GAS));
  r.pm25        = 18.0f;
}
#endif

// ==========================================
// 4. DONG GOI & GUI VE MASTER 0x0001
// ==========================================

void sendSensorData() {
  SensorReading r{};
  readSensors(r);
  sanitizeReading(r);

  char payload[120];
  snprintf(
    payload,
    sizeof(payload),
    "%c,%.1f,%.1f,%d,%.2f,%.1f,%ld,%.1f,%d,%.1f",
    RESPONSE_CHAR,
    r.airTemp,
    r.airHumidity,
    r.soil,
    r.ph,
    r.waterTemp,
    r.lux,
    r.uv,
    r.gas,
    r.pm25
  );

  if (!waitAUX()) {
    Serial.println("[LOI] SLAVE AUX TIMEOUT TRUOC KHI GUI");
    return;
  }

  const uint8_t header[3] = {MASTER_ADDH, MASTER_ADDL, LORA_CHANNEL};
  LoRa.write(header, 3);
  LoRa.print(payload);
  LoRa.write('\n');
  LoRa.flush();

  if (!waitAUX()) {
    Serial.println("[LOI] SLAVE AUX TIMEOUT SAU KHI GUI");
  } else {
    Serial.printf("[TX] NODE%d gui: %s\n", NODE_ID, payload);
  }
}

// ==========================================
// 5. SETUP & LOOP
// ==========================================

void setup() {
  Serial.begin(USB_BAUD);
  LoRa.begin(LORA_BAUD, SERIAL_8N1, PIN_LORA_RX, PIN_LORA_TX);

  pinMode(PIN_M0, OUTPUT);
  pinMode(PIN_M1, OUTPUT);
  pinMode(PIN_AUX, INPUT);

  digitalWrite(PIN_M0, LOW);
  digitalWrite(PIN_M1, LOW);

  analogReadResolution(12);
  randomSeed(static_cast<uint32_t>(esp_random()));

  delay(1000);

  Serial.printf("[INIT] ESP32 SLAVE NODE%d (0x00%02X) | Cho '%c' -> Dap '%c' | CH 0x%02X\n",
                NODE_ID, 0x10 + NODE_ID, REQUEST_CHAR, RESPONSE_CHAR, LORA_CHANNEL);
  Serial.println(waitAUX() ? "[INIT] LORA SAN SANG" : "[CANH BAO] LORA AUX TIMEOUT");
}

void loop() {
  while (LoRa.available()) {
    const char received = static_cast<char>(LoRa.read());
    if (received == REQUEST_CHAR) {
      Serial.printf("[RX] Nhan lenh '%c' tu Master\n", received);
      sendSensorData();
    }
  }
  yield();
}

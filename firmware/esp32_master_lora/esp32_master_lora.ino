
#include <Arduino.h>
#include "spark.h"
#include <math.h>
#include <stdlib.h>

// =====================================================
// 1. CAU HINH PHAN CUNG
// =====================================================

// E32-433T30D
#define LORA_RX_PIN  16
#define LORA_TX_PIN  17
#define LORA_AUX     27
#define LORA_M0      25
#define LORA_M1      26

#define LORA_BAUD    9600

// UART2 ESP32
HardwareSerial LoRa(2);

// USB Serial phai de 9600 baud
#define USB_BAUD 9600

// =====================================================
// 2. CAU HINH 4 SLAVE
// =====================================================

const byte SLAVE_ADDRESS[4] = {
  0x11,
  0x12,
  0x13,
  0x14
};

const char REQUEST[4] = {
  'a', 'b', 'c', 'd'
};

const char RESPONSE[4] = {
  'A', 'B', 'C', 'D'
};

const byte MASTER_ADDH = 0x00;
const byte CHANNEL = 0x17;

// =====================================================
// 3. THOI GIAN
// =====================================================

const unsigned long AUX_TIMEOUT = 5000;
const unsigned long RESPONSE_TIMEOUT = 5000;

const unsigned long END_LINE_TIMEOUT = 150;

const int MAX_DATA_LENGTH = 120;

// =====================================================
// 4. DOI AUX SAN SANG
// =====================================================

bool waitAUX(unsigned long timeout) {

  unsigned long start = millis();

  while (digitalRead(LORA_AUX) == LOW) {

    if (millis() - start >= timeout) {
      return false;
    }

    delay(1);
  }

  return true;
}

// =====================================================
// 5. GUI LENH DEN SLAVE
// =====================================================

bool sendRequest(byte index) {

  if (!waitAUX(AUX_TIMEOUT)) {
    Serial.println("INFO: AUX BUSY BEFORE TX");
    return false;
  }

  // Xoa du lieu cu
  while (LoRa.available()) {
    LoRa.read();
  }

  // Fixed transmission header
  byte header[3] = {
    MASTER_ADDH,
    SLAVE_ADDRESS[index],
    CHANNEL
  };

  LoRa.write(header, 3);

  // Gui ky tu yeu cau
  LoRa.write((uint8_t)REQUEST[index]);
  LoRa.write('\n');

  LoRa.flush();

  if (!waitAUX(AUX_TIMEOUT)) {
    Serial.println("INFO: AUX TIMEOUT AFTER TX");
    return false;
  }

  return true;
}

// =====================================================
// 6. NHAN DU LIEU TU SLAVE
// =====================================================

String receiveData() {

  String data = "";

  unsigned long start = millis();
  unsigned long lastByteTime = 0;

  bool receivedAny = false;

  while (millis() - start < RESPONSE_TIMEOUT) {

    while (LoRa.available()) {

      char c = (char)LoRa.read();

      receivedAny = true;
      lastByteTime = millis();

      if (c == '\n') {

        data.trim();

        if (data.length() > 0) {
          return data;
        }
      }

      if (c != '\r' && c != '\n') {

        if (data.length() < MAX_DATA_LENGTH) {
          data += c;
        } else {
          return "";
        }
      }
    }

    // Neu Slave khong gui newline
    // Van ket thuc khi du lieu im lang 150ms
    if (receivedAny &&
        millis() - lastByteTime >= END_LINE_TIMEOUT) {

      data.trim();
      return data;
    }

    delay(1);
  }

  data.trim();

  return data;
}

// =====================================================
// 7. KIEM TRA VA PHAN TICH DU LIEU
// =====================================================

bool parseSensorData(
  String data,
  byte index,
  String values[10]
) {

  int count = 0;
  int start = 0;

  for (int i = 0; i <= data.length(); i++) {

    if (i == data.length() || data[i] == ',') {

      if (count >= 10) {
        return false;
      }

      values[count] = data.substring(start, i);
      values[count].trim();

      count++;
      start = i + 1;
    }
  }

  // Phai co dung 10 truong
  if (count != 10) {
    return false;
  }

  // Kiem tra ky tu Slave
  if (values[0].length() != 1 ||
      values[0][0] != RESPONSE[index]) {
    return false;
  }

  float v[9];

  // Kiem tra du lieu co phai so hop le
  for (int i = 1; i < 10; i++) {

    if (values[i].length() == 0) {
      return false;
    }

    char *endPtr = nullptr;

    double number = strtod(
      values[i].c_str(),
      &endPtr
    );

    if (endPtr == values[i].c_str() ||
        *endPtr != '\0' ||
        !isfinite(number)) {
      return false;
    }

    v[i - 1] = (float)number;
  }

  // Kiem tra nguong du lieu theo website

  if (v[0] < -10 || v[0] > 80) return false;
  if (v[1] < 0 || v[1] > 100) return false;
  if (v[2] < 0 || v[2] > 100) return false;
  if (v[3] < 0 || v[3] > 14) return false;
  if (v[4] < 0 || v[4] > 60) return false;
  if (v[5] < 0 || v[5] > 200000) return false;
  if (v[6] < 0 || v[6] > 20) return false;
  if (v[7] < 0 || v[7] > 1023) return false;
  if (v[8] < 0 || v[8] > 1000) return false;

  return true;
}

// =====================================================
// 8. XUAT DU LIEU DUNG DINH DANG WEBSITE
// =====================================================

void outputWebData(byte index, String values[10]) {

  // Dinh dang bat buoc:
  // WEB_DATA,NODE1,A,airTemp,airHumidity,...
  // WEB_DATA,NODE2,B,...
  // WEB_DATA,NODE3,C,...
  // WEB_DATA,NODE4,D,...

  String frame = "WEB_DATA,NODE" + String(index + 1);
  for (int i = 0; i < 10; ++i) {
    frame += ",";
    frame += values[i];
  }
  Serial.println(frame);
  queueReading(index, frame);
}

// =====================================================
// 9. GOI VA NHAN MOT SLAVE
// =====================================================

void pollSlave(byte index) {

  Serial.print("INFO: POLLING NODE ");
  Serial.println(index + 1);

  // Gui lenh
  if (!sendRequest(index)) {

    Serial.print("INFO: NODE ");
    Serial.print(index + 1);
    Serial.println(" TX FAILED");

    return;
  }

  // Nhan du lieu
  String data = receiveData();

  if (data.length() == 0) {

    Serial.print("INFO: NODE ");
    Serial.print(index + 1);
    Serial.println(" TIMEOUT");

    return;
  }

  String values[10];

  if (!parseSensorData(data, index, values)) {

    Serial.print("INFO: NODE ");
    Serial.print(index + 1);
    Serial.println(" INVALID DATA");

    Serial.print("INFO: RAW DATA: ");
    Serial.println(data);

    return;
  }

  // Chi xuat WEB_DATA khi du lieu hop le
  outputWebData(index, values);

  delay(500);
}

// =====================================================
// 10. SETUP
// =====================================================

void setup() {

  // USB Serial cho website
  Serial.setRxBufferSize(1024);
  Serial.begin(USB_BAUD);
  startSpark();

  // LoRa UART2
  LoRa.begin(
    LORA_BAUD,
    SERIAL_8N1,
    LORA_RX_PIN,
    LORA_TX_PIN
  );

  pinMode(LORA_M0, OUTPUT);
  pinMode(LORA_M1, OUTPUT);
  pinMode(LORA_AUX, INPUT);

  // NORMAL MODE
  digitalWrite(LORA_M0, LOW);
  digitalWrite(LORA_M1, LOW);

  delay(1000);

  Serial.println("INFO: ESP32 MASTER STARTED");

  if (waitAUX(AUX_TIMEOUT)) {
    Serial.println("INFO: LORA READY");
  } else {
    Serial.println("INFO: LORA AUX ERROR");
  }
}

// =====================================================
// 11. LOOP
// =====================================================

void loop() {

  // Quet lan luot 4 Slave
  for (byte i = 0; i < 4; i++) {

    pollSlave(i);

    delay(500);
  }

  Serial.println("INFO: CYCLE COMPLETED");

  delay(1000);
}

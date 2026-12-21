
#include <SoftwareSerial.h>

// ==========================================
// 1. CAU HINH PHAN CUNG MASTER
// ==========================================

#define PIN_M0  7
#define PIN_M1  8
#define PIN_AUX 4

// RX Arduino = D10
// TX Arduino = D11
SoftwareSerial LoRa(10, 11);

// ==========================================
// 2. DIA CHI CAC SLAVE
// ==========================================

const byte SLAVE_ADDRESS[4][2] = {
  {0x00, 0x11},  // Slave 1
  {0x00, 0x12},  // Slave 2
  {0x00, 0x13},  // Slave 3
  {0x00, 0x14}   // Slave 4
};

const char REQUEST[4] = {
  'a', 'b', 'c', 'd'
};

const char RESPONSE[4] = {
  'A', 'B', 'C', 'D'
};

const byte CHANNEL = 0x17;

const unsigned long RESPONSE_TIMEOUT = 5000;

// ==========================================
// 3. DOI AUX SAN SANG
// ==========================================

bool waitAUX(unsigned long timeout = 5000) {

  unsigned long start = millis();

  while (digitalRead(PIN_AUX) == LOW) {

    if (millis() - start >= timeout) {
      return false;
    }
  }

  return true;
}

// ==========================================
// 4. GUI LENH DEN SLAVE
// ==========================================

bool sendRequest(byte index) {

  if (!waitAUX()) {
    Serial.println("MASTER AUX TIMEOUT TRUOC KHI GUI");
    return false;
  }

  // Xoa du lieu cu
  while (LoRa.available()) {
    LoRa.read();
  }

  // Header Fixed Transmission
  byte header[] = {
    SLAVE_ADDRESS[index][0],
    SLAVE_ADDRESS[index][1],
    CHANNEL
  };

  // Gui header
  LoRa.write(header, 3);

  // Gui lenh
  LoRa.write(REQUEST[index]);
  LoRa.write('\n');

  LoRa.flush();

  // Cho module hoan tat xu ly truyen
  if (!waitAUX()) {
    Serial.println("MASTER AUX TIMEOUT SAU KHI GUI");
    return false;
  }

  return true;
}

// ==========================================
// 5. NHAN DU LIEU TU SLAVE
// ==========================================

String receiveData(unsigned long timeout) {

  String data = "";

  unsigned long start = millis();
  unsigned long lastByteTime = 0;

  LoRa.listen();

  while (millis() - start < timeout) {

    while (LoRa.available()) {

      char c = LoRa.read();

      if (c == '\n') {
        data.trim();

        if (data.length() > 0) {
          return data;
        }
      }

      if (c != '\r' && c != '\n') {

        if (data.length() < 120) {
          data += c;
        }
      }

      lastByteTime = millis();
    }

    // Neu nhan duoc du lieu nhung khong co newline
    // thi ket thuc khi im lang 150ms
    if (data.length() > 0 &&
        millis() - lastByteTime >= 150) {
      break;
    }
  }

  data.trim();

  return data;
}

// ==========================================
// 6. IN DU LIEU HEX
// ==========================================

void printHex(String data) {

  Serial.print("HEX: ");

  for (unsigned int i = 0; i < data.length(); i++) {

    byte b = (byte)data[i];

    if (b < 16) {
      Serial.print("0");
    }

    Serial.print(b, HEX);
    Serial.print(" ");
  }

  Serial.println();

  Serial.print("TEXT: ");
  Serial.println(data);

  Serial.print("DO DAI: ");
  Serial.println(data.length());
}

// ==========================================
// 7. PHAN TICH DU LIEU CAM BIEN
// ==========================================

bool parseSensorData(String data, byte index) {

  String values[10];

  int count = 0;
  int start = 0;

  // Tach du lieu theo dau phay
  for (unsigned int i = 0; i <= data.length(); i++) {

    if (i == data.length() || data[i] == ',') {

      if (count >= 10) {
        return false;
      }

      values[count] = data.substring(start, i);

      count++;
      start = i + 1;
    }
  }

  // 1 ky tu phan hoi + 9 gia tri
  if (count != 10) {
    return false;
  }

  // Kiem tra ky tu Slave
  if (values[0].length() != 1 ||
      values[0][0] != RESPONSE[index]) {
    return false;
  }

  // ========================================
  // HIEN THI DU LIEU
  // ========================================

  Serial.println();
  Serial.println("========== DU LIEU CAM BIEN ==========");

  Serial.print("SLAVE: ");
  Serial.println(index + 1);

  Serial.print("Nhiet do khong khi: ");
  Serial.print(values[1]);
  Serial.println(" C");

  Serial.print("Do am khong khi: ");
  Serial.print(values[2]);
  Serial.println(" %");

  Serial.print("Do am dat: ");
  Serial.print(values[3]);
  Serial.println(" %");

  Serial.print("pH nuoc: ");
  Serial.println(values[4]);

  Serial.print("Nhiet do nuoc: ");
  Serial.print(values[5]);
  Serial.println(" C");

  Serial.print("Anh sang: ");
  Serial.print(values[6]);
  Serial.println(" lux");

  Serial.print("Chi so UV: ");
  Serial.println(values[7]);

  Serial.print("Khi gas (ADC): ");
  Serial.println(values[8]);

  Serial.print("PM2.5: ");
  Serial.print(values[9]);
  Serial.println(" ug/m3");

  Serial.println("======================================");

  // Du lieu gui tiep cho Gateway
  Serial.print("WEB_DATA,NODE");
  Serial.print(index + 1);
  Serial.print(",");
  Serial.println(data);

  return true;
}

// ==========================================
// 8. GOI VA NHAN DU LIEU MOT SLAVE
// ==========================================

void pollSlave(byte index) {

  Serial.println();
  Serial.println("======================================");

  Serial.print("DANG GOI SLAVE ");
  Serial.println(index + 1);

  Serial.print("MASTER AUX = ");
  Serial.println(digitalRead(PIN_AUX));

  // Gui lenh
  if (!sendRequest(index)) {
    Serial.println("KHONG GUI DUOC LENH");
    Serial.println("======================================");
    return;
  }

  Serial.print("DA GUI LENH: ");
  Serial.println(REQUEST[index]);

  Serial.println("DANG DOI DU LIEU TU SLAVE...");

  // Nhan phan hoi
  String data = receiveData(RESPONSE_TIMEOUT);

  if (data.length() > 0) {

    Serial.println("DU LIEU NHAN DUOC:");

    printHex(data);

    if (parseSensorData(data, index)) {
      Serial.println("NHAN DU LIEU THANH CONG");
    } else {
      Serial.println("DU LIEU KHONG DUNG DINH DANG");
    }

  } else {

    Serial.print("SLAVE ");
    Serial.print(index + 1);
    Serial.println(" KHONG PHAN HOI");
  }

  Serial.println("======================================");
}

// ==========================================
// 9. SETUP
// ==========================================

void setup() {

  Serial.begin(9600);
  LoRa.begin(9600);

  pinMode(PIN_M0, OUTPUT);
  pinMode(PIN_M1, OUTPUT);
  pinMode(PIN_AUX, INPUT);

  // NORMAL MODE
  digitalWrite(PIN_M0, LOW);
  digitalWrite(PIN_M1, LOW);

  delay(1000);

  Serial.println();
  Serial.println("======================================");
  Serial.println("          MASTER LORA SYSTEM");
  Serial.println("          1 MASTER - 4 SLAVES");
  Serial.println("          8 CAM BIEN / SLAVE");
  Serial.println("======================================");

  Serial.print("MASTER AUX = ");
  Serial.println(digitalRead(PIN_AUX));

  if (waitAUX()) {
    Serial.println("MASTER LORA SAN SANG");
  } else {
    Serial.println("CANH BAO: MASTER AUX TIMEOUT");
  }

  Serial.println("MASTER READY");
}

// ==========================================
// 10. LOOP
// ==========================================

void loop() {

  for (byte i = 0; i < 4; i++) {

    pollSlave(i);

    delay(500);
  }

  Serial.println();
  Serial.println("DA QUET XONG 4 SLAVE");

  delay(1000);
}

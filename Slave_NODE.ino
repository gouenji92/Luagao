
#include <SoftwareSerial.h>

// ======================================
// 1. CAU HINH SLAVE
// ======================================

#define NODE_ID 1  // Doi thanh 2, 3, 4 cho cac Slave khac

#define PIN_M0  7
#define PIN_M1  8
#define PIN_AUX 4

// RX Arduino = D10
// TX Arduino = D11
SoftwareSerial LoRa(10, 11);

char requestChar;
char responseChar;

// Dia chi Master
const byte MASTER_ADDH = 0x00;
const byte MASTER_ADDL = 0x01;
const byte CHANNEL = 0x17;

// ======================================
// 2. DOI LORA SAN SANG
// ======================================

bool waitAUX(unsigned long timeout = 5000) {
  unsigned long start = millis();

  while (digitalRead(PIN_AUX) == LOW) {
    if (millis() - start >= timeout) {
      return false;
    }
  }

  return true;
}

// ======================================
// 3. TAO DU LIEU GIA LAP 8 CAM BIEN
// ======================================

void createSensorData(
  float &airTemp,
  float &airHumidity,
  int &soil,
  float &ph,
  float &waterTemp,
  long &lux,
  float &uv,
  int &gas,
  float &pm25
) {
  // 1. DHT22 - Nhiet do khong khi
  airTemp = random(200, 401) / 10.0;

  // 2. DHT22 - Do am khong khi
  airHumidity = random(300, 901) / 10.0;

  // 3. Do am dat
  soil = random(0, 101);

  // 4. pH nuoc
  ph = random(400, 1001) / 100.0;

  // 5. Nhiet do nuoc
  waterTemp = random(150, 351) / 10.0;

  // 6. Anh sang
  lux = random(0L, 100001L);

  // 7. Chi so UV
  uv = random(0, 121) / 10.0;

  // 8. Khi gas - gia tri ADC mo phong
  gas = random(0, 1024);

  // 9. PM2.5
  pm25 = random(0, 501) / 10.0;
}

// ======================================
// 4. GUI DU LIEU VE MASTER
// ======================================

void sendSensorData() {

  float airTemp;
  float airHumidity;
  int soil;
  float ph;
  float waterTemp;
  long lux;
  float uv;
  int gas;
  float pm25;

  createSensorData(
    airTemp,
    airHumidity,
    soil,
    ph,
    waterTemp,
    lux,
    uv,
    gas,
    pm25
  );

  // Tao chuoi du lieu
  String data = "";

  data += responseChar;
  data += ",";
  data += String(airTemp, 1);
  data += ",";
  data += String(airHumidity, 1);
  data += ",";
  data += String(soil);
  data += ",";
  data += String(ph, 2);
  data += ",";
  data += String(waterTemp, 1);
  data += ",";
  data += String(lux);
  data += ",";
  data += String(uv, 1);
  data += ",";
  data += String(gas);
  data += ",";
  data += String(pm25, 1);

  // Cho module san sang
  if (!waitAUX()) {
    Serial.println("LOI: SLAVE AUX TIMEOUT TRUOC KHI GUI");
    return;
  }

  // Fixed Transmission den Master 0001
  byte header[] = {
    MASTER_ADDH,
    MASTER_ADDL,
    CHANNEL
  };

  Serial.println("BAT DAU GUI LORA");

  // Gui header dia chi Master
  LoRa.write(header, 3);

  // Gui noi dung du lieu
  LoRa.print(data);
  LoRa.write('\n');

  // Cho UART gui het du lieu
  LoRa.flush();

  Serial.println("DA GUI XONG QUA UART");

  // Cho module hoan tat xu ly truyen
  if (!waitAUX()) {
    Serial.println("LOI: SLAVE AUX TIMEOUT SAU KHI GUI");
  } else {
    Serial.println("SLAVE LORA HOAN TAT GUI");
  }

  Serial.print("NODE ");
  Serial.print(NODE_ID);
  Serial.print(" GUI: ");
  Serial.println(data);
}

// ======================================
// 5. SETUP
// ======================================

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

  // Tao cap ky tu rieng cho tung Slave
  requestChar = 'a' + NODE_ID - 1;
  responseChar = 'A' + NODE_ID - 1;

  randomSeed(analogRead(A0) + micros());

  Serial.println("==============================");
  Serial.print("SLAVE NODE: ");
  Serial.println(NODE_ID);

  Serial.print("DIA CHI SLAVE: 00");
  Serial.println(0x10 + NODE_ID, HEX);

  Serial.print("CHO LENH: ");
  Serial.println(requestChar);

  Serial.print("PHAN HOI: ");
  Serial.println(responseChar);

  Serial.print("AUX: ");
  Serial.println(digitalRead(PIN_AUX));

  if (waitAUX()) {
    Serial.println("LORA SAN SANG");
  } else {
    Serial.println("CANH BAO: LORA AUX TIMEOUT");
  }

  Serial.println("DA SAN SANG");
  Serial.println("==============================");
}

// ======================================
// 6. LOOP
// ======================================

void loop() {

  while (LoRa.available()) {

    char received = LoRa.read();

    if (received == requestChar) {

      Serial.println();
      Serial.print("NHAN LENH MASTER: ");
      Serial.println(received);

      sendSensorData();
    }
  }
}

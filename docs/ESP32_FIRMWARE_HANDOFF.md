# Đặc tả Bàn giao Firmware ESP32 — Hệ thống AIoT Lúa ST25 Đồng Tiến (`Luagao`)

Tài liệu kỹ thuật bàn giao cho bộ phận lập trình nhúng **ESP32** nhằm đồng bộ 100% luồng truyền/nhận dữ liệu LoRa và giao diện giám sát vận hành trực tuyến của dự án **"Ứng dụng cảm biến, dữ liệu ảnh và trí tuệ nhân tạo trong sản xuất lúa ST25 gắn với mô hình truy xuất, tiêu thụ 'Hạt gạo tôi trồng' tại xã Đồng Tiến, tỉnh Hà Tĩnh"**.

- **Web Monitor kiểm thử trực tiếp (HTTPS / hỗ trợ Web Serial):** https://luast25-vlu.web.app
- **Bộ mã chuẩn phía Web (Source of Truth):** `src/lib/lora-protocol.ts`, `src/components/LoraGatewayDock.tsx`, `tests/lora-protocol.test.mjs`
- **Mã nguồn ESP32 khởi tạo kèm theo:**
  - Master Gateway: `firmware/esp32_master_lora/esp32_master_lora.ino`
  - Slave Node (1..4): `firmware/esp32_slave_node/esp32_slave_node.ino`

---

## Nạp một file bằng Arduino IDE

Kỹ thuật viên nhận **GW01_Master.ino**. Mở file bằng Arduino IDE và đồng ý tạo thư mục cùng tên nếu IDE hỏi. Chọn **esp32 by Espressif Systems 3.3.12**, **ESP32 Dev Module**, flash **4 MB**, chế độ DIO, 40 MHz và phân vùng Huge APP (3 MB). Chọn đúng cổng USB của Master rồi nhấn **Upload**. Để Erase All Flash Before Sketch Upload ở Disabled khi cần giữ NVS.

LoRa bắt đầu quét sau khi khởi động. Mở Serial Monitor ở 9600 baud, chọn Newline. Trên bo mới, chọn số thứ tự mạng Wi-Fi 2,4 GHz hoặc gửi 0 và nhập tên mạng. Nhập mật khẩu Wi-Fi (8–63 byte) rồi nhấn Send. GW01:SAVED xác nhận bo đã lưu mạng. Nếu lỡ danh sách, nhấn EN. Gửi WIFI để đổi mạng về sau.

Master tự tạo tài khoản thiết bị và in `GW01 UID`. Gửi lệnh `UID` để xem lại. Kỹ thuật viên chuyển UID cho quản trị đối chiếu trong Firebase Authentication. Tại Firestore, quản trị đặt `loraGateways/GW01.deviceUid` bằng UID đã xác minh và `enabled` bằng true. GW01 chỉ chấp nhận một UID, nên đổi UID sẽ thay quyền của Master trước. Giữ NVS để đăng nhập lại cùng tài khoản. Khi bo báo 403, kiểm tra quyền. Sau khi duyệt, bo tự gửi lại gói đang chờ. Kiểm tra `HTTP 200 SAVED` và đối chiếu trên web.

## Nạp Master GW01 bằng một file trên Windows

Dùng **[Nap-GW01.ps1](../firmware/Nap-GW01.ps1)** cho ESP32 classic DevKit/WROOM-32, flash **4 MB** và E32-433T30D đã đặt thông số mục 1. Script chứa cả firmware, dùng esptool 5.x trong bộ ESP32 của Arduino IDE. Bản này dựa trên sketch `code_Master_ESP_doc_du_lieu_va_truyen_web.ino`. Xác nhận chip trước khi ghi. Việc nạp ảnh gộp có thể ghi đè chương trình và cấu hình đang có trên Master.

1. Cắm cáp USB dữ liệu vào **Master**, đóng Serial Monitor và ngắt Web Serial. Máy nạp cần Internet để lấy cấu hình ứng dụng Firebase.
2. Trong thư mục chứa file, chạy `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Nap-GW01.ps1`. Chọn cổng COM. Nhập SSID Wi-Fi 2,4 GHz và mật khẩu 8–63 byte. Tại máy quản trị, chạy file ở vị trí gốc của dự án để đọc tài khoản đã mã hoá. Khi chỉ chuyển script cho kỹ thuật viên, họ nhập mật khẩu riêng của Master qua lời nhắc. Gõ `NAP` để ghi.
3. Khi thấy `GW01:SAVED` trên Serial hoặc thông báo lưu cấu hình thành công, bo tự khởi động lại. Đổi Wi-Fi bằng cách chạy lại với `-ConfigureOnly` trên Master đã nạp GW01. Mật khẩu được lưu trong NVS trên bo, flash mặc định chưa mã hóa. Không chia sẻ bản sao flash của bo đã cấu hình.
4. Kiểm tra ở 9600 baud. `CLOCK READY` báo đã có giờ UTC, `WEB_DATA` báo nhận LoRa, `GW01 NODE… HTTP 200 SAVED` xác nhận Firestore đã nhận. Đăng nhập bảng Wi-Fi từ mạng khác để đối chiếu.

Ảnh nhị phân riêng **[GW01-ESP32-4MB.bin](../firmware/GW01-ESP32-4MB.bin)** dành cho trình nạp thủ công tại offset `0x0`. Sau đó dùng script với `-ConfigureOnly` để thiết lập tài khoản và mạng.

## Cấu hình nhanh để thử nhận một gói từ xa

Mục tiêu nghiệm thu là nhận một gói của NODE1 trên máy chủ khi điện thoại hoặc máy tính xem web dùng một mạng Internet khác. Đặt Master trong vùng phủ LoRa của NODE1. Chỉ Master cần Wi-Fi có Internet; có thể dùng điểm phát 4G tại ruộng.

| Nơi cài đặt | Giá trị đội firmware cần dùng |
|---|---|
| Module E32 tại Master | Địa chỉ riêng `0x0001`, kênh `0x17`, truyền theo địa chỉ **Fixed transmission**, UART `9600 8N1` |
| Module E32 tại NODE1 | Địa chỉ riêng `0x0011`, cùng kênh và chế độ truyền với Master; đặt `#define NODE_ID 1` trong sketch Slave |
| Hai đầu radio | Cấu hình và đọc lại tham số trên từng module E32 trước khi chạy sketch. Hai module phải tương thích dải tần và cùng tốc độ truyền vô tuyến (air data rate). Sketch chỉ đặt tốc độ UART; giá trị air data rate và tần số MHz ứng với kênh phụ thuộc model E32 lắp thực tế. Khi chạy, hai chân M0 và M1 đều LOW |
| ESP32 ở cả hai đầu | E32 TX → GPIO16 (RX2), E32 RX ← GPIO17 (TX2), M0 → GPIO25, M1 → GPIO26, AUX → GPIO27; dùng chung GND. Địa chỉ và lệnh cho NODE2–4 ở mục 1.2 |
| Master ra Internet | Wi-Fi có Internet, đồng bộ giờ UTC, kiểm tra TLS cổng 443 cho identitytoolkit.googleapis.com, securetoken.googleapis.com và firestore.googleapis.com |
| Quản trị cấp riêng cho Master | Mã gateway, Web API key của dự án, email và mật khẩu Firebase Authentication của thiết bị. Giữ thông tin đăng nhập trong bộ nhớ bảo mật của Master |

**Thử theo thứ tự sau.**

1. **Xác nhận sóng LoRa.** Với NODE1, Master gửi ba byte đích `00 11 17` (hex), tiếp theo là ký tự ASCII `a` và LF. Slave trả về ba byte đích `00 01 17`, tiếp theo là chuỗi ASCII `A,<9 số theo mục 2.3>` và LF. Khi nhận đúng, Master in một dòng bắt đầu bằng `WEB_DATA,NODE1,A,` qua Serial 9600. Đây là điểm kiểm tra chặng radio.
2. **Gửi bản tin từ Master.** Sau khi kiểm tra các giá trị trong `parseSensorData()`, Master xuất USB và chọn tối đa một gói mỗi phút mỗi nút đưa vào hàng đợi gửi Wi-Fi. Xem mục 4.3.
3. **Xác nhận từ xa.** Kiểm tra phản hồi của lệnh commit ở mục 4.3. Từ mạng khác mở **Nhật ký LoRa qua Wi-Fi** của GW01 trên Monitor và đối chiếu mã Master, NODE, giờ nhận và nội dung. Có thể thử một nút trước khi phân ô. Các gói này chỉ là nhật ký truyền nhận, chưa dùng để cập nhật số liệu thí nghiệm.

## 1. Kiến trúc truyền dữ liệu & Cấu hình mạng LoRa

```text
[4 Slave ESP32 + 8 cảm biến] --(LoRa E32 Fixed TX, CH 0x17, 9600 bps)--> [1 Master ESP32]
                                                                               |
     +--(GĐ1 hiện tại: USB Serial 9600 bps / WEB_DATA)------------------------>+--> Web Monitor (Web Serial)
     +--(Wi-Fi/4G HTTPS POST do đội thiết bị tích hợp)-------------------->+--> Firestore REST (Spark)
```

### 1.1. Thông số module LoRa (UART E32 / Fixed Transmission)
- **Kênh (Channel):** `0x17` (cố định cho cả Master và 4 Slave)
- **Tốc độ UART LoRa:** `9600 bps` (`8N1`)
- **Chế độ hoạt động:** `Normal Mode` (`M0 = LOW`, `M1 = LOW`)
- **Đồng bộ chân `AUX`:** Bắt buộc chờ `AUX == HIGH` (`timeout = 5000 ms`) trước khi ghi UART và sau khi `LoRa.flush()`
- **Header Fixed Transmission (3 byte đầu gói):** `[ADDH, ADDL, 0x17]`
- **Tham số chu kỳ quét tại Master:**
  - `RESPONSE_TIMEOUT = 5000 ms` (mỗi Slave)
  - `INTER_SLAVE_DELAY = 500 ms` (nghỉ giữa 2 Slave liên tiếp)
  - `CYCLE_DELAY = 1000 ms` (nghỉ sau khi quét đủ 4 Slave)
  - Kết thúc nhận chuỗi khi gặp `\n` hoặc im lặng `150 ms` sau byte cuối (độ dài tối đa `120` ký tự)

### 1.2. Bản đồ địa chỉ & Ánh xạ phân khu 5,0 ha xã Đồng Tiến

| Thiết bị | `NODE_ID` | Địa chỉ LoRa (`ADDH, ADDL`) | Lệnh hỏi (Master → Slave) | Ký tự phản hồi (Slave → Master) | Phân khu trên Web Monitor |
| --- | :-: | :-: | :-: | :-: | --- |
| `MASTER` | — | `0x00, 0x01` (`0x0001`) | — | — | Gateway trung tâm |
| `NODE1` | `1` | `0x00, 0x11` (`0x0011`) | `'a'` | `'A'` | **Khu A** · 32 ô (`A01..A32`, `1,0 ha`) |
| `NODE2` | `2` | `0x00, 0x12` (`0x0012`) | `'b'` | `'B'` | **Khu Thí nghiệm** · 12 ô RCBD `CT1..CT4` (`0,5 ha`) |
| `NODE3` | `3` | `0x00, 0x13` (`0x0013`) | `'c'` | `'C'` | **Khu B** · 10 thửa (`B01..B10`, `2,9 ha`) |
| `NODE4` | `4` | `0x00, 0x14` (`0x0014`) | `'d'` | `'D'` | **Khu C** · Đối chứng (`C01`, `0,5 ha`) |

---

## 2. Hợp đồng định dạng gói tin (Contract bắt buộc)

### 2.1. Gói Slave → Master (10 trường, phân tách bằng dấu phẩy `,`, kết thúc `\n`)
```text
{A|B|C|D},{airTemp},{airHumidity},{soil},{ph},{waterTemp},{lux},{uv},{gas},{pm25}\n
```
Ví dụ (`NODE1`):
```text
A,31.5,68.0,55,6.45,27.0,75000,8.2,320,24.5
```

### 2.2. Gói Master → Web qua USB Serial (`9600 bps`, 12 trường, kết thúc `\n`)
```text
WEB_DATA,NODE{1..4},{A|B|C|D},{airTemp},{airHumidity},{soil},{ph},{waterTemp},{lux},{uv},{gas},{pm25}\n
```
Ví dụ chuẩn:
```text
WEB_DATA,NODE1,A,31.5,68.0,55,6.45,27.0,75000,8.2,320,24.5
WEB_DATA,NODE2,B,28.8,80.9,72,5.86,24.0,55334,5.7,137,15.9
```

> **Cách Web Serial đọc dữ liệu (`src/components/LoraGatewayDock.tsx`):**
> - Trình duyệt mở cổng USB ở **`9600 bps`**, tách từng dòng theo `\r?\n`.
> - Web **tự bỏ qua các dòng log chẩn đoán** và chỉ nạp những dòng bắt đầu bằng `WEB_DATA,` hoặc `A,` / `B,` / `C,` / `D,`.
> - **Lưu ý:** Không in bất kỳ dòng log debug nào bắt đầu bằng `WEB_DATA,` hoặc `A,`..`D,`.

### 2.3. Bảng 9 trường cảm biến & Ngưỡng kiểm tra cứng trên Web (`parseLoraWebDataLine`)

| Thứ tự (trong gói Slave) | Tên trường | Thông số / Cảm biến | Kiểu & số lẻ khuyến nghị | Ngưỡng Web chấp nhận |
| :-: | --- | --- | --- | --- |
| 0 | `responseChar` | Mã nhận diện Slave | `A` \| `B` \| `C` \| `D` | Bắt buộc khớp cặp `NODE1↔A`, `NODE2↔B`, `NODE3↔C`, `NODE4↔D` |
| 1 | `airTemp` | Nhiệt độ không khí (DHT22) | `float` (1 số lẻ) | `-10 .. 80` (°C) |
| 2 | `airHumidity` | Độ ẩm không khí (DHT22) | `float` (1 số lẻ) | `0 .. 100` (%) |
| 3 | `soil` | Độ ẩm đất | `int` | `0 .. 100` (%) |
| 4 | `ph` | pH nước | `float` (2 số lẻ) | `0 .. 14` (pH) |
| 5 | `waterTemp` | Nhiệt độ nước | `float` (1 số lẻ) | `0 .. 60` (°C) |
| 6 | `lux` | Cường độ ánh sáng | `long / int` | `0 .. 200000` (lux) |
| 7 | `uv` | Chỉ số UV | `float` (1 số lẻ) | `0 .. 20` |
| 8 | `gas` | Khí gas (giá trị ADC) | `int` | **`0 .. 1023`** (quy đổi 10-bit) |
| 9 | `pm25` | Bụi mịn PM2.5 | `float` (1 số lẻ) | `0 .. 1000` (µg/m³) |

**Các gói sẽ bị Web từ chối ngay lập tức:**
- Không đủ đúng 12 trường (`WEB_DATA`) hoặc 10 trường (gói Slave thô).
- Lệch cặp `NODE` và ký tự phản hồi (ví dụ `WEB_DATA,NODE1,B,...`).
- Có giá trị `NaN`, `nan`, `inf`, chuỗi rỗng hoặc vượt ngoài ngưỡng bảng trên (đặc biệt `gas > 1023` nếu đọc trực tiếp ADC 12-bit của ESP32 mà không quy đổi).

---

## 3. Lưu ý kỹ thuật bắt buộc khi chuyển từ Arduino sang ESP32

### 3.1. Chuyển sang `HardwareSerial` (`Serial2`) & Gợi ý sơ đồ chân an toàn
Không dùng `SoftwareSerial` trên ESP32. Sử dụng `HardwareSerial LoRa(2)` theo bảng chân khuyến nghị (tránh toàn bộ chân boot-strap `GPIO0, 2, 12, 15` và flash `GPIO6..11`):

| Tín hiệu | Chân ESP32 gợi ý | Ghi chú đấu nối |
| --- | --- | --- |
| `LoRa TX` → `ESP32 RX2` | `GPIO16` | UART2 RX (`9600 bps`) |
| `LoRa RX` ← `ESP32 TX2` | `GPIO17` | UART2 TX (`9600 bps`) |
| `LoRa M0` | `GPIO25` | `OUTPUT`, kéo `LOW` cho Normal Mode |
| `LoRa M1` | `GPIO26` | `OUTPUT`, kéo `LOW` cho Normal Mode |
| `LoRa AUX` | `GPIO27` | `INPUT` (có thể dùng `INPUT_PULLUP` tùy board E32) |
| Cảm biến Analog (`soil`, `ph`, `uv`, `gas`) | **Chỉ dùng ADC1:** `GPIO32, 33, 34, 35, 36 (VP), 39 (VN)` | **Cấm dùng ADC2** (`GPIO0, 2, 4, 12..15, 25..27`) nếu ESP32 bật WiFi |
| Cảm biến I2C (`BH1750` lux) | `SDA = GPIO21`, `SCL = GPIO22` | Mặc định Wire của ESP32 |
| Cảm biến 1-Wire (`DHT22`, `DS18B20`) | `GPIO4`, `GPIO18`, `GPIO19` | Có điện trở kéo lên `4.7k–10kΩ` lên `3.3V` |

### 3.2. Điện áp 3.3V & Quy đổi ADC 12-bit → 10-bit
- **Điện áp logic ESP32 là 3.3V:** Các cảm biến cấp nguồn `5V` (pH analog, MQ gas, độ ẩm đất analog) nếu ngõ ra vượt quá `3.3V` bắt buộc có cầu chia áp hoặc mạch chuyển mức để tránh hỏng chân ADC ESP32.
- **Quy đổi ADC cho trường `gas`:** ESP32 mặc định đọc ADC 12-bit (`0..4095`). Để khớp chuẩn `0..1023` trên Web, dùng hàm có sẵn trong code mẫu:
  ```cpp
  int gas10Bit = constrain(analogRead(PIN_GAS) >> 2, 0, 1023);
  ```
- **Chống treo Watchdog (`WDT`):** Trong các vòng lặp `while (digitalRead(PIN_AUX) == LOW)` hoặc chờ nhận UART, luôn gọi `yield()` (hoặc `delay(1)`) để không kích hoạt Task Watchdog Timer của ESP32.
- **Lọc lỗi đọc cảm biến (`NaN` / `inf`):** Tuyệt đối không đóng gói `NaN` vào chuỗi gửi. Nếu cảm biến đọc lỗi (thường gặp ở DHT22), retry 2–3 lần; nếu vẫn lỗi thì không gửi số rác hoặc giữ giá trị hợp lệ gần nhất kèm log cảnh báo cục bộ.

---

## 4. Ràng buộc nghiệp vụ KHCN ST25 Đồng Tiến & Lộ trình GĐ2

### 4.1. Nguyên tắc bất khả xâm phạm của dự án
1. **Con người quyết định (Human-in-the-Loop):** Firmware ESP32 **chỉ thu thập và truyền dữ liệu**, tuyệt đối **không tự động đóng/mở bơm hoặc van tưới** theo ngưỡng cục bộ.
2. **Không làm mất dữ liệu thí nghiệm:** Dữ liệu 3 vụ phục vụ kiểm định **ANOVA (α = 5%)** giữa `CT1..CT4`. Khi chuyển sang GĐ2 dùng WiFi/4G, Master cần có bộ đệm offline (**LittleFS / thẻ SD**) để lưu tạm khi mất mạng ngoài đồng và tự đồng bộ bù khi có sóng trở lại.

### 4.2. Điểm cần 2 bên thống nhất sớm: Cảm biến mực nước AWD (`-15 cm`)
- Theo đặc tả dự án Đồng Tiến, Khu Thí nghiệm có **12 cảm biến mực nước tự động** theo dõi ngưỡng tưới khô ướt xen kẽ **`-15 cm`**.
- Hai tệp `.ino` hiện tại mới gửi **9 thông số môi trường** và **chưa có trường mực nước `waterLevelCm` (AWD)**.
- **Đề xuất phương án chốt trước khi đóng vỏ thiết bị:**
  - *Phương án A (mở rộng gói hiện tại):* Thêm trường thứ 10 (`awdCm`, đơn vị `cm`, dải `-30.0 .. +20.0`, 1 số lẻ) vào cuối chuỗi `WEB_DATA` → bên Web sẽ cập nhật `parseLoraWebDataLine` hỗ trợ đồng thời cả gói 9 trường cũ và gói 10 trường mới.
  - *Phương án B (node riêng):* Cụm cảm biến mực nước AWD chạy node riêng gắn theo `plot_id` (`CT1-1..CT4-3`) và gửi thẳng lên API GĐ2.

### 4.3. ESP32 Master gửi trực tiếp tới Firestore trên Spark

**Bước 1. Đăng ký và đăng nhập.** Sketch Arduino IDE đọc cấu hình từ `https://luast25-vlu.web.app/__/firebase/init.json` qua TLS và kiểm tra projectId. Sau khi có Wi-Fi, bo tạo thông tin đăng nhập ngẫu nhiên, lưu trong NVS trước khi gọi `accounts:signUp`. Lần sau bo dùng `accounts:signInWithPassword` với cùng danh tính. Token được làm mới bằng đăng nhập lại sau 50 phút. Tài khoản thiết bị chỉ ghi được khi UID đã được duyệt. Người vận hành giữ bí mật nội dung NVS. Dùng môi trường thử cho dữ liệu giả lập.

**Bước 2. Ghi một gói.** Gửi HTTPS POST với hai header dưới đây. Thay `<GATEWAY_ID>` bằng `GW01` cho Master đầu tiên và `<EVENT_ID>` bằng UUID mới cho mỗi gói (1–64 ký tự, bắt đầu bằng chữ hoặc số, cho phép gạch ngang và gạch dưới). Thay thời điểm và bản tin ví dụ bằng dữ liệu thực của gói.

```http
POST https://firestore.googleapis.com/v1/projects/luast25-vlu/databases/(default)/documents:commit
Authorization: Bearer <ID_TOKEN>
Content-Type: application/json
```

```json
{
  "writes": [{
    "update": {
      "name": "projects/luast25-vlu/databases/(default)/documents/loraGateways/<GATEWAY_ID>/loraReceipts/<EVENT_ID>",
      "fields": {
        "nodeId": {"integerValue": "1"},
        "measuredAt": {"timestampValue": "2026-12-14T09:00:00Z"},
        "rawFrame": {"stringValue": "WEB_DATA,NODE1,A,28.4,76.5,72,6.15,25.2,48200,5.4,185,18.2"}
      }
    },
    "updateTransforms": [{"fieldPath": "receivedAt", "setToServerValue": "REQUEST_TIME"}],
    "currentDocument": {"exists": false}
  }]
}
```

Dùng đúng cặp NODE1/A, NODE2/B, NODE3/C, NODE4/D. Gửi đủ chín số, dấu chấm thập phân, tối đa 256 ký tự, bỏ CR/LF. Ghi giờ UTC lúc thu gói, lệch về tương lai tối đa 5 phút. Firestore đóng dấu giờ nhận. Bản thử GW01 lưu tối đa 16 gói trong RAM sau khi đồng bộ giờ. Khi đầy, gói mới chỉ có ở USB. Mất nguồn làm mất các gói đang chờ.

**Bước 3. Xác nhận ghi.** HTTP 200 với `commitTime` và một phần tử `writeResults` xác nhận ghi thành công. Nếu mất phản hồi, giữ nguyên ID và dữ liệu. Khi báo trùng hoặc chưa chắc chắn, gửi GET với cùng Bearer token đến `https://firestore.googleapis.com/v1/<update.name>` (thay bằng nguyên đường dẫn trong trường name). Chỉ xác nhận gói cũ khi mã nút, thời điểm đo và nội dung đều khớp. Nếu khác, giữ gói và báo xung đột. Khi 401, làm mới token. Khi 403, kiểm tra UID, mã gateway, trạng thái enabled và cấu trúc bản tin. Khi 429 hoặc 5xx, giữ hàng đợi và thử lại sau 30 giây.

**Tần suất thử.** Bắt đầu bằng một gói. Nếu thử liên tục bốn nút, mỗi phút gửi một gói mỗi nút tương đương 5.760 lượt ghi/ngày. Hạn mức Spark dùng chung toàn dự án. [Tài liệu REST Firestore](https://firebase.google.com/docs/firestore/use-rest-api) · [Đăng nhập Firebase](https://firebase.google.com/docs/reference/rest/auth) · [Hạn mức](https://firebase.google.com/docs/firestore/quotas)

---

## 5. Hướng dẫn kiểm thử trực tiếp & Checklist nghiệm thu

### 5.1. Cách test ngay ESP32 với Web live
1. Nạp `firmware/esp32_slave_node/esp32_slave_node.ino` cho 4 mạch Slave (đổi `#define NODE_ID` lần lượt `1`, `2`, `3`, `4`, giữ `#define USE_SIMULATED_SENSORS 1` chỉ để test truyền thông cách ly trên bàn, không gửi dữ liệu giả lập vào Firestore hiện trường).
2. Nạp `firmware/esp32_master_lora/esp32_master_lora.ino` cho mạch Master, mở Serial Monitor `9600 bps` xác nhận thấy các dòng `WEB_DATA,NODE1,A,...` đến `NODE4,D,...`, sau đó **đóng Serial Monitor** để nhả cổng COM.
3. Mở **Chrome / Edge** truy cập https://luast25-vlu.web.app → bấm **Kết nối Serial USB Master** ở cột trái → chọn cổng COM của ESP32 Master.
4. Quan sát 4 thẻ `NODE1..NODE4` và bảng dọc **9 thông số LoRa** trong khung 3D cập nhật tự động theo từng chu kỳ.

### 5.2. Checklist nghiệm thu khi kỹ thuật ESP32 bàn giao
- [ ] Cắm USB ESP32 Master vào https://luast25-vlu.web.app nhận đủ 4 node `NODE1..NODE4`, không báo lỗi định dạng gói tin.
- [ ] Rút nguồn ngẫu nhiên 1 Slave → Master ghi nhận timeout sau `5s`, không reset/treo watchdog, 3 Slave còn lại vẫn quét và đẩy lên Web bình thường.
- [ ] Thay `#define USE_SIMULATED_SENSORS 0` bằng dữ liệu đọc từ 8 cảm biến thật; kiểm chứng không phát sinh `NaN`/`inf` và giá trị nằm trong dải bảng Mục 2.3.
- [ ] Bàn giao kèm: sơ đồ pinout ESP32 thực tế, sơ đồ cấp nguồn 3.3V/5V (và chia áp ADC nếu có), tài liệu hiệu chuẩn cảm biến (đặc biệt pH 2 điểm 4.01/6.86 và ngưỡng khô–ướt của cảm biến độ ẩm đất).

# Thiết kế Phần cứng Vali Demo AIoT Lúa ST25 Đồng Tiến (`50 × 40 × 15 cm`)

Tài liệu thiết kế cơ khí, điện – điện tử, sơ đồ đấu nối chân (Pinout), dự toán vật tư (BOM) và kịch bản trình diễn thực tế cho **Vali Demo AIoT Lúa ST25 Đồng Tiến** thuộc nhiệm vụ KHCN cấp tỉnh tại xã Đồng Tiến, tỉnh Hà Tĩnh. Thiết kế khớp 100% với ngoại quan vỏ phẳng `500 × 400 × 150 mm` và bộ firmware ESP32 + LoRa E32 hiện hành của dự án `Luagao`.

- **Hình ảnh tham chiếu ngoại quan:** [vali-vo-phang-50x40x15cm.png](../vali-vo-phang-50x40x15cm.png)
- **Bản vẽ bố trí kỹ thuật 2D (tỷ lệ mm):** [vali-demo-layout.svg](./vali-demo-layout.svg)
- **Nguồn đối chiếu firmware & giao thức:** [ESP32_FIRMWARE_HANDOFF.md](./ESP32_FIRMWARE_HANDOFF.md), [esp32_master_lora.ino](../firmware/esp32_master_lora/esp32_master_lora.ino), [esp32_slave_node.ino](../firmware/esp32_slave_node/esp32_slave_node.ino)

![Bản vẽ bố trí phần cứng Vali Demo AIoT Lúa ST25 Đồng Tiến](./vali-demo-layout.svg)

---

## 1. Thiết kế cơ khí, Khay Mica CNC & Phân vùng Khô / Ẩm

### 1.1. Kích thước vỏ vali & Ngân sách chiều cao (`500 × 400 × 150 mm`)

| Thành phần | Kích thước (mm) | Chi tiết gia công & Bố trí |
| --- | --- | --- |
| **Vỏ vali ngoài** | `500 × 400 × 150` | Vỏ phẳng cứng (ABS/khung nhôm), 2 khóa cài trước, tay xách chịu lực, bản lề thép mở ổn định góc `105°`. |
| **Nắp trên (Lid)** | `500 × 400 × 45` | Lót xốp EVA chống sốc dày `20 mm`; khoét khung nhôm gá **màn hình cảm ứng / Tablet 10.1"–11"** (`≈ 260 × 170 mm`) hiển thị Web Monitor & App Điều hành; khoét **rãnh gập ăng-ten LoRa 433 MHz** sâu `25 mm` ở cạnh trái; luồn cáp HDMI/USB-C + nguồn 5V qua bản lề trong **ống gen bện bảo vệ**. |
| **Đáy vali (Base)** | `500 × 400 × 105` | Chia 3 lớp theo chiều cao: (1) **Khoang đáy `30 mm`** đặt Nguồn 12V-5A mỏng & Pin LiFePO4 12V-6Ah để hạ trọng tâm; (2) **Khoang đi dây ngầm `15 mm`** nâng bằng 8 trụ đồng M3; (3) **Khay Mica CNC `5 mm`** + khoảng không linh kiện mặt trên `≤ 55 mm`. |
| **Khay đáy Mica CNC** | `470 × 370 × 5` | Mica trong suốt Đài Loan cắt laser/CNC, bo góc `R10`, khoan **8 lỗ Ø3.2 mm** bắt lên **8 trụ đồng M3 cao `15 mm`** tại `(8,8)`, `(235,8)`, `(462,8)`, `(8,185)`, `(462,185)`, `(8,362)`, `(235,362)`, `(462,362)` mm; khoét khe luồn dây chữ nhật `25 × 8 mm` gần từng khối mạch. |

### 1.2. Tọa độ bố trí các khối trên Khay Mica (`470 × 370 mm`, gốc `(0,0)` góc trên-trái)

| Khối chức năng | Tọa độ góc `(X, Y)` (mm) | Vùng chiếm `(R × C)` (mm) | Phân vùng | Ghi chú lắp đặt cơ khí |
| --- | :---: | :---: | :---: | --- |
| 1. Cọc ăng-ten SMA LoRa 433 MHz | `(16, 20)` | `34 × 38` | Khô | Góc trên-trái sát rãnh gập nắp; khớp xoay 90°. |
| 2. Cụm nguồn trung tâm (IEC C14, 12V, Buck, Domino) | `(58, 20)` | `140 × 102` | Khô | Ổ IEC C14 bắt vách sau; Buck & Domino gắn mặt trên dễ đo kiểm. |
| 3. **ESP32 Master Gateway (`0x0001`)** + LoRa E32 | `(208, 20)` | `122 × 102` | Khô | Trung tâm hàng trên; cáp USB-C hướng về bản lề lên màn hình. |
| 4. Mô-đun Camera quan sát (ESP32-CAM / USB Cam) | `(342, 20)` | `112 × 82` | Khô | Đế xoay mini 360°; gập phẳng `< 45 mm` khi đóng nắp. |
| 5. **ESP32 Slave NODE1 (`0x0011` · Khu A)** | `(18, 138)` | `108 × 94` | Khô | Gắn cố định trên trụ M2.5 cao 8 mm + bo chia áp ADC1. |
| 6. **ESP32 Slave NODE2 (`0x0012` · Khu TN)** | `(136, 138)` | `108 × 94` | Khô | Gắn cố định; nối GX12 sang vùng mẫu ẩm & AWD. |
| 7. Cổng mở rộng nhanh **NODE3/NODE4 (`0x0013–14`)** | `(254, 138)` | `72 × 94` | Khô | 2 đầu cái `GX12-4P` cấp 5V/GND cho 2 Slave đặt rời ngoài vali. |
| 8. Cụm **Relay 4 kênh** hiển thị trạng thái | `(340, 114)` | `114 × 80` | Khô | Tách hoàn toàn khỏi vùng ẩm; dán tem cảnh báo **Cấm tự chạy**. |
| 9. Cụm 5 cảm biến khô (`DHT22, BH1750, UV, MQ, PM2.5`) | `(18, 248)` | `234 × 102` | Khô | Xếp ngang mặt trước để dễ tác động trực tiếp khi trình diễn. |
| 10. Quạt tản nhiệt `50 × 50 mm` + lưới bảo vệ | `(264, 256)` | `62 × 94` | Khô | Thổi ngang qua khối nguồn & lưu thông khí cho cảm biến PM2.5/MQ. |
| 11. **Vùng Mẫu Ẩm & Mô hình ống AWD** | `(338, 206)` | `116 × 144` | **Ẩm (cách ly)** | Bao quanh bởi **vách Mica cao 25 mm** dán keo acrylic + gioăng silicon đáy. |

### 1.3. Quy cách cách ly Vùng Khô & Vùng Mẫu Ẩm

- **Vùng Khô (`X = 0..330 mm` và `Y = 0..198 mm`):** Toàn bộ khối AC/DC 220V–12V–5V–3.3V, ESP32, LoRa, Camera và cụm Relay đặt hoàn toàn ở vùng khô, kê cao tối thiểu `8 mm` so với mặt khay Mica.
- **Vùng Mẫu Ẩm (`X = 338..454 mm, Y = 206..350 mm`):**
  - Chứa **Chậu đất mẫu mini (`Ø46 mm`)** cắm cảm biến độ ẩm đất, **Cốc nước mẫu (`Ø46 mm`)** có nắp vặn silicon chống tràn xuyên 2 đầu dò `pH` & `DS18B20`, và **Mô hình ống AWD mini** (ống mica trong `Ø35 mm` đánh vạch `0 cm` & vạch đỏ ngưỡng tưới **`-15 cm`**).
  - Toàn bộ vùng ẩm đặt trong **khay hứng Mica liền khối có vách chắn cao `25 mm` + gioăng silicon**, cho phép **nhấc rời hoàn toàn** khi cần vệ sinh hoặc rút khô trước khi đóng nắp di chuyển.
  - Dây tín hiệu từ chậu đất/cốc nước đi qua mép trên vách chắn (tạo vòng nhỏ giọt *drip-loop*) và nối về `NODE2` qua **đầu nối tháo nhanh GX12** nằm ở phía vùng khô.

---

## 2. Sơ đồ khối điện & Quản lý nguồn

### 2.1. Sơ đồ khối phân phối nguồn & tín hiệu

```mermaid
flowchart LR
  AC["220V AC (IEC C14 + Công tắc + Cầu chì 5A)"] --> PSU["Nguồn tổ ong 12V-5A (Tầng đáy)"]
  BAT["Pin LiFePO4 12V-6Ah + BMS 4S (Tầng đáy)"] --> SW["Công tắc chọn nguồn AC/OFF/PIN + Diode SS54"]
  PSU --> SW
  SW --> BUS12["Thanh Domino 12V (Cầu chì nhánh 3A)"]
  BUS12 --> FAN["Quạt tản nhiệt / Đèn thử AWD"]
  BUS12 --> B5["Buck 5V-3A (Cầu chì 2A)"]
  BUS12 --> B33["Buck 3.3V-2A TÁCH RIÊNG + Tụ 470uF/100nF"]
  B5 --> MCU["ESP32 Master + NODE1..2 (Vin 5V)"]
  B5 --> PERIPH["Camera + Relay 4CH + Cảm biến 5V (MQ, pH, PM2.5) + Màn hình"]
  B33 --> LORA["Module LoRa E32-433T20D (Master + Slaves)"]
  B33 --> ANA["Cảm biến 3.3V (DHT22, BH1750, DS18B20, UV, Soil)"]
```

### 2.2. Nguyên tắc cấp nguồn & bảo vệ bắt buộc

1. **Nguồn kép AC / Pin không cần ổ cắm:** Công tắc chọn nguồn 3 vị trí (`AC – OFF – PIN`) kèm **Diode Schottky chống ngược cực (`SS54`, 5A/40V)** trên cả 2 nhánh vào ngăn tuyệt đối dòng sạc ngược từ nguồn 12V sang pin và bảo vệ ngược cực khi thay pin. Với tải tiêu thụ trung bình vali `~1,1–1,4 A @ 12V`, khối **Pin LiFePO4 12V–6Ah** cho phép trình diễn liên tục **4–5 giờ** không cần điện lưới.
2. **Tách riêng đường Buck `3.3V–2A` cho LoRa & Analog:** Tuyệt đối **không cấp nguồn module LoRa E32 từ chân `3V3` trên bo ESP32 DevKit** (dòng LDO yếu gây sụt áp, treo watchdog hoặc rớt gói khi phát RF). Dùng mạch Buck `3.3V–2A` độc lập, hàn tụ hóa `470 µF / 16V` + tụ gốm `100 nF` sát chân `VCC–GND` của từng module E32 và nối **chung GND dạng sao (Star Ground)** tại thanh Domino 8P.
3. **Chọn công suất LoRa phù hợp môi trường demo:** Trong vali dùng **`E32-433T20D` (`20 dBm / 100 mW`)** để giảm xung dòng đỉnh và tránh bão hòa mạch thu ở khoảng cách `< 1 m`; giao thức UART `9600 bps`, Fixed Transmission, kênh `0x17` tương thích 100% với **`E32-433T30D` (`30 dBm / 1 W`)** lắp ngoài đồng 5,0 ha.
4. **Cầu chia áp ADC `5V → 3.3V` cho cảm biến Analog:** Logic ADC ESP32 chịu tối đa **`3.3V`**. Mọi cảm biến cấp nguồn `5V` có ngõ ra analog vượt `3.3V` (`MQ Gas`, mạch `PH-4502C`, cảm biến đất loại 5V) bắt buộc đi qua mạch chia áp trước khi vào chân `ADC1`:
   - Công thức khuyến nghị: **`R1 = 10 kΩ`** (nối từ ngõ ra cảm biến) và **`R2 = 18 kΩ`** (nối xuống GND) → tỷ lệ `V_out = V_in × 18 / (10 + 18) = 0,643 × V_in` (với `V_in = 5,0V` thì `V_out = 3,21V ≤ 3,3V`).
   - Hàn song song với `R2` một tụ lọc nhiễu `100 nF` và diode **Zener `3.3V`** kẹp xung quá áp.
5. **Khóa cứng nguyên tắc Human-in-the-Loop cho cụm Relay:** Firmware ESP32 Master/Slave **không đấu nối logic tự đóng Relay theo cảm biến**. Cụm Relay 4 kênh trên vali có công tắc cắt nguồn cuộn dây riêng và **chỉ dùng để kích thử thủ công theo lệnh đã được cán bộ xã duyệt** trên phần mềm điều hành (nhằm minh họa trực quan trạng thái bơm/van AWD).

---

## 3. Bảng đấu nối chân (Pinout) chuẩn Firmware ESP32

Khớp chính xác 100% hằng số chân trong `firmware/esp32_master_lora/esp32_master_lora.ino`, `firmware/esp32_slave_node/esp32_slave_node.ino` và `docs/ESP32_FIRMWARE_HANDOFF.md`.

### 3.1. Pinout ESP32 Master Gateway (`GW01` · Địa chỉ `0x0001` · Kênh `0x17`)

| Chân ESP32 | Hằng số Firmware | Đấu nối thiết bị | Tham số & Ghi chú |
| :---: | --- | --- | --- |
| `GPIO16` | `LORA_RX_PIN` | `E32 TXD` | `HardwareSerial LoRa(2)` RX2, `9600 8N1` |
| `GPIO17` | `LORA_TX_PIN` | `E32 RXD` | `HardwareSerial LoRa(2)` TX2, `9600 8N1` |
| `GPIO25` | `LORA_M0` | `E32 M0` | `OUTPUT`, kéo `LOW` (Normal Mode) |
| `GPIO26` | `LORA_M1` | `E32 M1` | `OUTPUT`, kéo `LOW` (Normal Mode) |
| `GPIO27` | `LORA_AUX` | `E32 AUX` | `INPUT`, chờ `HIGH` (timeout `5000 ms`) trước/sau TX |
| `USB-C / Micro` | `Serial` | Màn hình / Laptop | `9600 bps`, xuất dòng `WEB_DATA,NODE{1..4},...` |
| `Wi-Fi 2.4 GHz` | `startSpark()` | Internet / 4G | Đồng bộ giờ UTC & gửi Firestore REST `GW01` |
| `VIN / GND` | — | Buck `5V-3A` / Star GND | Không cấp `3V3` từ bo ESP32 cho E32 |

### 3.2. Pinout ESP32 Slave Node (`NODE1..NODE4` · `0x0011..0x0014` · Kênh `0x17`)

| Nhóm | Chân ESP32 | Hằng số Firmware / Chuẩn | Cảm biến / Thiết bị | Xử lý tín hiệu & Bảo vệ |
| --- | :---: | --- | --- | --- |
| **LoRa UART2** | `GPIO16` | `PIN_LORA_RX` | `E32 TXD` | `9600 8N1`, Fixed TX về `0x0001` |
| **LoRa UART2** | `GPIO17` | `PIN_LORA_TX` | `E32 RXD` | Header 3 byte `{0x00, 0x01, 0x17}` |
| **LoRa Ctrl** | `GPIO25 / 26 / 27` | `PIN_M0 / M1 / AUX` | `E32 M0 / M1 / AUX` | `M0=LOW, M1=LOW`, chờ `AUX == HIGH` |
| **ADC1 (Soil)** | `GPIO32` | `PIN_ADC_SOIL` | Độ ẩm đất điện dung | Cấp `3.3V` (hoặc chia áp nếu loại 5V); map `0..100%` |
| **ADC1 (pH)** | `GPIO33` | `PIN_ADC_PH` | Mạch `PH-4502C` (cốc nước) | **Bắt buộc chia áp `10k/18k`**; hiệu chuẩn 2 điểm `4.01 / 6.86` |
| **ADC1 (UV)** | `GPIO34` *(Input-only)* | `PIN_ADC_UV` | Cảm biến `UV GUVA-S12SD` | Ngõ ra `0..1V` an toàn 3.3V; quy đổi chỉ số `0..20` |
| **ADC1 (Gas)** | `GPIO35` *(Input-only)* | `PIN_ADC_GAS` | Cảm biến khí `MQ-135/MQ-2` | **Bắt buộc chia áp `10k/18k`**; dịch bit `raw12 >> 2` → `0..1023` |
| **ADC1 (PM2.5)** | `GPIO36 (VP)` *(Input-only)* | `VO` cảm biến bụi | `PM2.5 GP2Y1010AU0F` | **Chia áp `10k/18k`** (kèm tụ `220 µF` + trở `150 Ω`) |
| **Digital (PM2.5)** | `GPIO18` | `LED_CTRL` | Chân kích LED `GP2Y1010` | *(Nếu nâng cấp `PMS5003`: dùng `GPIO18` làm UART1 RX)* |
| **I2C (Lux)** | `GPIO21 / GPIO22` | `SDA / SCL` | `BH1750` cường độ sáng | Cấp `3.3V`, địa chỉ I2C `0x23`, dải `0..200000 lux` |
| **1-Wire (KK)** | `GPIO4` | Data `DHT22` | Nhiệt độ & Độ ẩm KK | Trở kéo lên **`4.7 kΩ`** lên `3.3V`; lọc `NaN` trước khi gửi |
| **1-Wire (Nước)** | `GPIO19` | Data `DS18B20` | Nhiệt độ nước (cốc mẫu) | Trở kéo lên **`4.7 kΩ`** lên `3.3V`; đầu dò inox chống nước |

> **Chân cấm sử dụng trên ESP32:** Tuyệt đối tránh chân boot-strap (`GPIO0, GPIO2, GPIO12, GPIO15`), chân bộ nhớ flash nội (`GPIO6..GPIO11`) và **cấm đọc Analog trên `ADC2`** (`GPIO0, 2, 4, 12..15, 25..27`) để không xung đột khi bật Wi-Fi.

### 3.3. Bản đồ địa chỉ 4 Slave & Cấu hình gắn trên Vali

| Node | `NODE_ID` | Địa chỉ LoRa | Lệnh hỏi → Đáp | Phân khu Đồng Tiến | Bố trí trên Vali Demo |
| --- | :-: | :-: | :-: | --- | --- |
| `NODE1` | `1` | `0x0011` | `'a'` → `'A'` | Khu A (`32 ô`, 1,0 ha) | **Gắn cố định trên khay Mica**, nối cụm 5 cảm biến khô |
| `NODE2` | `2` | `0x0012` | `'b'` → `'B'` | Khu TN (`CT1..CT4`, 0,5 ha) | **Gắn cố định trên khay Mica**, nối vùng mẫu ẩm & AWD |
| `NODE3` | `3` | `0x0013` | `'c'` → `'C'` | Khu B (`10 thửa`, 2,9 ha) | **Node mở rộng ngoài vali**, cắm nhanh cổng `GX12-N3` (hoặc chạy pin riêng cách 5–20 m) |
| `NODE4` | `4` | `0x0014` | `'d'` → `'D'` | Khu C (Đối chứng, 0,5 ha) | **Node mở rộng ngoài vali**, cắm nhanh cổng `GX12-N4` để trình diễn quét đủ 4 Slave |

### 3.4. Chuẩn đầu nối tháo lắp nhanh GX12 / JST & Quy ước màu dây

| Đầu nối | Loại chân | Chân 1 | Chân 2 | Chân 3 | Chân 4 |
| --- | --- | --- | --- | --- | --- |
| `GX12-SOIL` | GX12-4P | `3.3V` (Xanh ngọc) | `GND` (Đen) | `SOIL_AO → GPIO32` (Tím) | Dự phòng / Shield |
| `GX12-WATER` | GX12-4P | `5V` cho pH (Cam) | `GND` (Đen) | `PH_AO → Chia áp → GPIO33` (Tím) | `DS18B20 → GPIO19` (Vàng) |
| `GX12-N3 / N4` | GX12-4P | `5V` cấp ngoài (Cam) | `GND` (Đen) | `3.3V` LoRa (Xanh ngọc) | Dự phòng |
| `JST-I2C / 1W` | JST-XH 3P/4P | `VCC` (Cam/Xanh ngọc) | `GND` (Đen) | `DATA / SDA` (Tím) | `SCL / LED` (Xanh dương) |

---

## 4. Danh mục vật tư (BOM) chi tiết & Dự toán chi phí (VNĐ)

Đơn giá tham khảo thị trường linh kiện điện tử & gia công CNC Việt Nam (chưa bao gồm VAT và nhân công lập trình/lắp ráp):

| STT | Tên linh kiện / Hạng mục | Mã / Thông số kỹ thuật | SL | Vị trí trên vali | Đơn giá (VNĐ) | Thành tiền (VNĐ) |
| :-: | --- | --- | :-: | --- | --: | --: |
| **A** | **Vỏ vali & Gia công cơ khí** | | | | | **1.700.000** |
| 1 | Vỏ vali phẳng chống sốc | ABS/nhôm `500 × 400 × 150 mm` (nắp 45 / đáy 105) | 1 | Thân vỏ ngoài | 850.000 | 850.000 |
| 2 | Khay đáy Mica CNC + Vách chống tràn | Mica Đài Loan trong suốt `470 × 370 × 5 mm` + vách `25 mm` | 1 bộ | Khay đáy chính | 450.000 | 450.000 |
| 3 | Trụ đồng M3 + ốc vít inox | 8 trụ M3 cao `15 mm`, 24 trụ M2.5/M3 gá bo, đệm cao su | 1 bộ | Đỡ khay & mạch | 120.000 | 120.000 |
| 4 | Xốp EVA nắp + phụ kiện vùng ẩm | EVA `20 mm` cắt CNC, gioăng silicon, chậu đất, cốc kín, ống AWD Ø35 | 1 bộ | Nắp trên & vùng ẩm | 280.000 | 280.000 |
| **B** | **Hiển thị & Camera quan sát** | | | | | **2.350.000** |
| 5 | Màn hình cảm ứng 10.1"–11" *(hoặc tận dụng Tablet)* | IPS 10.1" cảm ứng điện dung HDMI/USB-C + khung gá 4 góc | 1 | Nắp trên | 1.850.000 | 1.850.000 |
| 6 | Mô-đun Camera quan sát góc rộng | `ESP32-CAM OV2640` 120° / `USB Cam 1080p` + giá xoay mini | 1 | Góc trên-phải đáy | 320.000 | 320.000 |
| 7 | Cáp HDMI/USB-C mềm + ống gen bảo vệ | Dây mềm chống gập `1,2 m` + ống gen bện đi qua bản lề | 1 bộ | Rãnh bản lề | 180.000 | 180.000 |
| **C** | **Nguồn & Mạch bảo vệ điện** | | | | | **1.300.000** |
| 8 | Ổ cắm nguồn 220V AC `IEC C14` | Tích hợp công tắc đèn + hộp cầu chì `5A` (kèm chì dự phòng) | 1 | Vách sau-trái | 45.000 | 45.000 |
| 9 | Nguồn tổ ong / Adapter `12V – 5A` | Công suất 60W, vỏ mỏng `≤ 30 mm`, chống ngắn mạch | 1 | Khoang tầng đáy | 220.000 | 220.000 |
| 10 | Khối Pin dự phòng `LiFePO4 12V – 6Ah` | Cell 32700 4S + BMS bảo vệ + bộ sạc rời `14.6V-2A` | 1 bộ | Khoang tầng đáy | 780.000 | 780.000 |
| 11 | Mạch Buck `5V-3A` & Buck `3.3V-2A` tách riêng | MP1584 / LM2596 dòng thực, cấp riêng LoRa & Analog | 2 | Cụm nguồn trên khay | 65.000 | 130.000 |
| 12 | Domino 8P + Công tắc AC/Pin + Bảo vệ | Domino có nắp mica, công tắc 3 nấc, Diode `SS54`, cầu chì DC | 1 bộ | Cụm nguồn trên khay | 125.000 | 125.000 |
| **D** | **Mạch ESP32 & Truyền thông LoRa** | | | | | **1.630.000** |
| 13 | Bo mạch `ESP32 DevKit V1` | WROOM-32, Flash 4 MB, 30/38 chân (1 Master + 2 Slave cố định) | 3 | Mặt trên khay Mica | 110.000 | 330.000 |
| 14 | Module LoRa `Ebyte E32-433T20D` | 433 MHz, 100 mW, UART 9600, Fixed TX (1 Master + 2 Slave) | 3 | Cạnh các bo ESP32 | 165.000 | 495.000 |
| 15 | Ăng-ten gập `433 MHz SMA` + dây nối dài | Ăng-ten cao su xoay 90° + pigtail SMA có đai ốc khóa vỏ | 3 | Góc trái & Slave | 55.000 | 165.000 |
| 16 | *(Tùy chọn)* Bộ 2 Slave mở rộng `NODE3 & NODE4` | 2× ESP32 + 2× E32-433T20D + 2 hộp nhựa mini chạy rời ngoài vali | 2 bộ | Cắm rời cổng GX12 | 320.000 | 640.000 |
| **E** | **Cụm 8 Cảm biến (9 thông số), Quạt & Relay** | | | | | **1.080.000** |
| 17 | Cảm biến nhiệt/ẩm không khí `DHT22` | AM2302, độ chính xác ±0.5°C / ±2% RH | 1 | Cụm cảm biến khô | 85.000 | 85.000 |
| 18 | Cảm biến độ ẩm đất điện dung | Capacitive Soil Moisture v1.2/v2.0 chống ăn mòn | 1 | Chậu đất mẫu mini | 45.000 | 45.000 |
| 19 | Bộ cảm biến `pH nước` + dung dịch chuẩn | Đầu dò BNC + mạch `PH-4502C` + gói chuẩn `4.01 & 6.86` | 1 bộ | Cốc nước mẫu kín | 420.000 | 420.000 |
| 20 | Cảm biến nhiệt độ nước `DS18B20` | Đầu bọc inox chống nước, dây `1 m` | 1 | Cốc nước mẫu kín | 55.000 | 55.000 |
| 21 | Cảm biến ánh sáng `BH1750` | Giao tiếp I2C (`GPIO21/22`), dải đo `0..65.535+ lux` | 1 | Cụm cảm biến khô | 45.000 | 45.000 |
| 22 | Cảm biến tia cực tím `UV GUVA-S12SD` | Analog 3.3V, chỉ số UV `0..20` | 1 | Cụm cảm biến khô | 95.000 | 95.000 |
| 23 | Cảm biến khí Gas `MQ-135 / MQ-2` | Module analog 5V (đấu qua cầu chia áp `10k/18k`) | 1 | Cụm cảm biến khô | 55.000 | 55.000 |
| 24 | Cảm biến bụi mịn `PM2.5 GP2Y1010AU0F` | Kèm tụ `220 µF` & trở `150 Ω` *(nâng cấp `PMS5003`: +280k)* | 1 | Cụm cảm biến khô | 160.000 | 160.000 |
| 25 | Mô-đun `Relay 4 kênh 5V` cách ly quang | Đèn LED trạng thái từng kênh (chỉ kích thử thủ công) | 1 | Vùng khô phía phải | 75.000 | 75.000 |
| 26 | Quạt tản nhiệt `50 × 50 × 10 mm` + lưới thép | 5V/12V không chổi than, độ ồn thấp | 1 | Dưới-giữa khay đáy | 45.000 | 45.000 |
| **F** | **Đầu nối tháo nhanh & Vật tư phụ** | | | | | **440.000** |
| 27 | Đầu nối nhanh `GX12-4P` & `JST-XH 3P/4P` | 5 bộ GX12-4P (Soil, Water, N3/N4) + 10 bộ JST-XH | 1 bộ | Toàn khay Mica | 210.000 | 210.000 |
| 28 | Bo phụ chia áp ADC & linh kiện thụ động | Điện trở `10kΩ/18kΩ 1%`, `4.7kΩ`, tụ `470µF/100nF`, Zener `3.3V` | 1 bộ | Cạnh NODE1 & NODE2 | 90.000 | 90.000 |
| 29 | Dây mềm silicon AWG20–24 (6 màu) + co nhiệt | Đỏ, Cam, Xanh ngọc, Xanh dương, Tím, Đen + nhãn đánh số dây | 1 bộ | Khoang dây ngầm | 140.000 | 140.000 |
| | **TỔNG CỘNG (Đầy đủ màn hình + 4 Slave)** | | | | | **8.500.000** |

> **Phương án tiết kiệm chi phí:** Nếu sử dụng sẵn Tablet 10.1"–11" của đơn vị (bỏ mục 5), tổng chi phí linh kiện còn **`6.650.000 VNĐ`**. Nếu giai đoạn đầu chỉ lắp 1 Master + 2 Slave cố định trên vali (chưa mua mục 16), giảm thêm `640.000 VNĐ`.

---

## 5. Quy trình lắp ráp, Kiểm tra an toàn điện & Kịch bản trình diễn 5 phút

### 5.1. Quy trình lắp ráp chuẩn (6 bước)

1. **Gia công vỏ & CNC:** Khoét lỗ ổ `IEC C14` và lưới thoát khí ở vách sau/hông vali; cắt CNC khay Mica `470 × 370 × 5 mm`, dán vách chắn chống tràn cao `25 mm` bằng keo acrylic chuyên dụng và bơm gioăng silicon kín mép đáy vùng mẫu ẩm.
2. **Lắp tầng đáy (Khoang nguồn):** Bắt cố định nguồn `12V–5A` và khối pin `LiFePO4 12V–6Ah` sát đáy vali bằng đai giữ chống xê dịch; luồn dây 220V AC bọc ống co nhiệt đôi từ `IEC C14` vào nguồn, siết chắc dây tiếp địa/cách điện.
3. **Lắp nắp trên & luồn cáp bản lề:** Dán lớp xốp EVA `20 mm`, gắn khung màn hình 10.1"–11", luồn cáp HDMI/USB-C + nguồn 5V vào ống gen bện đi dọc bản lề xuống khay đáy (để dư độ chùng `30 mm` tránh căng dây khi mở `105°`).
4. **Đi dây ngầm & lắp khay Mica:** Bắt 8 trụ đồng M3 cao `15 mm`, đặt khay Mica lên trên; gắn Buck `5V-3A`, Buck `3.3V-2A`, Domino 8P, các bo ESP32 (chưa cắm lên đế), module E32, cảm biến khô, quạt, Relay và Camera. Toàn bộ dây nguồn/tín hiệu đi gọn dưới mặt Mica qua khe luồn dây.
5. **Kiểm tra nguội & chỉnh áp (Mục 5.2):** Hoàn tất toàn bộ checklist an toàn điện **trước khi cắm các bo ESP32 và cảm biến**.
6. **Nạp firmware, hiệu chuẩn & lắp vùng ẩm:**
   - Cấu hình địa chỉ module E32 (`0x0001` cho Master, `0x0011..0x0014` cho `NODE1..4`, kênh `0x17`, `9600 8N1`, Fixed TX) và đọc lại xác nhận.
   - Nạp [esp32_master_lora.ino](../firmware/esp32_master_lora/esp32_master_lora.ino) cho Master (hoặc `Nap-GW01.ps1` trên Windows) và [esp32_slave_node.ino](../firmware/esp32_slave_node/esp32_slave_node.ino) (`USE_SIMULATED_SENSORS = 0`) cho các Slave.
   - Hiệu chuẩn đầu dò `pH` bằng dung dịch đệm 2 điểm (`4.01` và `6.86`), đo ngưỡng ADC khô/ướt cho cảm biến đất, sau cùng mới đặt khay vùng ẩm (chậu đất + cốc nước nắp kín + ống AWD) vào vị trí.

### 5.2. Checklist kiểm tra an toàn điện (Bắt buộc trước khi đóng điện)

- [ ] **Đo thông mạch (khi rút điện & tắt pin):** Kiểm tra không có ngắn mạch giữa các cặp `12V–GND`, `5V–GND`, `3.3V–GND` và không rò chạm giữa dây 220V AC với khung nhôm vỏ vali.
- [ ] **Cách ly 220V AC:** Toàn bộ mối hàn/đầu cos tại ổ `IEC C14` và cọc vào nguồn `12V-5A` được bọc ống co nhiệt kín, có nắp bảo vệ Domino và cầu chì `5A` đúng trị số.
- [ ] **Chỉnh áp không tải (chưa cắm ESP32/E32):** Đóng nguồn AC rồi chuyển sang Pin, đo bằng đồng hồ vạn năng xác nhận: nhánh `12V` trong dải `11.8–13.4V`, nhánh `Buck 5V` đạt `5.00 ± 0.10V`, nhánh `Buck 3.3V riêng` đạt `3.30 ± 0.05V`.
- [ ] **Kiểm chứng cầu chia áp ADC:** Cấp thử `5.0V` vào đầu vào cảm biến `MQ Gas`, `pH`, `PM2.5` → đo điện áp tại chân `GPIO33/35/36` bắt buộc **`≤ 3.25V`**.
- [ ] **Chống tràn & An toàn Relay:** Thử nghiêng nhẹ cốc nước mẫu có nắp kín xác nhận không rò nước; xác nhận công tắc cắt nguồn cuộn dây Relay hoạt động và khi khởi động lại ESP32 **không có Relay nào tự đóng**.

### 5.3. Kịch bản trình diễn Demo 5 phút (Báo cáo hội đồng KHCN & UBND xã)

| Mốc thời gian | Phân đoạn trình diễn | Thao tác trực tiếp trên Vali & Phần mềm | Điểm nhấn cần chứng minh |
| :---: | --- | --- | --- |
| **00:00 – 00:45** | **Khởi động & Kết nối hệ thống** | Mở vali, gạt công tắc sang nguồn **Pin LiFePO4** (chứng minh chạy độc lập không cần ổ cắm). Chạy `npm run ops` (SQLite cục bộ `127.0.0.1:3210`) hoặc mở `https://luast25-vlu.web.app` trên màn hình nắp trên; kết nối **USB Serial 9600 bps** (hoặc Wi-Fi Firestore) tới `ESP32 Master GW01`. | Hệ thống nhận ngay luồng `WEB_DATA,NODE1..4` theo chu kỳ, hiển thị bản đồ 3D 5,0 ha (55 ô/thửa) và HUD 9 thông số LoRa trực quan. |
| **00:45 – 01:45** | **Phân quyền 2 cấp vận hành** | Đăng nhập tài khoản **HTX / Kỹ thuật viên**: chỉ thao tác ghi nhật ký & đo đạc đúng ô được phân công (không thấy nút duyệt khuyến nghị AI). Chuyển sang tài khoản **Cán bộ xã UBND**: toàn quyền quản trị 4 công thức thí nghiệm `CT1..CT4`, xem báo cáo đối chứng KPI và duyệt lệnh. | Phân quyền cứng (RBAC) bảo toàn dữ liệu thí nghiệm ANOVA (`α = 5%`), không thể sửa/ghi đè số liệu gốc. |
| **01:45 – 03:00** | **Tác động cảm biến thật & Duyệt lệnh AWD (Human-in-the-Loop)** | 1) Nhỏ nước vào chậu đất mini → chỉ số `soil (%)` tăng tức thời trên HUD; nhúng đầu dò vào cốc nước mẫu kiểm tra `pH` & nhiệt độ nước; che tay/chiếu đèn vào `BH1750/UV` và thổi hơi ấm vào `DHT22`.<br>2) Hạ mực nước trong **ống AWD mini** xuống dưới vạch đỏ **`-15 cm`** → hệ thống sinh khuyến nghị tưới ở trạng thái `pending` (Relay **vẫn tắt**). Cán bộ xã bấm **Duyệt** trên màn hình → mới kích thử thủ công Relay bật đèn/van mô phỏng. | Cảm biến thật phản hồi mượt, đúng chuẩn 9 thông số không có `NaN`; khẳng định nguyên tắc **AI chỉ khuyến nghị, con người quyết định**. |
| **03:00 – 04:00** | **Bật / thêm Camera quan sát theo từng ô** | Chọn một ô ruộng trên bản đồ 3D (ví dụ ô `A01` Khu A), mở tính năng **bật/gắn Camera theo ô** từ Camera xoay mini trên vali, quay trực tiếp mẫu lá lúa/cọc QR mô phỏng và lưu ảnh gắn mã `season_id + plot_id`. | Phục vụ giám sát sinh trưởng ST25 trực quan, làm đầu vào ảnh hỗ trợ AI nhận diện sâu bệnh và lưu vào nhật ký ô ruộng. |
| **04:00 – 05:00** | **Quét QR truy xuất `"Hạt gạo tôi trồng"`** | Dùng điện thoại đại biểu quét mã **QR in trên túi gạo mẫu ST25 Sóc Trăng** trồng tại xã Đồng Tiến → mở trang truy xuất công khai hiển thị trọn chuỗi: **Ô ruộng (cọc QR + ảnh sinh trưởng) → Thu hoạch riêng ô → Xay lúa riêng mẻ → Đóng gói (túi in mã ô + QR) → Vận chuyển** (kèm mục công khai minh bạch nguồn gốc nếu có gạo bù). | Khép kín chuỗi giá trị nông sản chất lượng cao, minh bạch 100%, không lộ dữ liệu cá nhân khách hàng. |

---

> **Lưu ý vận chuyển sau khi Demo:** Tắt công tắc nguồn về vị trí `OFF`, rút đầu nối `GX12-SOIL` & `GX12-WATER`, nhấc rời khay mẫu ẩm để đổ hết nước trong cốc mẫu và ống AWD, gập ăng-ten LoRa 433 MHz nằm gọn vào rãnh xốp EVA trước khi đóng nắp vali.

/**
 * Dữ liệu kịch bản mô phỏng phục vụ giao diện nguyên mẫu GĐ1 (UI Prototype).
 * Bám sát sơ đồ 5,0 ha (55 ô/thửa), 03 vụ lúa ST25 tại xã Đồng Tiến, tỉnh Hà Tĩnh.
 * Mọi con số đo thực tế sẽ được nạp trực tiếp từ CSDL PostgreSQL/SQLite khi hoàn thiện GĐ1–GĐ2.
 */

export type ZoneCode = "A" | "TN" | "B" | "C";
export type TreatmentCode = "CT1" | "CT2" | "CT3" | "CT4";
export type PlotHealth = "ok" | "warn" | "alert";

export interface PlotSummary {
  id: string;
  zone: ZoneCode;
  areaM2: number;
  gridRow: number;
  gridCol: number;
  treatment?: TreatmentCode;
  replication?: 1 | 2 | 3;
  awdCm: number;
  soilMoisturePct: number;
  soilPh: number;
  leafColorIndex: number;
  stage: string;
  status: PlotHealth;
  ownerLabel: string;
  lastUpdated: string;
  pilotIncluded?: boolean;
  pilotRole?: "slot" | "control";
  slotPriceVnd?: number;
  hasAutoWaterSensor?: boolean;
  waterRegime?: "awd" | "flooded";
  nitrogenKgHa?: number;
}

export interface AiRecommendationItem {
  id: string;
  plotId: string;
  zone: ZoneCode;
  treatment?: TreatmentCode;
  createdAt: string;
  growthStage: string;
  confidencePct: number;
  alertType: "awd" | "fertilizer" | "pest";
  title: string;
  summary: string;
  evidence: {
    awdCm: number;
    soilMoisturePct: number;
    leafColorChart: string;
    weatherForecast: string;
    imageCaption: string;
  };
  policyLimit: string;
  status: "pending" | "approved" | "adjusted" | "rejected";
  reviewerNote?: string;
}

export type DeviceCategory =
  | "weather"
  | "water_sensor"
  | "soil_sensor"
  | "camera"
  | "uav"
  | "gateway"
  | "awd_tube"
  | "qr_stake";

export interface AiotDeviceItem {
  id: string;
  code: string;
  name: string;
  category: DeviceCategory;
  quantity: number;
  unitLabel: string;
  zoneScope: string;
  status: "online" | "standby" | "scheduled";
  primaryReading: string;
  metrics: string[];
  detail: string;
}

export interface ProcessStepItem {
  step: number;
  shortTitle: string;
  title: string;
  detail: string;
  actor: string;
  highlight?: boolean;
}

export interface TreatmentSpec {
  code: TreatmentCode;
  label: string;
  waterRegime: "flooded" | "awd";
  waterLabel: string;
  fertilizerLabel: string;
  avgAwdCm: number;
  avgNitrogenKgHa: number;
  aiPolicy: string;
}

export const PLOT_COUNTS = {
  total: 55,
  A: 32,
  TN: 12,
  B: 10,
  C: 1,
  pilotSlots: 8,
  pilotControls: 8,
  pilotTotalPlots: 16,
} as const;

export const PILOT_SUMMARY = {
  seasonLabel: "Vụ Xuân 2027 (Thí điểm tiền dự án)",
  totalAreaM2: 5000,
  plotSpec: "16 ô × 300 m²",
  slotPlots: 8,
  controlPlots: 8,
  sensorKits: "02 bộ cảm biến luân phiên",
  note: "08 ô bán suất (A01–A08) + 08 ô đối chứng tập quán (đại diện trên Khu C).",
} as const;

export const COMMERCIAL_PRODUCT_INFO = {
  brand: "Hạt gạo tôi trồng — ST25 Đồng Tiến",
  slotsPerSeason: 32,
  areaPerSlotM2: 300,
  slotPriceVnd: 5_000_000,
  slotPriceLabel: "5.000.000 đ / suất",
  bagWeightKg: 5,
  traceGuarantee: "100% túi gạo có mã QR theo ô ruộng & mẻ xay xát riêng",
  honestyRule: "Nếu sản lượng ô hụt, hệ thống công khai rõ nguồn gốc thật của phần gạo bù.",
} as const;

export const SYSTEM_TELEMETRY = [
  { key: "awd", label: "Mực nước AWD TB", value: "-11,2", unit: "cm", threshold: "Tưới lại tại -15 cm", tone: "water" as const },
  { key: "pump", label: "Lưu lượng bơm vụ", value: "3.420", unit: "m³/ha", threshold: "Giảm ≥ 20% so đối chứng", tone: "water" as const },
  { key: "soil", label: "Độ ẩm đất cầm tay", value: "74,2", unit: "%", threshold: "10 cảm biến luân phiên", tone: "ok" as const },
  { key: "ph", label: "Độ pH đất vùng", value: "5,9", unit: "pH", threshold: "Ngưỡng ST25: 5,5–6,5", tone: "ok" as const },
  { key: "nitrogen", label: "Đạm N nguyên chất", value: "88,5", unit: "kg N/ha", threshold: "Giảm ≥ 15% so tập quán", tone: "harvest" as const },
  { key: "temp", label: "Trạm T1 (Khu A)", value: "26,8", unit: "°C", threshold: "Ẩm 78% · Mưa 4,6 mm", tone: "ok" as const },
  { key: "rain", label: "Trạm T2 (Khu C)", value: "27,1", unit: "°C", threshold: "Gió 2,7 m/s · 628 W/m²", tone: "water" as const },
];

export const KHCN_KPI_TARGETS = [
  { label: "Năng suất mục tiêu", value: "≥ 5,0", unit: "tấn/ha", detail: "Giống ST25 trên 5,0 ha × 3 vụ" },
  { label: "Tiết kiệm nước tưới", value: "≥ 20%", unit: "so đối chứng", detail: "Tưới ngập – khô xen kẽ AWD (-15 cm)" },
  { label: "Giảm phân đạm N", value: "≥ 15%", unit: "N nguyên chất", detail: "Theo cảm biến, bảng so màu lá & AI duyệt" },
  { label: "Tăng lợi nhuận", value: "≥ 30%", unit: "so đối chứng", detail: "Gắn mô hình 'Hạt gạo tôi trồng'" },
  { label: "Độ chính xác AI", value: "≥ 80%", unit: "so nhãn chuyên gia", detail: "Nhận định sinh trưởng & cảnh báo sâu bệnh" },
  { label: "Truy xuất QR", value: "100%", unit: "túi gạo đóng gói", detail: "≥ 32 khách/vụ · riêng ô & riêng mẻ xay xát" },
];

export const ZONE_OVERVIEW = [
  {
    code: "A" as ZoneCode,
    name: "Khu A — Hạt gạo tôi trồng",
    area: "1,0 ha",
    units: "32 ô × 300 m²",
    rule: "Bờ & cống riêng từng ô · Khách mua suất (5 triệu/suất) theo dõi trực tiếp",
    tone: "rice" as const,
  },
  {
    code: "TN" as ZoneCode,
    name: "Khu Thí nghiệm (RCBD)",
    area: "0,5 ha",
    units: "12 ô × 400 m²",
    rule: "4 công thức CT1–CT4 × 3 lần nhắc · Kiểm định ANOVA (α = 5%)",
    tone: "water" as const,
  },
  {
    code: "B" as ZoneCode,
    name: "Khu B — Sản xuất theo quy trình",
    area: "2,9 ha",
    units: "10 thửa lớn (2.900 m²)",
    rule: "Áp dụng đồng bộ quy trình ST25 · Gạo thương hiệu xã Đồng Tiến",
    tone: "harvest" as const,
  },
  {
    code: "C" as ZoneCode,
    name: "Khu C — Đối chứng tập quán",
    area: "0,5 ha",
    units: "01 thửa đối chứng",
    rule: "Cùng giống ST25, cùng lịch vụ · Hạch toán đối chứng KPI & thí điểm",
    tone: "neutral" as const,
  },
];

export const TREATMENT_SPECS: TreatmentSpec[] = [
  {
    code: "CT1",
    label: "Ngập liên tục + Bón tập quán",
    waterRegime: "flooded",
    waterLabel: "Ngập liên tục (+3 đến +5 cm)",
    fertilizerLabel: "Bón tập quán nông dân",
    avgAwdCm: 4.8,
    avgNitrogenKgHa: 108,
    aiPolicy: "Khóa — Đối chứng gốc",
  },
  {
    code: "CT2",
    label: "AWD (-15 cm) + Bón quy trình",
    waterRegime: "awd",
    waterLabel: "AWD tưới lại tại -15 cm",
    fertilizerLabel: "Bón theo quy trình chuẩn ST25",
    avgAwdCm: -12.6,
    avgNitrogenKgHa: 94,
    aiPolicy: "Khóa đạm AI — Chuẩn quy trình",
  },
  {
    code: "CT3",
    label: "AWD (-15 cm) + Bón cảm biến / AI duyệt",
    waterRegime: "awd",
    waterLabel: "AWD tưới lại tại -15 cm",
    fertilizerLabel: "Cảm biến + Bảng so màu lá + AI duyệt",
    avgAwdCm: -14.2,
    avgNitrogenKgHa: 85,
    aiPolicy: "Bật (Bắt buộc Cán bộ xã duyệt)",
  },
  {
    code: "CT4",
    label: "Ngập liên tục + Bón cảm biến / AI duyệt",
    waterRegime: "flooded",
    waterLabel: "Ngập liên tục (+3 đến +5 cm)",
    fertilizerLabel: "Cảm biến + Bảng so màu lá + AI duyệt",
    avgAwdCm: 3.8,
    avgNitrogenKgHa: 89,
    aiPolicy: "Bật (Bắt buộc Cán bộ xã duyệt)",
  },
];

export const AIOT_DEVICES: AiotDeviceItem[] = [
  {
    id: "dev-t1",
    code: "T1",
    name: "Trạm khí tượng T1 (Khu A)",
    category: "weather",
    quantity: 1,
    unitLabel: "trạm tự động",
    zoneScope: "Khu A · Góc Tây Bắc",
    status: "online",
    primaryReading: "26,8 °C · Ẩm 78%",
    metrics: ["Nhiệt độ: 26,8 °C", "Độ ẩm: 78%", "Mưa 24h: 4,6 mm", "Gió: 2,4 m/s", "Bức xạ: 612 W/m²"],
    detail: "Trạm thời tiết năng lượng mặt trời đo 5 thông số khí hậu cục bộ cho 32 ô Khu A.",
  },
  {
    id: "dev-t2",
    code: "T2",
    name: "Trạm khí tượng T2 (Khu C)",
    category: "weather",
    quantity: 1,
    unitLabel: "trạm tự động",
    zoneScope: "Khu TN / Khu C · Góc Đông",
    status: "online",
    primaryReading: "27,1 °C · Ẩm 76%",
    metrics: ["Nhiệt độ: 27,1 °C", "Độ ẩm: 76%", "Mưa 24h: 4,2 mm", "Gió: 2,7 m/s", "Bức xạ: 628 W/m²"],
    detail: "Trạm đối chiếu khí tượng cho Khu Thí nghiệm RCBD và Khu C đối chứng.",
  },
  {
    id: "dev-awd-auto",
    code: "WL-12",
    name: "12 cảm biến mực nước tự động (Khu TN)",
    category: "water_sensor",
    quantity: 12,
    unitLabel: "cảm biến",
    zoneScope: "Khu TN · 12 ô CT1–CT4",
    status: "online",
    primaryReading: "12/12 trực tuyến",
    metrics: ["Chu kỳ gửi: 15 phút/lần", "Ngưỡng AWD: -15 cm", "2 ô CT2/CT3 đang ≤ -15 cm"],
    detail: "Ghi mực nước tự động theo thời gian thực phục vụ phân tích ANOVA (α = 5%).",
  },
  {
    id: "dev-soil-handheld",
    code: "SL-10",
    name: "10 cảm biến đất cầm tay (Khu A/B/C)",
    category: "soil_sensor",
    quantity: 10,
    unitLabel: "thiết bị luân phiên",
    zoneScope: "Khu A, Khu B, Khu C",
    status: "online",
    primaryReading: "Ẩm 74,2% · pH 5,9",
    metrics: ["Độ ẩm TB: 74,2%", "pH TB: 5,9 (chuẩn 5,5–6,5)", "Đồng bộ qua PWA 4G yếu"],
    detail: "Kỹ thuật viên HTX đo luân phiên độ ẩm, pH, EC theo từng mã ô/thửa ngoài đồng.",
  },
  {
    id: "dev-cam",
    code: "CAM-04",
    name: "04 Camera quan sát đồng ruộng",
    category: "camera",
    quantity: 4,
    unitLabel: "camera IP",
    zoneScope: "Mương chính & 4 góc khu",
    status: "online",
    primaryReading: "4/4 đang ghi hình",
    metrics: ["Ảnh định kỳ 30 phút/lần", "Lưu video thu hoạch tại bờ", "Gắn dấu thời gian"],
    detail: "Giám sát tình trạng nước mương, sinh trưởng tán lúa và minh bạch lúc thu hoạch.",
  },
  {
    id: "dev-uav",
    code: "UAV-08",
    name: "UAV bay chụp đa phổ (08 lần/vụ)",
    category: "uav",
    quantity: 1,
    unitLabel: "08 chuyến/vụ",
    zoneScope: "Toàn khu 5,0 ha",
    status: "scheduled",
    primaryReading: "Chuyến 3/8 (32 NSS)",
    metrics: ["Độ phân giải: 2 cm/pixel", "Bản đồ xanh tán lá", "Chuyến kế: 42 NSS (Làm đòng)"],
    detail: "Bay chụp định kỳ toàn cánh đồng để AI phát hiện sớm vùng thiếu đạm hoặc nghi sâu bệnh.",
  },
  {
    id: "dev-gw",
    code: "GW-01",
    name: "Gateway Truyền dữ liệu",
    category: "gateway",
    quantity: 1,
    unitLabel: "trạm gom LoRa/4G",
    zoneScope: "Bờ Tây · Cạnh mương chính",
    status: "online",
    primaryReading: "Tín hiệu 99,2%",
    metrics: ["Chuẩn LoRaWAN + 4G dự phòng", "Bộ đệm nội bộ 72h", "Độ trễ 1,2 giây"],
    detail: "Thu thập gói tin từ 2 trạm thời tiết và 12 cảm biến nước, đảm bảo không mất dữ liệu.",
  },
  {
    id: "dev-awd-tube",
    code: "AWD-15",
    name: "Ống đo nước AWD (-15 cm)",
    category: "awd_tube",
    quantity: 48,
    unitLabel: "ống chuẩn",
    zoneScope: "Khu A, Khu TN (CT2/CT3), Khu B",
    status: "online",
    primaryReading: "Mốc tưới lại: -15 cm",
    metrics: ["Vạch chuẩn 0 cm đến -15 cm", "Đối chiếu trực quan ngoài đồng", "Tiết kiệm ≥ 20% nước"],
    detail: "Ống nhựa đục lỗ đặt âm mặt ruộng giúp nông dân & KTV đối chiếu mực nước AWD tức thì.",
  },
  {
    id: "dev-qr",
    code: "QR-55",
    name: "55 Cọc QR định danh ô/thửa",
    category: "qr_stake",
    quantity: 55,
    unitLabel: "cọc cố định",
    zoneScope: "32 ô A · 12 ô TN · 10 thửa B · 1 thửa C",
    status: "online",
    primaryReading: "55/55 đã định danh",
    metrics: ["Quét nhập liệu & chụp ảnh", "Gom tự động theo mã ô", "Liên kết mẻ xay & túi gạo"],
    detail: "Mỗi cọc QR là khóa duy nhất gắn dữ liệu cảm biến, ảnh thực địa và truy xuất túi gạo.",
  },
];

export const PROCESS_8_STEPS: ProcessStepItem[] = [
  {
    step: 1,
    shortTitle: "Khảo sát & Mã hóa",
    title: "Khảo sát đất, nước & mã hóa ô/thửa",
    detail: "Phân lô 5,0 ha thành 55 ô/thửa, cắm 55 cọc QR, lắp bờ/cống riêng Khu A và 12 cảm biến nước Khu TN.",
    actor: "UBND xã & HTX",
  },
  {
    step: 2,
    shortTitle: "Gieo trồng ST25",
    title: "Gieo trồng lúa ST25",
    detail: "Xuống giống ST25 đồng loạt theo lịch vụ, bố trí 4 công thức CT1–CT4 × 3 lần nhắc (RCBD).",
    actor: "HTX & Nông dân",
  },
  {
    step: 3,
    shortTitle: "Quan trắc & AI",
    title: "Quan trắc, chụp ảnh, AI nhận diện/cảnh báo",
    detail: "Gom tự động dữ liệu cảm biến, ảnh cọc QR, UAV (8 lần/vụ) để AI phân tích sinh trưởng & sâu bệnh.",
    actor: "Hệ thống AIoT",
  },
  {
    step: 4,
    shortTitle: "Cán bộ duyệt",
    title: "Cán bộ duyệt khuyến nghị, điều tiết nước AWD & phân bón",
    detail: "AI chỉ khuyến nghị trong giới hạn kỹ thuật; Cán bộ xã duyệt/điều chỉnh và lưu nhật ký bất biến.",
    actor: "Cán bộ UBND xã",
    highlight: true,
  },
  {
    step: 5,
    shortTitle: "Gặt riêng từng ô",
    title: "Gặt riêng từng ô, làm sạch máy, cân & gắn thẻ QR",
    detail: "Gặt riêng từng ô Khu A/TN, làm sạch buồng máy giữa các ô, cân tại bờ, quay video và gắn thẻ QR.",
    actor: "HTX & Khách giám sát",
  },
  {
    step: 6,
    shortTitle: "Phơi & Xay riêng mẻ",
    title: "Phơi, xay theo mẻ riêng",
    detail: "Sấy và xay xát tách mẻ theo đúng mã ô, ghi nhận tỷ lệ thu hồi và chỉ tiêu amylose/protein/độ thơm.",
    actor: "Xưởng xay xát HTX",
  },
  {
    step: 7,
    shortTitle: "Đóng túi QR",
    title: "Đóng túi gạo có QR truy xuất đến ô/thửa",
    detail: "100% túi gạo in mã mẻ & QR truy xuất trực tiếp đến ô ruộng, công khai rõ nguồn gốc nếu có gạo bù.",
    actor: "HTX Đồng Tiến",
  },
  {
    step: 8,
    shortTitle: "Giao khách & Nhật ký",
    title: "Giao khách hàng, cập nhật nhật ký",
    detail: "Bàn giao gạo ST25 cho ≥ 32 khách mua suất, hoàn tất ghi nhận doanh thu và chốt dữ liệu vụ.",
    actor: "HTX & Khách hàng",
  },
];

const STAGE_CURRENT = "Đẻ nhánh rộ (32 NSS)";

const ZONE_A_OWNERS: readonly string[] = [
  "Nguyễn Minh Anh", "Trần Quốc Bảo", "Lê Thị Thu Hà", "Phạm Văn Dũng",
  "Hoàng Gia Huy", "Vũ Thảo My", "Đặng Hữu Phước", "Ngô Thanh Tâm",
  "Bùi Quang Khải", "Đỗ Ngọc Lan", "Phan Tuấn Kiệt", "Trương Hải Yến",
  "Nguyễn Đức Thịnh", "Võ Minh Châu", "Lương Văn Hải", "Hồ Khánh Linh",
  "Đinh Công Minh", "Tạ Phương Thảo", "Dương Quốc Tuấn", "Lý Bảo Ngọc",
  "Mai Xuân Trường", "Cao Thùy Dung", "Trịnh Văn Long", "Châu Mỹ Duyên",
  "Nguyễn Hoàng Nam", "Trần Bích Ngọc", "Lê Đình Khoa", "Phạm Hồng Nhung",
  "Hoàng Tiến Đạt", "Vũ Kim Oanh", "Đặng Anh Tuấn", "Ngô Phương Anh",
];

// Chỉ số AWD (cm) cho 32 ô Khu A (4 hàng × 8 cột): 3 ô cảnh báo <= -15 cm, 5 ô cận ngưỡng -13..-14,5 cm, 24 ô ổn định
const ZONE_A_AWD_CM: readonly number[] = [
  // Hàng 0: A01..A08 (Thí điểm Xuân 2027)
  -16.2, -9.5, -13.8, -6.4, -10.1, -14.2, -7.8, -8.9,
  // Hàng 1: A09..A16
  -8.4, -10.6, -13.5, -7.2, -9.8, -15.3, -11.1, -6.9,
  // Hàng 2: A17..A24
  -9.2, -7.6, -11.4, -8.1, -10.5, -14.4, -9.0, -7.4,
  // Hàng 3: A25..A32
  -10.8, -8.7, -15.5, -9.3, -7.1, -13.2, -10.2, -8.3,
];

function classifyAwdStatus(awdCm: number): PlotHealth {
  if (awdCm <= -15) return "alert";
  if (awdCm <= -13) return "warn";
  return "ok";
}

function buildZoneAPlots(): PlotSummary[] {
  return ZONE_A_AWD_CM.map((awdCm, idx) => {
    const num = String(idx + 1).padStart(2, "0");
    const status = classifyAwdStatus(awdCm);
    const soilMoisturePct = Math.round(Math.min(86, Math.max(60, 92 + awdCm * 1.9)));
    const soilPh = Number((5.7 + ((idx * 3) % 5) * 0.1).toFixed(1));
    const leafColorIndex = status === "ok" ? 4 : 3;
    const nitrogenKgHa = 85 + (idx % 6);
    const minute = String(15 + (idx % 40)).padStart(2, "0");

    return {
      id: `A${num}`,
      zone: "A",
      areaM2: 300,
      gridRow: Math.floor(idx / 8),
      gridCol: idx % 8,
      awdCm,
      soilMoisturePct,
      soilPh,
      leafColorIndex,
      stage: STAGE_CURRENT,
      status,
      ownerLabel: `Suất #${num} — ${ZONE_A_OWNERS[idx]}`,
      lastUpdated: `07:${minute} hôm nay`,
      pilotIncluded: idx < 8,
      pilotRole: idx < 8 ? "slot" : undefined,
      slotPriceVnd: COMMERCIAL_PRODUCT_INFO.slotPriceVnd,
      hasAutoWaterSensor: false,
      waterRegime: "awd",
      nitrogenKgHa,
    };
  });
}

// Bố trí chính xác RCBD 3 hàng × 4 cột theo sơ đồ chính thức Đồng Tiến
const ZONE_TN_PLOTS: PlotSummary[] = [
  // Hàng 0: CT1-1, CT3-1, CT2-1, CT4-1
  {
    id: "CT1-1", zone: "TN", areaM2: 400, gridRow: 0, gridCol: 0, treatment: "CT1", replication: 1,
    awdCm: 4.5, soilMoisturePct: 95, soilPh: 5.8, leafColorIndex: 4, stage: STAGE_CURRENT, status: "ok",
    ownerLabel: "CT1 — Ngập liên tục + Bón tập quán (Nhắc 1)", lastUpdated: "07:00 tự động",
    hasAutoWaterSensor: true, waterRegime: "flooded", nitrogenKgHa: 108,
  },
  {
    id: "CT3-1", zone: "TN", areaM2: 400, gridRow: 0, gridCol: 1, treatment: "CT3", replication: 1,
    awdCm: -13.2, soilMoisturePct: 69, soilPh: 6.0, leafColorIndex: 3, stage: STAGE_CURRENT, status: "warn",
    ownerLabel: "CT3 — AWD -15 cm + Bón cảm biến / AI duyệt (Nhắc 1)", lastUpdated: "07:00 tự động",
    hasAutoWaterSensor: true, waterRegime: "awd", nitrogenKgHa: 85,
  },
  {
    id: "CT2-1", zone: "TN", areaM2: 400, gridRow: 0, gridCol: 2, treatment: "CT2", replication: 1,
    awdCm: -15.6, soilMoisturePct: 62, soilPh: 5.9, leafColorIndex: 4, stage: STAGE_CURRENT, status: "alert",
    ownerLabel: "CT2 — AWD -15 cm + Bón quy trình (Nhắc 1)", lastUpdated: "07:00 tự động",
    hasAutoWaterSensor: true, waterRegime: "awd", nitrogenKgHa: 94,
  },
  {
    id: "CT4-1", zone: "TN", areaM2: 400, gridRow: 0, gridCol: 3, treatment: "CT4", replication: 1,
    awdCm: 3.8, soilMoisturePct: 93, soilPh: 5.9, leafColorIndex: 3, stage: STAGE_CURRENT, status: "ok",
    ownerLabel: "CT4 — Ngập liên tục + Bón cảm biến / AI duyệt (Nhắc 1)", lastUpdated: "07:00 tự động",
    hasAutoWaterSensor: true, waterRegime: "flooded", nitrogenKgHa: 89,
  },
  // Hàng 1: CT4-2, CT2-2, CT1-2, CT3-2
  {
    id: "CT4-2", zone: "TN", areaM2: 400, gridRow: 1, gridCol: 0, treatment: "CT4", replication: 2,
    awdCm: 4.1, soilMoisturePct: 94, soilPh: 6.0, leafColorIndex: 4, stage: STAGE_CURRENT, status: "ok",
    ownerLabel: "CT4 — Ngập liên tục + Bón cảm biến / AI duyệt (Nhắc 2)", lastUpdated: "07:00 tự động",
    hasAutoWaterSensor: true, waterRegime: "flooded", nitrogenKgHa: 88,
  },
  {
    id: "CT2-2", zone: "TN", areaM2: 400, gridRow: 1, gridCol: 1, treatment: "CT2", replication: 2,
    awdCm: -11.8, soilMoisturePct: 73, soilPh: 5.9, leafColorIndex: 4, stage: STAGE_CURRENT, status: "ok",
    ownerLabel: "CT2 — AWD -15 cm + Bón quy trình (Nhắc 2)", lastUpdated: "07:00 tự động",
    hasAutoWaterSensor: true, waterRegime: "awd", nitrogenKgHa: 94,
  },
  {
    id: "CT1-2", zone: "TN", areaM2: 400, gridRow: 1, gridCol: 2, treatment: "CT1", replication: 2,
    awdCm: 4.8, soilMoisturePct: 96, soilPh: 5.8, leafColorIndex: 4, stage: STAGE_CURRENT, status: "ok",
    ownerLabel: "CT1 — Ngập liên tục + Bón tập quán (Nhắc 2)", lastUpdated: "07:00 tự động",
    hasAutoWaterSensor: true, waterRegime: "flooded", nitrogenKgHa: 109,
  },
  {
    id: "CT3-2", zone: "TN", areaM2: 400, gridRow: 1, gridCol: 3, treatment: "CT3", replication: 2,
    awdCm: -14.1, soilMoisturePct: 67, soilPh: 6.1, leafColorIndex: 3, stage: STAGE_CURRENT, status: "warn",
    ownerLabel: "CT3 — AWD -15 cm + Bón cảm biến / AI duyệt (Nhắc 2)", lastUpdated: "07:00 tự động",
    hasAutoWaterSensor: true, waterRegime: "awd", nitrogenKgHa: 86,
  },
  // Hàng 2: CT2-3, CT4-3, CT3-3, CT1-3
  {
    id: "CT2-3", zone: "TN", areaM2: 400, gridRow: 2, gridCol: 0, treatment: "CT2", replication: 3,
    awdCm: -10.4, soilMoisturePct: 76, soilPh: 5.8, leafColorIndex: 4, stage: STAGE_CURRENT, status: "ok",
    ownerLabel: "CT2 — AWD -15 cm + Bón quy trình (Nhắc 3)", lastUpdated: "07:00 tự động",
    hasAutoWaterSensor: true, waterRegime: "awd", nitrogenKgHa: 93,
  },
  {
    id: "CT4-3", zone: "TN", areaM2: 400, gridRow: 2, gridCol: 1, treatment: "CT4", replication: 3,
    awdCm: 3.4, soilMoisturePct: 92, soilPh: 6.0, leafColorIndex: 4, stage: STAGE_CURRENT, status: "ok",
    ownerLabel: "CT4 — Ngập liên tục + Bón cảm biến / AI duyệt (Nhắc 3)", lastUpdated: "07:00 tự động",
    hasAutoWaterSensor: true, waterRegime: "flooded", nitrogenKgHa: 90,
  },
  {
    id: "CT3-3", zone: "TN", areaM2: 400, gridRow: 2, gridCol: 2, treatment: "CT3", replication: 3,
    awdCm: -15.2, soilMoisturePct: 63, soilPh: 5.9, leafColorIndex: 3, stage: STAGE_CURRENT, status: "alert",
    ownerLabel: "CT3 — AWD -15 cm + Bón cảm biến / AI duyệt (Nhắc 3)", lastUpdated: "07:00 tự động",
    hasAutoWaterSensor: true, waterRegime: "awd", nitrogenKgHa: 84,
  },
  {
    id: "CT1-3", zone: "TN", areaM2: 400, gridRow: 2, gridCol: 3, treatment: "CT1", replication: 3,
    awdCm: 5.0, soilMoisturePct: 96, soilPh: 5.7, leafColorIndex: 4, stage: STAGE_CURRENT, status: "ok",
    ownerLabel: "CT1 — Ngập liên tục + Bón tập quán (Nhắc 3)", lastUpdated: "07:00 tự động",
    hasAutoWaterSensor: true, waterRegime: "flooded", nitrogenKgHa: 107,
  },
];

// Khu B (2,9 ha — 10 thửa sản xuất theo quy trình ST25, 2 hàng × 5 cột)
const ZONE_B_AWD_CM: readonly number[] = [
  // Hàng 0: B01..B05
  -11.2, -13.4, -8.8, -10.3, -9.6,
  // Hàng 1: B06..B10
  -11.7, -14.0, -7.9, -15.1, -10.5,
];

function buildZoneBPlots(): PlotSummary[] {
  return ZONE_B_AWD_CM.map((awdCm, idx) => {
    const num = String(idx + 1).padStart(2, "0");
    const status = classifyAwdStatus(awdCm);
    const soilMoisturePct = Math.round(Math.min(84, Math.max(62, 91 + awdCm * 1.8)));
    const soilPh = Number((5.8 + (idx % 4) * 0.1).toFixed(1));
    return {
      id: `B${num}`,
      zone: "B",
      areaM2: 2900,
      gridRow: Math.floor(idx / 5),
      gridCol: idx % 5,
      awdCm,
      soilMoisturePct,
      soilPh,
      leafColorIndex: status === "ok" ? 4 : 3,
      stage: STAGE_CURRENT,
      status,
      ownerLabel: `HTX Đồng Tiến — Thửa sản xuất B${num}`,
      lastUpdated: `07:${String(40 + idx).padStart(2, "0")} hôm nay`,
      hasAutoWaterSensor: false,
      waterRegime: "awd",
      nitrogenKgHa: 90 + (idx % 4),
    };
  });
}

// Khu C (0,5 ha — 01 thửa đối chứng tập quán; đại diện đối chứng cho thí điểm Xuân 2027)
const ZONE_C_PLOTS: PlotSummary[] = [
  {
    id: "C01",
    zone: "C",
    areaM2: 5000,
    gridRow: 0,
    gridCol: 0,
    awdCm: 5.2,
    soilMoisturePct: 96,
    soilPh: 5.7,
    leafColorIndex: 4,
    stage: STAGE_CURRENT,
    status: "ok",
    ownerLabel: "Đối chứng tập quán — Khu C (tương ứng 8 ô đối chứng thí điểm)",
    lastUpdated: "07:52 hôm nay",
    pilotIncluded: true,
    pilotRole: "control",
    hasAutoWaterSensor: false,
    waterRegime: "flooded",
    nitrogenKgHa: 108,
  },
];

export const SAMPLE_PLOTS: PlotSummary[] = [
  ...buildZoneAPlots(),
  ...ZONE_TN_PLOTS,
  ...buildZoneBPlots(),
  ...ZONE_C_PLOTS,
];

export const INITIAL_AI_QUEUE: AiRecommendationItem[] = [
  {
    id: "REC-2027-0142",
    plotId: "A01",
    zone: "A",
    createdAt: "07:20 · Hôm nay",
    growthStage: STAGE_CURRENT,
    confidencePct: 91,
    alertType: "awd",
    title: "Tưới bổ sung AWD lên +3 cm cho ô A01",
    summary: "Mực nước ống AWD đo được -16,2 cm (vượt mốc -15 cm). Đề xuất mở cống riêng ô A01 tưới đạt +3 cm, giữ khô tự nhiên chu kỳ tiếp theo.",
    evidence: {
      awdCm: -16.2,
      soilMoisturePct: 61,
      leafColorChart: "Mức 3,5 (ổn định)",
      weatherForecast: "24h tới nắng nhẹ, mưa < 2 mm",
      imageCaption: "Ảnh cọc QR A01 lúc 07:15 — mặt ruộng nứt chân chim nhẹ, chưa cuốn lá.",
    },
    policyLimit: "Trong giới hạn quy trình ST25: tưới lại tại mốc -15 cm, mực tưới tối đa +5 cm.",
    status: "pending",
  },
  {
    id: "REC-2027-0143",
    plotId: "CT3-1",
    zone: "TN",
    treatment: "CT3",
    createdAt: "07:25 · Hôm nay",
    growthStage: STAGE_CURRENT,
    confidencePct: 86,
    alertType: "fertilizer",
    title: "Bón thúc đạm điều chỉnh 12 kg N/ha cho ô CT3-1",
    summary: "Chỉ số bảng so màu lá giảm xuống mức 3 kết hợp ảnh UAV sáng nay cho thấy tán lá nhạt màu cục bộ. Đề xuất giảm 20% liều so tập quán (chỉ áp dụng CT3/CT4).",
    evidence: {
      awdCm: -13.2,
      soilMoisturePct: 69,
      leafColorChart: "Mức 3,0 (dưới ngưỡng 3,5)",
      weatherForecast: "Không mưa lớn trong 48h tới",
      imageCaption: "Ảnh UAV chuyến #3 + ảnh cọc QR CT3-1 xác nhận đồng đều mật độ nhánh.",
    },
    policyLimit: "Giới hạn CT3: tổng đạm N vụ ≤ 95 kg N/ha; cấm gán tự động cho CT1/CT2.",
    status: "pending",
  },
  {
    id: "REC-2027-0144",
    plotId: "B02",
    zone: "B",
    createdAt: "07:35 · Hôm nay",
    growthStage: STAGE_CURRENT,
    confidencePct: 84,
    alertType: "pest",
    title: "Kiểm tra thực địa vết nghi đạo ôn lá tại thửa B02",
    summary: "Ảnh tại cọc QR góc Đông Nam phát hiện 3 vết chấm kim nghi đạo ôn lá sớm. Đề xuất KTV HTX thăm đồng xác nhận trước khi quyết định xử lý sinh học.",
    evidence: {
      awdCm: -13.4,
      soilMoisturePct: 67,
      leafColorChart: "Mức 3,5",
      weatherForecast: "Độ ẩm sáng sớm 89%, sương mù nhẹ",
      imageCaption: "Ảnh cọc QR B02 lúc 07:30 — khoanh vùng nghi vấn trên 2 lá tầng giữa.",
    },
    policyLimit: "Cảnh báo sớm IPM: chỉ phun khi mật độ/tỷ lệ bệnh vượt ngưỡng kinh tế do cán bộ xác nhận.",
    status: "pending",
  },
  {
    id: "REC-2027-0145",
    plotId: "CT3-3",
    zone: "TN",
    treatment: "CT3",
    createdAt: "07:42 · Hôm nay",
    growthStage: STAGE_CURRENT,
    confidencePct: 89,
    alertType: "awd",
    title: "Tưới AWD tái ẩm lên +3 cm cho ô CT3-3 (Nhắc 3)",
    summary: "Cảm biến mực nước tự động tại ô CT3-3 ghi nhận -15,2 cm (chạm ngưỡng -15 cm). Đề xuất tưới bổ sung nhẹ để bảo toàn ranh giới công thức CT3.",
    evidence: {
      awdCm: -15.2,
      soilMoisturePct: 63,
      leafColorChart: "Mức 3,2",
      weatherForecast: "Trạm T2 báo bức xạ cao 628 W/m², bốc hơi mạnh",
      imageCaption: "Cảm biến WL-12 kênh #11 + Camera góc Đông xác nhận mặt đất khô đều.",
    },
    policyLimit: "Quy chuẩn thí nghiệm RCBD CT3: tưới lại tại -15 cm, không để ngập sâu quá +5 cm.",
    status: "pending",
  },
];

export const TRACE_TIMELINE = [
  { date: "18/01/2027", stage: "Gieo cấy & Cắm cọc QR", detail: "Giống ST25 xác nhận · Mật độ chuẩn · Cắm cọc QR mã A01 tại bờ riêng.", verifiedBy: "KTV HTX Đồng Tiến" },
  { date: "19/02/2027", stage: "Đẻ nhánh rộ · Tưới AWD chu kỳ 1", detail: "Cán bộ xã duyệt lệnh tưới #REC-2027-0142 khi ống AWD đạt -16,2 cm (giảm 24% nước so đối chứng).", verifiedBy: "Cán bộ UBND xã" },
  { date: "28/03/2027", stage: "Làm đòng – Trỗ bông · Chụp UAV lần 5", detail: "Bón thúc theo bảng so màu lá & AI duyệt · Tổng đạm N giảm 18% · Không phát sinh sâu bệnh nặng.", verifiedBy: "Cán bộ UBND xã" },
  { date: "08/05/2027", stage: "Thu hoạch riêng ô & Video tại bờ", detail: "Máy gặt chạy sạch vào bao gắn mã A01 · Cân tại bờ 164 kg thóc tươi · Lưu video đối chứng.", verifiedBy: "HTX + Khách xem trực tiếp" },
  { date: "12/05/2027", stage: "Sấy, Xay xát riêng mẻ & In túi QR", detail: "Mẻ xay LOT-27X-A01 (tỷ lệ thu hồi 65,2%) · Đóng gói 18 túi × 5 kg in mã QR truy xuất từng túi.", verifiedBy: "Xưởng xay xát HTX" },
];

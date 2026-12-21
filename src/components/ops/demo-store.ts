import type { LoraSensorReading } from "../../lib/lora-protocol";
import type {
  DeliveryStatus,
  HarvestBatch,
  PartnerKind,
  PartnerUnit,
  Person,
  Plot,
  PlotCamera,
  PlotTelemetry,
  QrTraceData,
  Role,
  Season,
} from "./types";

const STORAGE_KEY = "luagao_demo_ops_v1";

export const DEMO_ACCOUNTS = {
  admin: { login: "admin", password: "Admin@ST252026" },
  plotManager: { login: "quanly.a01", password: "Odat@ST252026" },
} as const;

class DemoFailure extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface StoredAccount extends Person {
  password: string;
}

interface StoredPlot {
  season_id: string;
  plot_id: string;
  zone: string;
  area_m2: number;
  treatment?: string | null;
  replication?: number | null;
  worker_id?: string | null;
  customer_id?: string | null;
  devices: string[];
  telemetry_history: PlotTelemetry[];
  cameras: PlotCamera[];
  batches: HarvestBatch[];
}

interface DemoState {
  currentUserId: string | null;
  accounts: StoredAccount[];
  seasons: Season[];
  partners: PartnerUnit[];
  plots: StoredPlot[];
  seq: number;
}

const TELEMETRY_SPEC: ReadonlyArray<readonly [keyof LoraSensorReading, number, number, boolean, string]> = [
  ["airTemp", -10, 80, false, "Nhiệt độ không khí ngoài dải (-10..80 °C)."],
  ["airHumidity", 0, 100, false, "Độ ẩm không khí ngoài dải (0..100 %)."],
  ["soil", 0, 100, true, "Độ ẩm đất ngoài dải (0..100 %)."],
  ["ph", 0, 14, false, "pH nước ngoài dải (0..14)."],
  ["waterTemp", 0, 60, false, "Nhiệt độ nước ngoài dải (0..60 °C)."],
  ["lux", 0, 200000, true, "Cường độ ánh sáng ngoài dải (0..200.000 lux)."],
  ["uv", 0, 20, false, "Chỉ số UV ngoài dải (0..20)."],
  ["gas", 0, 1023, true, "Khí gas ADC ngoài dải (0..1023)."],
  ["pm25", 0, 1000, false, "Bụi PM2.5 ngoài dải (0..1000 µg/m³)."],
];

const RESP_TO_NODE: Record<string, number> = { A: 1, B: 2, C: 3, D: 4 };
const PARTNER_KINDS: readonly PartnerKind[] = ["milling", "packaging", "shipping"];
const DELIVERY_STATUSES: readonly DeliveryStatus[] = ["pending", "in_transit", "delivered"];
const ROLES: readonly Role[] = ["commune_officer", "coop_tech", "farmer", "customer"];

function fail(status: number, message: string): never {
  throw new DemoFailure(status, message);
}

function check(cond: unknown, status = 400, message = "Thông tin không hợp lệ."): asserts cond {
  if (!cond) fail(status, message);
}

function cleanText(value: unknown, min: number, max: number, msg: string): string {
  check(typeof value === "string", 400, msg);
  const t = value.trim();
  check(t.length >= min && t.length <= max, 400, msg);
  return t;
}

function optionalText(value: unknown, max: number, msg: string): string {
  if (value === undefined || value === null) return "";
  return cleanText(value, 0, max, msg);
}

function positiveInt(value: unknown, max: number, msg: string): number {
  check(typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value <= max, 400, msg);
  return value;
}

function validateStreamUrl(value: unknown): string {
  const url = optionalText(value, 500, "Đường dẫn camera tối đa 500 ký tự.");
  if (!url) return "";
  check(/^(?:https?|rtsp):\/\/\S+$/i.test(url), 400, "Đường dẫn camera chỉ nhận http://, https:// hoặc rtsp://.");
  try {
    const parsed = new URL(url);
    check(["http:", "https:", "rtsp:"].includes(parsed.protocol), 400, "Đường dẫn camera không hợp lệ.");
  } catch {
    fail(400, "Đường dẫn camera không hợp lệ.");
  }
  return url;
}

function validateReadings(raw: unknown): LoraSensorReading {
  check(raw && typeof raw === "object" && !Array.isArray(raw), 400, "Thiếu dữ liệu 9 chỉ số cảm biến.");
  const src = raw as Record<string, unknown>;
  const out = {} as Record<keyof LoraSensorReading, number>;
  for (const [key, min, max, roundInt, msg] of TELEMETRY_SPEC) {
    const val = src[key];
    check(typeof val === "number" && Number.isFinite(val), 400, `Thiếu hoặc sai kiểu trường ${key}.`);
    check(val >= min && val <= max, 400, msg);
    out[key] = roundInt ? Math.round(val) : val;
  }
  return out as LoraSensorReading;
}

function parseWebDataLine(line: string): { nodeId: number; readings: LoraSensorReading } {
  const trimmed = line.trim();
  check(trimmed.length > 0, 400, "Chuỗi WEB_DATA trống.");
  const parts = trimmed.split(",").map((p) => p.trim());
  let nodeId: number | null = null;
  let offset = 0;
  if (parts[0] === "WEB_DATA") {
    check(parts.length === 12, 400, "Sai số trường WEB_DATA (yêu cầu đúng 12 trường).");
    const m = /^NODE([1-4])$/.exec(parts[1]);
    check(m, 400, "Mã NODE không hợp lệ (chỉ nhận NODE1..NODE4).");
    nodeId = Number(m[1]);
    offset = 2;
  } else {
    check(parts.length === 10, 400, "Sai số trường gói Slave (yêu cầu 1 ký tự + 9 cảm biến).");
  }
  const inferred = RESP_TO_NODE[parts[offset]];
  check(inferred, 400, "Ký tự phản hồi Slave không hợp lệ (chỉ nhận A, B, C, D).");
  check(nodeId === null || nodeId === inferred, 400, "Lệch cặp NODE và ký tự phản hồi Slave.");
  const raw: Record<string, number> = {};
  for (let i = 0; i < TELEMETRY_SPEC.length; i++) {
    const text = parts[offset + 1 + i];
    const num = text ? Number(text) : NaN;
    check(Number.isFinite(num), 400, "Tồn tại giá trị cảm biến không phải số hợp lệ.");
    raw[TELEMETRY_SPEC[i][0]] = num;
  }
  return { nodeId: nodeId ?? inferred, readings: validateReadings(raw) };
}

function buildPlotsForSeason(season: Season): StoredPlot[] {
  const out: StoredPlot[] = [];
  const push = (plot_id: string, zone: string, area_m2: number, treatment?: string, replication?: number) => {
    out.push({
      season_id: season.id,
      plot_id,
      zone,
      area_m2,
      treatment: treatment ?? null,
      replication: replication ?? null,
      worker_id: null,
      customer_id: null,
      devices: [],
      telemetry_history: [],
      cameras: [],
      batches: [],
    });
  };

  const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
  if (season.model === "pilot") {
    for (let i = 1; i <= 8; i++) push(`A${pad(i)}`, "A", 300);
    for (let i = 1; i <= 8; i++) push(`C${pad(i)}`, "C", 300);
    return out;
  }
  for (let i = 1; i <= 32; i++) push(`A${pad(i)}`, "A", 300);
  for (const ct of ["CT1", "CT2", "CT3", "CT4"]) {
    for (let rep = 1; rep <= 3; rep++) push(`${ct}-${rep}`, "TN", 400, ct, rep);
  }
  for (let i = 1; i <= 10; i++) push(`B${pad(i)}`, "B", 2900);
  push("C01", "C", 5000);
  return out;
}

function createInitialState(): DemoState {
  const seasons: Season[] = [
    {
      id: "2028-X",
      label: "Xuân 2028",
      model: "main",
      crop_type: "Đông Xuân",
      seed_variety: "ST25",
      seed_origin: "Mỹ Xuyên, Sóc Trăng",
      seed_lot_code: "ST25-ST-2028X-01",
      seed_supplier: "DNTN Hồ Quang Trí - Mỹ Xuyên, Sóc Trăng",
      sowing_date: "2028-01-10",
    },
    {
      id: "2027-X",
      label: "Xuân 2027 · Thí điểm",
      model: "pilot",
      crop_type: "Đông Xuân",
      seed_variety: "ST25",
      seed_origin: "Mỹ Xuyên, Sóc Trăng",
      seed_lot_code: "ST25-ST-2027X-01",
      seed_supplier: "DNTN Hồ Quang Trí - Mỹ Xuyên, Sóc Trăng",
      sowing_date: "2027-01-12",
    },
    {
      id: "2028-H",
      label: "Hè Thu 2028",
      model: "main",
      crop_type: "Hè Thu",
      seed_variety: "ST25",
      seed_origin: "Trung tâm Giống Hà Tĩnh (nguồn gốc Sóc Trăng)",
      seed_lot_code: "ST25-HT-2028H-02",
      seed_supplier: "Trung tâm Giống cây trồng Hà Tĩnh",
      sowing_date: "2028-05-22",
    },
    {
      id: "2029-X",
      label: "Xuân 2029",
      model: "main",
      crop_type: "Đông Xuân",
      seed_variety: "ST25",
      seed_origin: "Mỹ Xuyên, Sóc Trăng",
      seed_lot_code: "ST25-ST-2029X-01",
      seed_supplier: "DNTN Hồ Quang Trí - Mỹ Xuyên, Sóc Trăng",
      sowing_date: "2029-01-15",
    },
  ];

  const accounts: StoredAccount[] = [
    {
      id: "00000000-0000-4000-8000-000000000001",
      name: "Nguyễn Đức Công",
      login: DEMO_ACCOUNTS.admin.login,
      password: DEMO_ACCOUNTS.admin.password,
      role: "commune_officer",
      enabled: true,
    },
    {
      id: "00000000-0000-4000-8000-000000000002",
      name: "Trần Văn Hùng",
      login: DEMO_ACCOUNTS.plotManager.login,
      password: DEMO_ACCOUNTS.plotManager.password,
      role: "farmer",
      enabled: true,
    },
  ];

  const partners: PartnerUnit[] = [
    {
      id: "partner-mill-01",
      kind: "milling",
      name: "Nhà máy xay xát Nông sản Đồng Tiến",
      contact: "0239 385 1102 · Tổ kỹ thuật xay xát",
      address: "Thôn Tiến Thắng, xã Đồng Tiến, huyện Thạch Hà, Hà Tĩnh",
      active: true,
    },
    {
      id: "partner-pack-01",
      kind: "packaging",
      name: "Xưởng đóng gói & truy xuất ST25 Hà Tĩnh",
      contact: "0239 385 2208 · Tổ đóng gói Hạt gạo tôi trồng",
      address: "Cụm công nghiệp Thạch Đồng, tỉnh Hà Tĩnh",
      active: true,
    },
    {
      id: "partner-ship-01",
      kind: "shipping",
      name: "Đội vận chuyển chuỗi lạnh Nông sản Miền Trung",
      contact: "1900 6825 · Điều phối giao nhận ST25",
      address: "TP. Hà Tĩnh - tuyến Bắc Trung Bộ & toàn quốc",
      active: true,
    },
  ];

  const plots = seasons.flatMap(buildPlotsForSeason);
  const findPlot = (s: string, p: string) => plots.find((x) => x.season_id === s && x.plot_id === p)!;

  const a01_28 = findPlot("2028-X", "A01");
  a01_28.worker_id = accounts[1].id;
  a01_28.devices = ["GW01/NODE1"];
  a01_28.telemetry_history.push({
    measured_at: 1742000000000,
    device: "GW01/NODE1",
    readings: { airTemp: 29.4, airHumidity: 76.5, soil: 68, ph: 6.52, waterTemp: 26.8, lux: 42800, uv: 5.4, gas: 182, pm25: 15.6 },
  });
  a01_28.cameras.push({
    id: "cam-2028x-a01-1",
    name: "Camera cọc QR A01",
    stream_url: "https://luast25-vlu.web.app/stream/demo-a01",
    position_label: "Cọc đầu bờ Bắc · Khu A",
    status: "online",
    added_at: 1740000000000,
  });
  a01_28.batches.push({
    batch_id: "BATCH-2028X-A01-DEMO",
    harvested_at: 1742500000000,
    weight_g: 185000,
    harvest_note: "Thu hoạch riêng ô A01, cân tươi tại bờ đạt 185 kg, độ ẩm hạt 21,5%.",
    qr_code: "LG-2028X-A01-DEMO",
    published: true,
    milling_unit_id: "partner-mill-01",
    milling_unit_name: partners[0].name,
    milling_handed_at: 1742586400000,
    milled_weight_g: 118500,
    milling_note: "Sấy tuần hoàn 42°C và xay xát riêng mẻ ô A01, tỷ lệ gạo nguyên 64%.",
    packaging_unit_id: "partner-pack-01",
    packaging_unit_name: partners[1].name,
    packaged_at: 1742672800000,
    pack_count: 23,
    pack_spec: "Túi hút chân không 5 kg · tem QR riêng ô A01",
    packaging_note: "Đóng 23 túi × 5 kg và 3,5 kg lưu mẫu kiểm nghiệm chất lượng hạt.",
    shipping_unit_id: "partner-ship-01",
    shipping_unit_name: partners[2].name,
    shipped_at: 1742759200000,
    tracking_code: "ST25-HT-202805-A01",
    delivery_status: "delivered",
    shipping_note: "Đã bàn giao đủ 23 túi gạo ST25 theo mã ô A01.",
  });

  const a02_28 = findPlot("2028-X", "A02");
  a02_28.devices = ["GW01/NODE2"];
  a02_28.telemetry_history.push({
    measured_at: 1742000300000,
    device: "GW01/NODE2",
    readings: { airTemp: 29.1, airHumidity: 78.2, soil: 71, ph: 6.48, waterTemp: 26.5, lux: 41200, uv: 5.1, gas: 176, pm25: 14.8 },
  });

  const ct11_28 = findPlot("2028-X", "CT1-1");
  ct11_28.telemetry_history.push({
    measured_at: 1742000600000,
    device: "GW01/NODE2",
    readings: { airTemp: 28.9, airHumidity: 79.0, soil: 79, ph: 6.35, waterTemp: 26.4, lux: 40500, uv: 5.0, gas: 194, pm25: 16.2 },
  });
  ct11_28.cameras.push({
    id: "cam-2028x-ct11-1",
    name: "Camera thí nghiệm CT1-1",
    stream_url: "https://luast25-vlu.web.app/stream/demo-ct1-1",
    position_label: "Cọc giữa khu thí nghiệm TN",
    status: "online",
    added_at: 1740000060000,
  });

  const b01_28 = findPlot("2028-X", "B01");
  b01_28.devices = ["GW01/NODE3"];
  b01_28.telemetry_history.push({
    measured_at: 1742000900000,
    device: "GW01/NODE3",
    readings: { airTemp: 29.8, airHumidity: 74.8, soil: 64, ph: 6.6, waterTemp: 27.2, lux: 45100, uv: 5.9, gas: 188, pm25: 17.4 },
  });

  const c01_28 = findPlot("2028-X", "C01");
  c01_28.devices = ["GW01/NODE4"];
  c01_28.telemetry_history.push({
    measured_at: 1742001200000,
    device: "GW01/NODE4",
    readings: { airTemp: 30.1, airHumidity: 73.5, soil: 75, ph: 6.28, waterTemp: 27.6, lux: 46000, uv: 6.1, gas: 212, pm25: 19.5 },
  });

  const a01_27 = findPlot("2027-X", "A01");
  a01_27.worker_id = accounts[1].id;
  a01_27.devices = ["GW01/NODE1"];
  a01_27.telemetry_history.push({
    measured_at: 1741000000000,
    device: "GW01/NODE1",
    readings: { airTemp: 28.6, airHumidity: 77.4, soil: 66, ph: 6.55, waterTemp: 26.3, lux: 39800, uv: 4.9, gas: 174, pm25: 14.5 },
  });

  return { currentUserId: null, accounts, seasons, partners, plots, seq: 10 };
}

let memoryState: DemoState | null = null;

function loadState(): DemoState {
  if (memoryState) return memoryState;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoState;
        if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.plots)) {
          memoryState = parsed;
          return memoryState;
        }
      }
    }
  } catch {
    // Fallback to fresh initial state
  }
  memoryState = createInitialState();
  return memoryState;
}

function saveState(state: DemoState): void {
  memoryState = state;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage quota / SSR errors
  }
}

export function resetDemoOpsStore(keepUserId?: string | null): void {
  const fresh = createInitialState();
  if (keepUserId && fresh.accounts.some((a) => a.id === keepUserId)) {
    fresh.currentUserId = keepUserId;
  }
  saveState(fresh);
}

function nextUuid(state: DemoState): string {
  state.seq += 1;
  const tail = String(state.seq).padStart(12, "0");
  return `00000000-0000-4000-8000-${tail}`;
}

function currentUser(state: DemoState, required = true): StoredAccount | null {
  const user = state.currentUserId ? state.accounts.find((a) => a.id === state.currentUserId && a.enabled) ?? null : null;
  if (required && !user) fail(401, "Cần đăng nhập.");
  return user;
}

function requireOfficer(user: StoredAccount): void {
  check(user.role === "commune_officer", 403, "Chỉ Quản lý toàn quyền (Cán bộ xã) mới có quyền thực hiện thao tác này.");
}

function canViewPlot(user: StoredAccount, plot: StoredPlot): boolean {
  if (user.role === "commune_officer") return true;
  if (user.role === "customer") return plot.customer_id === user.id;
  return plot.worker_id === user.id;
}

function projectPlot(plot: StoredPlot, officerView: boolean, partners: PartnerUnit[]): Plot {
  const partnerName = (id?: string | null) => (id ? partners.find((p) => p.id === id)?.name ?? null : null);
  const base: Plot = {
    season_id: plot.season_id,
    plot_id: plot.plot_id,
    zone: plot.zone,
    area_m2: plot.area_m2,
    treatment: plot.treatment,
    replication: plot.replication,
    latest_telemetry: plot.telemetry_history[0] ?? null,
    cameras: plot.cameras.map((c) => ({ ...c })),
    batches: plot.batches.map((b) => ({
      ...b,
      published: Boolean(b.published),
      milling_unit_name: partnerName(b.milling_unit_id) ?? b.milling_unit_name ?? null,
      packaging_unit_name: partnerName(b.packaging_unit_id) ?? b.packaging_unit_name ?? null,
      shipping_unit_name: partnerName(b.shipping_unit_id) ?? b.shipping_unit_name ?? null,
    })),
  };
  if (officerView) {
    base.worker_id = plot.worker_id ?? null;
    base.customer_id = plot.customer_id ?? null;
    base.devices = [...plot.devices];
  }
  return base;
}

function readPublicQr(state: DemoState, code: string): QrTraceData {
  for (const plot of state.plots) {
    const batch = plot.batches.find((b) => b.qr_code === code && Boolean(b.published));
    if (!batch) continue;
    const season = state.seasons.find((s) => s.id === plot.season_id);
    const findPartner = (id?: string | null) => (id ? state.partners.find((p) => p.id === id) ?? null : null);
    const mill = findPartner(batch.milling_unit_id);
    const pack = findPartner(batch.packaging_unit_id);
    const ship = findPartner(batch.shipping_unit_id);
    return {
      code: batch.qr_code,
      batch_id: batch.batch_id,
      season_id: plot.season_id,
      season_label: season?.label ?? plot.season_id,
      crop_type: season?.crop_type ?? "",
      seed_variety: season?.seed_variety ?? "",
      seed_origin: season?.seed_origin ?? "",
      seed_lot_code: season?.seed_lot_code ?? "",
      seed_supplier: season?.seed_supplier ?? "",
      sowing_date: season?.sowing_date ?? "",
      plot_id: plot.plot_id,
      zone: plot.zone,
      area_m2: plot.area_m2,
      harvested_at: batch.harvested_at,
      weight_g: batch.weight_g,
      harvest_note: batch.harvest_note,
      latest_telemetry: plot.telemetry_history[0] ?? null,
      chain: {
        milling: mill
          ? { unit_id: mill.id, unit_name: mill.name, unit_address: mill.address, handed_at: batch.milling_handed_at, milled_weight_g: batch.milled_weight_g, note: batch.milling_note }
          : null,
        packaging: pack
          ? { unit_id: pack.id, unit_name: pack.name, unit_address: pack.address, packaged_at: batch.packaged_at, pack_count: batch.pack_count, pack_spec: batch.pack_spec, note: batch.packaging_note }
          : null,
        shipping: ship
          ? { unit_id: ship.id, unit_name: ship.name, unit_address: ship.address, shipped_at: batch.shipped_at, tracking_code: batch.tracking_code, delivery_status: batch.delivery_status, note: batch.shipping_note }
          : null,
      },
    };
  }
  fail(404, "Chưa công bố lô này.");
}

export async function demoOpsApi<T>(rawPath: string, data?: object): Promise<T> {
  const path = rawPath.split("?")[0];
  const post = data !== undefined;
  const body = (data ?? {}) as Record<string, unknown>;
  const state = loadState();

  if (!post && path === "status") {
    return { ready: state.accounts.length > 0, authenticated: Boolean(currentUser(state, false)) } as T;
  }

  const qrMatch = /^qr\/([A-Za-z0-9_-]{8,100})$/.exec(path);
  if (!post && qrMatch) {
    return readPublicQr(state, qrMatch[1]) as T;
  }

  if (post && path === "login") {
    const login = cleanText(body.login, 3, 48, "Tên đăng nhập không hợp lệ.").toLowerCase();
    const password = cleanText(body.password, 12, 128, "Mật khẩu cần từ 12 ký tự.");
    const found = state.accounts.find((a) => a.login === login && a.password === password);
    check(found && Boolean(found.enabled), 401, "Sai tên đăng nhập, mật khẩu hoặc tài khoản đã bị khóa.");
    state.currentUserId = found.id;
    saveState(state);
    return { id: found.id, name: found.name, role: found.role } as T;
  }

  const user = currentUser(state, true)!;
  const officerView = user.role === "commune_officer";

  if (!post) {
    if (path === "me") return { id: user.id, name: user.name, role: user.role } as T;
    if (path === "seasons") return state.seasons.map((s) => ({ ...s })) as T;
    if (path === "accounts") {
      requireOfficer(user);
      return state.accounts.map(({ password: _pw, ...rest }) => ({ ...rest })) as T;
    }
    if (path === "partners") {
      return [...state.partners]
        .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name))
        .map((p) => ({ ...p, active: Boolean(p.active) })) as T;
    }
    const telMatch = /^plots\/([0-9]{4}-[XH])\/([A-Z0-9-]{2,12})\/telemetry$/.exec(path);
    if (telMatch) {
      const plot = state.plots.find((p) => p.season_id === telMatch[1] && p.plot_id === telMatch[2]);
      check(plot && canViewPlot(user, plot), officerView ? 404 : 403, officerView ? "Không tìm thấy ô trong vụ này." : "Không có quyền xem ô trong vụ này.");
      return { plot_id: plot.plot_id, season_id: plot.season_id, latest: plot.telemetry_history[0] ?? null, history: plot.telemetry_history.slice(0, 20) } as T;
    }
    const plotMatch = /^plots\/([0-9]{4}-[XH])(?:\/([A-Z0-9-]{2,12}))?$/.exec(path);
    if (plotMatch) {
      const [, seasonId, plotId] = plotMatch;
      if (plotId) {
        const plot = state.plots.find((p) => p.season_id === seasonId && p.plot_id === plotId);
        check(plot && canViewPlot(user, plot), officerView ? 404 : 403, officerView ? "Không tìm thấy ô trong vụ này." : "Không có quyền xem ô trong vụ này.");
        return projectPlot(plot, officerView, state.partners) as T;
      }
      return state.plots
        .filter((p) => p.season_id === seasonId && canViewPlot(user, p))
        .map((p) => projectPlot(p, officerView, state.partners)) as T;
    }
    fail(404, "Không tìm thấy chức năng.");
  }

  if (path === "logout") {
    state.currentUserId = null;
    saveState(state);
    return { ok: true } as T;
  }

  requireOfficer(user);

  if (path === "accounts") {
    const name = cleanText(body.name, 2, 80, "Họ tên cần từ 2 đến 80 ký tự.");
    const login = cleanText(body.login, 3, 48, "Tên đăng nhập không hợp lệ.").toLowerCase();
    check(/^[a-z0-9][a-z0-9._-]{2,47}$/.test(login), 400, "Tên đăng nhập chỉ nhận chữ thường, số, ., -, _.");
    const role = body.role as Role;
    check(ROLES.includes(role), 400, "Vai trò không hợp lệ.");
    const password = cleanText(body.password, 12, 128, "Mật khẩu cần từ 12 ký tự.");
    check(!state.accounts.some((a) => a.login === login), 409, "Tên đăng nhập đã tồn tại.");
    const id = nextUuid(state);
    state.accounts.push({ id, name, login, password, role, enabled: true });
    saveState(state);
    return { id } as T;
  }

  const accMatch = /^accounts\/([a-f0-9-]{36})$/.exec(path);
  if (accMatch) {
    check(accMatch[1] !== user.id && typeof body.enabled === "boolean", 400, "Không thể tự khóa tài khoản.");
    const target = state.accounts.find((a) => a.id === accMatch[1]);
    check(target, 404, "Không có tài khoản.");
    target.enabled = body.enabled;
    saveState(state);
    return { ok: true } as T;
  }

  const seasonMatch = /^seasons\/([0-9]{4}-[XH])$/.exec(path);
  if (seasonMatch) {
    const season = state.seasons.find((s) => s.id === seasonMatch[1]);
    check(season, 404, "Không tìm thấy vụ mùa.");
    season.crop_type = cleanText(body.crop_type, 1, 80, "Vụ sản xuất không hợp lệ.");
    season.seed_variety = cleanText(body.seed_variety, 1, 80, "Tên giống lúa không hợp lệ.");
    season.seed_origin = cleanText(body.seed_origin, 1, 160, "Nguồn gốc giống không hợp lệ.");
    season.seed_lot_code = cleanText(body.seed_lot_code, 1, 80, "Mã lô giống không hợp lệ.");
    season.seed_supplier = cleanText(body.seed_supplier, 1, 160, "Đơn vị cung ứng giống không hợp lệ.");
    season.sowing_date = cleanText(body.sowing_date, 4, 32, "Ngày gieo sạ không hợp lệ.");
    saveState(state);
    return { ok: true, ...season } as T;
  }

  if (path === "partners") {
    const kind = body.kind as PartnerKind;
    check(PARTNER_KINDS.includes(kind), 400, "Loại đơn vị chỉ nhận milling, packaging hoặc shipping.");
    const name = cleanText(body.name, 2, 120, "Tên đơn vị cần từ 2 đến 120 ký tự.");
    const contact = optionalText(body.contact, 160, "Thông tin liên hệ tối đa 160 ký tự.");
    const address = optionalText(body.address, 240, "Địa chỉ tối đa 240 ký tự.");
    const id = `partner-${kind}-${++state.seq}`;
    state.partners.push({ id, kind, name, contact, address, active: true });
    saveState(state);
    return { id } as T;
  }

  const partnerMatch = /^partners\/([A-Za-z0-9_-]{1,64})$/.exec(path);
  if (partnerMatch) {
    check(typeof body.active === "boolean", 400, "Trạng thái hoạt động phải là true hoặc false.");
    const unit = state.partners.find((p) => p.id === partnerMatch[1]);
    check(unit, 404, "Không tìm thấy đơn vị đối tác.");
    unit.active = body.active;
    saveState(state);
    return { ok: true } as T;
  }

  const camRemove = /^plots\/([0-9]{4}-[XH])\/([A-Z0-9-]{2,12})\/cameras\/([A-Za-z0-9_-]{1,64})\/remove$/.exec(path);
  if (camRemove) {
    const plot = state.plots.find((p) => p.season_id === camRemove[1] && p.plot_id === camRemove[2]);
    check(plot, 404, "Không tìm thấy ô trong vụ này.");
    const idx = plot.cameras.findIndex((c) => c.id === camRemove[3]);
    check(idx >= 0, 404, "Không tìm thấy camera trên ô này.");
    plot.cameras.splice(idx, 1);
    saveState(state);
    return { ok: true } as T;
  }

  const plotAct = /^plots\/([0-9]{4}-[XH])\/([A-Z0-9-]{2,12})\/(duty|device|slot|telemetry|cameras|harvest)$/.exec(path);
  if (plotAct) {
    const [, seasonId, plotId, act] = plotAct;
    const plot = state.plots.find((p) => p.season_id === seasonId && p.plot_id === plotId);
    check(plot, 404, "Không tìm thấy ô trong vụ này.");

    if (act === "duty") {
      if (body.userId === null || body.userId === "") {
        plot.worker_id = null;
      } else {
        const person = state.accounts.find((a) => a.id === body.userId && Boolean(a.enabled));
        check(person && (person.role === "farmer" || person.role === "coop_tech"), 400, "Chọn kỹ thuật viên hoặc nông dân.");
        plot.worker_id = person.id;
      }
      saveState(state);
      return { ok: true } as T;
    }

    if (act === "slot") {
      const person = state.accounts.find((a) => a.id === body.userId && Boolean(a.enabled));
      check(plot.zone === "A" && person?.role === "customer", 400, "Chỉ cấp suất khu A cho khách hàng.");
      check(!plot.customer_id, 409, "Ô đã có khách hàng.");
      plot.customer_id = person.id;
      saveState(state);
      return { ok: true } as T;
    }

    if (act === "device") {
      const device = String(body.device ?? "");
      check(/^GW01\/NODE[1-4]$/.test(device), 400, "Mã thiết bị LoRa không hợp lệ.");
      for (const p of state.plots) {
        if (p.season_id === seasonId) p.devices = p.devices.filter((d) => d !== device);
      }
      plot.devices.push(device);
      saveState(state);
      return { ok: true } as T;
    }

    if (act === "telemetry") {
      let readings: LoraSensorReading;
      let defaultDevice = "GW01/MANUAL";
      if (typeof body.webDataLine === "string") {
        const parsed = parseWebDataLine(body.webDataLine);
        readings = parsed.readings;
        defaultDevice = `GW01/NODE${parsed.nodeId}`;
      } else {
        readings = validateReadings(body.readings);
      }
      const devRaw = typeof body.device === "string" && body.device.trim() ? body.device.trim() : defaultDevice;
      check(/^[A-Za-z0-9._/-]{1,48}$/.test(devRaw), 400, "Mã thiết bị không hợp lệ.");
      const measured_at = Date.now();
      plot.telemetry_history.unshift({ measured_at, device: devRaw, readings });
      saveState(state);
      return { ok: true, measured_at } as T;
    }

    if (act === "cameras") {
      const name = cleanText(body.name, 1, 80, "Tên camera cần từ 1 đến 80 ký tự.");
      const stream_url = validateStreamUrl(body.stream_url);
      const position_label = optionalText(body.position_label, 120, "Vị trí camera tối đa 120 ký tự.");
      const status = body.status === undefined ? "online" : body.status;
      check(status === "online" || status === "offline", 400, "Trạng thái camera chỉ nhận online hoặc offline.");
      const id = `cam-${++state.seq}`;
      plot.cameras.push({ id, name, stream_url, position_label, status, added_at: Date.now() });
      saveState(state);
      return { id } as T;
    }

    const weight_g = positiveInt(body.weight_g, 100000000, "Khối lượng thu hoạch (gram) phải lớn hơn 0.");
    const harvest_note = optionalText(body.harvest_note, 500, "Ghi chú thu hoạch tối đa 500 ký tự.");
    const tag = seasonId.replace(/-/g, "");
    const suffix = (++state.seq).toString(16).toUpperCase().padStart(4, "0");
    const batch_id = `BATCH-${tag}-${plotId}-${suffix}`;
    const qr_code = `LG-${tag}-${plotId}-${suffix}`;
    plot.batches.unshift({
      batch_id,
      harvested_at: Date.now(),
      weight_g,
      harvest_note,
      qr_code,
      published: false,
      delivery_status: "pending",
    });
    saveState(state);
    return { batch_id, qr_code } as T;
  }

  const stageMatch = /^batches\/([A-Za-z0-9_-]{3,80})\/stage$/.exec(path);
  if (stageMatch) {
    const stage = body.stage;
    check(stage === "milling" || stage === "packaging" || stage === "shipping" || stage === "publish", 400, "Chặng cập nhật không hợp lệ.");
    let batch: HarvestBatch | undefined;
    for (const p of state.plots) {
      batch = p.batches.find((b) => b.batch_id === stageMatch[1]);
      if (batch) break;
    }
    check(batch, 404, "Không tìm thấy lô thu hoạch.");

    const requirePartner = (kind: PartnerKind): PartnerUnit => {
      const pid = String(body.partner_unit_id ?? "");
      const unit = state.partners.find((u) => u.id === pid);
      check(unit, 400, "Không tìm thấy đơn vị đối tác.");
      check(Boolean(unit.active), 400, "Đơn vị đối tác hiện đang tạm ngưng hoạt động.");
      check(unit.kind === kind, 400, "Loại đơn vị đối tác không khớp chặng bàn giao.");
      return unit;
    };

    const now = Date.now();
    if (stage === "milling") {
      const unit = requirePartner("milling");
      const rawW = body.weight_g !== undefined ? body.weight_g : body.milled_weight_g;
      batch.milling_unit_id = unit.id;
      batch.milling_unit_name = unit.name;
      batch.milling_handed_at = now;
      batch.milled_weight_g = rawW == null ? null : positiveInt(rawW, 100000000, "Khối lượng gạo sau xay (gram) phải lớn hơn 0.");
      batch.milling_note = optionalText(body.note, 500, "Ghi chú xay lúa tối đa 500 ký tự.");
    } else if (stage === "packaging") {
      const unit = requirePartner("packaging");
      batch.packaging_unit_id = unit.id;
      batch.packaging_unit_name = unit.name;
      batch.packaged_at = now;
      batch.pack_count = body.pack_count == null ? null : positiveInt(body.pack_count, 1000000, "Số lượng túi đóng gói phải lớn hơn 0.");
      batch.pack_spec = optionalText(body.pack_spec, 160, "Quy cách đóng gói tối đa 160 ký tự.");
      batch.packaging_note = optionalText(body.note, 500, "Ghi chú đóng gói tối đa 500 ký tự.");
    } else if (stage === "shipping") {
      const unit = requirePartner("shipping");
      const status = (body.delivery_status === undefined ? "in_transit" : body.delivery_status) as DeliveryStatus;
      check(DELIVERY_STATUSES.includes(status), 400, "Trạng thái vận chuyển không hợp lệ.");
      batch.shipping_unit_id = unit.id;
      batch.shipping_unit_name = unit.name;
      batch.shipped_at = now;
      batch.tracking_code = optionalText(body.tracking_code, 80, "Mã vận đơn tối đa 80 ký tự.");
      batch.delivery_status = status;
      batch.shipping_note = optionalText(body.note, 500, "Ghi chú vận chuyển tối đa 500 ký tự.");
    } else {
      check(typeof body.published === "boolean", 400, "Trạng thái công bố QR phải là true hoặc false.");
      batch.published = body.published;
    }
    saveState(state);
    return { ok: true } as T;
  }

  fail(404, "Không tìm thấy chức năng.");
}

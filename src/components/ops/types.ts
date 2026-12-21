import type { LoraSensorReading } from "@/lib/lora-protocol";
import { demoOpsApi } from "./demo-store";

export type OpsTransport = "server" | "demo";
let activeTransport: OpsTransport = "server";

export function setOpsTransport(mode: OpsTransport): void {
  activeTransport = mode;
}

export function getOpsTransport(): OpsTransport {
  return activeTransport;
}

export type Role = "commune_officer" | "coop_tech" | "farmer" | "customer";
export type PartnerKind = "milling" | "packaging" | "shipping";
export type DeliveryStatus = "pending" | "in_transit" | "delivered";

export interface User {
  id: string;
  name: string;
  role: Role;
}

export interface Person extends User {
  login: string;
  enabled: boolean | number;
}

export interface Season {
  id: string;
  label: string;
  model?: string;
  crop_type?: string | null;
  seed_variety?: string | null;
  seed_origin?: string | null;
  seed_lot_code?: string | null;
  seed_supplier?: string | null;
  sowing_date?: string | null;
}

export interface PlotTelemetry {
  measured_at: number | string;
  device: string;
  readings: LoraSensorReading;
}

export interface PlotCamera {
  id: string;
  name: string;
  stream_url: string;
  position_label: string;
  status: "online" | "offline";
  added_at: number | string;
}

export interface HarvestBatch {
  batch_id: string;
  harvested_at: number | string;
  weight_g: number;
  harvest_note: string;
  qr_code: string;
  published: boolean | number;
  milling_unit_id?: string | null;
  milling_unit_name?: string | null;
  milling_handed_at?: number | string | null;
  milled_weight_g?: number | null;
  milling_note?: string | null;
  packaging_unit_id?: string | null;
  packaging_unit_name?: string | null;
  packaged_at?: number | string | null;
  pack_count?: number | null;
  pack_spec?: string | null;
  packaging_note?: string | null;
  shipping_unit_id?: string | null;
  shipping_unit_name?: string | null;
  shipped_at?: number | string | null;
  tracking_code?: string | null;
  delivery_status?: DeliveryStatus | null;
  shipping_note?: string | null;
}

export interface Plot {
  season_id?: string;
  plot_id: string;
  zone: string;
  area_m2: number;
  treatment?: string | null;
  replication?: number | null;
  worker_id?: string | null;
  customer_id?: string | null;
  devices?: string[];
  latest_telemetry?: PlotTelemetry | null;
  cameras?: PlotCamera[];
  batches?: HarvestBatch[];
}

export interface PartnerUnit {
  id: string;
  kind: PartnerKind;
  name: string;
  contact: string;
  address: string;
  active: boolean | number;
}

export interface QrChainStage {
  unit_id?: string | null;
  unit_name?: string | null;
  unit_address?: string | null;
  name?: string | null;
  contact?: string | null;
  address?: string | null;
  handed_at?: number | string | null;
  milling_handed_at?: number | string | null;
  packaged_at?: number | string | null;
  shipped_at?: number | string | null;
  weight_g?: number | null;
  milled_weight_g?: number | null;
  pack_count?: number | null;
  pack_spec?: string | null;
  tracking_code?: string | null;
  delivery_status?: DeliveryStatus | null;
  note?: string | null;
  milling_note?: string | null;
  packaging_note?: string | null;
  shipping_note?: string | null;
}

export interface QrTraceData {
  code: string;
  batch_id: string;
  season_id: string;
  season_label?: string | null;
  crop_type?: string | null;
  seed_variety?: string | null;
  seed_origin?: string | null;
  seed_lot_code?: string | null;
  seed_supplier?: string | null;
  sowing_date?: string | null;
  plot_id: string;
  zone?: string | null;
  area_m2?: number | null;
  harvested_at?: number | string | null;
  weight_g?: number | null;
  harvest_note?: string | null;
  latest_telemetry?: PlotTelemetry | null;
  chain?: {
    milling?: QrChainStage | null;
    packaging?: QrChainStage | null;
    shipping?: QrChainStage | null;
  };
}

export interface Session {
  user: User;
  seasons: Season[];
  people: Person[];
  partners: PartnerUnit[];
  season: string;
  plots: Plot[];
}

export type SaveFn = (path: string, data: object, success: string) => Promise<boolean>;

export class Failure extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function opsApi<T>(path: string, data?: object): Promise<T> {
  if (activeTransport === "demo") {
    try {
      return await demoOpsApi<T>(path, data);
    } catch (err) {
      if (err instanceof Error && "status" in err) {
        const status = (err as Error & { status?: unknown }).status;
        if (typeof status === "number") throw new Failure(status, err.message);
      }
      throw err;
    }
  }
  const response = await fetch("/api/ops/" + path, {
    method: data ? "POST" : "GET",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
    headers: { "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  });
  let result: Record<string, unknown> = {};
  try {
    result = (await response.json()) as Record<string, unknown>;
  } catch {
    if (!response.ok) throw new Failure(response.status, "Máy chủ vận hành trả về dữ liệu không hợp lệ.");
  }
  if (!response.ok) {
    const msg = typeof result.error === "string" && result.error ? result.error : `Lỗi máy chủ (${response.status}).`;
    throw new Failure(response.status, msg);
  }
  return result as unknown as T;
}

export function isOfficer(user: Pick<User, "role">): boolean {
  return user.role === "commune_officer";
}

export function roleBadgeLabel(role: Role): string {
  if (role === "commune_officer") return "Quản lý toàn quyền";
  if (role === "customer") return "Khách hàng";
  return "Quản lý ô đất";
}

export function roleFullLabel(role: Role): string {
  switch (role) {
    case "commune_officer":
      return "Quản lý toàn quyền (toàn bộ hệ thống)";
    case "farmer":
      return "Quản lý ô đất (chỉ xem ô được phân công)";
    case "coop_tech":
      return "Quản lý ô đất · Kỹ thuật viên HTX";
    case "customer":
      return "Khách hàng (suất Hạt gạo tôi trồng)";
  }
}

export const PARTNER_KIND_LABELS: Record<PartnerKind, string> = {
  milling: "Đơn vị xay lúa",
  packaging: "Đơn vị đóng gói",
  shipping: "Đơn vị vận chuyển",
};

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  pending: "Chờ xuất kho",
  in_transit: "Đang vận chuyển",
  delivered: "Đã giao hàng",
};

export interface SensorFieldMeta {
  key: keyof LoraSensorReading;
  label: string;
  shortLabel: string;
  unit: string;
  min: number;
  max: number;
  step: string;
  decimals: number;
  defaultValue: number;
}

export const SENSOR_FIELDS: readonly SensorFieldMeta[] = [
  { key: "airTemp", label: "Nhiệt độ không khí", shortLabel: "Nhiệt độ KK", unit: "°C", min: -10, max: 80, step: "0.1", decimals: 1, defaultValue: 29.5 },
  { key: "airHumidity", label: "Độ ẩm không khí", shortLabel: "Độ ẩm KK", unit: "%", min: 0, max: 100, step: "0.1", decimals: 1, defaultValue: 78.0 },
  { key: "soil", label: "Độ ẩm đất", shortLabel: "Độ ẩm đất", unit: "%", min: 0, max: 100, step: "1", decimals: 0, defaultValue: 72 },
  { key: "ph", label: "Độ pH nước", shortLabel: "pH nước", unit: "pH", min: 0, max: 14, step: "0.01", decimals: 2, defaultValue: 6.4 },
  { key: "waterTemp", label: "Nhiệt độ nước", shortLabel: "Nhiệt độ nước", unit: "°C", min: 0, max: 60, step: "0.1", decimals: 1, defaultValue: 27.2 },
  { key: "lux", label: "Cường độ ánh sáng", shortLabel: "Ánh sáng", unit: "lux", min: 0, max: 200000, step: "1", decimals: 0, defaultValue: 42500 },
  { key: "uv", label: "Chỉ số UV", shortLabel: "Chỉ số UV", unit: "UV", min: 0, max: 20, step: "0.1", decimals: 1, defaultValue: 5.2 },
  { key: "gas", label: "Khí gas môi trường", shortLabel: "Khí gas", unit: "ADC", min: 0, max: 1023, step: "1", decimals: 0, defaultValue: 215 },
  { key: "pm25", label: "Bụi mịn PM2.5", shortLabel: "Bụi PM2.5", unit: "µg/m³", min: 0, max: 1000, step: "0.1", decimals: 1, defaultValue: 18.4 },
];

export function formatSensorValue(field: SensorFieldMeta, value: number | undefined | null): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  if (field.decimals === 0) return Math.round(value).toLocaleString("vi-VN");
  return value.toLocaleString("vi-VN", {
    minimumFractionDigits: field.decimals,
    maximumFractionDigits: field.decimals,
  });
}

export function formatTimestamp(value?: number | string | null): string {
  if (value === null || value === undefined || value === "") return "Chưa cập nhật";
  let ms: number;
  if (typeof value === "number") {
    ms = value < 1e12 ? value * 1000 : value;
  } else {
    const asNum = Number(value);
    if (Number.isFinite(asNum) && /^\d+$/.test(value.trim())) {
      ms = asNum < 1e12 ? asNum * 1000 : asNum;
    } else {
      ms = Date.parse(value);
    }
  }
  if (!Number.isFinite(ms)) return String(value);
  return new Date(ms).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatWeight(weightG?: number | null): string {
  if (typeof weightG !== "number" || !Number.isFinite(weightG) || weightG <= 0) return "—";
  const kg = weightG / 1000;
  return `${kg.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} kg (${Math.round(weightG).toLocaleString("vi-VN")} g)`;
}

export function safeStreamUrl(url?: string | null): string | null {
  const trimmed = (url ?? "").trim();
  if (!trimmed) return null;
  if (/^(https?:|rtsp:)\/\//i.test(trimmed)) return trimmed;
  return null;
}

export const DEMO_QR_CODE = "LG-2028X-A01-DEMO";

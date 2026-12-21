"use client";

import { useState, type FormEvent } from "react";
import {
  Activity,
  Check,
  CloudSun,
  Droplets,
  Flame,
  Gauge,
  Plus,
  Sun,
  Thermometer,
  Waves,
  Wind,
  X,
} from "lucide-react";
import { parseLoraWebDataLine, type LoraSensorReading } from "@/lib/lora-protocol";
import { SENSOR_FIELDS, formatSensorValue, formatTimestamp, type Plot, type SaveFn } from "./types";

interface Props {
  basePath: string;
  plot: Plot;
  canEdit: boolean;
  save: SaveFn;
}

function sensorIcon(key: keyof LoraSensorReading) {
  switch (key) {
    case "airTemp":
    case "waterTemp":
      return <Thermometer size={15} aria-hidden="true" />;
    case "airHumidity":
      return <Droplets size={15} aria-hidden="true" />;
    case "soil":
      return <Waves size={15} aria-hidden="true" />;
    case "ph":
      return <Gauge size={15} aria-hidden="true" />;
    case "lux":
      return <Sun size={15} aria-hidden="true" />;
    case "uv":
      return <CloudSun size={15} aria-hidden="true" />;
    case "gas":
      return <Flame size={15} aria-hidden="true" />;
    case "pm25":
      return <Wind size={15} aria-hidden="true" />;
  }
}

function sensorTone(key: keyof LoraSensorReading, value: number): "ok" | "warn" | "alert" {
  if (key === "soil") return value < 35 ? "alert" : value < 55 ? "warn" : "ok";
  if (key === "ph") return value < 5.0 || value > 8.0 ? "alert" : value < 5.5 || value > 7.5 ? "warn" : "ok";
  if (key === "airTemp") return value > 38 ? "alert" : value > 35 ? "warn" : "ok";
  if (key === "pm25") return value > 75 ? "alert" : value > 35 ? "warn" : "ok";
  return "ok";
}

export function PlotTelemetryCard({ basePath, plot, canEdit, save }: Props) {
  const telemetry = plot.latest_telemetry ?? null;
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"webdata" | "manual">("webdata");
  const [webDataError, setWebDataError] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setWebDataError("");
    const fd = new FormData(e.currentTarget);
    const device = String(fd.get("device") ?? "").trim() || plot.devices?.[0] || "GW01/NODE1";

    if (mode === "webdata") {
      const line = String(fd.get("webDataLine") ?? "").trim();
      const parsed = parseLoraWebDataLine(line);
      if (!parsed.ok) {
        setWebDataError(parsed.error);
        return;
      }
      const ok = await save(
        `${basePath}telemetry`,
        { device, webDataLine: line },
        `Đã nạp dữ liệu 9 chỉ số LoRa cho ô ${plot.plot_id}.`
      );
      if (ok) setOpen(false);
      return;
    }

    const readings = Object.fromEntries(
      SENSOR_FIELDS.map((f) => [f.key, Number(fd.get(f.key))])
    ) as unknown as LoraSensorReading;

    const ok = await save(
      `${basePath}telemetry`,
      { device, readings },
      `Đã cập nhật 9 chỉ số môi trường cho ô ${plot.plot_id}.`
    );
    if (ok) setOpen(false);
  }

  return (
    <section className="ops-card ops-stack" aria-label="Thông số môi trường 9 chỉ số LoRa">
      <div className="ops-row">
        <div>
          <h3 className="ops-card-title">
            <Activity size={18} aria-hidden="true" />
            Thông số môi trường (9 chỉ số LoRa)
          </h3>
          <p className="ops-num">
            {telemetry
              ? `Thiết bị ${telemetry.device} · Cập nhật lúc ${formatTimestamp(telemetry.measured_at)}`
              : "Chưa có bản ghi cảm biến mới nhất cho ô này"}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            className="ops-btn-sm"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
            {open ? "Đóng" : "Cập nhật / Nạp WEB_DATA"}
          </button>
        )}
      </div>

      {telemetry ? (
        <div className="ops-sensor-grid">
          {SENSOR_FIELDS.map((field) => {
            const rawVal = telemetry.readings[field.key];
            const tone = typeof rawVal === "number" ? sensorTone(field.key, rawVal) : "ok";
            return (
              <div key={field.key} className={`ops-sensor-tile ops-tone-${tone}`}>
                <span className="ops-sensor-label">
                  {sensorIcon(field.key)}
                  {field.shortLabel}
                </span>
                <strong className="ops-sensor-val">
                  {formatSensorValue(field, rawVal)}
                  <small>{field.unit}</small>
                </strong>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="ops-empty">
          <Activity size={20} aria-hidden="true" />
          <span>Chưa có dữ liệu cảm biến LoRa cho ô {plot.plot_id}.</span>
        </div>
      )}

      {canEdit && open && (
        <form className="ops-subform" onSubmit={onSubmit}>
          <div className="ops-row">
            <h4>Nạp dữ liệu môi trường cho ô {plot.plot_id}</h4>
            <div className="ops-segmented" role="group" aria-label="Chế độ nhập cảm biến">
              <button
                type="button"
                aria-pressed={mode === "webdata"}
                onClick={() => { setMode("webdata"); setWebDataError(""); }}
              >
                Dán chuỗi WEB_DATA
              </button>
              <button
                type="button"
                aria-pressed={mode === "manual"}
                onClick={() => { setMode("manual"); setWebDataError(""); }}
              >
                Nhập tay 9 chỉ số
              </button>
            </div>
          </div>

          <label>
            Mã thiết bị gửi (Gateway/Node)
            <input
              name="device"
              maxLength={40}
              defaultValue={plot.devices?.[0] ?? telemetry?.device ?? "GW01/NODE1"}
              placeholder="VD: GW01/NODE1"
            />
          </label>

          {mode === "webdata" ? (
            <label>
              Chuỗi WEB_DATA chuẩn LoRa (12 trường) hoặc gói Slave (10 trường)
              <input
                name="webDataLine"
                required
                defaultValue="WEB_DATA,NODE1,A,29.5,78.0,72,6.40,27.2,42500,5.2,215,18.4"
                placeholder="WEB_DATA,NODE1,A,29.5,78.0,72,6.40,27.2,42500,5.2,215,18.4"
              />
            </label>
          ) : (
            <div className="ops-form-grid ops-form-grid-3">
              {SENSOR_FIELDS.map((field) => (
                <label key={field.key}>
                  {field.shortLabel} ({field.unit})
                  <input
                    name={field.key}
                    type="number"
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    required
                    defaultValue={telemetry?.readings[field.key] ?? field.defaultValue}
                  />
                </label>
              ))}
            </div>
          )}

          {webDataError && <p role="alert">{webDataError}</p>}

          <div className="ops-actions">
            <button type="submit" className="ops-primary ops-btn-sm">
              <Check size={15} aria-hidden="true" />
              Lưu bản ghi đo cảm biến
            </button>
            <button type="button" className="ops-btn-sm" onClick={() => setOpen(false)}>
              Hủy
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

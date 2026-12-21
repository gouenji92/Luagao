"use client";

import { useState, type FormEvent } from "react";
import {
  CameraOff,
  Check,
  ExternalLink,
  Plus,
  Radio,
  Trash2,
  UserCheck,
  Video,
  X,
} from "lucide-react";
import { PlotTelemetryCard } from "./PlotTelemetryCard";
import { SupplyChainPanel } from "./SupplyChainPanel";
import {
  formatTimestamp,
  isOfficer,
  safeStreamUrl,
  type Plot,
  type SaveFn,
  type Session,
} from "./types";

interface Props {
  session: Session;
  plot: Plot;
  save: SaveFn;
  onOpenQr: (code: string) => void;
}

export function PlotDetailPanel({ session, plot, save, onOpenQr }: Props) {
  const admin = isOfficer(session.user);
  const base = `plots/${session.season}/${plot.plot_id}/`;
  const seasonObj = session.seasons.find((s) => s.id === session.season);
  const cameras = plot.cameras ?? [];

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraUrlError, setCameraUrlError] = useState("");
  const [device, setDevice] = useState(plot.devices?.[0] ?? "GW01/NODE1");

  const activePeople = session.people.filter((p) => Boolean(p.enabled));
  const assignedWorker = plot.worker_id ? session.people.find((p) => p.id === plot.worker_id) : undefined;
  const customerObj = plot.customer_id ? session.people.find((p) => p.id === plot.customer_id) : undefined;
  const deviceHolder = session.plots.find((p) => p.devices?.includes(device));

  async function submitCamera(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCameraUrlError("");
    const fd = new FormData(e.currentTarget);
    const streamUrl = String(fd.get("stream_url") ?? "").trim();
    if (streamUrl && !safeStreamUrl(streamUrl)) {
      setCameraUrlError("Đường dẫn camera phải bắt đầu bằng http://, https:// hoặc rtsp://.");
      return;
    }
    const ok = await save(
      `${base}cameras`,
      {
        name: String(fd.get("name") ?? "").trim(),
        position_label: String(fd.get("position_label") ?? "").trim(),
        stream_url: streamUrl,
        status: String(fd.get("status") ?? "online"),
      },
      `Đã thêm camera quan sát cho ô ${plot.plot_id}.`
    );
    if (ok) setCameraOpen(false);
  }

  function submitAssign(e: FormEvent<HTMLFormElement>, action: "duty" | "slot") {
    e.preventDefault();
    const userId = String(new FormData(e.currentTarget).get("userId") ?? "") || null;
    const msg =
      action === "duty"
        ? `Đã cập nhật người quản lý ô đất ${plot.plot_id}.`
        : `Đã cấp quyền xem suất ô ${plot.plot_id} cho khách hàng.`;
    void save(base + action, { userId }, msg);
  }

  return (
    <div className="ops-detail ops-stack">
      <section className="ops-card ops-plot-hero">
        <div className="ops-row">
          <div>
            <div className="ops-plot-badges">
              <span className="ops-pill ops-pill-dark">Ô {plot.plot_id}</span>
              <span className="ops-pill ops-pill-muted">Khu {plot.zone}</span>
              <span className="ops-pill ops-pill-muted ops-num">
                {plot.area_m2.toLocaleString("vi-VN")} m²
              </span>
              {plot.treatment && (
                <span className="ops-pill ops-pill-info">
                  {plot.treatment} · Nhắc {plot.replication}
                </span>
              )}
            </div>
            <h2>
              Chi tiết ô ruộng {plot.plot_id} · {seasonObj?.label ?? session.season}
            </h2>
          </div>
          <div className="ops-hero-meta">
            {admin && (
              <span className={assignedWorker ? "ops-pill ops-pill-ok" : "ops-pill ops-pill-warn"}>
                <UserCheck size={14} aria-hidden="true" />
                {assignedWorker
                  ? `Quản lý ô: ${assignedWorker.name}${!assignedWorker.enabled ? " (đã khóa)" : ""}`
                  : "Chưa phân công quản lý ô"}
              </span>
            )}
            {!!plot.devices?.length && (
              <span className="ops-pill ops-pill-info ops-mono">
                <Radio size={14} aria-hidden="true" />
                {plot.devices.join(", ")}
              </span>
            )}
          </div>
        </div>
      </section>

      <PlotTelemetryCard basePath={base} plot={plot} canEdit={admin} save={save} />

      <section className="ops-card ops-stack" aria-label="Camera quan sát ô đất">
        <div className="ops-row">
          <div>
            <h3 className="ops-card-title">
              <Video size={18} aria-hidden="true" />
              Camera quan sát ô đất ({cameras.length})
            </h3>
            <p>Bố trí linh hoạt theo từng ô ruộng · Không bắt buộc mọi ô đều gắn camera</p>
          </div>
          {admin && (
            <button
              type="button"
              className="ops-btn-sm"
              aria-expanded={cameraOpen}
              onClick={() => { setCameraOpen((v) => !v); setCameraUrlError(""); }}
            >
              {cameraOpen ? <X size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
              {cameraOpen ? "Đóng" : "Thêm camera"}
            </button>
          )}
        </div>

        {cameras.length === 0 ? (
          <div className="ops-empty">
            <CameraOff size={20} aria-hidden="true" />
            <span>Ô này chưa bố trí camera.</span>
          </div>
        ) : (
          <div className="ops-camera-list">
            {cameras.map((cam) => {
              const safeUrl = safeStreamUrl(cam.stream_url);
              const online = cam.status === "online";
              return (
                <div key={cam.id} className="ops-camera-item">
                  <div className="ops-camera-info">
                    <div className="ops-row">
                      <strong>{cam.name}</strong>
                      <span className={online ? "ops-pill ops-pill-ok" : "ops-pill ops-pill-danger"}>
                        {online ? "Trực tuyến" : "Ngoại tuyến"}
                      </span>
                    </div>
                    <p>
                      Vị trí: {cam.position_label || "Tại bờ ô"} · Gắn lúc {formatTimestamp(cam.added_at)}
                    </p>
                  </div>
                  <div className="ops-actions">
                    {safeUrl && (
                      <a className="ops-link-btn" href={safeUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink size={14} aria-hidden="true" />
                        Mở luồng xem
                      </a>
                    )}
                    {admin && (
                      <button
                        type="button"
                        className="ops-btn-sm ops-btn-danger"
                        onClick={() =>
                          void save(
                            `${base}cameras/${cam.id}/remove`,
                            {},
                            `Đã gỡ camera "${cam.name}" khỏi ô ${plot.plot_id}.`
                          )
                        }
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        Gỡ camera
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {admin && cameraOpen && (
          <form className="ops-subform" onSubmit={submitCamera}>
            <h4>Gắn camera quan sát vào ô {plot.plot_id}</h4>
            <div className="ops-form-grid">
              <label>
                Tên camera
                <input name="name" required maxLength={80} placeholder="VD: CAM-A01 Góc Đông Bắc" />
              </label>
              <label>
                Vị trí lắp đặt
                <input name="position_label" maxLength={100} placeholder="VD: Cọc QR đầu bờ Bắc" />
              </label>
              <label>
                Đường dẫn luồng xem (tuỳ chọn)
                <input name="stream_url" maxLength={300} placeholder="https://... hoặc rtsp://..." />
              </label>
              <label>
                Trạng thái hoạt động
                <select name="status" defaultValue="online">
                  <option value="online">Trực tuyến (online)</option>
                  <option value="offline">Ngoại tuyến (offline)</option>
                </select>
              </label>
            </div>
            {cameraUrlError && <p role="alert">{cameraUrlError}</p>}
            <div className="ops-actions">
              <button type="submit" className="ops-primary ops-btn-sm">
                <Check size={15} aria-hidden="true" />
                Lưu camera cho ô {plot.plot_id}
              </button>
              <button type="button" className="ops-btn-sm" onClick={() => setCameraOpen(false)}>
                Hủy
              </button>
            </div>
          </form>
        )}
      </section>

      <SupplyChainPanel
        seasonId={session.season}
        plot={plot}
        partners={session.partners}
        canEdit={admin}
        save={save}
        onOpenQr={onOpenQr}
      />

      {admin && (
        <section className="ops-card ops-stack" aria-label="Phân công phụ trách và gắn thiết bị LoRa">
          <h3 className="ops-card-title">
            <UserCheck size={18} aria-hidden="true" />
            Phân công quản lý ô &amp; Thiết bị LoRa
          </h3>
          <div className="ops-assign-grid">
            <form onSubmit={(e) => submitAssign(e, "duty")} className="ops-subform">
              <label>
                Người quản lý ô đất
                <select name="userId" defaultValue={plot.worker_id ?? ""}>
                  <option value="">Chưa phân công</option>
                  {session.people
                    .filter(
                      (p) =>
                        (Boolean(p.enabled) || p.id === plot.worker_id) &&
                        (p.role === "farmer" || p.role === "coop_tech")
                    )
                    .map((p) => (
                      <option key={p.id} disabled={!p.enabled} value={p.id}>
                        {p.name} · {p.login}
                        {!p.enabled ? " (đã khóa)" : ""}
                      </option>
                    ))}
                </select>
              </label>
              <button type="submit" className="ops-primary ops-btn-sm">Lưu phân công ô</button>
            </form>

            <div className="ops-subform">
              <label>
                Thiết bị cảm biến LoRa theo vụ
                <select value={device} onChange={(e) => setDevice(e.target.value)}>
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={`GW01/NODE${n}`}>GW01/NODE{n}</option>
                  ))}
                </select>
              </label>
              <p className="ops-muted">
                {deviceHolder ? `Đang gắn tại ô ${deviceHolder.plot_id}` : "Chưa gắn vào ô nào trong vụ này"}
              </p>
              <button
                type="button"
                className="ops-btn-sm"
                disabled={deviceHolder?.plot_id === plot.plot_id}
                onClick={() =>
                  void save(`${base}device`, { device }, `Đã gắn thiết bị ${device} vào ô ${plot.plot_id}.`)
                }
              >
                <Radio size={15} aria-hidden="true" />
                {deviceHolder?.plot_id === plot.plot_id
                  ? `Đã gắn tại ${plot.plot_id}`
                  : deviceHolder
                    ? `Chuyển từ ${deviceHolder.plot_id} sang ${plot.plot_id}`
                    : `Gắn vào ô ${plot.plot_id}`}
              </button>
            </div>

            {plot.zone === "A" && (
              <div className="ops-subform">
                {plot.customer_id ? (
                  <p>Suất &quot;Hạt gạo tôi trồng&quot;: <strong>{customerObj?.name ?? plot.customer_id}</strong></p>
                ) : (
                  <form className="ops-stack" onSubmit={(e) => submitAssign(e, "slot")}>
                    <label>
                      Khách mua suất ô {plot.plot_id}
                      <select required defaultValue="" name="userId">
                        <option value="" disabled>Chọn tài khoản khách hàng</option>
                        {activePeople
                          .filter((p) => p.role === "customer")
                          .map((p) => (
                            <option key={p.id} value={p.id}>{p.name} · {p.login}</option>
                          ))}
                      </select>
                    </label>
                    <button type="submit" className="ops-btn-sm">Cấp quyền xem ô {plot.plot_id}</button>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

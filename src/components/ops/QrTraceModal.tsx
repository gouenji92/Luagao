"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  CheckCircle2,
  Factory,
  LandPlot,
  Package,
  QrCode,
  Search,
  ShieldCheck,
  Sprout,
  Truck,
  Wheat,
  X,
} from "lucide-react";
import {
  DELIVERY_STATUS_LABELS,
  DEMO_QR_CODE,
  Failure,
  SENSOR_FIELDS,
  formatSensorValue,
  formatTimestamp,
  formatWeight,
  opsApi,
  type QrChainStage,
  type QrTraceData,
} from "./types";

interface Props {
  open: boolean;
  initialCode: string;
  onClose: () => void;
}

function stageUnitName(stage?: QrChainStage | null): string | null {
  if (!stage) return null;
  return stage.unit_name ?? stage.name ?? null;
}

export function QrTraceModal({ open, initialCode, onClose }: Props) {
  const [query, setQuery] = useState(initialCode || DEMO_QR_CODE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<QrTraceData | null>(null);

  const lookup = useCallback(async (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) {
      setError("Vui lòng nhập mã QR truy xuất cần tra cứu.");
      setData(null);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await opsApi<QrTraceData>(`qr/${encodeURIComponent(code)}`);
      setData(res);
    } catch (err) {
      setData(null);
      setError(
        err instanceof Failure
          ? err.message
          : "Không thể tra cứu mã QR lúc này. Kiểm tra lại kết nối máy chủ vận hành."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const code = (initialCode || DEMO_QR_CODE).trim();
    setQuery(code);
    void lookup(code);
  }, [open, initialCode, lookup]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void lookup(query);
  }

  const milling = data?.chain?.milling ?? null;
  const packaging = data?.chain?.packaging ?? null;
  const shipping = data?.chain?.shipping ?? null;

  return (
    <div
      className="ops-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="ops-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ops-qr-modal-title"
      >
        <div className="ops-modal-header">
          <div className="ops-modal-title-wrap">
            <span className="ops-pill ops-pill-ok">
              <QrCode size={14} aria-hidden="true" />
              Truy xuất công khai · 0 PII
            </span>
            <h2 id="ops-qr-modal-title">Phiếu truy xuất nguồn gốc lúa gạo ST25</h2>
          </div>
          <button type="button" className="ops-icon-btn" aria-label="Đóng cửa sổ truy xuất QR" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="ops-modal-body ops-stack">
          <form className="ops-qr-search" onSubmit={onSubmit}>
            <label className="ops-sr-only" htmlFor="ops-qr-input">
              Mã QR truy xuất
            </label>
            <input
              id="ops-qr-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Nhập mã QR (VD: ${DEMO_QR_CODE})`}
              autoComplete="off"
            />
            <button type="submit" className="ops-primary" disabled={loading}>
              <Search size={16} aria-hidden="true" />
              {loading ? "Đang tra cứu…" : "Tra cứu"}
            </button>
            <button
              type="button"
              className="ops-btn-sm"
              disabled={loading}
              onClick={() => {
                setQuery(DEMO_QR_CODE);
                void lookup(DEMO_QR_CODE);
              }}
            >
              Mã mẫu: {DEMO_QR_CODE}
            </button>
          </form>

          {error && <p role="alert">{error}</p>}

          {loading && !data && <p role="status">Đang tải hồ sơ truy xuất nguồn gốc từ cơ sở dữ liệu…</p>}

          {data && (
            <div className="ops-cert ops-stack">
              <div className="ops-cert-banner">
                <div className="ops-row">
                  <div className="ops-cert-badge">
                    <ShieldCheck size={20} aria-hidden="true" />
                    <div>
                      <strong>Chứng thực nguồn gốc đồng ruộng · Xã Đồng Tiến, Hà Tĩnh</strong>
                      <p>Mã QR: <span className="ops-mono">{data.code}</span> · Mẻ: <span className="ops-mono">{data.batch_id}</span></p>
                    </div>
                  </div>
                  <span className="ops-pill ops-pill-ok">
                    <CheckCircle2 size={14} aria-hidden="true" />
                    Đã công bố
                  </span>
                </div>
              </div>

              <div className="ops-cert-grid">
                <section className="ops-cert-box">
                  <h3>
                    <Sprout size={16} aria-hidden="true" />
                    Mùa vụ &amp; Nguồn giống lúa
                  </h3>
                  <dl className="ops-kv">
                    <div>
                      <dt>Mùa vụ</dt>
                      <dd>{data.season_label || data.season_id}</dd>
                    </div>
                    <div>
                      <dt>Vụ sản xuất</dt>
                      <dd>{data.crop_type || "Chưa cập nhật"}</dd>
                    </div>
                    <div>
                      <dt>Giống lúa</dt>
                      <dd><strong>{data.seed_variety || "ST25"}</strong></dd>
                    </div>
                    <div>
                      <dt>Nguồn giống</dt>
                      <dd>{data.seed_origin || "Chưa cập nhật"}</dd>
                    </div>
                    <div>
                      <dt>Mã lô giống</dt>
                      <dd className="ops-mono">{data.seed_lot_code || "Chưa cập nhật"}</dd>
                    </div>
                    <div>
                      <dt>Đơn vị cung ứng</dt>
                      <dd>{data.seed_supplier || "Chưa cập nhật"}</dd>
                    </div>
                    <div>
                      <dt>Ngày gieo sạ</dt>
                      <dd className="ops-num">{data.sowing_date || "Chưa cập nhật"}</dd>
                    </div>
                  </dl>
                </section>

                <section className="ops-cert-box">
                  <h3>
                    <LandPlot size={16} aria-hidden="true" />
                    Thông tin ô ruộng canh tác
                  </h3>
                  <dl className="ops-kv">
                    <div>
                      <dt>Mã ô ruộng</dt>
                      <dd className="ops-mono"><strong>{data.plot_id}</strong></dd>
                    </div>
                    <div>
                      <dt>Phân khu</dt>
                      <dd>{data.zone ? `Khu ${data.zone}` : "—"}</dd>
                    </div>
                    <div>
                      <dt>Diện tích ô</dt>
                      <dd className="ops-num">
                        {typeof data.area_m2 === "number" ? `${data.area_m2.toLocaleString("vi-VN")} m²` : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt>Ngày thu hoạch</dt>
                      <dd className="ops-num">{formatTimestamp(data.harvested_at)}</dd>
                    </div>
                    <div>
                      <dt>Sản lượng thu riêng ô</dt>
                      <dd className="ops-num"><strong>{formatWeight(data.weight_g)}</strong></dd>
                    </div>
                  </dl>
                </section>
              </div>

              {data.latest_telemetry && (
                <section className="ops-cert-box ops-stack">
                  <div className="ops-row">
                    <h3>
                      <Activity size={16} aria-hidden="true" />
                      Thông số môi trường đo tại ô (9 chỉ số LoRa)
                    </h3>
                    <span className="ops-muted ops-num">
                      Thiết bị {data.latest_telemetry.device} · {formatTimestamp(data.latest_telemetry.measured_at)}
                    </span>
                  </div>
                  <div className="ops-sensor-grid ops-sensor-grid-compact">
                    {SENSOR_FIELDS.map((f) => (
                      <div key={f.key} className="ops-sensor-tile">
                        <span className="ops-sensor-label">{f.shortLabel}</span>
                        <strong className="ops-sensor-val">
                          {formatSensorValue(f, data.latest_telemetry?.readings[f.key])}
                          <small>{f.unit}</small>
                        </strong>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="ops-cert-box ops-stack">
                <h3>Hành trình 4 chặng · Từ ô ruộng đến túi gạo</h3>
                <ol className="ops-chain-steps">
                  <li className="ops-chain-step ops-step-done">
                    <div className="ops-step-head">
                      <span className="ops-step-title">
                        <Wheat size={15} aria-hidden="true" />
                        Chặng 1 · Thu hoạch riêng ô {data.plot_id}
                      </span>
                      <span className="ops-num">{formatTimestamp(data.harvested_at)}</span>
                    </div>
                    <p className="ops-num">Khối lượng lúa tươi: <strong>{formatWeight(data.weight_g)}</strong></p>
                    {data.harvest_note && <p className="ops-note">{data.harvest_note}</p>}
                  </li>

                  <li className={`ops-chain-step ${stageUnitName(milling) ? "ops-step-done" : ""}`}>
                    <div className="ops-step-head">
                      <span className="ops-step-title">
                        <Factory size={15} aria-hidden="true" />
                        Chặng 2 · Xay xát gạo riêng mẻ
                      </span>
                      <span className="ops-num">
                        {formatTimestamp(milling?.milling_handed_at ?? milling?.handed_at)}
                      </span>
                    </div>
                    {stageUnitName(milling) ? (
                      <>
                        <p>
                          Đơn vị: <strong>{stageUnitName(milling)}</strong>
                          {(milling?.unit_address || milling?.address) ? ` · ${milling.unit_address ?? milling.address}` : ""}
                        </p>
                        <p className="ops-num">
                          Khối lượng gạo sau xay: <strong>{formatWeight(milling?.milled_weight_g ?? milling?.weight_g)}</strong>
                        </p>
                        {(milling?.milling_note || milling?.note) && (
                          <p className="ops-note">{milling.milling_note ?? milling.note}</p>
                        )}
                      </>
                    ) : (
                      <p className="ops-muted">Chưa cập nhật thông tin bàn giao xay lúa.</p>
                    )}
                  </li>

                  <li className={`ops-chain-step ${stageUnitName(packaging) ? "ops-step-done" : ""}`}>
                    <div className="ops-step-head">
                      <span className="ops-step-title">
                        <Package size={15} aria-hidden="true" />
                        Chặng 3 · Đóng gói &amp; Niêm phong tem QR
                      </span>
                      <span className="ops-num">{formatTimestamp(packaging?.packaged_at)}</span>
                    </div>
                    {stageUnitName(packaging) ? (
                      <>
                        <p>
                          Đơn vị: <strong>{stageUnitName(packaging)}</strong>
                          {(packaging?.unit_address || packaging?.address) ? ` · ${packaging.unit_address ?? packaging.address}` : ""}
                        </p>
                        <p className="ops-num">
                          Quy cách: <strong>{packaging?.pack_count?.toLocaleString("vi-VN") ?? "—"} túi</strong>
                          {packaging?.pack_spec ? ` · ${packaging.pack_spec}` : ""}
                        </p>
                        {(packaging?.packaging_note || packaging?.note) && (
                          <p className="ops-note">{packaging.packaging_note ?? packaging.note}</p>
                        )}
                      </>
                    ) : (
                      <p className="ops-muted">Chưa cập nhật thông tin đóng gói.</p>
                    )}
                  </li>

                  <li className={`ops-chain-step ${stageUnitName(shipping) ? "ops-step-done" : ""}`}>
                    <div className="ops-step-head">
                      <span className="ops-step-title">
                        <Truck size={15} aria-hidden="true" />
                        Chặng 4 · Vận chuyển &amp; Giao nhận
                      </span>
                      <span className="ops-num">{formatTimestamp(shipping?.shipped_at)}</span>
                    </div>
                    {stageUnitName(shipping) ? (
                      <>
                        <div className="ops-row">
                          <p>
                            Đơn vị: <strong>{stageUnitName(shipping)}</strong>
                            {(shipping?.unit_address || shipping?.address) ? ` · ${shipping.unit_address ?? shipping.address}` : ""}
                          </p>
                          {shipping?.delivery_status && (
                            <span className="ops-pill ops-pill-ok">
                              {DELIVERY_STATUS_LABELS[shipping.delivery_status]}
                            </span>
                          )}
                        </div>
                        <p className="ops-num">
                          Mã vận đơn: <span className="ops-mono">{shipping?.tracking_code || "Chưa có"}</span>
                        </p>
                        {(shipping?.shipping_note || shipping?.note) && (
                          <p className="ops-note">{shipping.shipping_note ?? shipping.note}</p>
                        )}
                      </>
                    ) : (
                      <p className="ops-muted">Chưa cập nhật thông tin vận chuyển.</p>
                    )}
                  </li>
                </ol>
              </section>

              <p className="ops-cert-footer">
                Phiếu truy xuất công khai không chứa thông tin định danh cá nhân (0 PII). Hệ thống AIoT sản xuất lúa ST25 xã Đồng Tiến, tỉnh Hà Tĩnh.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

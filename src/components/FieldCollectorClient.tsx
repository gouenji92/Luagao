"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CloudUpload,
  Droplets,
  QrCode,
  RefreshCw,
  Wifi,
  WifiOff,
} from "lucide-react";

interface PendingRecord {
  id: string;
  plotId: string;
  awdCm: number;
  soilMoisture: number;
  leafColor: number;
  nitrogenKg: number;
  note: string;
  synced: boolean;
  capturedAt: string;
}

const QUICK_PLOTS = ["A-01", "A-02", "TN-CT2-1", "TN-CT3-1", "B-01", "C-01"];

export function FieldCollectorClient() {
  const [isOffline, setIsOffline] = useState(false);
  const [plotId, setPlotId] = useState("A-01");
  const [awdCm, setAwdCm] = useState("-15.5");
  const [soilMoisture, setSoilMoisture] = useState("64");
  const [leafColor, setLeafColor] = useState("3");
  const [nitrogenKg, setNitrogenKg] = useState("0");
  const [pumpHours, setPumpHours] = useState("1.5");
  const [note, setNote] = useState("Ảnh cọc QR rõ tán lá, không thấy rầy nâu.");
  const [records, setRecords] = useState<PendingRecord[]>([]);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const awdNum = Number(awdCm);
  const isAwdAlert = !Number.isNaN(awdNum) && awdNum <= -15;
  const unsyncedCount = records.filter((r) => !r.synced).length;

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const now = new Date();
    const capturedAt = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const entry: PendingRecord = {
      id: `REC-${Date.now().toString().slice(-5)}`,
      plotId,
      awdCm: Number.isNaN(awdNum) ? 0 : awdNum,
      soilMoisture: Number(soilMoisture) || 0,
      leafColor: Number(leafColor) || 3,
      nitrogenKg: Number(nitrogenKg) || 0,
      note: note.trim(),
      synced: !isOffline,
      capturedAt,
    };

    setRecords((prev) => [entry, ...prev]);
    setBannerMsg(
      isOffline
        ? `Đã lưu tạm bản ghi ${entry.plotId} vào hàng đợi ngoại tuyến (IndexedDB PWA). Không mất dữ liệu khi mất 4G.`
        : `Đã gửi bản ghi ${entry.plotId} lên CSDL trung tâm thành công.`
    );
  }

  function handleSyncAll() {
    if (isOffline) return;
    setRecords((prev) => prev.map((r) => ({ ...r, synced: true })));
    setBannerMsg("Đã đồng bộ toàn bộ bản ghi ngoại tuyến lên máy chủ (chống trùng theo khóa duy nhất).");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-5 sm:px-6">
      {/* Network Status Bar (4G yếu / Ngoại tuyến ngoài đồng) */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
          isOffline
            ? "border-[var(--gold-500)] bg-[var(--gold-50)] text-[var(--gold-800)]"
            : "border-[var(--rice-200)] bg-[var(--rice-50)] text-[var(--rice-900)]"
        }`}
      >
        <div className="flex items-center gap-3">
          {isOffline ? (
            <WifiOff className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <Wifi className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <div>
            <p className="text-sm font-extrabold">
              {isOffline ? "Chế độ Ngoại tuyến (Mất mạng 4G ngoài đồng)" : "Đang trực tuyến 4G · Đồng bộ tức thì"}
            </p>
            <p className="text-xs opacity-90">
              Hàng đợi chờ đồng bộ: <strong className="num">{unsyncedCount}</strong> bản ghi
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsOffline((v) => !v)}
          className="touch-target cursor-pointer rounded-xl border border-current/25 bg-white px-3.5 py-2 text-xs font-bold text-[var(--color-text)] hover:bg-[var(--surface-50)]"
        >
          {isOffline ? "Bật lại mạng 4G" : "Thử chế độ mất mạng"}
        </button>
      </div>

      {/* Main Mobile Collector Card */}
      <section className="surface-card p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-wide text-[var(--color-primary)]">
              Phân hệ 1 · Mobile PWA ngoài trời
            </span>
            <h1 className="text-xl font-extrabold text-[var(--color-text)] sm:text-2xl">
              Thu thập dữ liệu đồng ruộng tại cọc QR
            </h1>
          </div>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--rice-100)] text-[var(--color-primary)]">
            <QrCode className="h-6 w-6" aria-hidden="true" />
          </span>
        </div>

        {/* Step 1: Quick QR Plot Picker */}
        <div className="mb-5">
          <p className="mb-2 text-xs font-bold text-[var(--color-text-secondary)]">
            1. Quét mã cọc QR hoặc chọn nhanh mã ô/thửa:
          </p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {QUICK_PLOTS.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setPlotId(code)}
                className={`touch-field mono-code cursor-pointer rounded-xl border text-xs font-extrabold ${
                  plotId === code
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                    : "border-[var(--color-border-strong)] bg-white text-[var(--color-text)] hover:bg-[var(--rice-50)]"
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        {/* AWD Alert Banner if <= -15 cm */}
        {isAwdAlert && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-3 rounded-xl border border-[var(--color-danger-border)] bg-[var(--brick-50)] p-3.5 text-[var(--brick-800)]"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="text-xs">
              <p className="font-extrabold">Cảnh báo ngưỡng AWD: Mực nước đạt {awdNum} cm (≤ -15 cm)</p>
              <p className="mt-0.5">
                Hệ thống sẽ tự động gắn cờ đề xuất tưới lại để trình Cán bộ xã duyệt trên Dashboard.
              </p>
            </div>
          </div>
        )}

        {/* Step 2: Field Measurement Form */}
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="awd-input" className="mb-1.5 block text-xs font-bold text-[var(--color-text-secondary)]">
                Mực nước ống AWD (cm) *
              </label>
              <div className="relative">
                <Droplets className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[var(--color-water)]" aria-hidden="true" />
                <input
                  id="awd-input"
                  type="number"
                  step="0.1"
                  required
                  value={awdCm}
                  onChange={(e) => setAwdCm(e.target.value)}
                  className="touch-field num w-full rounded-xl border border-[var(--color-border-strong)] bg-white pl-11 pr-3 text-base font-bold text-[var(--color-text)]"
                />
              </div>
              <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">Mốc chuẩn tưới lại AWD: -15,0 cm</p>
            </div>

            <div>
              <label htmlFor="soil-input" className="mb-1.5 block text-xs font-bold text-[var(--color-text-secondary)]">
                Độ ẩm đất cầm tay (%)
              </label>
              <input
                id="soil-input"
                type="number"
                min={0}
                max={100}
                value={soilMoisture}
                onChange={(e) => setSoilMoisture(e.target.value)}
                className="touch-field num w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3.5 text-base font-bold text-[var(--color-text)]"
              />
            </div>

            <div>
              <label htmlFor="leaf-select" className="mb-1.5 block text-xs font-bold text-[var(--color-text-secondary)]">
                Bảng so màu lá (LCC)
              </label>
              <select
                id="leaf-select"
                value={leafColor}
                onChange={(e) => setLeafColor(e.target.value)}
                className="touch-field w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3.5 text-sm font-semibold text-[var(--color-text)]"
              >
                <option value="2">Mức 2 — Vàng nhạt (cần kiểm tra đạm)</option>
                <option value="3">Mức 3 — Xanh sáng (theo dõi bổ sung)</option>
                <option value="4">Mức 4 — Xanh chuẩn ST25</option>
                <option value="5">Mức 5 — Xanh đậm (không bón thêm N)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pump-input" className="mb-1.5 block text-xs font-bold text-[var(--color-text-secondary)]">
                  Giờ bơm (giờ)
                </label>
                <input
                  id="pump-input"
                  type="number"
                  step="0.1"
                  min={0}
                  value={pumpHours}
                  onChange={(e) => setPumpHours(e.target.value)}
                  className="touch-field num w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-base font-bold text-[var(--color-text)]"
                />
              </div>
              <div>
                <label htmlFor="n-input" className="mb-1.5 block text-xs font-bold text-[var(--color-text-secondary)]">
                  Đạm N (kg/ha)
                </label>
                <input
                  id="n-input"
                  type="number"
                  step="0.5"
                  min={0}
                  value={nitrogenKg}
                  onChange={(e) => setNitrogenKg(e.target.value)}
                  className="touch-field num w-full rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-base font-bold text-[var(--color-text)]"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="field-note" className="mb-1.5 block text-xs font-bold text-[var(--color-text-secondary)]">
              Ghi nhận sâu bệnh &amp; Ảnh tại cọc QR
            </label>
            <textarea
              id="field-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-[var(--color-border-strong)] bg-white p-3 text-sm text-[var(--color-text)]"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="btn-secondary touch-field inline-flex flex-1 items-center justify-center gap-2 px-4 text-sm">
              <Camera className="h-5 w-5" aria-hidden="true" />
              <span>Chụp ảnh cọc QR ({plotId})</span>
              <input type="file" accept="image/*" capture="environment" className="sr-only" />
            </label>
            <button
              type="submit"
              className="btn-primary touch-field inline-flex flex-1 items-center justify-center gap-2 px-5 text-sm"
            >
              <CloudUpload className="h-5 w-5" aria-hidden="true" />
              <span>{isOffline ? "Lưu vào hàng đợi ngoại tuyến" : "Gửi bản ghi lên CSDL"}</span>
            </button>
          </div>
        </form>

        {bannerMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-[var(--rice-50)] px-3.5 py-2.5 text-xs font-semibold text-[var(--rice-900)]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
            <span>{bannerMsg}</span>
          </div>
        )}
      </section>

      {/* Sync Queue Panel */}
      <section className="surface-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-[var(--color-text)]">
            Nhật ký bản ghi vừa thu thập (<span className="num">{records.length}</span>)
          </h2>
          {unsyncedCount > 0 && (
            <button
              type="button"
              disabled={isOffline}
              onClick={handleSyncAll}
              className="btn-primary inline-flex items-center gap-1.5 px-3.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đồng bộ ngay ({unsyncedCount})</span>
            </button>
          )}
        </div>

        {records.length === 0 ? (
          <p className="rounded-xl bg-[var(--surface-50)] p-4 text-center text-xs text-[var(--color-text-muted)]">
            Chưa có bản ghi nào trong phiên này. Thử chuyển sang chế độ mất mạng và bấm lưu để kiểm tra hàng đợi ngoại tuyến.
          </p>
        ) : (
          <ul className="space-y-2">
            {records.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--surface-50)] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="mono-code font-extrabold text-[var(--color-primary)]">{r.plotId}</span>
                  <span className="num ml-2 font-bold text-[var(--color-text)]">AWD {r.awdCm} cm</span>
                  <span className="num ml-2 text-[var(--color-text-muted)]">
                    Ẩm {r.soilMoisture}% · Lá M{r.leafColor} · {r.capturedAt}
                  </span>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-bold ${
                    r.synced
                      ? "bg-[var(--badge-ok-bg)] text-[var(--badge-ok-fg)]"
                      : "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-fg)]"
                  }`}
                >
                  {r.synced ? "Đã đồng bộ" : "Chờ mạng 4G"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

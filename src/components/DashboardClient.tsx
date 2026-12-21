"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Droplets,
  FileSpreadsheet,
  Filter,
  Leaf,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import {
  INITIAL_AI_QUEUE,
  PILOT_SUMMARY,
  PLOT_COUNTS,
  SAMPLE_PLOTS,
  TREATMENT_SPECS,
  type AiRecommendationItem,
  type PlotHealth,
  type PlotSummary,
  type ZoneCode,
} from "@/lib/st25-ui-data";

const Field3DScene = dynamic(() => import("@/components/Field3DScene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[440px] w-full items-center justify-center rounded-2xl border border-[var(--scada-border-strong)] bg-[var(--monitor-canvas-bg)] text-sm font-semibold text-white">
      Đang tải bản đồ 3D cánh đồng 5,0 ha...
    </div>
  ),
});

interface AuditEntry {
  id: string;
  recId: string;
  plotId: string;
  decision: "approved" | "adjusted" | "rejected";
  officer: string;
  time: string;
  note: string;
}

function formatAwd(val: number): string {
  const formatted = Math.abs(val).toFixed(1).replace(".", ",");
  if (val > 0) return `+${formatted} cm`;
  if (val < 0) return `-${formatted} cm`;
  return "0,0 cm";
}

export function DashboardClient() {
  const [mode, setMode] = useState<"main5ha" | "pilot2027">("main5ha");
  const [zoneFilter, setZoneFilter] = useState<"ALL" | ZoneCode>("ALL");
  const [healthFilter, setHealthFilter] = useState<"ALL" | PlotHealth>("ALL");
  const [show3DPreview, setShow3DPreview] = useState(false);
  const [selectedPlot, setSelectedPlot] = useState<PlotSummary>(SAMPLE_PLOTS[0]);
  const [queue, setQueue] = useState<AiRecommendationItem[]>(INITIAL_AI_QUEUE);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([
    {
      id: "AUD-0141",
      recId: "REC-2027-0141",
      plotId: "CT2-1",
      decision: "approved",
      officer: "Cán bộ UBND xã (Nguyễn Đức Công)",
      time: "07:05 · Hôm nay",
      note: "Duyệt lệnh mở nước AWD chu kỳ 1 do mực nước đạt -15,6 cm (≤ -15 cm).",
    },
  ]);

  const visiblePlots = useMemo(
    () =>
      SAMPLE_PLOTS.filter((p) => {
        if (mode === "pilot2027" && !p.pilotIncluded) return false;
        if (zoneFilter !== "ALL" && p.zone !== zoneFilter) return false;
        if (healthFilter !== "ALL" && p.status !== healthFilter) return false;
        return true;
      }),
    [mode, zoneFilter, healthFilter]
  );

  const rcbdPlots = useMemo(() => SAMPLE_PLOTS.filter((p) => p.zone === "TN"), []);
  const pendingCount = queue.filter((r) => r.status === "pending").length;
  const alertPlotCount = visiblePlots.filter((p) => p.awdCm <= -15).length;

  function handleDecision(rec: AiRecommendationItem, decision: "approved" | "adjusted" | "rejected") {
    const noteMap = {
      approved: "Cán bộ xã duyệt đúng khuyến nghị trong giới hạn kỹ thuật; chuyển lệnh sang HTX thực thi.",
      adjusted: "Cán bộ xã điều chỉnh giảm 10% định mức theo thực địa và phê duyệt thực thi.",
      rejected: "Cán bộ xã từ chối khuyến nghị sau khi đối chiếu thực địa; giữ nguyên chế độ hiện tại.",
    };

    setQueue((prev) =>
      prev.map((item) =>
        item.id === rec.id ? { ...item, status: decision, reviewerNote: noteMap[decision] } : item
      )
    );

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    setAuditLogs((prev) => [
      {
        id: `AUD-${String(prev.length + 142).padStart(4, "0")}`,
        recId: rec.id,
        plotId: rec.plotId,
        decision,
        officer: "Cán bộ UBND xã Đồng Tiến",
        time: `${hh}:${mm} · Hôm nay`,
        note: noteMap[decision],
      },
      ...prev,
    ]);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      {/* Header & Mode Switch */}
      <div className="scada-dark-panel flex flex-col gap-4 p-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-400)] px-3 py-1 text-xs font-extrabold text-[#0B1F13]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Phân hệ 2 &amp; 3 · Cán bộ xã &amp; HTX Đồng Tiến
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Dashboard Điều hành 5,0 ha (55 ô/thửa) &amp; Hàng đợi Duyệt AI
          </h1>
          <p className="mt-1 text-sm text-[var(--monitor-chrome-muted)]">
            Giám sát trọn bộ 32 ô Khu A, 12 ô Khu TN (RCBD CT1–CT4), 10 thửa Khu B, 01 thửa Khu C và nhật ký duyệt AI bất biến.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--scada-border-strong)] bg-[var(--scada-950)]/75 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("main5ha");
                setZoneFilter("ALL");
              }}
              className={`touch-target cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold ${
                mode === "main5ha"
                  ? "bg-[var(--gold-400)] text-[#0B1F13]"
                  : "text-[#D6E9DC] hover:bg-white/10 hover:text-white"
              }`}
            >
              Mô hình chính 5,0 ha ({PLOT_COUNTS.total} ô)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("pilot2027");
                setZoneFilter("ALL");
              }}
              className={`touch-target cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold ${
                mode === "pilot2027"
                  ? "bg-[var(--gold-400)] text-[#0B1F13]"
                  : "text-[#D6E9DC] hover:bg-white/10 hover:text-white"
              }`}
            >
              Thí điểm Xuân 2027 (16 ô)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShow3DPreview((prev) => !prev)}
            aria-expanded={show3DPreview}
            className="touch-target inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-300/40 bg-[var(--scada-700)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--scada-600)]"
          >
            <Box className="h-4 w-4 text-[var(--gold-400)]" aria-hidden="true" />
            <span>{show3DPreview ? "Ẩn xem nhanh 3D" : "Xem nhanh Bản đồ 3D"}</span>
            {show3DPreview ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable 3D Preview Panel */}
      {show3DPreview && (
        <section aria-label="Xem nhanh bản đồ 3D" className="scada-panel overflow-hidden p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="text-xs font-bold text-[var(--color-text)]">
              Bản đồ 3D đồng bộ trực tiếp với bộ lọc và thanh tra ô đang chọn (
              <span className="mono-code text-[var(--color-primary)]">{selectedPlot.id}</span>)
            </p>
            <span className="text-xs text-[var(--color-text-muted)]">Nhấn ô trên bản đồ 3D để chọn ngay</span>
          </div>
          <div className="h-[440px] w-full">
            <Field3DScene
              plots={SAMPLE_PLOTS}
              selectedPlotId={selectedPlot.id}
              onSelectPlot={setSelectedPlot}
              mode={mode}
              zoneFilter={zoneFilter}
            />
          </div>
        </section>
      )}

      {/* Top KPI Summary Bar */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="scada-panel p-4">
          <p className="text-xs font-semibold text-[var(--color-text-muted)]">Chờ Cán bộ xã duyệt AI</p>
          <p className="num mt-1 text-2xl font-extrabold text-[var(--gold-700)]">{pendingCount}</p>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">AI tuyệt đối không tự thực thi</p>
        </div>
        <div className="scada-panel p-4">
          <p className="text-xs font-semibold text-[var(--color-text-muted)]">Ô vượt ngưỡng AWD (-15 cm)</p>
          <p className="num mt-1 text-2xl font-extrabold text-[var(--color-danger)]">{alertPlotCount}</p>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">Cần duyệt lịch mở cống tưới lại</p>
        </div>
        <div className="scada-panel p-4">
          <p className="text-xs font-semibold text-[var(--color-text-muted)]">Độ chính xác AI kiểm thử</p>
          <p className="num mt-1 text-2xl font-extrabold text-[var(--color-primary)]">84,6%</p>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">Mục tiêu KHCN: ≥ 80% vs chuyên gia</p>
        </div>
        <div className="scada-panel p-4">
          <p className="text-xs font-semibold text-[var(--color-text-muted)]">Nhật ký kiểm toán duyệt</p>
          <p className="num mt-1 text-2xl font-extrabold text-[var(--water-800)]">{auditLogs.length}</p>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">Bất biến · không cho sửa/xóa</p>
        </div>
      </div>

      {/* Main Split: Complete 55-Plot Grid + Selected Plot Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="scada-panel p-5 lg:col-span-8">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-extrabold text-[var(--color-text)]">
                {mode === "main5ha"
                  ? `Danh sách toàn bộ 55 ô/thửa (Đang hiện: ${visiblePlots.length})`
                  : `${PILOT_SUMMARY.seasonLabel} (${visiblePlots.length} ô hiển thị)`}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Khu A: 32 ô · Khu TN: 12 ô (RCBD) · Khu B: 10 thửa · Khu C: 01 thửa đối chứng.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc theo khu và trạng thái">
              <Filter className="mr-0.5 h-4 w-4 text-[var(--color-text-muted)]" aria-hidden="true" />
              {(mode === "pilot2027" ? (["ALL", "A", "C"] as const) : (["ALL", "A", "TN", "B", "C"] as const)).map(
                (z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoneFilter(z)}
                    className={`touch-target cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                      zoneFilter === z
                        ? "bg-[var(--color-primary)] text-white"
                        : "bg-[var(--surface-50)] text-[var(--color-text-secondary)] hover:bg-[var(--rice-100)]"
                    }`}
                  >
                    {z === "ALL" ? "Tất cả" : `Khu ${z}`}
                  </button>
                )
              )}
              <select
                aria-label="Lọc trạng thái AWD"
                value={healthFilter}
                onChange={(e) => setHealthFilter(e.target.value as "ALL" | PlotHealth)}
                className="touch-target rounded-lg border border-[var(--color-border-strong)] bg-white px-2.5 text-xs font-bold text-[var(--color-text)]"
              >
                <option value="ALL">Mọi trạng thái</option>
                <option value="alert">Vượt -15 cm</option>
                <option value="warn">Cận ngưỡng</option>
                <option value="ok">Ổn định</option>
              </select>
            </div>
          </div>

          {visiblePlots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--color-border-strong)] bg-[var(--surface-50)] p-8 text-center text-sm text-[var(--color-text-muted)]">
              Không có ô/thửa nào khớp bộ lọc hiện tại.
            </div>
          ) : (
            <div className="scada-scroll grid max-h-[540px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {visiblePlots.map((plot) => {
                const isSelected = selectedPlot.id === plot.id;
                const statusClasses =
                  plot.status === "alert"
                    ? "border-[var(--color-danger)] bg-[var(--brick-50)]"
                    : plot.status === "warn"
                      ? "border-[var(--gold-500)] bg-[var(--gold-50)]"
                      : "border-[var(--rice-200)] bg-[var(--rice-50)]";

                return (
                  <button
                    key={plot.id}
                    type="button"
                    onClick={() => setSelectedPlot(plot)}
                    className={`touch-field cursor-pointer rounded-xl border p-2.5 text-left ${statusClasses} ${
                      isSelected ? "ring-2 ring-[var(--color-primary)] ring-offset-1 shadow-xs" : "hover:brightness-97"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="mono-code text-xs font-extrabold text-[var(--color-text)]">{plot.id}</span>
                      {plot.treatment ? (
                        <span className="mono-code rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-[var(--water-800)]">
                          {plot.treatment}
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-[var(--color-text-muted)]">Khu {plot.zone}</span>
                      )}
                    </div>
                    <p className="num mt-1 text-sm font-extrabold text-[var(--color-text)]">
                      {formatAwd(plot.awdCm)}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[var(--color-text-muted)]">
                      Ẩm <span className="num">{plot.soilMoisturePct}%</span> · Lá{" "}
                      <span className="num">M{plot.leafColorIndex}</span>
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Selected Plot Inspector */}
        <aside className="scada-panel flex flex-col justify-between p-5 lg:col-span-4">
          <div>
            <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mono-code rounded-lg bg-[var(--scada-900)] px-2.5 py-1 text-sm font-extrabold text-[var(--gold-400)]">
                    {selectedPlot.id}
                  </span>
                  <span className="text-xs font-bold text-[var(--color-text-muted)]">
                    Khu {selectedPlot.zone} · <span className="num">{selectedPlot.areaM2.toLocaleString("vi-VN")} m²</span>
                  </span>
                </div>
                <p className="mt-2 text-sm font-bold text-[var(--color-text)]">{selectedPlot.ownerLabel}</p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                  selectedPlot.status === "alert"
                    ? "bg-[var(--badge-danger-bg)] text-[var(--badge-danger-fg)]"
                    : selectedPlot.status === "warn"
                      ? "bg-[var(--badge-warn-bg)] text-[var(--badge-warn-fg)]"
                      : "bg-[var(--badge-ok-bg)] text-[var(--badge-ok-fg)]"
                }`}
              >
                {selectedPlot.status === "alert"
                  ? "Vượt -15 cm"
                  : selectedPlot.status === "warn"
                    ? "Cận ngưỡng"
                    : "Ổn định"}
              </span>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[var(--surface-50)] p-3">
                <dt className="text-xs text-[var(--color-text-muted)]">Mực nước ống AWD</dt>
                <dd className="num mt-1 text-xl font-extrabold text-[var(--water-800)]">
                  {formatAwd(selectedPlot.awdCm)}
                </dd>
              </div>
              <div className="rounded-xl bg-[var(--surface-50)] p-3">
                <dt className="text-xs text-[var(--color-text-muted)]">Độ ẩm đất / pH</dt>
                <dd className="num mt-1 text-lg font-extrabold text-[var(--color-primary)]">
                  {selectedPlot.soilMoisturePct}% · pH {selectedPlot.soilPh}
                </dd>
              </div>
              <div className="rounded-xl bg-[var(--surface-50)] p-3">
                <dt className="text-xs text-[var(--color-text-muted)]">Bảng so màu lá</dt>
                <dd className="num mt-1 text-base font-extrabold text-[var(--color-text)]">
                  Mức {selectedPlot.leafColorIndex} / 5
                </dd>
              </div>
              <div className="rounded-xl bg-[var(--surface-50)] p-3">
                <dt className="text-xs text-[var(--color-text-muted)]">Đạm N tích lũy</dt>
                <dd className="num mt-1 text-base font-extrabold text-[var(--gold-700)]">
                  {selectedPlot.nitrogenKgHa ?? 90} kg N/ha
                </dd>
              </div>
              <div className="col-span-2 rounded-xl bg-[var(--surface-50)] p-3">
                <dt className="text-xs text-[var(--color-text-muted)]">Giai đoạn sinh trưởng ST25</dt>
                <dd className="mt-0.5 text-sm font-bold text-[var(--color-text)]">{selectedPlot.stage}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-3 text-xs text-[var(--color-text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {selectedPlot.lastUpdated}
            </span>
            <span className="font-semibold text-[var(--color-primary)]">
              {selectedPlot.hasAutoWaterSensor ? "Cảm biến tự động WL-12" : "Dữ liệu gốc bảo toàn"}
            </span>
          </div>
        </aside>
      </div>

      {/* Human-in-the-Loop AI Approval Queue */}
      <section aria-labelledby="ai-queue-heading" className="scada-panel p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="ai-queue-heading" className="flex items-center gap-2 text-base font-extrabold text-[var(--color-text)]">
              <ClipboardCheck className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
              <span>Hàng đợi Cán bộ xã duyệt khuyến nghị AI (Human-in-the-Loop)</span>
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              Hiển thị đầy đủ chứng cứ cảm biến, ảnh hiện trường và giới hạn quy trình kỹ thuật trước khi Cán bộ xã ra quyết định.
            </p>
          </div>
          <span className="rounded-full bg-[var(--badge-warn-bg)] px-3 py-1 text-xs font-bold text-[var(--badge-warn-fg)]">
            Bắt buộc duyệt trước khi HTX thực thi
          </span>
        </div>

        <div className="space-y-4">
          {queue.map((rec) => {
            const Icon =
              rec.alertType === "awd"
                ? Droplets
                : rec.alertType === "fertilizer"
                  ? Leaf
                  : ShieldAlert;

            return (
              <article
                key={rec.id}
                className="rounded-2xl border border-[var(--color-border)] bg-[var(--surface-50)] p-4"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2 lg:max-w-4xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mono-code rounded-md bg-white px-2 py-0.5 text-xs font-extrabold text-[var(--color-text)] shadow-2xs">
                        {rec.id}
                      </span>
                      <span className="mono-code rounded-md bg-[var(--rice-100)] px-2 py-0.5 text-xs font-bold text-[var(--rice-900)]">
                        Ô {rec.plotId}
                      </span>
                      {rec.treatment && (
                        <span className="mono-code rounded-md bg-[var(--water-100)] px-2 py-0.5 text-xs font-bold text-[var(--water-800)]">
                          {rec.treatment}
                        </span>
                      )}
                      <span className="num text-xs font-semibold text-[var(--color-text-muted)]">
                        Độ tin cậy AI: {rec.confidencePct}% · {rec.createdAt}
                      </span>
                    </div>

                    <h3 className="flex items-center gap-2 text-base font-extrabold text-[var(--color-text)]">
                      <Icon className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                      <span>{rec.title}</span>
                    </h3>
                    <p className="text-sm text-[var(--color-text-secondary)]">{rec.summary}</p>

                    <div className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--color-border)] bg-white p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <span className="text-[var(--color-text-muted)]">Mực nước AWD: </span>
                        <strong className="num text-[var(--color-text)]">{formatAwd(rec.evidence.awdCm)}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--color-text-muted)]">Độ ẩm đất: </span>
                        <strong className="num text-[var(--color-text)]">{rec.evidence.soilMoisturePct}%</strong>
                      </div>
                      <div>
                        <span className="text-[var(--color-text-muted)]">Bảng so màu lá: </span>
                        <strong className="text-[var(--color-text)]">{rec.evidence.leafColorChart}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--color-text-muted)]">Thời tiết: </span>
                        <strong className="text-[var(--color-text)]">{rec.evidence.weatherForecast}</strong>
                      </div>
                      <div className="border-t border-[var(--color-border)] pt-2 text-[var(--color-text-muted)] sm:col-span-2 lg:col-span-4">
                        <strong className="text-[var(--color-text-secondary)]">Chứng cứ ảnh / cảm biến:</strong>{" "}
                        {rec.evidence.imageCaption}
                      </div>
                    </div>

                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-primary)]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{rec.policyLimit}</span>
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-stretch">
                    {rec.status === "pending" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDecision(rec, "approved")}
                          className="btn-primary inline-flex items-center justify-center gap-2 px-4 text-xs"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>Duyệt &amp; giao HTX</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecision(rec, "adjusted")}
                          className="btn-secondary inline-flex items-center justify-center gap-2 px-4 text-xs"
                        >
                          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                          <span>Điều chỉnh định mức</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecision(rec, "rejected")}
                          className="touch-target inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--color-danger-border)] bg-white px-4 text-xs font-bold text-[var(--color-danger)] hover:bg-[var(--brick-50)]"
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Từ chối</span>
                        </button>
                      </>
                    ) : (
                      <div className="rounded-xl border border-[var(--rice-200)] bg-white px-3.5 py-2.5 text-xs">
                        <p className="font-extrabold text-[var(--color-primary)]">
                          {rec.status === "approved"
                            ? "Đã duyệt (chờ HTX thực thi)"
                            : rec.status === "adjusted"
                              ? "Đã điều chỉnh & duyệt"
                              : "Đã từ chối"}
                        </p>
                        <p className="mt-1 max-w-[240px] text-[var(--color-text-muted)]">{rec.reviewerNote}</p>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Immutable Audit Log */}
        <details className="mt-5 rounded-xl border border-[var(--color-border)] bg-white p-4" open>
          <summary className="cursor-pointer text-sm font-extrabold text-[var(--color-text)]">
            Nhật ký kiểm toán duyệt AI bất biến (<span className="num">{auditLogs.length}</span> bản ghi)
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                <tr>
                  <th className="py-2 pr-3">Mã Audit</th>
                  <th className="py-2 pr-3">Mã khuyến nghị</th>
                  <th className="py-2 pr-3">Ô</th>
                  <th className="py-2 pr-3">Quyết định</th>
                  <th className="py-2 pr-3">Người duyệt</th>
                  <th className="py-2">Thời điểm &amp; Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="mono-code py-2.5 pr-3 font-bold text-[var(--color-text)]">{log.id}</td>
                    <td className="mono-code py-2.5 pr-3 text-[var(--color-text-muted)]">{log.recId}</td>
                    <td className="mono-code py-2.5 pr-3 font-bold text-[var(--color-primary)]">{log.plotId}</td>
                    <td className="py-2.5 pr-3 font-bold">
                      {log.decision === "approved"
                        ? "Duyệt"
                        : log.decision === "adjusted"
                          ? "Điều chỉnh"
                          : "Từ chối"}
                    </td>
                    <td className="py-2.5 pr-3">{log.officer}</td>
                    <td className="py-2.5 text-[var(--color-text-muted)]">
                      <span className="num font-semibold text-[var(--color-text-secondary)]">{log.time}</span> —{" "}
                      {log.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      {/* 4 Experimental Treatments & RCBD ANOVA (α = 5%) Readiness */}
      <section aria-labelledby="anova-heading" className="scada-panel p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="anova-heading" className="flex items-center gap-2 text-base font-extrabold text-[var(--color-text)]">
              <FileSpreadsheet className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
              <span>Ranh giới 4 Công thức Thí nghiệm (Khu TN · 12 ô RCBD · ANOVA α = 5%)</span>
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Khóa cứng công thức trên 3 lần nhắc (Nhắc 1–3, mỗi ô 400 m², gắn đủ 12 cảm biến mực nước tự động WL-12).
            </p>
          </div>
          <span className="mono-code rounded-lg bg-[var(--water-100)] px-2.5 py-1 text-xs font-bold text-[var(--water-800)]">
            {rcbdPlots.length} ô RCBD · 3 × 4
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-[var(--color-border)] bg-[var(--surface-50)] text-[var(--color-text-muted)]">
              <tr>
                <th className="px-3 py-2.5">Công thức</th>
                <th className="px-3 py-2.5">Chế độ nước</th>
                <th className="px-3 py-2.5">Chế độ bón phân</th>
                <th className="px-3 py-2.5">Các ô nhắc (RCBD)</th>
                <th className="px-3 py-2.5">AWD TB</th>
                <th className="px-3 py-2.5">Đạm N TB</th>
                <th className="px-3 py-2.5">Phạm vi AI duyệt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {TREATMENT_SPECS.map((row) => {
                const plotsOfTreatment = rcbdPlots
                  .filter((p) => p.treatment === row.code)
                  .map((p) => p.id)
                  .join(", ");
                return (
                  <tr key={row.code}>
                    <td className="mono-code px-3 py-3 font-extrabold text-[var(--water-800)]">{row.code}</td>
                    <td className="px-3 py-3 font-medium">{row.waterLabel}</td>
                    <td className="px-3 py-3">{row.fertilizerLabel}</td>
                    <td className="mono-code px-3 py-3 font-semibold text-[var(--color-text-secondary)]">
                      {plotsOfTreatment}
                    </td>
                    <td className="num px-3 py-3 font-bold">{formatAwd(row.avgAwdCm)}</td>
                    <td className="num px-3 py-3 font-bold text-[var(--color-primary)]">
                      {row.avgNitrogenKgHa} kg N/ha
                    </td>
                    <td className="px-3 py-3 font-semibold text-[var(--color-text-secondary)]">{row.aiPolicy}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

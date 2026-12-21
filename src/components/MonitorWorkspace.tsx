"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import {
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Compass,
  Droplets,
  Grid2x2,
  Leaf,
  Lock,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import {
  INITIAL_AI_QUEUE,
  PLOT_COUNTS,
  SAMPLE_PLOTS,
  type AiRecommendationItem,
  type PlotSummary,
  type ZoneCode,
} from "@/lib/st25-ui-data";
import {
  INITIAL_STAFF,
  ROLE_CAPABILITIES,
  assignPlotToStaff,
  assignZoneBatchToStaff,
  buildDefaultAssignments,
  canApproveAi,
  canManageAssignments,
  type StaffMember,
  type StaffRole,
} from "@/lib/duty-rbac";
import {
  INITIAL_LORA_NODES,
  GW01_PLOTS,
  parseLoraWebDataLine,
  type LoraNodeId,
  type LoraSensorReading,
  type LoraSlaveNode,
} from "@/lib/lora-protocol";
import { DutyAssignmentModal } from "@/components/DutyAssignmentModal";
import { LoraServerLog, type RecordRow } from "@/components/LoraServerLog";
import { LoraGatewayDock } from "@/components/LoraGatewayDock";

const STORAGE_KEY = "luagao_duty_rbac_v1";

const Field3DScene = dynamic(() => import("@/components/Field3DScene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[480px] w-full flex-col items-center justify-center rounded-2xl border border-[var(--scada-border-strong)] bg-[var(--monitor-canvas-bg)] p-6 text-center text-white">
      <Box className="mb-2 h-6 w-6 animate-pulse text-[var(--gold-400)]" aria-hidden="true" />
      <p className="text-sm font-bold text-white">Đang tải bản đồ 3D 5,0 ha...</p>
    </div>
  ),
});

interface AuditRecord {
  id: string;
  recId: string;
  plotId: string;
  decision: "approved" | "adjusted" | "rejected";
  officer: string;
  time: string;
}

function formatAwd(val: number): string {
  const formatted = Math.abs(val).toFixed(1).replace(".", ",");
  if (val > 0) return `+${formatted} cm`;
  if (val < 0) return `-${formatted} cm`;
  return "0,0 cm";
}

function formatDec(val: number, digits = 1): string {
  return val.toFixed(digits).replace(".", ",");
}

function buildLoraMetricRows(r: LoraSensorReading) {
  return [
    { key: "airTemp", label: "Nhiệt độ KK", value: formatDec(r.airTemp, 1), unit: "°C", tone: "emerald" as const },
    { key: "airHumidity", label: "Độ ẩm KK", value: formatDec(r.airHumidity, 1), unit: "%", tone: "sky" as const },
    { key: "soil", label: "Độ ẩm đất", value: String(r.soil), unit: "%", tone: "emerald" as const },
    { key: "ph", label: "pH nước", value: formatDec(r.ph, 2), unit: "pH", tone: "sky" as const },
    { key: "waterTemp", label: "Nhiệt độ nước", value: formatDec(r.waterTemp, 1), unit: "°C", tone: "sky" as const },
    { key: "lux", label: "Ánh sáng", value: r.lux.toLocaleString("vi-VN"), unit: "lux", tone: "amber" as const },
    { key: "uv", label: "Chỉ số UV", value: formatDec(r.uv, 1), unit: "UV", tone: "amber" as const },
    { key: "gas", label: "Khí gas", value: String(r.gas), unit: "ADC", tone: "amber" as const },
    { key: "pm25", label: "Bụi PM2.5", value: formatDec(r.pm25, 1), unit: "µg/m³", tone: "emerald" as const },
  ];
}

function statusMeta(status: PlotSummary["status"]) {
  if (status === "alert") {
    return {
      label: "Vượt -15 cm",
      led: "led-alert led-pulse",
      cell: "border-[var(--brick-600)] bg-[var(--brick-50)] text-[var(--brick-800)]",
    };
  }
  if (status === "warn") {
    return {
      label: "Cận ngưỡng",
      led: "led-warn",
      cell: "border-[var(--gold-500)] bg-[var(--gold-50)] text-[var(--gold-800)]",
    };
  }
  return {
    label: "Ổn định",
    led: "led-ok",
    cell: "border-[var(--rice-200)] bg-[var(--rice-50)] text-[var(--rice-900)]",
  };
}

function SpatialField2D({
  plots,
  selectedPlotId,
  onSelectPlot,
  mode,
  zoneFilter,
  staffFilterPlotIds,
  assigneeCodeByPlot,
}: {
  plots: PlotSummary[];
  selectedPlotId: string;
  onSelectPlot: (plot: PlotSummary) => void;
  mode: "main5ha" | "pilot2027";
  zoneFilter: "ALL" | ZoneCode;
  staffFilterPlotIds: ReadonlySet<string> | null;
  assigneeCodeByPlot: Record<string, string>;
}) {
  const zoneA = plots.filter((p) => p.zone === "A");
  const zoneTN = plots.filter((p) => p.zone === "TN");
  const zoneB = plots.filter((p) => p.zone === "B");
  const zoneC = plots.filter((p) => p.zone === "C");

  const isDimmed = (p: PlotSummary) => {
    if (mode === "pilot2027" && !p.pilotIncluded) return true;
    if (zoneFilter !== "ALL" && p.zone !== zoneFilter) return true;
    if (staffFilterPlotIds && !staffFilterPlotIds.has(p.id)) return true;
    return false;
  };

  const renderCell = (plot: PlotSummary, compact = false) => {
    const meta = statusMeta(plot.status);
    const selected = plot.id === selectedPlotId;
    const dimmed = isDimmed(plot);

    return (
      <button
        key={plot.id}
        type="button"
        onClick={() => onSelectPlot(plot)}
        className={`cursor-pointer rounded-lg border text-left transition-all ${meta.cell} ${
          compact ? "min-h-[46px] px-1.5 py-1" : "min-h-[52px] px-2 py-1.5"
        } ${selected ? "ring-2 ring-[var(--gold-500)] ring-offset-1 shadow-sm" : "hover:brightness-97"} ${
          dimmed ? "opacity-25" : "opacity-100"
        }`}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="mono-code text-[10px] font-extrabold leading-none">{plot.id}</span>
          <span
            className={`h-2 w-2 rounded-full ${
              plot.status === "alert"
                ? "bg-[var(--brick-600)]"
                : plot.status === "warn"
                  ? "bg-[var(--gold-500)]"
                  : "bg-[var(--rice-600)]"
            }`}
          />
        </div>
        <div className="num mt-1 text-[10px] font-bold leading-none text-[var(--color-text)]">
          {plot.awdCm > 0 ? `+${plot.awdCm}` : plot.awdCm} cm
        </div>
        <div className="mono-code mt-0.5 truncate text-[9px] font-bold text-[var(--water-800)]">
          {assigneeCodeByPlot[plot.id] ?? "—"}
        </div>
      </button>
    );
  };

  return (
    <div className="flex h-full min-h-[500px] flex-col justify-between gap-3 overflow-y-auto rounded-2xl border border-[var(--glass-border)] bg-white/45 p-3.5 backdrop-blur-md lg:min-h-[578px]">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="liquid-card-item rounded-xl p-2.5 md:col-span-7">
          <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold text-[var(--rice-900)]">
            <span>KHU A · A01/NODE1 · A02/NODE2</span>
            <span className="mono-code text-[10px] text-[var(--color-text-muted)]">32 ô · 1,0 ha</span>
          </div>
          <div className="grid grid-cols-4 gap-1 sm:grid-cols-8">
            {zoneA.map((p) => renderCell(p, true))}
          </div>
        </div>

        <div className="liquid-card-item rounded-xl p-2.5 md:col-span-5">
          <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold text-[var(--water-800)]">
            <span>KHU TN</span>
            <span className="mono-code text-[10px] text-[var(--color-text-muted)]">12 ô RCBD</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {zoneTN.map((p) => renderCell(p, false))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-sky-200/60 bg-gradient-to-r from-[var(--water-800)]/90 via-[var(--water-700)]/85 to-[var(--water-800)]/90 px-3.5 py-2 text-xs font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] backdrop-blur-md">
        <span className="inline-flex items-center gap-1.5">
          <Droplets className="h-3.5 w-3.5 text-[#BAE6FD]" aria-hidden="true" />
          Mương tưới tiêu chính &amp; 06 cống điều tiết
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="liquid-card-item rounded-xl p-2.5 md:col-span-9">
          <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold text-[var(--gold-800)]">
            <span>KHU B · NODE3 (0x0013)</span>
            <span className="mono-code text-[10px] text-[var(--color-text-muted)]">10 thửa · 2,9 ha</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {zoneB.map((p) => renderCell(p, false))}
          </div>
        </div>

        <div className="liquid-card-item flex flex-col rounded-xl p-2.5 md:col-span-3">
          <div className="mb-2 text-[11px] font-extrabold text-[var(--color-text-secondary)]">
            KHU C · NODE4 (0x0014)
          </div>
          <div className="flex flex-1 flex-col justify-center">
            {zoneC.map((p) => renderCell(p, false))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function MonitorWorkspace() {
  const [mode, setMode] = useState<"main5ha" | "pilot2027">("main5ha");
  const [zoneFilter, setZoneFilter] = useState<"ALL" | ZoneCode>("ALL");
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const [selectedPlotId, setSelectedPlotId] = useState<string>(SAMPLE_PLOTS[0].id);
  const [queue, setQueue] = useState<AiRecommendationItem[]>(INITIAL_AI_QUEUE);
  const [auditLogs, setAuditLogs] = useState<AuditRecord[]>([
    { id: "AUD-0141", recId: "REC-2027-0141", plotId: "CT2-1", decision: "approved", officer: "Nguyễn Đức Công", time: "07:05" },
  ]);

  // Live LoRa 1 Master - 4 Slave Nodes state (matching Master/Slave .ino firmware)
  const [loraNodes, setLoraNodes] = useState<LoraSlaveNode[]>(INITIAL_LORA_NODES);

  // RBAC & Duty Assignment State
  const [staff, setStaff] = useState<StaffMember[]>(INITIAL_STAFF);
  const [currentStaffId, setCurrentStaffId] = useState<string>(INITIAL_STAFF[0].id);
  const [assignments, setAssignments] = useState<Record<string, string>>(() =>
    buildDefaultAssignments(SAMPLE_PLOTS)
  );
  const [staffFilter, setStaffFilter] = useState<string>("ALL");
  const [dutyModalOpen, setDutyModalOpen] = useState(false);
  const [showPlotHud, setShowPlotHud] = useState(true);
  const [showTelemetryHud, setShowTelemetryHud] = useState(true);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { staff?: StaffMember[]; assignments?: Record<string, string> };
      if (Array.isArray(parsed.staff) && parsed.staff.length > 0) setStaff(parsed.staff);
      if (parsed.assignments && typeof parsed.assignments === "object") setAssignments(parsed.assignments);
    } catch {
      // Ignore malformed localStorage state
    }
  }, []);

  function persistRbac(nextStaff: StaffMember[], nextAssignments: Record<string, string>) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ staff: nextStaff, assignments: nextAssignments }));
    } catch {
      // Ignore quota errors
    }
  }

  const [packets, setPackets] = useState<RecordRow[]>([]);
  const plotNodes = useMemo(() => {
    const result = new Map<string, LoraSlaveNode>();
    for (const node of INITIAL_LORA_NODES) {
      const id = GW01_PLOTS[node.nodeId];
      if (!id) continue;
      const packet = packets.find(row => row.plotId === id);
      result.set(id, packet ? {
        ...node, reading: packet.reading, rawFrame: packet.rawFrame,
        lastUpdated: new Date(packet.receivedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }),
      } : node);
    }
    return result;
  }, [packets]);

  const displayNodes = loraNodes.map(node => {
    const live = plotNodes.get(GW01_PLOTS[node.nodeId] ?? "");
    return live?.reading ? live : node;
  });
  const livePlots = useMemo<PlotSummary[]>(() => SAMPLE_PLOTS.map(plot => {
    const node = plotNodes.get(plot.id);
    if (!node?.reading) return plot;
    return { ...plot, soilMoisturePct: node.reading.soil, lastUpdated: node.lastUpdated + " · " + node.code };
  }), [plotNodes]);

  const selectedPlot = livePlots.find(p => p.id === selectedPlotId) ?? livePlots[0];
  const selectedPlotNode = plotNodes.get(selectedPlot.id);
  const rightTelemetryReading = selectedPlotNode?.reading;
  const rightTelemetryRows = useMemo(() => rightTelemetryReading ? buildLoraMetricRows(rightTelemetryReading) : [], [rightTelemetryReading]);

  const staffById = useMemo(() => new Map(staff.map((m) => [m.id, m])), [staff]);
  const currentUser = staffById.get(currentStaffId) ?? staff[0];
  const userCanAssign = canManageAssignments(currentUser.role);
  const userCanApprove = canApproveAi(currentUser.role);

  const effectiveStaffFilterId =
    staffFilter === "MINE"
      ? currentUser.id
      : staffFilter === "ALL"
        ? ROLE_CAPABILITIES[currentUser.role].viewScope === "assigned"
          ? currentUser.id
          : null
        : staffFilter;

  const staffFilterPlotIds = useMemo(() => {
    if (!effectiveStaffFilterId) return null;
    const set = new Set<string>();
    for (const [plotId, assignedId] of Object.entries(assignments)) {
      if (assignedId === effectiveStaffFilterId) set.add(plotId);
    }
    return set;
  }, [assignments, effectiveStaffFilterId]);

  const assigneeByPlot = useMemo(() => {
    const out: Record<string, string> = {};
    for (const [plotId, assignedId] of Object.entries(assignments)) {
      const m = staffById.get(assignedId);
      if (m) out[plotId] = `${m.name} (${ROLE_CAPABILITIES[m.role].shortLabel})`;
    }
    return out;
  }, [assignments, staffById]);

  const activePlots = useMemo(
    () =>
      livePlots.filter((p) => {
        if (mode === "pilot2027" && !p.pilotIncluded) return false;
        if (zoneFilter !== "ALL" && p.zone !== zoneFilter) return false;
        if (staffFilterPlotIds && !staffFilterPlotIds.has(p.id)) return false;
        return true;
      }),
    [livePlots, mode, zoneFilter, staffFilterPlotIds]
  );

  const alertCount = useMemo(() => activePlots.filter((p) => p.status === "alert").length, [activePlots]);
  const warnCount = useMemo(() => activePlots.filter((p) => p.status === "warn").length, [activePlots]);
  const pendingCount = useMemo(() => queue.filter((q) => q.status === "pending").length, [queue]);

  const selectedMeta = statusMeta(selectedPlot.status);
  const selectedAssigneeId = assignments[selectedPlot.id] ?? "";
  const selectedAssignee = staffById.get(selectedAssigneeId);
  const awdProgressPct = Math.min(100, Math.max(8, Math.round(((selectedPlot.awdCm + 20) / 26) * 100)));

  function nowClock(): string {
    const d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
  }

  function handleIngestLoraLine(line: string): { ok: true; nodeId: LoraNodeId } | { ok: false; error: string } {
    const parsed = parseLoraWebDataLine(line);
    if (!parsed.ok) return parsed;
    const stamp = nowClock();
    setLoraNodes((prev) =>
      prev.map((node) =>
        node.nodeId === parsed.nodeId
          ? {
              ...node,
              lastUpdated: stamp,
              rawFrame: parsed.rawFrame,
              reading: parsed.reading,
            }
          : node
      )
    );
    return { ok: true, nodeId: parsed.nodeId };
  }

  function handleSelectLoraNode(node: LoraSlaveNode) {
    const plotId = GW01_PLOTS[node.nodeId];
    if (!plotId) return;
    setZoneFilter(node.zone);
    setSelectedPlotId(plotId);
  }

  function handleSwitchCurrentUser(nextId: string) {
    setCurrentStaffId(nextId);
    const nextUser = staffById.get(nextId);
    if (!nextUser) return;
    if (ROLE_CAPABILITIES[nextUser.role].viewScope === "assigned") {
      setStaffFilter("MINE");
      const firstOwned = livePlots.find((p) => assignments[p.id] === nextUser.id);
      if (firstOwned) setSelectedPlotId(firstOwned.id);
    } else {
      setStaffFilter("ALL");
    }
  }

  function handleAssignSingle(plotId: string, targetStaffId: string) {
    const res = assignPlotToStaff(currentUser, assignments, plotId, targetStaffId);
    if (!res.ok) return;
    setAssignments(res.next);
    persistRbac(staff, res.next);
  }

  function handleAssignBatch(zone: ZoneCode, targetStaffId: string, half?: "first" | "second") {
    const res = assignZoneBatchToStaff(currentUser, assignments, livePlots, zone, targetStaffId, half);
    if (!res.ok) return;
    setAssignments(res.next);
    persistRbac(staff, res.next);
  }

  function handleUpdateRole(staffId: string, role: StaffRole) {
    if (!userCanAssign) return;
    const nextStaff = staff.map((m) => (m.id === staffId ? { ...m, role } : m));
    setStaff(nextStaff);
    persistRbac(nextStaff, assignments);
  }

  function handleAddStaff(name: string, role: StaffRole, shiftLabel: string) {
    if (!userCanAssign) return;
    const prefix = role === "commune_officer" ? "CB" : role === "coop_tech" ? "HTX" : "ND";
    const num = String(staff.filter((s) => s.id.startsWith(prefix)).length + 1).padStart(2, "0");
    const nextStaff: StaffMember[] = [
      ...staff,
      { id: `${prefix}-${num}`, name, role, phoneMask: "Chưa cập nhật", shiftLabel },
    ];
    setStaff(nextStaff);
    persistRbac(nextStaff, assignments);
  }

  function handleResetDefaults() {
    if (!userCanAssign) return;
    const defaults = buildDefaultAssignments(SAMPLE_PLOTS);
    setStaff(INITIAL_STAFF);
    setAssignments(defaults);
    persistRbac(INITIAL_STAFF, defaults);
  }

  function handleModeChange(nextMode: "main5ha" | "pilot2027") {
    setMode(nextMode);
    setZoneFilter("ALL");
    if (nextMode === "pilot2027" && !selectedPlot.pilotIncluded) {
      setSelectedPlotId(SAMPLE_PLOTS[0].id);
    }
  }

  function handleDecision(rec: AiRecommendationItem, decision: "approved" | "adjusted" | "rejected") {
    if (!userCanApprove) return;
    const noteMap = {
      approved: "Đã duyệt — giao HTX thực thi.",
      adjusted: "Đã điều chỉnh định mức & duyệt.",
      rejected: "Đã từ chối khuyến nghị.",
    };

    setQueue((prev) =>
      prev.map((item) =>
        item.id === rec.id ? { ...item, status: decision, reviewerNote: noteMap[decision] } : item
      )
    );

    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    setAuditLogs((prev) => [
      { id: `AUD-${String(prev.length + 142).padStart(4, "0")}`, recId: rec.id, plotId: rec.plotId, decision, officer: currentUser.name, time },
      ...prev,
    ]);
  }

  function focusPlotById(plotId: string) {
    if (livePlots.some((p) => p.id === plotId)) setSelectedPlotId(plotId);
  }

  const zoneButtons: ReadonlyArray<"ALL" | ZoneCode> =
    mode === "pilot2027" ? ["ALL", "A", "C"] : ["ALL", "A", "TN", "B", "C"];

  return (
    <div className="mx-auto max-w-[1440px] space-y-3.5 px-4 py-3.5 sm:px-6">
      {/* Compact Management Control & RBAC Toolbar */}
      <section aria-label="Thanh điều khiển, phân quyền và chỉ số vận hành" className="scada-dark-panel p-3 sm:px-4">
        <div className="flex flex-col gap-2.5">
          {/* Row 1: Mode + Zone Filters + Operational Counters */}
          <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-full border border-[var(--glass-border-dark)] bg-white/10 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
                <button
                  type="button"
                  onClick={() => handleModeChange("main5ha")}
                  className={`touch-target cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold ${
                    mode === "main5ha"
                      ? "bg-[var(--gold-400)] text-[#07140c] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]"
                      : "text-[#E6F9EE] hover:bg-white/14 hover:text-white"
                  }`}
                >
                  5,0 ha ({PLOT_COUNTS.total} ô/thửa)
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange("pilot2027")}
                  className={`touch-target cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold ${
                    mode === "pilot2027"
                      ? "bg-[var(--gold-400)] text-[#07140c] shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]"
                      : "text-[#E6F9EE] hover:bg-white/14 hover:text-white"
                  }`}
                >
                  Thí điểm 2027 (16 ô)
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Lọc theo phân khu">
                {zoneButtons.map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoneFilter(z)}
                    className={`touch-target cursor-pointer whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold ${
                      zoneFilter === z
                        ? "border-emerald-200/75 bg-emerald-600/90 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                        : "border-[var(--glass-border-dark)] bg-white/10 text-[#E6F9EE] hover:bg-white/18 hover:text-white"
                    }`}
                  >
                    {z === "ALL" ? "Tất cả" : `Khu ${z}`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-300/40 bg-red-950/55 px-3 py-1.5 text-xs font-bold text-red-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
                <span className="led-dot led-alert" aria-hidden="true" />
                AWD ≤ -15 cm: <strong className="num text-white">{alertCount}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-950/50 px-3 py-1.5 text-xs font-bold text-amber-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
                <span className="led-dot led-warn" aria-hidden="true" />
                Cận ngưỡng: <strong className="num text-white">{warnCount}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-400)] px-3 py-1.5 text-xs font-extrabold text-[#07140c] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Chờ duyệt AI: <strong className="num">{pendingCount}</strong>
              </span>
            </div>
          </div>

          {/* Row 2: Role Switcher + Duty Filter + Open Assignment Modal */}
          <div className="flex flex-col gap-2 border-t border-white/15 pt-2.5 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <label htmlFor="role-switcher" className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#E6F9EE]">
                <UserCheck className="h-3.5 w-3.5 text-[var(--gold-400)]" aria-hidden="true" />
                <span>Tài khoản / Quyền:</span>
              </label>
              <select
                id="role-switcher"
                value={currentStaffId}
                onChange={(e) => handleSwitchCurrentUser(e.target.value)}
                className="min-h-[40px] cursor-pointer rounded-xl border border-[var(--glass-border-dark)] bg-white/12 px-3 text-xs font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] [&>option]:bg-[#0b2616] [&>option]:text-white"
              >
                {staff.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {ROLE_CAPABILITIES[m.role].shortLabel} ({m.id})
                  </option>
                ))}
              </select>

              {userCanAssign ? (
                <select
                  aria-label="Lọc bản đồ theo người trực"
                  value={staffFilter}
                  onChange={(e) => setStaffFilter(e.target.value)}
                  className="min-h-[40px] cursor-pointer rounded-xl border border-[var(--glass-border-dark)] bg-white/10 px-3 text-xs font-semibold text-[#E6F9EE] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] [&>option]:bg-[#0b2616] [&>option]:text-white"
                >
                  <option value="ALL">Lọc trực: Tất cả nhân sự (55 ô)</option>
                  {staff
                    .filter((m) => m.role !== "commune_officer")
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        Trực: {m.name} ({m.id})
                      </option>
                    ))}
                </select>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/40 bg-sky-950/55 px-3 py-1.5 text-xs font-bold text-sky-100">
                  Phạm vi trực của bạn: <strong className="num text-white">{activePlots.length} ô</strong>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDutyModalOpen(true)}
              className="touch-target inline-flex cursor-pointer items-center justify-center gap-1.5 self-start whitespace-nowrap rounded-full border border-[#F6C445]/55 bg-white/14 px-4 py-1.5 text-xs font-extrabold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] hover:bg-white/22 md:self-auto"
            >
              <Users className="h-4 w-4 text-[var(--gold-400)]" aria-hidden="true" />
              <span>{userCanAssign ? "Phân quyền & Phân công trực ô" : "Xem lịch phân công trực"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3-Column Operations Monitor Cockpit */}
      <section
        aria-label="Buồng điều hành Monitor 5,0 ha"
        className="grid grid-cols-1 gap-3.5 xl:grid-cols-[264px_minmax(0,1fr)_272px] xl:items-start"
      >
        {/* LEFT DOCK: LoRa 1 Master – 4 Slave Gateway & Live WEB_DATA Ingestion */}
        <LoraGatewayDock
          nodes={displayNodes}
          activeNode={selectedPlotNode?.nodeId}
          onSelectNode={handleSelectLoraNode}
          onIngestLine={handleIngestLoraLine}
        />

        {/* CENTER STAGE: 3D/2D Map + Dual Compact HUDs fitted to 9 LoRa Sensor Readings */}
        <div className="scada-panel flex flex-col overflow-hidden">
          <div className="scada-panel-header flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <h1 className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-text)]">
                Bản đồ Vận hành 5,0 ha · Xã Đồng Tiến
              </h1>
            </div>

            <div className="inline-flex rounded-full border border-[var(--glass-border)] bg-white/65 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_0_0_1px_rgba(20,67,26,0.1)] backdrop-blur-md">
              <button
                type="button"
                onClick={() => setViewMode("3d")}
                className={`touch-target inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-bold ${
                  viewMode === "3d"
                    ? "bg-[var(--color-primary)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
                    : "text-[var(--color-text-secondary)] hover:bg-white/80"
                }`}
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                <span>3D</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("2d")}
                className={`touch-target inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-bold ${
                  viewMode === "2d"
                    ? "bg-[var(--color-primary)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]"
                    : "text-[var(--color-text-secondary)] hover:bg-white/80"
                }`}
              >
                <Grid2x2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lưới 2D</span>
              </button>
            </div>
          </div>

          <div className="p-2.5">
            <div className="relative">
              {viewMode === "3d" ? (
                <div className="h-[500px] w-full lg:h-[578px]">
                  <Field3DScene
                    plots={livePlots}
                    selectedPlotId={selectedPlot.id}
                    onSelectPlot={(p) => setSelectedPlotId(p.id)}
                    mode={mode}
                    zoneFilter={zoneFilter}
                    staffFilterPlotIds={staffFilterPlotIds}
                    assigneeByPlot={assigneeByPlot}
                  />
                </div>
              ) : (
                <SpatialField2D
                  plots={livePlots}
                  selectedPlotId={selectedPlot.id}
                  onSelectPlot={(p) => setSelectedPlotId(p.id)}
                  mode={mode}
                  zoneFilter={zoneFilter}
                  staffFilterPlotIds={staffFilterPlotIds}
                  assigneeCodeByPlot={assignments}
                />
              )}

              {/* LEFT HUD inside frame: Selected Plot + Assigned Staff + Matched Slave Node Readings */}
              <aside
                aria-label="Thông tin ô đang chọn"
                className="liquid-hud pointer-events-auto absolute top-[62px] left-2.5 z-20 hidden w-[216px] flex-col overflow-hidden rounded-2xl text-white sm:flex"
              >
                <button
                  type="button"
                  aria-expanded={showPlotHud}
                  onClick={() => setShowPlotHud((v) => !v)}
                  className="flex cursor-pointer items-center justify-between gap-1.5 border-b border-white/18 bg-white/10 px-2.5 py-1.5 text-left hover:bg-white/16"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className={`led-dot ${selectedMeta.led} shrink-0`} aria-hidden="true" />
                    <span className="mono-code text-xs font-extrabold text-[var(--gold-400)]">{selectedPlot.id}</span>
                    <span className="mono-code truncate text-[10px] font-bold text-emerald-100/90">
                      · {selectedPlotNode?.code ?? "Chưa phân nút"}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-[10px] text-emerald-200/85">
                    <span className="num">{selectedPlot.areaM2.toLocaleString("vi-VN")} m²</span>
                    {showPlotHud ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {showPlotHud && (
                  <div className="space-y-2 p-2.5 text-[11px]">
                    <p className="truncate font-bold text-white/95" title={selectedPlot.ownerLabel}>
                      {selectedPlot.ownerLabel}
                    </p>

                    {/* Inline Plot Duty Assignee */}
                    <div className="rounded-lg border border-white/12 bg-white/6 p-1.5">
                      <div className="mb-1 flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-emerald-200/80">
                        <span>Trực ô {selectedPlot.id}</span>
                        {!userCanAssign && <Lock className="h-2.5 w-2.5 text-amber-300" aria-hidden="true" />}
                      </div>
                      {userCanAssign ? (
                        <select
                          aria-label={`Chọn nhân sự trực ô ${selectedPlot.id}`}
                          value={selectedAssigneeId}
                          onChange={(e) => handleAssignSingle(selectedPlot.id, e.target.value)}
                          className="min-h-[30px] w-full cursor-pointer rounded-md border border-white/22 bg-white/12 px-1.5 text-[11px] font-bold text-white [&>option]:bg-[#0b2616] [&>option]:text-white"
                        >
                          {staff.map((m) => (
                            <option key={m.id} value={m.id}>
                              [{m.id}] {m.name} ({ROLE_CAPABILITIES[m.role].shortLabel})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <p className="truncate text-[11px] font-bold text-amber-200">
                          {selectedAssignee
                            ? `${selectedAssignee.name} (${ROLE_CAPABILITIES[selectedAssignee.role].shortLabel})`
                            : "Chưa phân công"}
                        </p>
                      )}
                    </div>

                    {/* AWD Water Gauge (ST25 Rule) */}
                    <div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-[10px] text-emerald-100/80">Mực nước AWD</span>
                        <span
                          className={`num text-xs font-extrabold ${
                            selectedPlot.awdCm <= -15
                              ? "text-red-300"
                              : selectedPlot.awdCm <= -13
                                ? "text-amber-300"
                                : "text-sky-200"
                          }`}
                        >
                          {formatAwd(selectedPlot.awdCm)}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                        <div
                          className={`h-full rounded-full ${
                            selectedPlot.awdCm <= -15
                              ? "bg-red-500"
                              : selectedPlot.awdCm <= -13
                                ? "bg-amber-400"
                                : "bg-sky-400"
                          }`}
                          style={{ width: `${awdProgressPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Matched Slave Node Live Readings */}
                    {selectedPlotNode?.reading ? (<dl className="divide-y divide-white/10 rounded-lg border border-white/10 bg-white/5">
                      <div className="flex items-center justify-between px-2 py-1">
                        <dt className="text-[10px] text-emerald-100/80">KK (DHT22)</dt>
                        <dd className="num font-bold text-emerald-200">
                          {formatDec(selectedPlotNode.reading.airTemp)}°C · {formatDec(selectedPlotNode.reading.airHumidity)}%
                        </dd>
                      </div>
                      <div className="flex items-center justify-between px-2 py-1">
                        <dt className="text-[10px] text-emerald-100/80">Đất / pH nước</dt>
                        <dd className="num font-bold text-sky-200">
                          {selectedPlotNode.reading.soil}% · pH {formatDec(selectedPlotNode.reading.ph, 2)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between px-2 py-1">
                        <dt className="text-[10px] text-emerald-100/80">Nước / Lux</dt>
                        <dd className="num font-bold text-amber-300">
                          {formatDec(selectedPlotNode.reading.waterTemp)}°C · {(selectedPlotNode.reading.lux / 1000).toFixed(1).replace(".", ",")}k
                        </dd>
                      </div>
                      <div className="flex items-center justify-between px-2 py-1">
                        <dt className="text-[10px] text-emerald-100/80">UV / Gas / PM</dt>
                        <dd className="num font-bold text-white/95">
                          {formatDec(selectedPlotNode.reading.uv)} · {selectedPlotNode.reading.gas} · {formatDec(selectedPlotNode.reading.pm25)}
                        </dd>
                      </div>
                    </dl>) : <p>Chờ dữ liệu LoRa</p>}

                    <div className="flex items-center justify-between border-t border-white/10 pt-1 text-[10px] text-emerald-200/75">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                        {selectedPlotNode?.lastUpdated}
                      </span>
                      <span className="mono-code font-bold text-emerald-300">
                        {selectedPlotNode && `${selectedPlotNode.addressHex} (${selectedPlotNode.responseChar})`}
                      </span>
                    </div>
                  </div>
                )}
              </aside>

              {/* RIGHT HUD inside frame: Exact 9 LoRa Sensor Telemetry Panel (Desktop/Tablet) */}
              <aside
                aria-label="Bảng 9 thông số LoRa"
                className="liquid-hud pointer-events-auto absolute top-[62px] right-2.5 z-20 hidden w-[184px] flex-col overflow-hidden rounded-2xl text-white sm:flex"
              >
                <button
                  type="button"
                  aria-expanded={showTelemetryHud}
                  onClick={() => setShowTelemetryHud((v) => !v)}
                  className="flex cursor-pointer items-center justify-between gap-1 border-b border-white/18 bg-white/10 px-2.5 py-1.5 text-left hover:bg-white/16"
                >
                  <span className="flex min-w-0 items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-200">
                    <span className={`led-dot shrink-0 ${rightTelemetryReading ? "led-ok" : ""}`} aria-hidden="true" />
                    <span className="truncate">
                      {selectedPlotNode ? `${selectedPlot.id} · ${selectedPlotNode.code}` : "Chưa phân nút"}
                    </span>
                  </span>
                  {showTelemetryHud ? (
                    <ChevronUp className="h-3.5 w-3.5 shrink-0 text-emerald-200/85" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-emerald-200/85" aria-hidden="true" />
                  )}
                </button>
                {showTelemetryHud && (
                  <dl className="divide-y divide-white/10">
                    {!rightTelemetryReading && <div>Chờ dữ liệu LoRa</div>}
                    {rightTelemetryRows.map((m) => {
                      const valTone =
                        m.tone === "sky"
                          ? "text-sky-200"
                          : m.tone === "amber"
                            ? "text-amber-300"
                            : "text-emerald-200";
                      return (
                        <div key={m.key} className="flex items-center justify-between gap-1.5 px-2.5 py-1.5">
                          <dt className="whitespace-nowrap text-[10px] font-medium text-emerald-100/85">
                            {m.label}
                          </dt>
                          <dd className={`num whitespace-nowrap text-[11px] font-extrabold ${valTone}`}>
                            {m.value}{" "}
                            <span className="text-[9px] font-semibold text-white/70">{m.unit}</span>
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                )}
              </aside>
            </div>

            {/* Compact Mobile Fallback below frame (< 640px) */}
            <div className="mt-2.5 space-y-2.5 sm:hidden">
              <div className="liquid-card-item rounded-xl p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <span className="mono-code rounded bg-[var(--scada-900)] px-2 py-0.5 font-extrabold text-[var(--gold-400)]">
                      {selectedPlot.id}
                    </span>
                    <span className="mono-code font-bold text-[var(--color-text)]">{selectedPlotNode?.code ?? "Chưa phân nút"}</span>
                  </span>
                  <span className="num font-extrabold text-[var(--water-800)]">
                    AWD {formatAwd(selectedPlot.awdCm)}
                  </span>
                </div>
                <div className="mt-2">
                  {userCanAssign ? (
                    <select
                      aria-label={`Chọn nhân sự trực ô ${selectedPlot.id} (di động)`}
                      value={selectedAssigneeId}
                      onChange={(e) => handleAssignSingle(selectedPlot.id, e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-[var(--rice-200)] bg-white px-2.5 text-xs font-bold text-[var(--color-text)]"
                    >
                      {staff.map((m) => (
                        <option key={m.id} value={m.id}>
                          Trực: [{m.id}] {m.name} ({ROLE_CAPABILITIES[m.role].shortLabel})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="font-bold text-[var(--color-primary)]">
                      Trực ô: {selectedAssignee ? selectedAssignee.name : "Chưa phân công"}
                    </p>
                  )}
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-1.5">
                {!rightTelemetryReading && <div>Chờ dữ liệu LoRa</div>}
                    {rightTelemetryRows.map((m) => (
                  <div
                    key={m.key}
                    className="liquid-card-item flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5"
                  >
                    <dt className="text-[11px] font-semibold text-[var(--color-text-muted)]">{m.label}</dt>
                    <dd className="num whitespace-nowrap text-xs font-extrabold text-[var(--color-text)]">
                      {m.value}{" "}
                      <span className="text-[10px] font-semibold text-[var(--color-text-muted)]">{m.unit}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>

        {/* RIGHT DOCK: Dedicated Human-in-the-Loop AI Approval Queue */}
        <aside className="flex flex-col">
          <div className="scada-panel flex flex-col overflow-hidden">
            <div className="scada-panel-header flex items-center justify-between gap-2 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <h2 className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-text)]">
                  Cán bộ duyệt AI
                </h2>
              </div>
              <span className="num rounded-full bg-[var(--badge-warn-bg)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--badge-warn-fg)]">
                Audit: {auditLogs.length}
              </span>
            </div>

            {!userCanApprove && (
              <div className="flex items-center gap-1.5 border-b border-[var(--gold-200)] bg-[var(--gold-50)] px-3 py-2 text-[11px] font-bold text-[var(--gold-800)]">
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Chỉ Cán bộ UBND xã được duyệt lệnh AI.</span>
              </div>
            )}

            <div className="scada-scroll space-y-2 p-2.5 xl:max-h-[552px] xl:overflow-y-auto">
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
                    className="liquid-card-item rounded-xl p-2.5"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => focusPlotById(rec.plotId)}
                        className="mono-code cursor-pointer rounded-full bg-[var(--rice-100)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--rice-900)] hover:bg-[var(--rice-200)]"
                      >
                        Ô {rec.plotId}
                      </button>
                      <span className="num text-[10px] font-bold text-[var(--color-text-muted)]">
                        AI {rec.confidencePct}% · {rec.evidence.awdCm} cm
                      </span>
                    </div>

                    <h3 className="mt-1.5 flex items-start gap-1.5 text-xs font-bold leading-snug text-[var(--color-text)]">
                      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                      <span>{rec.title}</span>
                    </h3>

                    {rec.status === "pending" ? (
                      userCanApprove ? (
                        <div className="mt-2 grid grid-cols-3 gap-1">
                          <button
                            type="button"
                            onClick={() => handleDecision(rec, "approved")}
                            className="touch-target inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl bg-[var(--color-primary)] px-2 text-[11px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] hover:bg-[var(--color-primary-hover)]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Duyệt</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecision(rec, "adjusted")}
                            className="touch-target inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/80 bg-white/75 px-2 text-[11px] font-bold text-[var(--color-primary)] shadow-[0_0_0_1px_rgba(27,94,32,0.18)] hover:bg-white"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecision(rec, "rejected")}
                            className="touch-target inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/80 bg-white/75 px-2 text-[11px] font-bold text-[var(--color-danger)] shadow-[0_0_0_1px_rgba(185,28,28,0.2)] hover:bg-[var(--brick-50)]"
                          >
                            <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Từ chối</span>
                          </button>
                        </div>
                      ) : (
                        <p className="mt-2 rounded-lg border border-white/80 bg-white/70 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--color-text-muted)]">
                          Đang chờ Cán bộ xã phê duyệt
                        </p>
                      )
                    ) : (
                      <p className="mt-2 rounded-lg border border-[var(--rice-200)] bg-white/80 px-2.5 py-1.5 text-[11px] font-bold text-[var(--color-primary)]">
                        {rec.reviewerNote}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>

            <details className="border-t border-[var(--glass-border-subtle)] bg-white/45 px-3 py-2 text-xs">
              <summary className="cursor-pointer font-bold text-[var(--color-text-secondary)]">
                Nhật ký duyệt AI (<span className="num">{auditLogs.length}</span>)
              </summary>
              <ul className="mt-2 space-y-1 text-[11px] text-[var(--color-text-muted)]">
                {auditLogs.map((log) => (
                  <li key={log.id} className="flex items-center justify-between gap-2">
                    <span className="mono-code truncate font-bold text-[var(--color-text)]">
                      {log.plotId} · {log.decision === "approved" ? "Duyệt" : log.decision === "adjusted" ? "Sửa" : "Từ chối"}
                    </span>
                    <span className="num shrink-0">{log.time}</span>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        </aside>
      </section>

      <LoraServerLog onPackets={setPackets} />

      {/* RBAC & Plot Duty Assignment Modal */}
      <DutyAssignmentModal
        open={dutyModalOpen}
        onClose={() => setDutyModalOpen(false)}
        currentUser={currentUser}
        staff={staff}
        plots={livePlots}
        assignments={assignments}
        onAssignSingle={handleAssignSingle}
        onAssignBatch={handleAssignBatch}
        onUpdateRole={handleUpdateRole}
        onAddStaff={handleAddStaff}
        onResetDefaults={handleResetDefaults}
      />
    </div>
  );
}

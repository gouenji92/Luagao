"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Lock,
  RotateCcw,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import type { PlotSummary, ZoneCode } from "@/lib/st25-ui-data";
import {
  ROLE_CAPABILITIES,
  canManageAssignments,
  countAssignedPlots,
  type StaffMember,
  type StaffRole,
} from "@/lib/duty-rbac";

interface DutyAssignmentModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: StaffMember;
  staff: StaffMember[];
  plots: readonly PlotSummary[];
  assignments: Record<string, string>;
  onAssignSingle: (plotId: string, staffId: string) => void;
  onAssignBatch: (zone: ZoneCode, staffId: string, half?: "first" | "second") => void;
  onUpdateRole: (staffId: string, role: StaffRole) => void;
  onAddStaff: (name: string, role: StaffRole, shiftLabel: string) => void;
  onResetDefaults: () => void;
}

const BATCH_GROUPS: ReadonlyArray<{
  label: string;
  zone: ZoneCode;
  half?: "first" | "second";
}> = [
  { label: "Khu A (A01–A16)", zone: "A", half: "first" },
  { label: "Khu A (A17–A32)", zone: "A", half: "second" },
  { label: "Toàn bộ Khu A (32 ô)", zone: "A" },
  { label: "Khu TN (12 ô RCBD)", zone: "TN" },
  { label: "Khu B (B01–B05)", zone: "B", half: "first" },
  { label: "Khu B (B06–B10)", zone: "B", half: "second" },
  { label: "Khu C (Đối chứng)", zone: "C" },
];

export function DutyAssignmentModal({
  open,
  onClose,
  currentUser,
  staff,
  plots,
  assignments,
  onAssignSingle,
  onAssignBatch,
  onUpdateRole,
  onAddStaff,
  onResetDefaults,
}: DutyAssignmentModalProps) {
  const [tab, setTab] = useState<"plots" | "roles">("plots");
  const [brushStaffId, setBrushStaffId] = useState<string>(
    staff.find((s) => s.role !== "commune_officer")?.id ?? staff[0]?.id ?? ""
  );
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<StaffRole>("farmer");
  const [newShift, setNewShift] = useState("Trực hiện trường đồng ruộng");
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open) return null;

  const canEdit = canManageAssignments(currentUser.role);
  const staffById = new Map(staff.map((s) => [s.id, s]));
  const activeBrush = staffById.get(brushStaffId) ?? staff[0];
  const unassignedCount = plots.filter((p) => !assignments[p.id] || !staffById.has(assignments[p.id])).length;

  function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!canEdit || !trimmed) return;
    onAddStaff(trimmed, newRole, newShift.trim() || "Trực đồng ruộng");
    setNewName("");
    setFeedback(`Đã thêm nhân sự "${trimmed}" (${ROLE_CAPABILITIES[newRole].shortLabel}).`);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="duty-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-5"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[var(--color-border-strong)] bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--scada-border-strong)] bg-[var(--monitor-chrome-bg)] px-4 py-3 text-white sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--scada-800)] text-[var(--gold-400)]">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="duty-modal-title" className="text-sm font-extrabold sm:text-base">
                Phân quyền &amp; Phân công nhân sự trực ô đất (55 ô/thửa)
              </h2>
              <p className="text-[11px] text-[var(--monitor-chrome-muted)]">
                Đang thao tác: <strong className="text-white">{currentUser.name}</strong> ({ROLE_CAPABILITIES[currentUser.role].label}) · Lưu tạm trình duyệt (nối DB ở STT 2–3)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ phân công"
            className="touch-target inline-flex cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/8 text-white hover:bg-white/15"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* RBAC Notice when not Commune Officer */}
        {!canEdit && (
          <div className="flex items-center gap-2 border-b border-[var(--gold-200)] bg-[var(--gold-50)] px-5 py-2.5 text-xs font-bold text-[var(--gold-800)]">
            <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Chế độ chỉ xem: Chỉ <strong>Cán bộ UBND xã</strong> mới có quyền sửa phân quyền vai trò hoặc đổi người trực ô đất.
            </span>
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--surface-50)] px-4 py-2 sm:px-5">
          <div className="inline-flex gap-1 rounded-xl border border-[var(--color-border-strong)] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setTab("plots")}
              className={`touch-target cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold ${
                tab === "plots"
                  ? "bg-[var(--color-primary)] text-white"
                  : "text-[var(--color-text-secondary)] hover:bg-[var(--rice-50)]"
              }`}
            >
              Phân công trực ô đất ({plots.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("roles")}
              className={`touch-target cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold ${
                tab === "roles"
                  ? "bg-[var(--color-primary)] text-white"
                  : "text-[var(--color-text-secondary)] hover:bg-[var(--rice-50)]"
              }`}
            >
              Nhân sự &amp; Phân quyền ({staff.length})
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="num font-semibold text-[var(--color-text-muted)]">
              Chưa phân công: <strong className={unassignedCount > 0 ? "text-[var(--color-danger)]" : "text-[var(--color-primary)]"}>{unassignedCount}</strong> ô
            </span>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  onResetDefaults();
                  setFeedback("Đã khôi phục phân công mặc định cho 55 ô/thửa.");
                }}
                className="touch-target inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--color-border-strong)] bg-white px-2.5 py-1 text-xs font-bold text-[var(--color-text-secondary)] hover:bg-[var(--surface-100)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mặc định</span>
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="scada-scroll flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {feedback && (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--rice-200)] bg-[var(--rice-50)] px-3.5 py-2 text-xs font-bold text-[var(--rice-900)]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          )}

          {tab === "plots" ? (
            <div className="space-y-4">
              {/* Brush Picker & Batch Assign */}
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--surface-50)] p-3.5">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="brush-staff-select" className="text-xs font-extrabold text-[var(--color-text)]">
                      Chọn nhân sự để gán:
                    </label>
                    <select
                      id="brush-staff-select"
                      value={brushStaffId}
                      onChange={(e) => setBrushStaffId(e.target.value)}
                      disabled={!canEdit}
                      className="touch-target rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-xs font-bold text-[var(--color-text)] disabled:opacity-60"
                    >
                      {staff.map((m) => (
                        <option key={m.id} value={m.id}>
                          [{m.id}] {m.name} — {ROLE_CAPABILITIES[m.role].shortLabel} ({countAssignedPlots(assignments, m.id)} ô)
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-muted)]">
                    Nhấn nút khu bên dưới để gán hàng loạt, hoặc nhấn trực tiếp từng ô để đổi người trực.
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {BATCH_GROUPS.map((g) => (
                    <button
                      key={g.label}
                      type="button"
                      disabled={!canEdit || !activeBrush}
                      onClick={() => {
                        if (!activeBrush) return;
                        onAssignBatch(g.zone, activeBrush.id, g.half);
                        setFeedback(`Đã phân công ${g.label} cho ${activeBrush.name} (${activeBrush.id}).`);
                      }}
                      className="touch-target cursor-pointer rounded-lg border border-[var(--rice-200)] bg-white px-2.5 py-1.5 text-xs font-bold text-[var(--color-primary)] hover:bg-[var(--rice-100)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Gán {g.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 Zone Grids for 1-click Plot Assignment */}
              {(["A", "TN", "B", "C"] as const).map((zone) => {
                const zPlots = plots.filter((p) => p.zone === zone);
                const titleMap: Record<ZoneCode, string> = {
                  A: "Khu A — 32 ô × 300 m²",
                  TN: "Khu Thí nghiệm — 12 ô RCBD (CT1–CT4)",
                  B: "Khu B — 10 thửa sản xuất",
                  C: "Khu C — 01 thửa đối chứng",
                };
                return (
                  <div key={zone} className="rounded-xl border border-[var(--color-border)] bg-white p-3">
                    <h3 className="mb-2 text-xs font-extrabold text-[var(--color-text)]">{titleMap[zone]}</h3>
                    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 md:grid-cols-8">
                      {zPlots.map((p) => {
                        const assignedId = assignments[p.id];
                        const assignee = assignedId ? staffById.get(assignedId) : undefined;
                        const matchesBrush = assignedId === brushStaffId;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            disabled={!canEdit || !activeBrush}
                            onClick={() => {
                              if (!activeBrush) return;
                              onAssignSingle(p.id, activeBrush.id);
                              setFeedback(`Đã giao ô ${p.id} cho ${activeBrush.name} (${activeBrush.id}).`);
                            }}
                            title={`${p.id} — Trực: ${assignee ? `${assignee.name} (${assignee.id})` : "Chưa phân công"}`}
                            className={`touch-target cursor-pointer rounded-lg border px-2 py-1.5 text-left transition-colors disabled:cursor-default ${
                              matchesBrush
                                ? "border-[var(--color-primary)] bg-[var(--rice-100)] text-[var(--rice-900)]"
                                : "border-[var(--color-border)] bg-[var(--surface-50)] text-[var(--color-text)] hover:border-[var(--rice-600)]"
                            }`}
                          >
                            <div className="mono-code text-[11px] font-extrabold leading-none">{p.id}</div>
                            <div className="mono-code mt-1 truncate text-[10px] font-bold text-[var(--water-800)]">
                              {assignee ? assignee.id : "Trống"}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Role Matrix Table */}
              <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--surface-50)] text-[var(--color-text-muted)]">
                    <tr>
                      <th className="px-3 py-2.5">Mã &amp; Họ tên</th>
                      <th className="px-3 py-2.5">Vai trò phân quyền</th>
                      <th className="px-3 py-2.5">Quyền hạn hệ thống</th>
                      <th className="px-3 py-2.5">Số ô đang trực</th>
                      <th className="px-3 py-2.5">Ca / Phụ trách</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)] bg-white">
                    {staff.map((m) => {
                      const cap = ROLE_CAPABILITIES[m.role];
                      const count = countAssignedPlots(assignments, m.id);
                      return (
                        <tr key={m.id}>
                          <td className="px-3 py-2.5">
                            <span className="mono-code mr-1.5 rounded bg-[var(--surface-100)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--color-text)]">
                              {m.id}
                            </span>
                            <span className="font-bold text-[var(--color-text)]">{m.name}</span>
                          </td>
                          <td className="px-3 py-2.5">
                            <select
                              aria-label={`Vai trò của ${m.name}`}
                              value={m.role}
                              disabled={!canEdit || m.id === currentUser.id}
                              onChange={(e) => {
                                const nextRole = e.target.value as StaffRole;
                                onUpdateRole(m.id, nextRole);
                                setFeedback(`Đã đổi vai trò ${m.name} sang ${ROLE_CAPABILITIES[nextRole].label}.`);
                              }}
                              className="min-h-[36px] rounded-lg border border-[var(--color-border-strong)] bg-white px-2 text-xs font-semibold text-[var(--color-text)] disabled:opacity-60"
                            >
                              <option value="commune_officer">Cán bộ UBND xã</option>
                              <option value="coop_tech">Kỹ thuật viên HTX</option>
                              <option value="farmer">Nông dân trực ruộng</option>
                            </select>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              {cap.canApproveAi && (
                                <span className="rounded bg-[var(--gold-100)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--gold-800)]">
                                  Duyệt AI
                                </span>
                              )}
                              {cap.canManageAssignments && (
                                <span className="rounded bg-[var(--rice-100)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--rice-900)]">
                                  Phân công
                                </span>
                              )}
                              <span className="rounded bg-[var(--water-100)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--water-800)]">
                                {cap.viewScope === "all" ? "Xem 55 ô" : "Theo ô được giao"}
                              </span>
                            </div>
                          </td>
                          <td className="num px-3 py-2.5 font-extrabold text-[var(--color-primary)]">
                            {cap.viewScope === "all" ? "Toàn khu (55)" : `${count} ô`}
                          </td>
                          <td className="px-3 py-2.5 text-[var(--color-text-muted)]">{m.shiftLabel}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Add Staff Form (Commune Officer Only) */}
              {canEdit && (
                <form
                  onSubmit={handleAddSubmit}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--surface-50)] p-3.5"
                >
                  <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold text-[var(--color-text)]">
                    <UserPlus className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                    <span>Thêm nhân sự trực đồng ruộng</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <input
                      type="text"
                      required
                      placeholder="Họ tên nhân sự (vd: Lê Thị Mai)"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="touch-target rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-xs font-semibold text-[var(--color-text)] sm:col-span-4"
                    />
                    <select
                      aria-label="Vai trò nhân sự mới"
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as StaffRole)}
                      className="touch-target rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-xs font-semibold text-[var(--color-text)] sm:col-span-3"
                    >
                      <option value="farmer">Nông dân trực ruộng</option>
                      <option value="coop_tech">Kỹ thuật viên HTX</option>
                      <option value="commune_officer">Cán bộ UBND xã</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Ca trực / Ghi chú"
                      value={newShift}
                      onChange={(e) => setNewShift(e.target.value)}
                      className="touch-target rounded-xl border border-[var(--color-border-strong)] bg-white px-3 text-xs text-[var(--color-text)] sm:col-span-3"
                    />
                    <button type="submit" className="btn-primary px-3 text-xs sm:col-span-2">
                      Thêm mới
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[var(--color-border)] bg-[var(--surface-50)] px-4 py-2.5 text-xs sm:px-5">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-text-muted)]">
            <ShieldCheck className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            Mọi thay đổi phân quyền áp dụng ngay lên bản đồ 3D/2D và hàng đợi duyệt AI.
          </span>
          <button type="button" onClick={onClose} className="btn-primary px-4 text-xs">
            Hoàn tất
          </button>
        </div>
      </div>
    </div>
  );
}

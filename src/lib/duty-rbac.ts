/**
 * Phân quyền vai trò (RBAC) & Phân công nhân sự trực ô ruộng ST25 Đồng Tiến.
 * Chú ý: Ở GĐ1 (nguyên mẫu UI), trạng thái lưu tạm localStorage; khi nối DB ở STT 2–3,
 * mọi kiểm tra quyền này bắt buộc thực thi lại phía server (401/403).
 */

import type { PlotSummary, ZoneCode } from "@/lib/st25-ui-data";

export type StaffRole = "commune_officer" | "coop_tech" | "farmer";

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  phoneMask: string;
  shiftLabel: string;
}

export interface RoleCapability {
  label: string;
  shortLabel: string;
  canManageAssignments: boolean;
  canApproveAi: boolean;
  canRecordFieldData: boolean;
  viewScope: "all" | "assigned";
}

export const ROLE_CAPABILITIES: Record<StaffRole, RoleCapability> = {
  commune_officer: {
    label: "Cán bộ UBND xã",
    shortLabel: "Cán bộ xã",
    canManageAssignments: true,
    canApproveAi: true,
    canRecordFieldData: true,
    viewScope: "all",
  },
  coop_tech: {
    label: "Kỹ thuật viên HTX",
    shortLabel: "KTV HTX",
    canManageAssignments: false,
    canApproveAi: false,
    canRecordFieldData: true,
    viewScope: "assigned",
  },
  farmer: {
    label: "Nông dân trực ruộng",
    shortLabel: "Nông dân",
    canManageAssignments: false,
    canApproveAi: false,
    canRecordFieldData: true,
    viewScope: "assigned",
  },
};

export const INITIAL_STAFF: StaffMember[] = [
  {
    id: "CB-01",
    name: "Nguyễn Đức Công",
    role: "commune_officer",
    phoneMask: "0912 *** 401",
    shiftLabel: "Phụ trách chung 5,0 ha",
  },
  {
    id: "CB-02",
    name: "Trần Thị Hương",
    role: "commune_officer",
    phoneMask: "0914 *** 218",
    shiftLabel: "Duyệt AI & Khu TN",
  },
  {
    id: "HTX-01",
    name: "Lê Văn Minh",
    role: "coop_tech",
    phoneMask: "0983 *** 112",
    shiftLabel: "Ca sáng · Khu A (A01–A16)",
  },
  {
    id: "HTX-02",
    name: "Phạm Quốc Tuấn",
    role: "coop_tech",
    phoneMask: "0975 *** 609",
    shiftLabel: "Ca sáng · Khu TN (12 ô)",
  },
  {
    id: "ND-01",
    name: "Nguyễn Văn Hùng",
    role: "farmer",
    phoneMask: "0368 *** 504",
    shiftLabel: "Trực Khu A (A17–A32)",
  },
  {
    id: "ND-02",
    name: "Hoàng Thị Lan",
    role: "farmer",
    phoneMask: "0352 *** 887",
    shiftLabel: "Trực Khu B (B01–B05)",
  },
  {
    id: "ND-03",
    name: "Đặng Văn Sơn",
    role: "farmer",
    phoneMask: "0389 *** 731",
    shiftLabel: "Trực Khu B (B06–B10) & C",
  },
];

export function canManageAssignments(role: StaffRole): boolean {
  return ROLE_CAPABILITIES[role].canManageAssignments;
}

export function canApproveAi(role: StaffRole): boolean {
  return ROLE_CAPABILITIES[role].canApproveAi;
}

export function isPlotAccessibleToStaff(
  staff: StaffMember,
  plotId: string,
  assignments: Record<string, string>
): boolean {
  if (ROLE_CAPABILITIES[staff.role].viewScope === "all") return true;
  return assignments[plotId] === staff.id;
}

export function buildDefaultAssignments(plots: readonly PlotSummary[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const plot of plots) {
    if (plot.zone === "A") {
      const idx = Number(plot.id.slice(1));
      map[plot.id] = idx <= 16 ? "HTX-01" : "ND-01";
    } else if (plot.zone === "TN") {
      map[plot.id] = "HTX-02";
    } else if (plot.zone === "B") {
      const idx = Number(plot.id.slice(1));
      map[plot.id] = idx <= 5 ? "ND-02" : "ND-03";
    } else {
      map[plot.id] = "ND-03";
    }
  }
  return map;
}

export function assignPlotToStaff(
  actor: StaffMember,
  assignments: Record<string, string>,
  plotId: string,
  targetStaffId: string
): { ok: true; next: Record<string, string> } | { ok: false; error: string } {
  if (!canManageAssignments(actor.role)) {
    return { ok: false, error: "Chỉ Cán bộ UBND xã mới có quyền phân công người trực ô đất." };
  }
  if (!plotId || !targetStaffId) {
    return { ok: false, error: "Thiếu mã ô đất hoặc mã nhân sự phụ trách." };
  }
  return { ok: true, next: { ...assignments, [plotId]: targetStaffId } };
}

export function assignZoneBatchToStaff(
  actor: StaffMember,
  assignments: Record<string, string>,
  plots: readonly PlotSummary[],
  zone: ZoneCode,
  targetStaffId: string,
  half?: "first" | "second"
): { ok: true; next: Record<string, string>; updatedCount: number } | { ok: false; error: string } {
  if (!canManageAssignments(actor.role)) {
    return { ok: false, error: "Chỉ Cán bộ UBND xã mới có quyền phân công hàng loạt." };
  }
  const zonePlots = plots.filter((p) => p.zone === zone);
  const mid = Math.ceil(zonePlots.length / 2);
  const targets =
    half === "first"
      ? zonePlots.slice(0, mid)
      : half === "second"
        ? zonePlots.slice(mid)
        : zonePlots;

  const next = { ...assignments };
  for (const plot of targets) {
    next[plot.id] = targetStaffId;
  }
  return { ok: true, next, updatedCount: targets.length };
}

export function countAssignedPlots(
  assignments: Record<string, string>,
  staffId: string
): number {
  let count = 0;
  for (const assignedId of Object.values(assignments)) {
    if (assignedId === staffId) count += 1;
  }
  return count;
}

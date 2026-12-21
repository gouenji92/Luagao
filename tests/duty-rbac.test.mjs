import test from "node:test";
import assert from "node:assert/strict";
import {
  INITIAL_STAFF,
  assignPlotToStaff,
  assignZoneBatchToStaff,
  buildDefaultAssignments,
  canApproveAi,
  canManageAssignments,
  countAssignedPlots,
  isPlotAccessibleToStaff,
} from "../src/lib/duty-rbac.ts";
import { SAMPLE_PLOTS } from "../src/lib/st25-ui-data.ts";

test("RBAC: chi Can bo UBND xa duoc phan cong truc o va duyet AI", () => {
  assert.equal(canManageAssignments("commune_officer"), true);
  assert.equal(canApproveAi("commune_officer"), true);

  assert.equal(canManageAssignments("coop_tech"), false);
  assert.equal(canApproveAi("coop_tech"), false);

  assert.equal(canManageAssignments("farmer"), false);
  assert.equal(canApproveAi("farmer"), false);
});

test("Mac dinh 55/55 o deu co nguoi truc hop le", () => {
  const assignments = buildDefaultAssignments(SAMPLE_PLOTS);
  assert.equal(Object.keys(assignments).length, 55);
  assert.equal(assignments["A01"], "HTX-01");
  assert.equal(assignments["A17"], "ND-01");
  assert.equal(assignments["CT1-1"], "HTX-02");
  assert.equal(assignments["B01"], "ND-02");
  assert.equal(assignments["C01"], "ND-03");
});

test("Chan KTV/Nong dan tu y doi nguoi truc; cho phep Can bo xa phan cong don le & hang loat", () => {
  const assignments = buildDefaultAssignments(SAMPLE_PLOTS);
  const officer = INITIAL_STAFF.find((s) => s.id === "CB-01");
  const farmer = INITIAL_STAFF.find((s) => s.id === "ND-01");
  const tech = INITIAL_STAFF.find((s) => s.id === "HTX-01");

  assert.ok(officer && farmer && tech);

  const denied = assignPlotToStaff(farmer, assignments, "A01", "ND-01");
  assert.equal(denied.ok, false);

  const deniedBatch = assignZoneBatchToStaff(tech, assignments, SAMPLE_PLOTS, "TN", "HTX-01");
  assert.equal(deniedBatch.ok, false);

  const allowed = assignPlotToStaff(officer, assignments, "A01", "ND-02");
  assert.equal(allowed.ok, true);
  assert.equal(allowed.next["A01"], "ND-02");

  const allowedBatch = assignZoneBatchToStaff(officer, allowed.next, SAMPLE_PLOTS, "TN", "HTX-01");
  assert.equal(allowedBatch.ok, true);
  assert.equal(allowedBatch.updatedCount, 12);
  assert.equal(allowedBatch.next["CT3-3"], "HTX-01");
});

test("Pham vi truy cap o: Can bo xa xem toan bo, nong dan chi truc dung o duoc giao", () => {
  const assignments = buildDefaultAssignments(SAMPLE_PLOTS);
  const officer = INITIAL_STAFF.find((s) => s.id === "CB-01");
  const farmer = INITIAL_STAFF.find((s) => s.id === "ND-02");
  assert.ok(officer && farmer);

  assert.equal(isPlotAccessibleToStaff(officer, "A01", assignments), true);
  assert.equal(isPlotAccessibleToStaff(officer, "B09", assignments), true);

  assert.equal(isPlotAccessibleToStaff(farmer, "B01", assignments), true);
  assert.equal(isPlotAccessibleToStaff(farmer, "A01", assignments), false);
  assert.equal(countAssignedPlots(assignments, "ND-02"), 5);
});

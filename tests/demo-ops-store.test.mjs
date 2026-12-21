import test from "node:test";
import assert from "node:assert/strict";
import { DEMO_ACCOUNTS, demoOpsApi, resetDemoOpsStore } from "../src/components/ops/demo-store.ts";

async function expectStatus(promise, expectedStatus) {
  let caught = null;
  try {
    await promise;
  } catch (err) {
    caught = err;
  }
  assert.ok(caught, `Expected error with status ${expectedStatus}`);
  assert.equal(caught.status, expectedStatus, `Expected status ${expectedStatus}, got ${caught.status} (${caught.message})`);
}

test("Public QR LG-2028X-A01-DEMO works without login and returns 0 PII", async () => {
  resetDemoOpsStore();
  const status = await demoOpsApi("status");
  assert.equal(status.ready, true);
  assert.equal(status.authenticated, false);

  const qr = await demoOpsApi("qr/LG-2028X-A01-DEMO");
  assert.equal(qr.code, "LG-2028X-A01-DEMO");
  assert.equal(qr.plot_id, "A01");
  assert.equal(qr.seed_variety, "ST25");
  assert.match(qr.seed_origin, /Sóc Trăng/);
  assert.equal(qr.latest_telemetry.readings.soil, 68);
  assert.ok(qr.chain.milling && qr.chain.packaging && qr.chain.shipping);

  const serialized = JSON.stringify(qr);
  assert.ok(!serialized.includes("Nguyễn Đức Công"), "Public QR must not leak admin name");
  assert.ok(!serialized.includes("Trần Văn Hùng"), "Public QR must not leak plot manager name");
  assert.ok(!serialized.includes("quanly.a01"), "Public QR must not leak login");
  assert.ok(!serialized.includes("worker_id"), "Public QR must not leak worker_id");
});

test("Strict 2-level RBAC isolates Plot Manager to assigned plot A01 and returns 403 elsewhere", async () => {
  resetDemoOpsStore();
  const me = await demoOpsApi("login", DEMO_ACCOUNTS.plotManager);
  assert.equal(me.role, "farmer");

  const plots = await demoOpsApi("plots/2028-X");
  assert.equal(plots.length, 1);
  assert.equal(plots[0].plot_id, "A01");
  assert.equal(plots[0].worker_id, undefined);

  const a01Tel = await demoOpsApi("plots/2028-X/A01/telemetry");
  assert.equal(a01Tel.plot_id, "A01");
  assert.ok(a01Tel.latest);

  await expectStatus(demoOpsApi("plots/2028-X/A02"), 403);
  await expectStatus(demoOpsApi("plots/2028-X/A02/telemetry"), 403);
  await expectStatus(demoOpsApi("accounts"), 403);
  await expectStatus(demoOpsApi("partners", { kind: "milling", name: "Xưởng lạ" }), 403);
  await expectStatus(demoOpsApi("seasons/2028-X", { crop_type: "Đông Xuân", seed_variety: "ST25", seed_origin: "X", seed_lot_code: "L", seed_supplier: "S", sowing_date: "2028-01-01" }), 403);
  await expectStatus(demoOpsApi("plots/2028-X/A01/cameras", { name: "Cam", stream_url: "", position_label: "", status: "online" }), 403);
  await expectStatus(demoOpsApi("plots/2028-X/A01/telemetry", { webDataLine: "WEB_DATA,NODE1,A,30.0,75.0,70,6.50,27.0,42000,5.0,190,15.0" }), 403);
  await expectStatus(demoOpsApi("plots/2028-X/A01/harvest", { weight_g: 150000, harvest_note: "" }), 403);
});

test("Admin camera URL guard, WEB_DATA telemetry ingestion, and 4-stage supply chain + QR publish", async () => {
  resetDemoOpsStore();
  await demoOpsApi("login", DEMO_ACCOUNTS.admin);

  // Camera URL guard
  await expectStatus(
    demoOpsApi("plots/2028-X/A02/cameras", { name: "Bad Cam", stream_url: "javascript:alert(1)", position_label: "Bờ", status: "online" }),
    400
  );
  const cam = await demoOpsApi("plots/2028-X/A02/cameras", { name: "CAM-A02", stream_url: "rtsp://10.0.0.12/live", position_label: "Bờ Nam", status: "online" });
  assert.ok(cam.id);
  let a02 = await demoOpsApi("plots/2028-X/A02");
  assert.equal(a02.cameras.length, 1);
  await demoOpsApi(`plots/2028-X/A02/cameras/${cam.id}/remove`, {});
  a02 = await demoOpsApi("plots/2028-X/A02");
  assert.equal(a02.cameras.length, 0);

  // WEB_DATA telemetry validation & live update over seeded reading
  await expectStatus(
    demoOpsApi("plots/2028-X/A01/telemetry", { webDataLine: "WEB_DATA,NODE1,A,30.0,75.0,70,19.0,27.0,42000,5.0,190,15.0" }),
    400
  );
  const telRes = await demoOpsApi("plots/2028-X/A01/telemetry", {
    device: "GW01/NODE1",
    webDataLine: "WEB_DATA,NODE1,A,30.6,74.2,69,6.45,27.1,44500,5.6,185,14.2",
  });
  assert.equal(telRes.ok, true);
  const a01AfterTel = await demoOpsApi("plots/2028-X/A01");
  assert.equal(a01AfterTel.latest_telemetry.readings.airTemp, 30.6);

  // 4-stage harvest -> milling -> packaging -> shipping -> publish QR
  const hv = await demoOpsApi("plots/2028-X/A02/harvest", { weight_g: 210000, harvest_note: "Thu riêng ô A02" });
  assert.ok(hv.batch_id && hv.qr_code);
  await expectStatus(demoOpsApi(`qr/${hv.qr_code}`), 404);

  // Mismatched partner kind rejected
  await expectStatus(
    demoOpsApi(`batches/${hv.batch_id}/stage`, { stage: "milling", partner_unit_id: "partner-pack-01", weight_g: 130000 }),
    400
  );

  await demoOpsApi(`batches/${hv.batch_id}/stage`, { stage: "milling", partner_unit_id: "partner-mill-01", weight_g: 136500, note: "Xay riêng mẻ A02" });
  await demoOpsApi(`batches/${hv.batch_id}/stage`, { stage: "packaging", partner_unit_id: "partner-pack-01", pack_count: 27, pack_spec: "Túi 5 kg", note: "Đóng gói chuẩn" });
  await demoOpsApi(`batches/${hv.batch_id}/stage`, { stage: "shipping", partner_unit_id: "partner-ship-01", tracking_code: "VTP-A02-01", delivery_status: "in_transit", note: "Đang giao" });
  await demoOpsApi(`batches/${hv.batch_id}/stage`, { stage: "publish", published: true });

  await demoOpsApi("logout", {});
  const pubQr = await demoOpsApi(`qr/${hv.qr_code}`);
  assert.equal(pubQr.plot_id, "A02");
  assert.equal(pubQr.chain.milling.milled_weight_g, 136500);
  assert.equal(pubQr.chain.packaging.pack_count, 27);
  assert.equal(pubQr.chain.shipping.tracking_code, "VTP-A02-01");
});

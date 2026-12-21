import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { openStore, migrate } from "../server/store.mjs";
import { operations, provision } from "../server/operations.mjs";

const PII_KEYS = new Set(["worker_id", "customer_id", "added_by", "password_hash", "login", "contact", "user_id"]);
function assertNoPii(obj, forbiddenStrings = []) {
  const seen = new Set();
  const walk = value => {
    if (!value || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    for (const [k, v] of Object.entries(value)) {
      assert.ok(!PII_KEYS.has(k), `Public QR leaked forbidden key: ${k}`);
      if (typeof v === "string") {
        for (const s of forbiddenStrings) assert.ok(!v.includes(s), `Public QR leaked PII string: ${s}`);
      } else walk(v);
    }
  };
  walk(obj);
}

async function bootServer(t) {
  const db = openStore(":memory:");
  const server = createServer(operations(db));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => { server.close(); db.close(); });
  const base = "http://127.0.0.1:" + server.address().port;
  const call = async (path, status, cookie = "", data, origin = base) => {
    const res = await fetch(base + "/api/ops/" + path, {
      headers: { cookie, origin, "content-type": "application/json" },
      method: data !== undefined ? "POST" : "GET",
      body: data !== undefined ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(7000),
    });
    const out = await res.json();
    assert.equal(res.status, status, path + " " + (out.error ?? ""));
    return { out, cookie: res.headers.get("set-cookie")?.split(";")[0] };
  };
  return { db, base, call };
}

test("Migration chạy lại, đủ 4 vụ, khóa ranh giới TN, giữ bản ghi gốc và seed 002 idempotent", () => {
  const db = openStore(":memory:");
  migrate(db);
  migrate(db);
  assert.deepEqual(db.prepare("SELECT version FROM schema_versions ORDER BY version").all().map(x => x.version), [1, 2]);
  assert.equal(db.prepare("SELECT count(*) n FROM accounts").get().n, 0);
  assert.deepEqual(db.prepare("SELECT count(*) n FROM plots GROUP BY season_id ORDER BY season_id").all().map(x => x.n), [16, 55, 55, 55]);
  assert.equal(db.prepare("SELECT count(*) n FROM plots WHERE zone='TN'").get().n, 36);
  assert.equal(db.prepare("SELECT count(*) n FROM plots WHERE season_id='2027-X' AND zone='C'").get().n, 8);
  assert.equal(db.prepare("SELECT count(*) n FROM season_provenance").get().n, 4);
  assert.equal(db.prepare("SELECT count(*) n FROM plot_cameras").get().n, 2);
  assert.equal(db.prepare("SELECT count(*) n FROM partner_units").get().n, 3);
  assert.equal(db.prepare("SELECT count(*) n FROM measurements").get().n, 54);
  assert.equal(db.prepare("SELECT count(*) n FROM harvest_batches").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) n FROM post_harvest_chains").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) n FROM qr_traces WHERE code='LG-2028X-A01-DEMO' AND published=1").get().n, 1);
  assert.ok(db.prepare("SELECT MAX(measured_at) t FROM measurements").get().t < Date.now());
  assert.ok(db.prepare("SELECT MAX(harvested_at) t FROM harvest_batches").get().t < Date.now());
  assert.throws(() => db.exec("UPDATE plots SET treatment='CT2' WHERE plot_id='CT1-1'"));
  assert.throws(() => db.exec("UPDATE plots SET treatment=NULL WHERE plot_id='CT1-1'"));
  db.exec("INSERT INTO accounts VALUES('u','canbo','Cán bộ','commune_officer','hash',1)");
  const ins = db.prepare("INSERT INTO measurements VALUES(?, '2027-X',?,'A','GW01/NODE1',1700000000,'soil',?, ?, ?, ?)");
  ins.run("m", "A01", 30, null, null, null);
  assert.throws(() => ins.run("m2", "A02", 25, "m", "sửa", "u"));
  assert.throws(() => ins.run("m2", "A01", 25, "m", null, "u"));
  ins.run("m2", "A01", 25, "m", "Hiệu chỉnh", "u");
  assert.throws(() => db.exec("UPDATE measurements SET value=0"));
  assert.throws(() => db.exec("DELETE FROM measurements"));
  assert.equal(db.prepare("SELECT value FROM measurements WHERE id='m'").get().value, 30);
  db.close();
});

test("HTTP 401/403, phân công, tách vụ, luân chuyển thiết bị, khách và QR", async t => {
  const { db, call } = await bootServer(t);
  const password = randomBytes(24).toString("hex");
  await provision(db, { login: "officer", name: "Cán bộ", password, role: "commune_officer" });
  const login = async login => (await call("login", 200, "", { login, password })).cookie;
  const path = "plots/2027-X/A01";
  await call(path, 401);
  assert.equal((await call("status", 200)).out.authenticated, false);
  await call("login", 401, "", { login: "officer", password: "bad" });
  const cb = await login("officer");
  assert.equal((await call("plots/2027-X", 200, cb)).out.length, 16);
  const users = {};
  for (const role of ["farmer", "coop_tech", "customer"]) {
    const { out } = await call("accounts", 201, cb, { role, login: role, name: role, password });
    users[role] = { id: out.id, cookie: await login(role) };
  }
  const farmer = users.farmer.cookie, customer = users.customer.cookie;
  await call("accounts", 403, customer);
  await call("accounts", 403, farmer, { role: "commune_officer", login: "test", name: "test", password });
  await call(path, 403, farmer);
  await call(path + "/duty", 403, farmer, { userId: users.farmer.id });
  await call(path + "/duty", 403, cb, { userId: users.farmer.id }, "https://example.invalid");
  await call(path + "/duty", 200, cb, { userId: users.farmer.id });
  await call(path, 200, farmer);
  await call(path, 403, users.coop_tech.cookie);
  await call("plots/2027-X/A02", 403, farmer);
  await call("plots/2028-X/A01", 403, farmer);
  await call("plots/2027-X/C01/slot", 400, cb, { userId: users.customer.id });
  await call(path + "/slot", 200, cb, { userId: users.customer.id });
  await call(path, 200, customer);
  await call("plots/2027-X/A02", 403, customer);
  await call("plots/2028-X/A01", 403, customer);
  const slots = (await call("plots/2027-X", 200, customer)).out;
  assert.equal(slots.length, 1);
  assert.ok(!("worker_id" in slots[0]));
  await call(path + "/device", 403, customer, { device: "GW01/NODE1" });
  await call(path + "/device", 200, cb, { device: "GW01/NODE1" });
  await call("plots/2027-X/A02/device", 200, cb, { device: "GW01/NODE1" });
  assert.equal(db.prepare("SELECT count(*) n FROM device_history WHERE ended_at IS NULL").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) n FROM device_history").get().n, 2);
  db.exec("INSERT INTO harvest_batches VALUES('LOT1','2027-X','A01',1700000000,15000); INSERT INTO qr_traces VALUES('abc12345','LOT1',1)");
  const qr = (await call("qr/abc12345", 200)).out;
  assert.equal(qr.batch_id, "LOT1");
  assert.equal(qr.season_id, "2027-X");
  assert.equal(qr.plot_id, "A01");
  assert.equal(qr.harvested_at, 1700000000);
  assertNoPii(qr, ["officer", "farmer", "customer", "Cán bộ"]);
  await call("qr/notfound", 404);
  assert.equal((await call("status", 200, cb)).out.authenticated, true);
  await call("accounts/" + users.farmer.id, 200, cb, { enabled: false });
  await call(path, 401, farmer);
  await call("accounts/" + users.farmer.id, 200, cb, { enabled: true });
  await call(path, 401, farmer);
  await call("logout", 200, customer, {});
  await call(path, 401, customer);
});

test("Demo Ops API: RBAC 2 cấp, nguồn giống, 9 cảm biến LoRa, camera, đối tác, chuỗi sau thu hoạch & QR không PII", async t => {
  const { db, call } = await bootServer(t);
  const password = randomBytes(24).toString("hex");
  await provision(db, { login: "admin01", name: "Trần Quản Trị", password, role: "commune_officer" });
  const login = async u => (await call("login", 200, "", { login: u, password })).cookie;
  const admin = await login("admin01");

  const { out: pmAcc } = await call("accounts", 201, admin, {
    login: "quanlyo01", name: "Nguyễn Quản Ô A01", role: "farmer", password,
  });
  const pm = await login("quanlyo01");
  await call("plots/2028-X/A01/duty", 200, admin, { userId: pmAcc.id });

  // 1. Seasons + provenance
  const seasons = (await call("seasons", 200, admin)).out;
  assert.equal(seasons.length, 4);
  const s28 = seasons.find(s => s.id === "2028-X");
  assert.equal(s28.seed_variety, "ST25");
  assert.ok(s28.seed_origin.includes("Sóc Trăng"));
  await call("seasons/2028-X", 403, pm, {
    crop_type: "Đông Xuân", seed_variety: "ST25", seed_origin: "X", seed_lot_code: "L1", seed_supplier: "S", sowing_date: "2028-01-10",
  });
  await call("seasons/2028-X", 400, admin, {
    crop_type: "   ", seed_variety: "ST25", seed_origin: "Sóc Trăng", seed_lot_code: "L1", seed_supplier: "S", sowing_date: "2028-01-10",
  });
  await call("seasons/2028-X", 200, admin, {
    crop_type: "Đông Xuân chính vụ", seed_variety: "ST25 nguyên chủng", seed_origin: "Mỹ Xuyên, Sóc Trăng",
    seed_lot_code: "ST25-2028X-LOT9", seed_supplier: "DNTN Hồ Quang Trí", sowing_date: "2028-01-14",
  });
  const updatedSeasons = (await call("seasons", 200, pm)).out;
  assert.equal(updatedSeasons.find(s => s.id === "2028-X").seed_lot_code, "ST25-2028X-LOT9");

  // 2. Strict 2-level RBAC on plots & telemetry
  const adminPlots = (await call("plots/2028-X", 200, admin)).out;
  assert.equal(adminPlots.length, 55);
  const pmPlots = (await call("plots/2028-X", 200, pm)).out;
  assert.equal(pmPlots.length, 1);
  assert.equal(pmPlots[0].plot_id, "A01");
  assert.ok(!("worker_id" in pmPlots[0]));
  assert.ok(pmPlots[0].latest_telemetry);
  assert.equal(pmPlots[0].latest_telemetry.readings.soil, 68);
  assert.equal(pmPlots[0].cameras.length, 1);
  assert.equal(pmPlots[0].batches.length, 1);
  assert.equal(pmPlots[0].batches[0].qr_code, "LG-2028X-A01-DEMO");
  assert.equal(pmPlots[0].batches[0].published, true);

  await call("plots/2028-X/A01", 200, pm);
  await call("plots/2028-X/A01/telemetry", 200, pm);
  await call("plots/2028-X/A02", 403, pm);
  await call("plots/2028-X/A02/telemetry", 403, pm);
  await call("accounts", 403, pm);

  // 3. Telemetry ingestion (WEB_DATA + structured readings + range validation)
  const validWebData = "WEB_DATA,NODE1,A,30.2,75.0,65,6.65,27.0,44500,5.8,190,14.2";
  await call("plots/2028-X/A01/telemetry", 403, pm, { webDataLine: validWebData });
  await call("plots/2028-X/A01/telemetry", 400, admin, {
    webDataLine: "WEB_DATA,NODE1,B,30.2,75.0,65,6.65,27.0,44500,5.8,190,14.2",
  });
  await call("plots/2028-X/A01/telemetry", 400, admin, {
    readings: { airTemp: 95, airHumidity: 75, soil: 65, ph: 6.5, waterTemp: 27, lux: 40000, uv: 5, gas: 180, pm25: 15 },
  });
  await call("plots/2028-X/A01/telemetry", 400, admin, {
    readings: { airTemp: 30, airHumidity: 75, soil: 65, ph: 15, waterTemp: 27, lux: 40000, uv: 5, gas: 180, pm25: 15 },
  });
  // Ingest using default Date.now() (no measured_at) must immediately replace seeded latest_telemetry
  const t1 = (await call("plots/2028-X/A01/telemetry", 200, admin, {
    webDataLine: validWebData,
  })).out;
  assert.equal(t1.ok, true);
  assert.ok(t1.measured_at > 1742000000000);
  const a01AfterWebData = (await call("plots/2028-X/A01", 200, pm)).out;
  assert.equal(a01AfterWebData.latest_telemetry.measured_at, t1.measured_at);
  assert.equal(a01AfterWebData.latest_telemetry.readings.airTemp, 30.2);

  const laterTs = t1.measured_at + 60000;
  await call("plots/2028-X/A01/telemetry", 200, admin, {
    device: "GW01/NODE1",
    measured_at: laterTs,
    readings: { airTemp: 31.1, airHumidity: 72.5, soil: 61, ph: 6.7, waterTemp: 27.4, lux: 48200, uv: 6.2, gas: 195, pm25: 13.8 },
  });
  const hist = (await call("plots/2028-X/A01/telemetry", 200, pm)).out;
  assert.equal(hist.history.length, 3);
  assert.equal(hist.latest.measured_at, laterTs);
  assert.equal(hist.latest.readings.airTemp, 31.1);
  assert.equal(hist.latest.readings.lux, 48200);

  // 4. Cameras optional per plot + URL validation + RBAC
  assert.equal((await call("plots/2028-X/A02", 200, admin)).out.cameras.length, 0);
  await call("plots/2028-X/A02/cameras", 403, pm, { name: "Cam trái phép", stream_url: "https://example.com/s" });
  await call("plots/2028-X/A02/cameras", 400, admin, { name: "Cam XSS", stream_url: "javascript:alert(1)" });
  await call("plots/2028-X/A02/cameras", 400, admin, { name: "Cam File", stream_url: "file:///etc/passwd" });
  const { out: cam1 } = await call("plots/2028-X/A02/cameras", 201, admin, {
    name: "Camera bờ Nam A02", stream_url: "rtsp://192.168.1.55:554/stream1", position_label: "Cọc Nam", status: "online",
  });
  const { out: cam2 } = await call("plots/2028-X/A02/cameras", 201, admin, {
    name: "Camera dự phòng A02", stream_url: "", position_label: "Tạm tháo", status: "offline",
  });
  assert.equal((await call("plots/2028-X/A02", 200, admin)).out.cameras.length, 2);
  await call(`plots/2028-X/A02/cameras/${cam1.id}/remove`, 403, pm, {});
  await call(`plots/2028-X/A02/cameras/${cam1.id}/remove`, 200, admin, {});
  await call(`plots/2028-X/A02/cameras/${cam1.id}/remove`, 404, admin, {});
  assert.equal((await call("plots/2028-X/A02", 200, admin)).out.cameras.length, 1);
  assert.equal((await call("plots/2028-X/A02", 200, admin)).out.cameras[0].id, cam2.id);

  // 5. Partner units management
  const partners = (await call("partners", 200, admin)).out;
  assert.equal(partners.length, 3);
  assert.equal(partners[0].active, true);
  await call("partners", 403, pm, { kind: "milling", name: "Xưởng trái phép" });
  await call("partners", 400, admin, { kind: "unknown", name: "Sai loại" });
  const { out: newMill } = await call("partners", 201, admin, {
    kind: "milling", name: "Xưởng xay dự phòng Thạch Hà", contact: "0239 388 9999", address: "Thạch Hà, Hà Tĩnh",
  });
  await call("partners/" + newMill.id, 403, pm, { active: false });
  await call("partners/" + newMill.id, 200, admin, { active: false });

  // 6. Harvest + 4-stage post-harvest chain + public QR with 0 PII
  await call("plots/2028-X/A02/harvest", 403, pm, { weight_g: 170000 });
  await call("plots/2028-X/A02/harvest", 400, admin, { weight_g: 0 });
  const { out: batch } = await call("plots/2028-X/A02/harvest", 201, admin, {
    weight_g: 178000, harvest_note: "Thu hoạch riêng ô A02, quay video tại bờ.",
  });
  assert.match(batch.qr_code, /^LG-2028X-A02-[0-9A-F]{4}$/);
  await call("qr/" + batch.qr_code, 404);

  // Stage RBAC & validation rejections
  await call(`batches/${batch.batch_id}/stage`, 403, pm, { stage: "publish", published: true });
  await call(`batches/${batch.batch_id}/stage`, 400, admin, {
    stage: "milling", partner_unit_id: "partner-ship-01", weight_g: 112000,
  });
  await call(`batches/${batch.batch_id}/stage`, 400, admin, {
    stage: "milling", partner_unit_id: newMill.id, weight_g: 112000,
  });

  // Valid stages
  await call(`batches/${batch.batch_id}/stage`, 200, admin, {
    stage: "milling", partner_unit_id: "partner-mill-01", weight_g: 114000, note: "Xay riêng mẻ A02.",
  });
  await call(`batches/${batch.batch_id}/stage`, 200, admin, {
    stage: "packaging", partner_unit_id: "partner-pack-01", pack_count: 22, pack_spec: "Túi 5 kg hút chân không", note: "Đóng tem QR.",
  });
  await call(`batches/${batch.batch_id}/stage`, 200, admin, {
    stage: "shipping", partner_unit_id: "partner-ship-01", tracking_code: "HT-2028-A02", delivery_status: "in_transit", note: "Đang giao.",
  });
  await call(`batches/${batch.batch_id}/stage`, 200, admin, { stage: "publish", published: true });

  // Public QR works WITHOUT cookie and contains 0 PII
  const pubQr = (await call("qr/" + batch.qr_code, 200)).out;
  assert.equal(pubQr.code, batch.qr_code);
  assert.equal(pubQr.batch_id, batch.batch_id);
  assert.equal(pubQr.season_id, "2028-X");
  assert.equal(pubQr.seed_lot_code, "ST25-2028X-LOT9");
  assert.equal(pubQr.plot_id, "A02");
  assert.equal(pubQr.weight_g, 178000);
  assert.equal(pubQr.latest_telemetry.readings.soil, 71);
  assert.equal(pubQr.chain.milling.milled_weight_g, 114000);
  assert.equal(pubQr.chain.packaging.pack_count, 22);
  assert.equal(pubQr.chain.shipping.tracking_code, "HT-2028-A02");
  assert.equal(pubQr.chain.shipping.delivery_status, "in_transit");
  assertNoPii(pubQr, ["admin01", "quanlyo01", "Trần Quản Trị", "Nguyễn Quản Ô A01", "0239 385", "1900 6825"]);

  // Seeded demo QR works publicly with 0 PII
  const demoQr = (await call("qr/LG-2028X-A01-DEMO", 200)).out;
  assert.equal(demoQr.batch_id, "BATCH-2028X-A01-DEMO");
  assert.equal(demoQr.chain.shipping.delivery_status, "delivered");
  assertNoPii(demoQr, ["admin01", "quanlyo01", "Trần Quản Trị", "Nguyễn Quản Ô A01", "0239 385", "1900 6825"]);
});

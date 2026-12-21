import { randomBytes, randomUUID } from "node:crypto";
import { ApiError, check, makeLogin, officer, provision, session, signOut } from "./auth.mjs";
import { transaction } from "./store.mjs";
export { provision };

const TELEMETRY_SPEC = [
  ["airTemp", -10, 80, false, "Nhiệt độ không khí ngoài dải (-10..80 °C)."],
  ["airHumidity", 0, 100, false, "Độ ẩm không khí ngoài dải (0..100 %)."],
  ["soil", 0, 100, true, "Độ ẩm đất ngoài dải (0..100 %)."],
  ["ph", 0, 14, false, "pH nước ngoài dải (0..14)."],
  ["waterTemp", 0, 60, false, "Nhiệt độ nước ngoài dải (0..60 °C)."],
  ["lux", 0, 200000, true, "Cường độ ánh sáng ngoài dải (0..200.000 lux)."],
  ["uv", 0, 20, false, "Chỉ số UV ngoài dải (0..20)."],
  ["gas", 0, 1023, true, "Khí gas ADC ngoài dải (0..1023)."],
  ["pm25", 0, 1000, false, "Bụi PM2.5 ngoài dải (0..1000 µg/m³)."],
];
const METRIC_LIST = TELEMETRY_SPEC.map(([k]) => `'${k}'`).join(",");
const RESP_TO_NODE = { A: 1, B: 2, C: 3, D: 4 };
const PARTNER_KINDS = ["milling", "packaging", "shipping"];
const DELIVERY_STATUSES = ["pending", "in_transit", "delivered"];
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

function cleanText(value, min, max, message = "Thông tin không hợp lệ.") {
  check(typeof value === "string", 400, message);
  const trimmed = value.trim();
  check(trimmed.length >= min && trimmed.length <= max, 400, message);
  return trimmed;
}

function optionalText(value, max, message = "Thông tin không hợp lệ.") {
  if (value === undefined || value === null) return "";
  return cleanText(value, 0, max, message);
}

function positiveInt(value, max, message = "Giá trị số phải là số nguyên dương.") {
  check(Number.isSafeInteger(value) && value > 0 && value <= max, 400, message);
  return value;
}

function validateStreamUrl(value) {
  const url = optionalText(value, 500, "Đường dẫn camera tối đa 500 ký tự.");
  if (!url) return "";
  check(/^(?:https?|rtsp):\/\/\S+$/i.test(url), 400, "Đường dẫn camera chỉ nhận http://, https:// hoặc rtsp://.");
  try {
    const parsed = new URL(url);
    check(["http:", "https:", "rtsp:"].includes(parsed.protocol), 400, "Đường dẫn camera không hợp lệ.");
  } catch {
    throw new ApiError(400, "Đường dẫn camera không hợp lệ.");
  }
  return url;
}

function validateReadings(raw) {
  check(raw && typeof raw === "object" && !Array.isArray(raw), 400, "Thiếu dữ liệu 9 chỉ số cảm biến.");
  const out = {};
  for (const [key, min, max, roundInt, msg] of TELEMETRY_SPEC) {
    const val = raw[key];
    check(typeof val === "number" && Number.isFinite(val), 400, `Thiếu hoặc sai kiểu trường ${key}.`);
    check(val >= min && val <= max, 400, msg);
    out[key] = roundInt ? Math.round(val) : val;
  }
  return out;
}

function parseWebDataLine(line) {
  check(typeof line === "string" && line.trim().length > 0, 400, "Chuỗi WEB_DATA trống.");
  const parts = line.trim().split(",").map(p => p.trim());
  let nodeId = null;
  let offset = 0;
  if (parts[0] === "WEB_DATA") {
    check(parts.length === 12, 400, "Sai số trường WEB_DATA (yêu cầu đúng 12 trường).");
    const m = /^NODE([1-4])$/.exec(parts[1]);
    check(m, 400, "Mã NODE không hợp lệ (chỉ nhận NODE1..NODE4).");
    nodeId = Number(m[1]);
    offset = 2;
  } else {
    check(parts.length === 10, 400, "Sai số trường gói Slave (yêu cầu 1 ký tự + 9 cảm biến).");
  }
  const inferred = RESP_TO_NODE[parts[offset]];
  check(inferred, 400, "Ký tự phản hồi Slave không hợp lệ (chỉ nhận A, B, C, D).");
  check(nodeId === null || nodeId === inferred, 400, "Lệch cặp NODE và ký tự phản hồi Slave.");
  const raw = {};
  for (let i = 0; i < TELEMETRY_SPEC.length; i++) {
    const text = parts[offset + 1 + i];
    const num = text ? Number(text) : NaN;
    check(Number.isFinite(num), 400, "Tồn tại giá trị cảm biến không phải số hợp lệ.");
    raw[TELEMETRY_SPEC[i][0]] = num;
  }
  return { nodeId: nodeId ?? inferred, readings: validateReadings(raw) };
}

function parseTelemetryPayload(body) {
  let readings;
  let defaultDevice = "GW01/MANUAL";
  if (typeof body.webDataLine === "string") {
    const parsed = parseWebDataLine(body.webDataLine);
    readings = parsed.readings;
    defaultDevice = `GW01/NODE${parsed.nodeId}`;
  } else {
    readings = validateReadings(body.readings);
  }
  let device = defaultDevice;
  if (body.device !== undefined && body.device !== null && body.device !== "") {
    check(typeof body.device === "string" && /^[A-Za-z0-9._\/-]{1,48}$/.test(body.device.trim()), 400, "Mã thiết bị không hợp lệ.");
    device = body.device.trim();
  }
  const measuredAt = body.measured_at === undefined
    ? Date.now()
    : positiveInt(body.measured_at, Number.MAX_SAFE_INTEGER, "Thời điểm đo không hợp lệ.");
  return { device, measuredAt, readings };
}

function emptyReadings() {
  return { airTemp: null, airHumidity: null, soil: null, ph: null, waterTemp: null, lux: null, uv: null, gas: null, pm25: null };
}

function groupSnapshots(rows, limit = 20) {
  const snapshots = [];
  const index = new Map();
  for (const r of rows) {
    const key = `${r.measured_at}|${r.device}`;
    let snap = index.get(key);
    if (!snap) {
      if (snapshots.length >= limit) continue;
      snap = { measured_at: r.measured_at, device: r.device, readings: emptyReadings() };
      index.set(key, snap);
      snapshots.push(snap);
    }
    snap.readings[r.metric] = r.value;
  }
  return snapshots;
}

function latestTelemetryByPlot(db, season, plot = null) {
  const params = plot ? [season, plot] : [season];
  const rows = db.prepare(`WITH effective AS (
      SELECT m.plot_id, m.device, m.measured_at, m.metric, m.value
      FROM measurements m LEFT JOIN measurements corr ON corr.corrects=m.id
      WHERE corr.id IS NULL AND m.season_id=? ${plot ? "AND m.plot_id=?" : ""} AND m.metric IN (${METRIC_LIST})
    ), latest_ts AS (
      SELECT plot_id, MAX(measured_at) AS max_ts FROM effective GROUP BY plot_id
    )
    SELECT e.plot_id, e.device, e.measured_at, e.metric, e.value
    FROM effective e JOIN latest_ts l ON l.plot_id=e.plot_id AND l.max_ts=e.measured_at
    ORDER BY e.plot_id, e.device`).all(...params);
  const byPlot = new Map();
  for (const r of rows) {
    let snap = byPlot.get(r.plot_id);
    if (!snap) {
      snap = { measured_at: r.measured_at, device: r.device, readings: emptyReadings() };
      byPlot.set(r.plot_id, snap);
    }
    if (snap.device === r.device) snap.readings[r.metric] = r.value;
  }
  return byPlot;
}

function plotTelemetryHistory(db, season, plot) {
  const rows = db.prepare(`SELECT m.device, m.measured_at, m.metric, m.value
    FROM measurements m LEFT JOIN measurements corr ON corr.corrects=m.id
    WHERE corr.id IS NULL AND m.season_id=? AND m.plot_id=? AND m.metric IN (${METRIC_LIST})
    ORDER BY m.measured_at DESC, m.device ASC LIMIT 180`).all(season, plot);
  const history = groupSnapshots(rows, 20);
  return { plot_id: plot, season_id: season, latest: history[0] ?? null, history };
}

function plotCamerasMap(db, season, plot = null) {
  const params = plot ? [season, plot] : [season];
  const rows = db.prepare(`SELECT id, plot_id, name, stream_url, position_label, status, added_at
    FROM plot_cameras WHERE season_id=? ${plot ? "AND plot_id=?" : ""}
    ORDER BY added_at ASC, id ASC LIMIT 500`).all(...params);
  const map = new Map();
  for (const { plot_id, ...cam } of rows) {
    if (!map.has(plot_id)) map.set(plot_id, []);
    map.get(plot_id).push(cam);
  }
  return map;
}

function plotBatchesMap(db, season, plot = null) {
  const params = plot ? [season, plot] : [season];
  const rows = db.prepare(`SELECT b.batch_id, b.plot_id, b.harvested_at, b.weight_g,
      COALESCE(c.harvest_note,'') AS harvest_note, q.code AS qr_code, COALESCE(q.published,0) AS published,
      c.milling_unit_id, pm.name AS milling_unit_name, c.milling_handed_at, c.milled_weight_g, COALESCE(c.milling_note,'') AS milling_note,
      c.packaging_unit_id, pp.name AS packaging_unit_name, c.packaged_at, c.pack_count, COALESCE(c.pack_spec,'') AS pack_spec, COALESCE(c.packaging_note,'') AS packaging_note,
      c.shipping_unit_id, ps.name AS shipping_unit_name, c.shipped_at, COALESCE(c.tracking_code,'') AS tracking_code,
      COALESCE(c.delivery_status,'pending') AS delivery_status, COALESCE(c.shipping_note,'') AS shipping_note
    FROM harvest_batches b
    LEFT JOIN post_harvest_chains c ON c.batch_id=b.batch_id
    LEFT JOIN qr_traces q ON q.batch_id=b.batch_id
    LEFT JOIN partner_units pm ON pm.id=c.milling_unit_id
    LEFT JOIN partner_units pp ON pp.id=c.packaging_unit_id
    LEFT JOIN partner_units ps ON ps.id=c.shipping_unit_id
    WHERE b.season_id=? ${plot ? "AND b.plot_id=?" : ""}
    ORDER BY b.harvested_at DESC, b.batch_id DESC LIMIT 500`).all(...params);
  const map = new Map();
  for (const { plot_id, published, ...batch } of rows) {
    if (!map.has(plot_id)) map.set(plot_id, []);
    map.get(plot_id).push({ ...batch, published: Boolean(published) });
  }
  return map;
}

function requirePlotAccess(db, user, season, plot) {
  const officerView = user.role === "commune_officer";
  const scope = user.role === "customer" ? "s.customer_id=?" : "d.worker_id=?";
  const params = officerView ? [season, plot] : [season, user.id, plot];
  const row = db.prepare(`SELECT p.season_id, p.plot_id, p.zone, p.area_m2
    FROM plots p LEFT JOIN duty_assignments d USING(season_id,plot_id)
    LEFT JOIN customer_slots s USING(season_id,plot_id)
    WHERE p.season_id=? ${officerView ? "" : "AND " + scope} AND p.plot_id=?`).get(...params);
  check(row, officerView ? 404 : 403, officerView ? "Không tìm thấy ô trong vụ này." : "Không có quyền xem ô trong vụ này.");
  return row;
}

function plots(db, user, season, plot) {
  const officerView = user.role === "commune_officer";
  const scope = user.role === "customer" ? "s.customer_id=?" : "d.worker_id=?";
  const columns = officerView ? ",d.worker_id,s.customer_id" : "";
  const params = [season];
  if (!officerView) params.push(user.id);
  if (plot) params.push(plot);
  const rows = db.prepare(`SELECT p.*${columns} FROM plots p
    LEFT JOIN duty_assignments d USING(season_id,plot_id)
    LEFT JOIN customer_slots s USING(season_id,plot_id)
    WHERE p.season_id=? ${officerView ? "" : "AND " + scope} ${plot ? "AND p.plot_id=?" : ""}
    ORDER BY CASE p.zone WHEN 'A' THEN 1 WHEN 'TN' THEN 2 WHEN 'B' THEN 3 ELSE 4 END,p.plot_id LIMIT 55`).all(...params);
  if (plot) check(rows.length, officerView ? 404 : 403, officerView ? "Không tìm thấy ô trong vụ này." : "Không có quyền xem ô trong vụ này.");
  const links = officerView
    ? db.prepare("SELECT plot_id,device FROM device_history WHERE season_id=? AND ended_at IS NULL ORDER BY device LIMIT 256").all(season)
    : [];
  const telemetry = latestTelemetryByPlot(db, season, plot);
  const cameras = plotCamerasMap(db, season, plot);
  const batches = plotBatchesMap(db, season, plot);
  for (const row of rows) {
    if (officerView) row.devices = links.filter(l => l.plot_id === row.plot_id).map(l => l.device);
    row.latest_telemetry = telemetry.get(row.plot_id) ?? null;
    row.cameras = cameras.get(row.plot_id) ?? [];
    row.batches = batches.get(row.plot_id) ?? [];
  }
  return plot ? rows[0] : rows;
}

function assign(db, user, season, plot, action, body) {
  officer(user);
  const row = plots(db, user, season, plot);
  if (action === "device") return linkDevice(db, user, season, plot, body.device);
  const id = body.userId;
  if (id === null && action === "duty") {
    db.prepare("DELETE FROM duty_assignments WHERE season_id=? AND plot_id=?").run(season, plot);
    return { ok: true };
  }
  check(typeof id === "string" && id.length === 36);
  const person = db.prepare("SELECT role FROM accounts WHERE id=? AND enabled=1").get(id);
  if (action === "slot") {
    check(row.zone === "A" && person?.role === "customer", 400, "Chỉ cấp suất khu A cho khách hàng.");
    check(!row.customer_id, 409, "Ô đã có khách hàng.");
    db.prepare("INSERT INTO customer_slots(season_id,plot_id,customer_id) VALUES(?,?,?)").run(season, plot, id);
  } else {
    check(["coop_tech", "farmer"].includes(person?.role), 400, "Chọn kỹ thuật viên hoặc nông dân.");
    db.prepare(`INSERT INTO duty_assignments VALUES(?,?,?,?,?) ON CONFLICT(season_id,plot_id)
      DO UPDATE SET worker_id=excluded.worker_id,assigned_by=excluded.assigned_by,assigned_at=excluded.assigned_at`)
      .run(season, plot, id, user.id, Date.now());
  }
  return { ok: true };
}

function linkDevice(db, user, season, plot, device) {
  check(typeof device === "string" && /^GW01\/NODE[1-4]$/.test(device));
  const previous = db.prepare("SELECT id,plot_id FROM device_history WHERE season_id=? AND device=? AND ended_at IS NULL").get(season, device);
  if (previous?.plot_id === plot) return { ok: true };
  const now = Date.now();
  if (previous) db.prepare("UPDATE device_history SET ended_at=? WHERE id=?").run(now, previous.id);
  db.prepare("INSERT INTO device_history VALUES(?,?,?,?,?,NULL,?)").run(randomUUID(), season, plot, device, now, user.id);
  return { ok: true };
}

function updateSeasonProvenance(db, seasonId, body) {
  check(db.prepare("SELECT 1 FROM seasons WHERE id=?").get(seasonId), 404, "Không tìm thấy vụ mùa.");
  const crop_type = cleanText(body.crop_type, 1, 80, "Vụ sản xuất không hợp lệ.");
  const seed_variety = cleanText(body.seed_variety, 1, 80, "Tên giống lúa không hợp lệ.");
  const seed_origin = cleanText(body.seed_origin, 1, 160, "Nguồn gốc giống không hợp lệ.");
  const seed_lot_code = cleanText(body.seed_lot_code, 1, 80, "Mã lô giống không hợp lệ.");
  const seed_supplier = cleanText(body.seed_supplier, 1, 160, "Đơn vị cung ứng giống không hợp lệ.");
  const sowing_date = cleanText(body.sowing_date, 4, 32, "Ngày gieo sạ không hợp lệ.");
  db.prepare(`INSERT INTO season_provenance(season_id,crop_type,seed_variety,seed_origin,seed_lot_code,seed_supplier,sowing_date)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(season_id) DO UPDATE SET
      crop_type=excluded.crop_type, seed_variety=excluded.seed_variety, seed_origin=excluded.seed_origin,
      seed_lot_code=excluded.seed_lot_code, seed_supplier=excluded.seed_supplier, sowing_date=excluded.sowing_date`)
    .run(seasonId, crop_type, seed_variety, seed_origin, seed_lot_code, seed_supplier, sowing_date);
  return { ok: true, season_id: seasonId, crop_type, seed_variety, seed_origin, seed_lot_code, seed_supplier, sowing_date };
}

function ingestTelemetry(db, season, plot, body) {
  const target = db.prepare("SELECT zone FROM plots WHERE season_id=? AND plot_id=?").get(season, plot);
  check(target, 404, "Không tìm thấy ô trong vụ này.");
  const { device, measuredAt, readings } = parseTelemetryPayload(body);
  return transaction(db, () => {
    const ins = db.prepare("INSERT INTO measurements(id,season_id,plot_id,zone,device,measured_at,metric,value,corrects,reason,corrected_by) VALUES(?,?,?,?,?,?,?,?,NULL,NULL,NULL)");
    for (const [metric] of TELEMETRY_SPEC) {
      ins.run(randomUUID(), season, plot, target.zone, device, measuredAt, metric, readings[metric]);
    }
    return { ok: true, measured_at: measuredAt };
  });
}

function addCamera(db, user, season, plot, body) {
  check(db.prepare("SELECT 1 FROM plots WHERE season_id=? AND plot_id=?").get(season, plot), 404, "Không tìm thấy ô trong vụ này.");
  const name = cleanText(body.name, 1, 80, "Tên camera cần từ 1 đến 80 ký tự.");
  const stream_url = validateStreamUrl(body.stream_url);
  const position_label = optionalText(body.position_label, 120, "Vị trí camera tối đa 120 ký tự.");
  const status = body.status === undefined ? "online" : body.status;
  check(status === "online" || status === "offline", 400, "Trạng thái camera chỉ nhận online hoặc offline.");
  const id = randomUUID();
  db.prepare("INSERT INTO plot_cameras(id,season_id,plot_id,name,stream_url,position_label,status,added_by,added_at) VALUES(?,?,?,?,?,?,?,?,?)")
    .run(id, season, plot, name, stream_url, position_label, status, user.id, Date.now());
  return { id };
}

function createPartner(db, body) {
  check(PARTNER_KINDS.includes(body.kind), 400, "Loại đơn vị chỉ nhận milling, packaging hoặc shipping.");
  const name = cleanText(body.name, 2, 120, "Tên đơn vị cần từ 2 đến 120 ký tự.");
  const contact = optionalText(body.contact, 160, "Thông tin liên hệ tối đa 160 ký tự.");
  const address = optionalText(body.address, 240, "Địa chỉ tối đa 240 ký tự.");
  const id = randomUUID();
  db.prepare("INSERT INTO partner_units(id,kind,name,contact,address,active) VALUES(?,?,?,?,?,1)")
    .run(id, body.kind, name, contact, address);
  return { id };
}

function createHarvest(db, season, plot, body) {
  check(db.prepare("SELECT 1 FROM plots WHERE season_id=? AND plot_id=?").get(season, plot), 404, "Không tìm thấy ô trong vụ này.");
  const weight_g = positiveInt(body.weight_g, 100000000, "Khối lượng thu hoạch (gram) phải lớn hơn 0.");
  const harvested_at = body.harvested_at === undefined
    ? Date.now()
    : positiveInt(body.harvested_at, Number.MAX_SAFE_INTEGER, "Thời điểm thu hoạch không hợp lệ.");
  const harvest_note = optionalText(body.harvest_note, 500, "Ghi chú thu hoạch tối đa 500 ký tự.");
  const seasonTag = season.replace(/-/g, "");
  return transaction(db, () => {
    let qr_code = "";
    let batch_id = "";
    for (let i = 0; i < 8; i++) {
      const hex = randomBytes(2).toString("hex").toUpperCase();
      const candQr = `LG-${seasonTag}-${plot}-${hex}`;
      const candBatch = `BATCH-${seasonTag}-${plot}-${hex}`;
      if (!db.prepare("SELECT 1 FROM qr_traces WHERE code=?").get(candQr)
        && !db.prepare("SELECT 1 FROM harvest_batches WHERE batch_id=?").get(candBatch)) {
        qr_code = candQr;
        batch_id = candBatch;
        break;
      }
    }
    check(qr_code && batch_id, 500, "Không thể tạo mã lô QR duy nhất.");
    db.prepare("INSERT INTO harvest_batches(batch_id,season_id,plot_id,harvested_at,weight_g) VALUES(?,?,?,?,?)")
      .run(batch_id, season, plot, harvested_at, weight_g);
    db.prepare("INSERT INTO post_harvest_chains(batch_id,harvest_note) VALUES(?,?)").run(batch_id, harvest_note);
    db.prepare("INSERT INTO qr_traces(code,batch_id,published) VALUES(?,?,0)").run(qr_code, batch_id);
    return { batch_id, qr_code };
  });
}

function requirePartner(db, partnerId, expectedKind) {
  check(typeof partnerId === "string" && ID_RE.test(partnerId), 400, "Mã đơn vị đối tác không hợp lệ.");
  const unit = db.prepare("SELECT kind, active FROM partner_units WHERE id=?").get(partnerId);
  check(unit, 400, "Không tìm thấy đơn vị đối tác.");
  check(unit.active === 1, 400, "Đơn vị đối tác hiện đang tạm ngưng hoạt động.");
  check(unit.kind === expectedKind, 400, "Loại đơn vị đối tác không khớp chặng bàn giao.");
}

function updateBatchStage(db, batchId, body) {
  check(["milling", "packaging", "shipping", "publish"].includes(body.stage), 400, "Chặng cập nhật không hợp lệ.");
  return transaction(db, () => {
    check(db.prepare("SELECT 1 FROM harvest_batches WHERE batch_id=?").get(batchId), 404, "Không tìm thấy lô thu hoạch.");
    db.prepare("INSERT INTO post_harvest_chains(batch_id) VALUES(?) ON CONFLICT(batch_id) DO NOTHING").run(batchId);
    const now = Date.now();
    if (body.stage === "milling") {
      requirePartner(db, body.partner_unit_id, "milling");
      const rawWeight = body.weight_g !== undefined ? body.weight_g : body.milled_weight_g;
      const milledWeight = rawWeight === undefined || rawWeight === null
        ? null : positiveInt(rawWeight, 100000000, "Khối lượng gạo sau xay (gram) phải lớn hơn 0.");
      const note = optionalText(body.note, 500, "Ghi chú xay lúa tối đa 500 ký tự.");
      db.prepare("UPDATE post_harvest_chains SET milling_unit_id=?,milling_handed_at=?,milled_weight_g=?,milling_note=? WHERE batch_id=?")
        .run(body.partner_unit_id, now, milledWeight, note, batchId);
    } else if (body.stage === "packaging") {
      requirePartner(db, body.partner_unit_id, "packaging");
      const packCount = body.pack_count === undefined || body.pack_count === null
        ? null : positiveInt(body.pack_count, 1000000, "Số lượng túi đóng gói phải lớn hơn 0.");
      const packSpec = optionalText(body.pack_spec, 160, "Quy cách đóng gói tối đa 160 ký tự.");
      const note = optionalText(body.note, 500, "Ghi chú đóng gói tối đa 500 ký tự.");
      db.prepare("UPDATE post_harvest_chains SET packaging_unit_id=?,packaged_at=?,pack_count=?,pack_spec=?,packaging_note=? WHERE batch_id=?")
        .run(body.partner_unit_id, now, packCount, packSpec, note, batchId);
    } else if (body.stage === "shipping") {
      requirePartner(db, body.partner_unit_id, "shipping");
      const tracking = optionalText(body.tracking_code, 80, "Mã vận đơn tối đa 80 ký tự.");
      const status = body.delivery_status === undefined ? "in_transit" : body.delivery_status;
      check(DELIVERY_STATUSES.includes(status), 400, "Trạng thái vận chuyển không hợp lệ.");
      const note = optionalText(body.note, 500, "Ghi chú vận chuyển tối đa 500 ký tự.");
      db.prepare("UPDATE post_harvest_chains SET shipping_unit_id=?,shipped_at=?,tracking_code=?,delivery_status=?,shipping_note=? WHERE batch_id=?")
        .run(body.partner_unit_id, now, tracking, status, note, batchId);
    } else {
      check(typeof body.published === "boolean", 400, "Trạng thái công bố QR phải là true hoặc false.");
      const res = db.prepare("UPDATE qr_traces SET published=? WHERE batch_id=?").run(Number(body.published), batchId);
      check(res.changes, 404, "Không tìm thấy mã QR của lô thu hoạch.");
    }
    return { ok: true };
  });
}

function readPublicQr(db, code) {
  const row = db.prepare(`SELECT q.code, b.batch_id, b.season_id, s.label AS season_label,
      COALESCE(sp.crop_type,'') AS crop_type, COALESCE(sp.seed_variety,'') AS seed_variety,
      COALESCE(sp.seed_origin,'') AS seed_origin, COALESCE(sp.seed_lot_code,'') AS seed_lot_code,
      COALESCE(sp.seed_supplier,'') AS seed_supplier, COALESCE(sp.sowing_date,'') AS sowing_date,
      b.plot_id, p.zone, p.area_m2, b.harvested_at, b.weight_g, COALESCE(c.harvest_note,'') AS harvest_note,
      c.milling_unit_id, pm.name AS milling_unit_name, pm.address AS milling_unit_address,
      c.milling_handed_at, c.milled_weight_g, COALESCE(c.milling_note,'') AS milling_note,
      c.packaging_unit_id, pp.name AS packaging_unit_name, pp.address AS packaging_unit_address,
      c.packaged_at, c.pack_count, COALESCE(c.pack_spec,'') AS pack_spec, COALESCE(c.packaging_note,'') AS packaging_note,
      c.shipping_unit_id, ps.name AS shipping_unit_name, ps.address AS shipping_unit_address,
      c.shipped_at, COALESCE(c.tracking_code,'') AS tracking_code,
      COALESCE(c.delivery_status,'pending') AS delivery_status, COALESCE(c.shipping_note,'') AS shipping_note
    FROM qr_traces q
    JOIN harvest_batches b ON b.batch_id=q.batch_id
    JOIN seasons s ON s.id=b.season_id
    JOIN plots p ON p.season_id=b.season_id AND p.plot_id=b.plot_id
    LEFT JOIN season_provenance sp ON sp.season_id=b.season_id
    LEFT JOIN post_harvest_chains c ON c.batch_id=b.batch_id
    LEFT JOIN partner_units pm ON pm.id=c.milling_unit_id
    LEFT JOIN partner_units pp ON pp.id=c.packaging_unit_id
    LEFT JOIN partner_units ps ON ps.id=c.shipping_unit_id
    WHERE q.code=? AND q.published=1`).get(code);
  check(row, 404, "Chưa công bố lô này.");
  const latest_telemetry = latestTelemetryByPlot(db, row.season_id, row.plot_id).get(row.plot_id) ?? null;
  return {
    code: row.code, batch_id: row.batch_id, season_id: row.season_id, season_label: row.season_label,
    crop_type: row.crop_type, seed_variety: row.seed_variety, seed_origin: row.seed_origin,
    seed_lot_code: row.seed_lot_code, seed_supplier: row.seed_supplier, sowing_date: row.sowing_date,
    plot_id: row.plot_id, zone: row.zone, area_m2: row.area_m2,
    harvested_at: row.harvested_at, weight_g: row.weight_g, harvest_note: row.harvest_note,
    latest_telemetry,
    chain: {
      milling: row.milling_unit_id ? {
        unit_id: row.milling_unit_id, unit_name: row.milling_unit_name, unit_address: row.milling_unit_address,
        handed_at: row.milling_handed_at, milled_weight_g: row.milled_weight_g, note: row.milling_note,
      } : null,
      packaging: row.packaging_unit_id ? {
        unit_id: row.packaging_unit_id, unit_name: row.packaging_unit_name, unit_address: row.packaging_unit_address,
        packaged_at: row.packaged_at, pack_count: row.pack_count, pack_spec: row.pack_spec, note: row.packaging_note,
      } : null,
      shipping: row.shipping_unit_id ? {
        unit_id: row.shipping_unit_id, unit_name: row.shipping_unit_name, unit_address: row.shipping_unit_address,
        shipped_at: row.shipped_at, tracking_code: row.tracking_code, delivery_status: row.delivery_status, note: row.shipping_note,
      } : null,
    },
  };
}

async function readBody(req) {
  check(req.headers["content-type"]?.split(";")[0] === "application/json", 400);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    check(size <= 8192, 413, "Dữ liệu quá lớn.");
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new ApiError(400, "JSON không hợp lệ."); }
  check(body && typeof body === "object" && !Array.isArray(body));
  return body;
}

function readPrivate(db, user, path) {
  if (path === "me") return user;
  if (path === "seasons") {
    return db.prepare(`SELECT s.id, s.label, s.model,
      COALESCE(p.crop_type,'') AS crop_type, COALESCE(p.seed_variety,'') AS seed_variety,
      COALESCE(p.seed_origin,'') AS seed_origin, COALESCE(p.seed_lot_code,'') AS seed_lot_code,
      COALESCE(p.seed_supplier,'') AS seed_supplier, COALESCE(p.sowing_date,'') AS sowing_date
      FROM seasons s LEFT JOIN season_provenance p ON p.season_id=s.id
      ORDER BY CASE s.id WHEN '2028-H' THEN '2028-Z' ELSE s.id END LIMIT 20`).all();
  }
  if (path === "accounts") {
    officer(user);
    return db.prepare("SELECT id,name,login,role,enabled FROM accounts ORDER BY name LIMIT 250").all();
  }
  if (path === "partners") {
    return db.prepare("SELECT id,kind,name,contact,address,active FROM partner_units ORDER BY kind,name LIMIT 200")
      .all().map(r => ({ ...r, active: Boolean(r.active) }));
  }
  const tel = /^plots\/([0-9]{4}-[XH])\/([A-Z0-9-]{2,12})\/telemetry$/.exec(path);
  if (tel) {
    requirePlotAccess(db, user, tel[1], tel[2]);
    return plotTelemetryHistory(db, tel[1], tel[2]);
  }
  const match = /^plots\/([0-9]{4}-[XH])(?:\/([A-Z0-9-]{2,12}))?$/.exec(path);
  if (match) return plots(db, user, match[1], match[2]);
  throw new ApiError(404, "Không tìm thấy chức năng.");
}

async function writePrivate(db, user, body, path, res, tokenHash) {
  if (path === "logout") { signOut(db, res, tokenHash); return { status: 200, data: { ok: true } }; }
  officer(user);
  if (path === "accounts") return { status: 201, data: await provision(db, body, user) };
  const account = /^accounts\/([a-f0-9-]{36})$/.exec(path);
  if (account) {
    check(account[1] !== user.id && typeof body.enabled === "boolean", 400, "Không thể tự khóa tài khoản.");
    return {
      status: 200,
      data: transaction(db, () => {
        const result = db.prepare("UPDATE accounts SET enabled=? WHERE id=?").run(Number(body.enabled), account[1]);
        check(result.changes, 404, "Không có tài khoản.");
        if (!body.enabled) db.prepare("DELETE FROM sessions WHERE user_id=?").run(account[1]);
        return { ok: true };
      }),
    };
  }
  const season = /^seasons\/([0-9]{4}-[XH])$/.exec(path);
  if (season) return { status: 200, data: updateSeasonProvenance(db, season[1], body) };
  if (path === "partners") return { status: 201, data: createPartner(db, body) };
  const partner = /^partners\/([A-Za-z0-9_-]{1,64})$/.exec(path);
  if (partner) {
    check(typeof body.active === "boolean", 400, "Trạng thái hoạt động phải là true hoặc false.");
    const result = db.prepare("UPDATE partner_units SET active=? WHERE id=?").run(Number(body.active), partner[1]);
    check(result.changes, 404, "Không tìm thấy đơn vị đối tác.");
    return { status: 200, data: { ok: true } };
  }
  const camRemove = /^plots\/([0-9]{4}-[XH])\/([A-Z0-9-]{2,12})\/cameras\/([A-Za-z0-9_-]{1,64})\/remove$/.exec(path);
  if (camRemove) {
    const result = db.prepare("DELETE FROM plot_cameras WHERE id=? AND season_id=? AND plot_id=?")
      .run(camRemove[3], camRemove[1], camRemove[2]);
    check(result.changes, 404, "Không tìm thấy camera trên ô này.");
    return { status: 200, data: { ok: true } };
  }
  const plotAction = /^plots\/([0-9]{4}-[XH])\/([A-Z0-9-]{2,12})\/(duty|device|slot|telemetry|cameras|harvest)$/.exec(path);
  if (plotAction) {
    const [, s, p, act] = plotAction;
    if (act === "telemetry") return { status: 200, data: ingestTelemetry(db, s, p, body) };
    if (act === "cameras") return { status: 201, data: addCamera(db, user, s, p, body) };
    if (act === "harvest") return { status: 201, data: createHarvest(db, s, p, body) };
    return { status: 200, data: transaction(db, () => assign(db, user, s, p, act, body)) };
  }
  const stage = /^batches\/([A-Za-z0-9_-]{3,80})\/stage$/.exec(path);
  if (stage) return { status: 200, data: updateBatchStage(db, stage[1], body) };
  throw new ApiError(404, "Không tìm thấy chức năng.");
}

export function operations(db) {
  const login = makeLogin(db);
  return async (req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const send = (status, data) => { res.statusCode = status; res.end(JSON.stringify(data)); };
    try {
      const host = "127.0.0.1:" + req.socket.localPort;
      check(req.headers.host === host, 403, "Sai máy chủ.");
      check(["POST", "GET"].includes(req.method), 405, "Phương thức không hợp lệ.");
      const path = req.url.split("?")[0].slice("/api/ops/".length);
      const post = req.method === "POST";
      if (post) check(req.headers.origin === "http://" + host, 403, "Sai nguồn yêu cầu.");
      if (!post && path === "status") return send(200, {
        ready: !!db.prepare("SELECT 1 FROM accounts LIMIT 1").get(),
        authenticated: !!session(db, req, false),
      });
      const qr = /^qr\/([A-Za-z0-9_-]{8,100})$/.exec(path);
      if (!post && qr) return send(200, readPublicQr(db, qr[1]));
      const body = post ? await readBody(req) : null;
      if (post && path === "login") return send(200, await login(res, body));
      const { user, tokenHash } = session(db, req);
      if (!post) return send(200, readPrivate(db, user, path));
      const { status, data } = await writePrivate(db, user, body, path, res, tokenHash);
      return send(status, data);
    } catch (error) {
      if (error instanceof ApiError) return send(error.status, { error: error.message });
      console.error("Operations API", error.code ?? error.name);
      send(500, { error: "Không thể xử lý. Vui lòng thử lại." });
    }
  };
}

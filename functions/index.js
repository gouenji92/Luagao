const {onRequest} = require("firebase-functions/v2/https");
const {initializeApp} = require("firebase-admin/app");
const {getFirestore, FieldValue} = require("firebase-admin/firestore");
const {getAuth} = require("firebase-admin/auth");
const {createHash, timingSafeEqual} = require("node:crypto");
const {parseLoraWebDataLine, NODE_RESPONSE_MAP} = require("./protocol.generated.cjs");

initializeApp();
const db = getFirestore();
const identifier = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const validId = value => typeof value === "string" && identifier.test(value);
const digest = key => createHash("sha256").update(key).digest();
const fields = ["gatewayId", "eventId", "deploymentId", "measuredAt", "rawFrame"];
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function reject(status, text) { throw new HttpError(status, text); }

function parsePacket(body) {
  if (!body || Object.keys(body).some(key => !fields.includes(key)) ||
      ![body.gatewayId, body.eventId, body.deploymentId].every(validId))
    reject(400, "Kiểm tra gatewayId, eventId, deploymentId và các trường của gói.");
  const stamp = body.measuredAt;
  const millis = typeof stamp === "string" ? Date.parse(stamp) : NaN;
  if (!Number.isFinite(millis) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(stamp) ||
      new Date(millis).toISOString().slice(0,19) !== stamp.slice(0,19) || millis > Date.now() + 300000)
    reject(400, "measuredAt phải là giờ đo UTC hợp lệ, kết thúc bằng Z.");
  if (typeof body.rawFrame !== "string" || body.rawFrame.length > 256 || /[\r\n]/.test(body.rawFrame))
    reject(400, "rawFrame phải chứa đúng một bản tin LoRa.");
  const parsed = parseLoraWebDataLine(body.rawFrame);
  if (!parsed.ok || !NODE_RESPONSE_MAP[parsed.nodeId]?.zone)
    reject(400, "Bản tin LoRa không hợp lệ.");
  return {...body, measuredAt: new Date(millis).toISOString(), nodeId: parsed.nodeId,
    zone: NODE_RESPONSE_MAP[parsed.nodeId].zone, reading: parsed.reading};
}

async function ingest(req, res) {
  if (!req.is("application/json")) reject(415, "Cần gửi application/json.");
  if (req.rawBody?.length > 2048) reject(413, "Gói vượt giới hạn 2 KiB.");
  const key = req.get("X-Device-Key");
  if (!key || key.length < 32 || key.length > 256) reject(401, "Khóa thiết bị không hợp lệ.");
  const packet = parsePacket(req.body);
  const gateway = db.collection("loraGateways").doc(packet.gatewayId);
  const event = gateway.collection("loraPackets").doc(packet.eventId);
  const stored = await db.runTransaction(async tx => {
    const config = (await tx.get(gateway)).data();
    if (!config?.enabled || !/^[a-f0-9]{64}$/.test(config.keyHash ?? "") ||
        !timingSafeEqual(digest(key), Buffer.from(config.keyHash,"hex")))
      reject(401, "Khóa thiết bị không hợp lệ.");
    const previous = (await tx.get(event)).data();
    if (previous) {
      if (!fields.every(field => previous[field] === packet[field])) reject(409, "eventId đã dùng cho gói khác.");
      return false;
    }
    const deployment = (await tx.get(gateway.collection("deployments").doc(packet.deploymentId))).data();
    const plotId = deployment?.plots?.[`NODE${packet.nodeId}`];
    const measured = Date.parse(packet.measuredAt);
    const from = deployment?.from?.toMillis?.();
    const until = deployment?.until?.toMillis?.();
    if (!validId(deployment?.seasonId) || !validId(plotId) || !Number.isFinite(from) ||
        !Number.isFinite(until) || measured < from || measured >= until)
      reject(403, "Nút chưa được phân ô trong đợt đo tại thời điểm này.");
    const record = {...packet, plotId, seasonId: deployment.seasonId, source: "LoRa/Wi-Fi",
      receivedAt: FieldValue.serverTimestamp()};
    // One authoritative record for both retry lookup and monitor history.
    tx.create(event, record);
    return true;
  });
  res.status(stored ? 201 : 200).json({eventId:packet.eventId, duplicate:!stored});
}

async function readLog(req, res) {
  const bearer = /^Bearer (\S+)$/.exec(req.get("authorization") || "");
  if (!bearer) reject(401, "Cần đăng nhập.");
  let user;
  try { user = await getAuth().verifyIdToken(bearer[1], true); }
  catch (error) {
    if (["auth/id-token-expired","auth/id-token-revoked","auth/argument-error","auth/invalid-id-token",
         "auth/user-disabled","auth/user-not-found"].includes(error.code)) reject(401, "Phiên đăng nhập không hợp lệ.");
    throw error;
  }
  if (user.loraMonitor !== true) reject(403, "Tài khoản chưa có quyền xem toàn bộ nhật ký LoRa.");
  const snapshot = await db.collectionGroup("loraPackets").orderBy("receivedAt","desc").limit(100).get();
  res.json({records:snapshot.docs.filter(s => s.ref.parent.parent?.parent.path === "loraGateways").map(s => {
    const d = s.data();
    return {gatewayId:d.gatewayId,eventId:d.eventId,nodeId:d.nodeId,rawFrame:d.rawFrame,zone:d.zone,
      plotId:d.plotId,seasonId:d.seasonId,measuredAt:d.measuredAt,receivedAt:d.receivedAt.toDate().toISOString()};
  })});
}

exports.loraTelemetry = onRequest({region:"asia-southeast1", timeoutSeconds:30, maxInstances:5, invoker:"public"}, async (req,res) => {
  res.set("Cache-Control","private, no-store");
  try {
    if (req.method === "POST") return await ingest(req,res);
    if (req.method === "GET") return await readLog(req,res);
    res.set("Allow","GET, POST");
    reject(405,"Phương thức không được hỗ trợ.");
  } catch (error) {
    if (!(error instanceof HttpError)) console.error("loraTelemetry", {code:error.code || "internal"});
    res.status(error instanceof HttpError ? error.status : 503).json({error:
      error instanceof HttpError ? error.message : "Dịch vụ tạm thời không sẵn sàng."});
  }
});


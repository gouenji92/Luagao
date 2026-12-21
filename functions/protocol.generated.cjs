"use strict";
/**
 * Chuẩn giao thức LoRa 1 Master - 4 Slave khớp trực tiếp với 2 tệp firmware:
 * - Master_doc_du_lieu_4_Slave.ino (Master 0x0001, Channel 0x17, UART 9600)
 * - Slave_NODE.ino (NODE1..4, địa chỉ 0x0011..0x0014, lệnh 'a'..'d', phản hồi 'A'..'D')
 *
 * Chuỗi Gateway Master xuất ra Serial:
 *   WEB_DATA,NODE{1..4},{A|B|C|D},{airTemp},{airHumidity},{soil},{ph},{waterTemp},{lux},{uv},{gas},{pm25}
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.INITIAL_LORA_NODES = exports.NODE_RESPONSE_MAP = exports.ZONE_TO_NODE_ID = exports.LORA_MASTER_CONFIG = void 0;
exports.formatSlaveFrame = formatSlaveFrame;
exports.formatWebDataLine = formatWebDataLine;
exports.parseLoraWebDataLine = parseLoraWebDataLine;
exports.computeAverageReadings = computeAverageReadings;
exports.LORA_MASTER_CONFIG = {
    addressHex: "0x0001",
    channelHex: "0x17",
    baudRate: 9600,
    responseTimeoutMs: 5000,
    pollIntervalMs: 500,
    cycleDelayMs: 1000,
};
exports.ZONE_TO_NODE_ID = {
    A: 1,
    TN: 2,
    B: 3,
    C: 4,
};
exports.NODE_RESPONSE_MAP = {
    1: { req: "a", res: "A", addr: "0x0011", zone: "A", zoneLabel: "Khu A · 32 ô (1,0 ha)" },
    2: { req: "b", res: "B", addr: "0x0012", zone: "TN", zoneLabel: "Khu TN · 12 ô RCBD" },
    3: { req: "c", res: "C", addr: "0x0013", zone: "B", zoneLabel: "Khu B · 10 thửa (2,9 ha)" },
    4: { req: "d", res: "D", addr: "0x0014", zone: "C", zoneLabel: "Khu C · Đối chứng (0,5 ha)" },
};
function formatSlaveFrame(nodeId, r) {
    const res = exports.NODE_RESPONSE_MAP[nodeId].res;
    return [
        res,
        r.airTemp.toFixed(1),
        r.airHumidity.toFixed(1),
        String(Math.round(r.soil)),
        r.ph.toFixed(2),
        r.waterTemp.toFixed(1),
        String(Math.round(r.lux)),
        r.uv.toFixed(1),
        String(Math.round(r.gas)),
        r.pm25.toFixed(1),
    ].join(",");
}
function formatWebDataLine(nodeId, r) {
    return `WEB_DATA,NODE${nodeId},${formatSlaveFrame(nodeId, r)}`;
}
exports.INITIAL_LORA_NODES = [1, 2, 3, 4].map((nodeId) => {
    const meta = exports.NODE_RESPONSE_MAP[nodeId];
    return {
        nodeId,
        code: `NODE${nodeId}`,
        addressHex: meta.addr,
        requestChar: meta.req,
        responseChar: meta.res,
        zone: meta.zone,
        zoneLabel: meta.zoneLabel,
        lastUpdated: "",
        rawFrame: "",
        reading: null,
    };
});
function parseNum(raw) {
    const n = raw.trim() ? Number(raw.trim()) : NaN;
    return Number.isFinite(n) ? n : Number.NaN;
}
/**
 * Phân tích chuỗi nhận từ Master (`WEB_DATA,NODE1,A,...`) hoặc chuỗi thô từ Slave (`A,...`).
 */
function parseLoraWebDataLine(input) {
    const trimmed = input.trim();
    if (!trimmed) {
        return { ok: false, error: "Chuỗi dữ liệu trống." };
    }
    const parts = trimmed.split(",").map((p) => p.trim());
    let nodeId = null;
    let offset = 0;
    if (parts[0] === "WEB_DATA") {
        if (parts.length !== 12) {
            return { ok: false, error: `Sai số trường WEB_DATA (nhận ${parts.length}, yêu cầu đúng 12 trường).` };
        }
        const m = /^NODE([1-4])$/.exec(parts[1]);
        if (!m) {
            return { ok: false, error: `Mã NODE không hợp lệ: "${parts[1]}" (chỉ nhận NODE1..NODE4).` };
        }
        nodeId = Number(m[1]);
        offset = 2;
    }
    else {
        if (parts.length !== 10) {
            return { ok: false, error: `Sai số trường gói Slave (nhận ${parts.length}, yêu cầu 1 ký tự + 9 cảm biến).` };
        }
        offset = 0;
    }
    const respChar = parts[offset];
    const respToNode = { A: 1, B: 2, C: 3, D: 4 };
    const inferredNode = respToNode[respChar];
    if (!inferredNode) {
        return { ok: false, error: `Ký tự phản hồi Slave không hợp lệ: "${respChar}" (chỉ nhận A, B, C, D).` };
    }
    if (nodeId !== null && nodeId !== inferredNode) {
        return {
            ok: false,
            error: `Lệch cặp NODE/Ký tự phản hồi: NODE${nodeId} phải đi kèm "${exports.NODE_RESPONSE_MAP[nodeId].res}", nhưng nhận "${respChar}".`,
        };
    }
    const resolvedNodeId = nodeId ?? inferredNode;
    const nums = parts.slice(offset + 1, offset + 10).map(parseNum);
    if (nums.some((n) => Number.isNaN(n))) {
        return { ok: false, error: "Tồn tại giá trị cảm biến không phải số hợp lệ." };
    }
    const [airTemp, airHumidity, soil, ph, waterTemp, lux, uv, gas, pm25] = nums;
    if (airTemp < -10 || airTemp > 80)
        return { ok: false, error: "Nhiệt độ không khí ngoài dải (-10..80 °C)." };
    if (airHumidity < 0 || airHumidity > 100)
        return { ok: false, error: "Độ ẩm không khí ngoài dải (0..100 %)." };
    if (soil < 0 || soil > 100)
        return { ok: false, error: "Độ ẩm đất ngoài dải (0..100 %)." };
    if (ph < 0 || ph > 14)
        return { ok: false, error: "pH nước ngoài dải (0..14)." };
    if (waterTemp < 0 || waterTemp > 60)
        return { ok: false, error: "Nhiệt độ nước ngoài dải (0..60 °C)." };
    if (lux < 0 || lux > 200000)
        return { ok: false, error: "Cường độ ánh sáng ngoài dải (0..200.000 lux)." };
    if (uv < 0 || uv > 20)
        return { ok: false, error: "Chỉ số UV ngoài dải (0..20)." };
    if (gas < 0 || gas > 1023)
        return { ok: false, error: "Khí gas ADC ngoài dải (0..1023)." };
    if (pm25 < 0 || pm25 > 1000)
        return { ok: false, error: "Bụi PM2.5 ngoài dải (0..1000 µg/m³)." };
    const reading = {
        airTemp,
        airHumidity,
        soil: Math.round(soil),
        ph,
        waterTemp,
        lux: Math.round(lux),
        uv,
        gas: Math.round(gas),
        pm25,
    };
    return {
        ok: true,
        nodeId: resolvedNodeId,
        responseChar: respChar,
        rawFrame: parts.slice(offset).join(","),
        reading,
    };
}
function computeAverageReadings(nodes) {
    const pool = nodes.flatMap(node => node.reading ? [node.reading] : []);
    const len = pool.length;
    if (!len)
        return null;
    const sum = pool.reduce((acc, n) => ({
        airTemp: acc.airTemp + n.airTemp,
        airHumidity: acc.airHumidity + n.airHumidity,
        soil: acc.soil + n.soil,
        ph: acc.ph + n.ph,
        waterTemp: acc.waterTemp + n.waterTemp,
        lux: acc.lux + n.lux,
        uv: acc.uv + n.uv,
        gas: acc.gas + n.gas,
        pm25: acc.pm25 + n.pm25,
    }), { airTemp: 0, airHumidity: 0, soil: 0, ph: 0, waterTemp: 0, lux: 0, uv: 0, gas: 0, pm25: 0 });
    return {
        airTemp: Number((sum.airTemp / len).toFixed(1)),
        airHumidity: Number((sum.airHumidity / len).toFixed(1)),
        soil: Math.round(sum.soil / len),
        ph: Number((sum.ph / len).toFixed(2)),
        waterTemp: Number((sum.waterTemp / len).toFixed(1)),
        lux: Math.round(sum.lux / len),
        uv: Number((sum.uv / len).toFixed(1)),
        gas: Math.round(sum.gas / len),
        pm25: Number((sum.pm25 / len).toFixed(1)),
    };
}

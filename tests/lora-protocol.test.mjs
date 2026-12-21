import test from "node:test";
import assert from "node:assert/strict";
import {
  INITIAL_LORA_NODES,
  computeAverageReadings,
  formatWebDataLine,
  parseLoraWebDataLine,
} from "../src/lib/lora-protocol.ts";

test("Parse dung chuoi WEB_DATA tu Master_doc_du_lieu_4_Slave.ino", () => {
  const line = "WEB_DATA,NODE1,A,28.4,76.5,72,6.15,25.2,48200,5.4,185,18.2";
  const res = parseLoraWebDataLine(line);
  assert.equal(res.ok, true);
  assert.equal(res.nodeId, 1);
  assert.equal(res.responseChar, "A");
  assert.equal(res.reading.airTemp, 28.4);
  assert.equal(res.reading.airHumidity, 76.5);
  assert.equal(res.reading.soil, 72);
  assert.equal(res.reading.ph, 6.15);
  assert.equal(res.reading.waterTemp, 25.2);
  assert.equal(res.reading.lux, 48200);
  assert.equal(res.reading.uv, 5.4);
  assert.equal(res.reading.gas, 185);
  assert.equal(res.reading.pm25, 18.2);
});

test("Parse dung chuoi tho tu Slave_NODE.ino (khong co tien to WEB_DATA)", () => {
  const res = parseLoraWebDataLine("C,30.1,70.2,65,6.40,26.0,62000,7.2,240,22.5");
  assert.equal(res.ok, true);
  assert.equal(res.nodeId, 3);
  assert.equal(res.responseChar, "C");
  assert.equal(res.reading.soil, 65);
  assert.equal(res.reading.gas, 240);
});

test("Tu choi chuoi lech cap NODE/Response, thieu truong hoac vuot nguong ADC/pH", () => {
  const mismatch = parseLoraWebDataLine("WEB_DATA,NODE1,B,28.4,76.5,72,6.15,25.2,48200,5.4,185,18.2");
  assert.equal(mismatch.ok, false);

  const shortFrame = parseLoraWebDataLine("WEB_DATA,NODE2,B,28.4,76.5");
  assert.equal(shortFrame.ok, false);

  const badGas = parseLoraWebDataLine("D,28.4,76.5,72,6.15,25.2,48200,5.4,2048,18.2");
  assert.equal(badGas.ok, false);

  const badPh = parseLoraWebDataLine("A,28.4,76.5,72,15.5,25.2,48200,5.4,185,18.2");
  assert.equal(badPh.ok, false);
});

test("nodes wait for their first packet and have no average at startup", () => {
  assert.equal(INITIAL_LORA_NODES.length, 4);
  assert.ok(INITIAL_LORA_NODES.every(n => n.reading === null && !n.rawFrame));
  assert.equal(computeAverageReadings(INITIAL_LORA_NODES), null);
});

test("only received readings contribute to the average and round-trip", () => {
  const packet = parseLoraWebDataLine("B,28.4,76.5,72,6.15,25.2,48200,5.4,185,18.2");
  assert.ok(packet.ok);
  const nodes = INITIAL_LORA_NODES.map(n => n.nodeId === 2 ? {...n, reading: packet.reading} : n);
  assert.deepEqual(computeAverageReadings(nodes), packet.reading);
  const parsed = parseLoraWebDataLine(formatWebDataLine(2, packet.reading));
  assert.ok(parsed.ok);
  assert.equal(parsed.nodeId, 2);
  assert.deepEqual(parsed.reading, packet.reading);
});

test("missing sensor field is rejected instead of measured zero", () => {
  assert.equal(parseLoraWebDataLine("A,,76.5,72,6.15,25.2,48200,5.4,185,18.2").ok, false);
});

test("GW01 chỉ phân ô hai nút từ mốc nhận mới", async () => {
  const { receiptPlot } = await import("../src/lib/lora-protocol.ts");
  const start = "2026-12-14T12:30:00Z";
  assert.equal(receiptPlot("GW01", 1, start), "A01");
  assert.equal(receiptPlot("GW01", 2, start), "A02");
  assert.equal(receiptPlot("GW01", 1, "2026-12-14T12:29:59.999Z"), null);
  assert.equal(receiptPlot("GW02", 1, start), null);
  assert.equal(receiptPlot("GW01", 3, start), null);
  assert.equal(receiptPlot("GW01", 4, start), null);
  assert.equal(receiptPlot("GW01", 2, ""), null);
});

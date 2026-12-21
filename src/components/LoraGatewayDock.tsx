"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Plug,
  Radio,
  Terminal,
  Unplug,
} from "lucide-react";
import { useLoraLog } from "@/lib/use-lora-log";
import { AIOT_DEVICES } from "@/lib/st25-ui-data";
import {
  LORA_MASTER_CONFIG,
  type LoraNodeId,
  type LoraSlaveNode,
} from "@/lib/lora-protocol";

interface LoraGatewayDockProps {
  nodes: LoraSlaveNode[];
  activeNode?: LoraNodeId;
  onSelectNode: (node: LoraSlaveNode) => void;
  onIngestLine: (line: string) => { ok: true; nodeId: LoraNodeId } | { ok: false; error: string };
}

interface SerialPortLike {
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  readable?: ReadableStream<Uint8Array> | null;
}

export function LoraGatewayDock({
  nodes,
  activeNode,
  onSelectNode,
  onIngestLine,
}: LoraGatewayDockProps) {
  const [showIngestBox, setShowIngestBox] = useState(false);
  const [rawInput, setRawInput] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [serialConnected, setSerialConnected] = useState(false);

  const portRef = useRef<SerialPortLike | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);

  const log = useLoraLog();
  const [serialBusy, setSerialBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      void readerRef.current?.cancel().catch(() => {});
    };
  }, []);

  function receive(line: string, source: "USB" | "Nhập tay") {
    const result = onIngestLine(line);
    void log.append({
      receivedAt: new Date().toISOString(), source, raw: line,
      node: result.ok ? `NODE${result.nodeId}` : "—",
      error: result.ok ? undefined : result.error,
    });
    return result;
  }

  function handleIngestSubmit(e: React.FormEvent) {
    e.preventDefault();
    const lines = rawInput
      .split(/\r?\n/)
      .filter(line => line.trim());
    if (lines.length === 0) {
      setFeedback({ ok: false, text: "Vui lòng nhập ít nhất 1 dòng WEB_DATA hoặc chuỗi Slave." });
      return;
    }

    let okCount = 0;
    let lastError = "";
    for (const line of lines) {
      const res = receive(line, "Nhập tay");
      if (res.ok) okCount += 1;
      else lastError = res.error;
    }

    if (okCount > 0 && !lastError) {
      setFeedback({ ok: true, text: `Đã nạp thành công ${okCount} gói LoRa vào giao diện.` });
    } else if (okCount > 0) {
      setFeedback({ ok: true, text: `Nạp ${okCount} gói; lỗi dòng còn lại: ${lastError}` });
    } else {
      setFeedback({ ok: false, text: lastError });
    }
  }

  async function handleToggleWebSerial() {
    if (serialConnected) {
      setSerialBusy(true);
      try {
        await readerRef.current?.cancel();
      } catch {
        setFeedback({ ok: false, text: "Không thể ngắt cổng Serial." });
        setSerialBusy(false);
      }
      return;
    }

    const nav = navigator as Navigator & {
      serial?: { requestPort: () => Promise<SerialPortLike> };
    };
    if (!nav.serial) {
      setFeedback({
        ok: false,
        text: "Trình duyệt chưa hỗ trợ Web Serial (dùng Chrome/Edge desktop hoặc dán chuỗi WEB_DATA thủ công).",
      });
      return;
    }

    setSerialBusy(true);
    let failed = false;
    try {
      const port = await nav.serial.requestPort();
      if (!mounted.current) return;
      await port.open({ baudRate: LORA_MASTER_CONFIG.baudRate });
      portRef.current = port;
      if (!mounted.current) return;
      if (!port.readable) throw new Error("Serial unavailable");
      const reader = port.readable.getReader();
      readerRef.current = reader;
      setSerialConnected(true);
      setSerialBusy(false);
      setFeedback({ ok: true, text: "Đã kết nối Master LoRa, đang chờ bản tin." });
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value) continue;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const clean = line.trim();
          if (clean.startsWith("WEB_DATA,") || /^[ABCD],/.test(clean)) {
            receive(line, "USB");
          }
        }
      }
    } catch {
      failed = true;
      setFeedback({ ok: false, text: "Không mở hoặc đọc được cổng Serial USB." });
    } finally {
      readerRef.current?.releaseLock();
      readerRef.current = null;
      try {
        await portRef.current?.close();
        if (!failed) setFeedback({ ok: true, text: "Đã ngắt Serial USB." });
      } catch {
        setFeedback({ ok: false, text: "Không đóng được cổng Serial USB." });
      }
      portRef.current = null;
      setSerialConnected(false);
      setSerialBusy(false);
    }
  }

  const onlineCount = nodes.filter((n) => n.reading !== null).length;

  return (
    <aside className="scada-panel flex flex-col overflow-hidden">
      <div className="scada-panel-header flex items-center justify-between gap-2 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <Radio className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
          <h2 className="truncate text-xs font-extrabold uppercase tracking-wide text-[var(--color-text)]">
            LoRa 1 Master – 4 Slave
          </h2>
        </div>
        <span className="mono-code shrink-0 rounded-md bg-[var(--rice-100)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--rice-900)]">
          {onlineCount}/4 đã nhận
        </span>
      </div>

      <div className="scada-scroll space-y-2 p-2.5 xl:max-h-[632px] xl:overflow-y-auto">
        {/* Master Gateway Card — Deep Emerald Liquid Glass */}
        <div className="liquid-hud rounded-2xl p-2.5 text-white">
          <div className="flex items-center justify-between gap-1.5">
            <span className="mono-code rounded-full bg-[var(--gold-400)] px-2 py-0.5 text-[10px] font-extrabold text-[#07140c] shadow-[inset_0_1px_0_rgba(255,255,255,0.55)]">
              MASTER {LORA_MASTER_CONFIG.addressHex}
            </span>
            <span className="mono-code text-[10px] font-bold text-emerald-100">
              CH {LORA_MASTER_CONFIG.channelHex} · {LORA_MASTER_CONFIG.baudRate}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-emerald-50/90">
            Đọc tuần tự 4 Slave (<span className="mono-code">a–d → A–D</span>) · 9 thông số/nút
          </p>

          <div className="mt-2 grid gap-1.5">
            <button
              type="button"
              onClick={() => setShowIngestBox((v) => !v)}
              className="min-h-[36px] inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/24 bg-white/12 px-2 text-[11px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] hover:bg-white/20"
            >
              <Terminal className="h-3.5 w-3.5 shrink-0 text-[var(--gold-400)]" aria-hidden="true" />
              <span>WEB_DATA</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleWebSerial}
            disabled={serialBusy}
            className={`mt-1.5 min-h-[36px] inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 text-[11px] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] ${
              serialConnected
                ? "border-red-300/45 bg-red-900/65 text-red-100 hover:bg-red-800/75"
                : "border-emerald-200/32 bg-white/10 text-emerald-50 hover:bg-white/18"
            }`}
          >
            {serialConnected ? (
              <>
                <Unplug className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Ngắt Serial USB (9600)</span>
              </>
            ) : (
              <>
                <Plug className="h-3.5 w-3.5 shrink-0 text-[var(--gold-400)]" aria-hidden="true" />
                <span>Kết nối Serial USB Master</span>
              </>
            )}
          </button>
        </div>

        {/* Inline WEB_DATA Frame Ingestion Box */}
        {showIngestBox && (
          <form
            onSubmit={handleIngestSubmit}
            className="liquid-card-item space-y-1.5 rounded-xl p-2.5"
          >
            <label htmlFor="lora-webdata-input" className="block text-[10px] font-extrabold uppercase text-[var(--rice-900)]">
              Dán chuỗi Serial từ Master (.ino):
            </label>
            <textarea
              id="lora-webdata-input"
              rows={2}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder="Dán bản tin nhận từ Master"
              className="mono-code w-full rounded-lg border border-[var(--color-border-strong)] bg-white p-1.5 text-[10px] text-[var(--color-text)]"
            />
            <button type="submit" className="btn-primary min-h-[34px] w-full px-2 text-[11px]">
              Phân tích &amp; Cập nhật
            </button>
          </form>
        )}

        {feedback && (
          <div
            className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
              feedback.ok
                ? "border-[var(--rice-200)] bg-[var(--rice-50)] text-[var(--rice-900)]"
                : "border-[var(--color-danger-border)] bg-[var(--brick-50)] text-[var(--brick-800)]"
            }`}
          >
            {feedback.ok ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-danger)]" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* 4 Slave Nodes */}
        <div className="space-y-1.5">
          {nodes.map((node) => {
            const isSelected = activeNode === node.nodeId;
            return (
              <button
                key={node.code}
                type="button"
                onClick={() => onSelectNode(node)}
                className={`liquid-card-item w-full cursor-pointer rounded-xl p-2.5 text-left transition-all ${
                  isSelected
                    ? "!border-[var(--color-primary)] !bg-white/88 ring-1 ring-[var(--color-primary)]/45"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="mono-code shrink-0 rounded-md bg-[var(--scada-900)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--gold-400)]">
                      {node.code}
                    </span>
                    <span className="mono-code truncate text-[10px] font-bold text-[var(--color-text-muted)]">
                      {node.addressHex} · {node.requestChar}→{node.responseChar}
                    </span>
                  </div>
                  <span
                    className={`led-dot shrink-0 ${node.reading ? "led-ok" : ""}`}
                    title={node.reading ? `Đã nhận lúc ${node.lastUpdated}` : "Chờ dữ liệu"}
                  />
                </div>

                <p className="mt-1 truncate text-xs font-bold text-[var(--color-text)]">{node.zoneLabel}</p>

                {node.reading ? (<div className="num mt-1.5 grid grid-cols-2 gap-1 text-[10px] font-bold">
                  <span className="rounded-lg bg-white/75 px-1.5 py-0.5 text-[var(--color-text-secondary)] ring-1 ring-[var(--glass-border-subtle)] backdrop-blur-sm">
                    KK: {node.reading.airTemp.toFixed(1).replace(".", ",")}°C · {node.reading.airHumidity.toFixed(0)}%
                  </span>
                  <span className="rounded-lg bg-white/75 px-1.5 py-0.5 text-[var(--water-800)] ring-1 ring-[var(--glass-border-subtle)] backdrop-blur-sm">
                    Đất: {node.reading.soil}% · pH {node.reading.ph.toFixed(2).replace(".", ",")}
                  </span>
                </div>) : <p className="mt-1 text-xs text-[var(--color-text-muted)]">Chờ dữ liệu</p>}

                <p className="mono-code mt-1 truncate text-[9px] text-[var(--color-text-muted)]" title={node.rawFrame}>
                  {node.rawFrame}
                </p>
              </button>
            );
          })}
        </div>

        <section aria-label="Nhật ký nhận LoRa" className="liquid-card-item space-y-2 rounded-xl p-2.5">
          <h3 className="text-xs font-bold text-[var(--rice-900)]">Nhật ký nhận LoRa</h3>
          <p className="text-xs text-[var(--color-text-muted)]">100 gói gần nhất trên trình duyệt này.</p>
          {log.error && <p role="alert">{log.error}</p>}
          {log.rows.length ? (
            <div className="max-h-72 overflow-auto">
              <table className="num w-full text-left text-xs">
                <caption className="sr-only">Nhật ký nhận LoRa</caption>
                <thead><tr><th>Thời điểm nhận</th><th>Nguồn</th><th>Nút</th><th>Bản tin</th></tr></thead>
                <tbody>{log.rows.map((row, index) => (
                  <tr key={index} className="border-t border-[var(--glass-border-subtle)] align-top">
                    <td>{new Date(row.receivedAt).toLocaleString("vi-VN")}</td>
                    <td>{row.source}</td><td>{row.node}</td>
                    <td><code>{row.raw}</code>{row.error && <p>Gói lỗi: {row.error}</p>}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="text-xs text-[var(--color-text-muted)]">Chưa nhận bản tin.</p>}
        </section>

        {/* Supplementary KHCN Field Devices (collapsed to keep LoRa 1-4 front and center) */}
        <details className="liquid-card-item rounded-xl px-2.5 py-2 text-xs">
          <summary className="cursor-pointer text-[11px] font-bold text-[var(--color-text-secondary)]">
            Thiết bị hiện trường KHCN ({AIOT_DEVICES.length} cụm)
          </summary>
          <ul className="mt-2 space-y-1 text-[10px] text-[var(--color-text-muted)]">
            {AIOT_DEVICES.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-1.5">
                <span className="truncate font-semibold text-[var(--color-text-secondary)]">
                  [{d.code}] {d.name}
                </span>
                <span className="num shrink-0 font-bold text-[var(--water-800)]">Chưa kết nối</span>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </aside>
  );
}

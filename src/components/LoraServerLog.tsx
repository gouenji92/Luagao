"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Radio, SlidersHorizontal } from "lucide-react";
import { receiptPlot, parseLoraWebDataLine, type LoraSensorReading } from "@/lib/lora-protocol";


export interface RecordRow {
  plotId: string | null;
  eventId: string;
  nodeId: number;
  rawFrame: string;
  reading: LoraSensorReading | null;
  measuredAt: string;
  receivedAt: string;
}

const GATEWAY = "GW01";
const MAX_ROWS = 100;

const columns = [
  { key: "airTemp", label: "Nhiệt độ khí", short: "Nhiệt", unit: "°C", digits: 1, show: "" },
  { key: "airHumidity", label: "Độ ẩm khí", short: "Ẩm khí", unit: "%", digits: 1, show: "hidden sm:table-cell" },
  { key: "soil", label: "Độ ẩm đất", short: "Ẩm đất", unit: "%", digits: 0, show: "" },
  { key: "ph", label: "pH nước", short: "pH", unit: "", digits: 2, show: "hidden min-[480px]:table-cell" },
  { key: "waterTemp", label: "Nhiệt độ nước", short: "Nước", unit: "°C", digits: 1, show: "hidden md:table-cell" },
  { key: "lux", label: "Ánh sáng", short: "Sáng", unit: "lux", digits: 0, show: "hidden md:table-cell" },
  { key: "uv", label: "UV", short: "UV", unit: "", digits: 1, show: "hidden lg:table-cell" },
  { key: "gas", label: "Khí gas", short: "Gas", unit: "ADC", digits: 0, show: "hidden xl:table-cell" },
  { key: "pm25", label: "PM2.5", short: "PM2.5", unit: "µg/m³", digits: 1, show: "hidden xl:table-cell" },
] as const;

const nodeColors = [
  "bg-[var(--rice-100)] text-[var(--rice-900)]",
  "bg-[var(--water-100)] text-[var(--water-800)]",
  "bg-[var(--gold-100)] text-[var(--gold-800)]",
  "bg-[var(--surface-100)] text-[var(--color-text-secondary)]",
];
const clock = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", timeStyle: "medium" });
const calendar = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short" });
const formats = [0, 1, 2].map(digits => new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: digits, maximumFractionDigits: digits,
}));

function PacketRow({ row }: { row: RecordRow }) {
  const [expanded, setExpanded] = useState(false);
  const received = new Date(row.receivedAt);
  const measured = new Date(row.measuredAt);
  const { reading } = row;
  return (
    <>
      <tr className="border-b border-[var(--color-border)] hover:bg-[var(--rice-50)]">
        <td className="pl-2 text-left sm:pl-5">
          <time dateTime={row.receivedAt} className="font-semibold">{clock.format(received)}</time>
          <div className="text-xs text-[var(--color-text-muted)]">{calendar.format(received)}</div>
        </td>
        <td className="text-left">
          <span className={`rounded-md px-1.5 py-1 text-xs font-bold sm:px-2 ${nodeColors[row.nodeId-1]}`}>
            NODE{row.nodeId}
          </span>
          <div className="mt-1 text-xs font-semibold">{row.plotId ?? "—"}</div>
        </td>
        {reading ? columns.map(col => (
          <td key={col.key} className={`${col.show} px-1 font-medium sm:px-2`}>
            {formats[col.digits].format(reading[col.key])}
          </td>
        )) : <td colSpan={columns.length} className="text-center text-[var(--color-danger)]">Gói lỗi</td>}
        <td className="w-11 sm:pr-2">
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
            aria-label={`${expanded ? "Thu gọn" : "Chi tiết"} NODE${row.nodeId} lúc ${clock.format(received)}`}
            className="grid size-11 cursor-pointer place-items-center rounded-lg text-[var(--color-primary)] hover:bg-[var(--rice-100)]">
            <ChevronDown size={18} className={expanded ? "rotate-180" : ""} aria-hidden="true" />
          </button>
        </td>
      </tr>
      {expanded && (
        <tr className="border-b border-[var(--color-border)] bg-[var(--surface-50)]">
          <td colSpan={columns.length+3} className="p-4 text-left">
            <p className="text-xs font-semibold">Giờ đo · {clock.format(measured)} ngày {calendar.format(measured)}</p>
            {reading ? (
              <dl className="my-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:hidden">
                {columns.map(col => (
                  <div key={col.key}>
                    <dt className="text-xs text-[var(--color-text-muted)]">{col.label}</dt>
                    <dd className="font-semibold">{formats[col.digits].format(reading[col.key])} {col.unit}</dd>
                  </div>
                ))}
              </dl>
            ) : <p className="text-[var(--color-danger)]">Sai định dạng hoặc giá trị ngoài dải cảm biến.</p>}
            <code className="mt-2 block break-all text-xs text-[var(--color-text-secondary)]">{row.rawFrame}</code>
          </td>
        </tr>
      )}
    </>
  );
}

async function monitorApp() {
  const { getApps, initializeApp } = await import("firebase/app");
  const existing = getApps().find(app => app.name === "lora-monitor");
  if (existing) return existing;
  const response = await fetch("/__/firebase/init.json", {signal: AbortSignal.timeout(10000)});
  if (!response.ok) throw new Error("Hosting configuration unavailable");
  return initializeApp(await response.json(), "lora-monitor");
}

export function LoraServerLog({ onPackets }: { onPackets: (rows: RecordRow[]) => void }) {
  const [rows, setRows] = useState<RecordRow[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    async function listen() {
      const { getFirestore, collection, query, orderBy, limit, onSnapshot } = await import("firebase/firestore");
      const app = await monitorApp();
      if (!active) return;
      const receipts = collection(getFirestore(app), "loraGateways", GATEWAY, "loraReceipts");
      unsubscribe = onSnapshot(query(receipts, orderBy("receivedAt", "desc"), limit(MAX_ROWS)), {includeMetadataChanges:true}, snapshot => {
        if (snapshot.metadata.fromCache) {
          setRows(null);
          onPackets([]);
          setError("Đang chờ kết nối Firestore.");
          return;
        }
        const packets = snapshot.docs.map(doc => {
          const d = doc.data();
          const packet = parseLoraWebDataLine(d.rawFrame);
          const receivedAt = d.receivedAt.toDate().toISOString();
          const reading = packet.ok && packet.nodeId === d.nodeId ? packet.reading : null;
          return { reading, plotId: reading ? receiptPlot(GATEWAY, d.nodeId, receivedAt) : null,
            eventId:doc.id, nodeId:d.nodeId, rawFrame:d.rawFrame,
            measuredAt:d.measuredAt.toDate().toISOString(), receivedAt };
        });
        setRows(packets);
        onPackets(packets);
        setError("");
      }, error => {
        setRows(null);
          onPackets([]);
        setError(error.code === "permission-denied" ? "Quyền đọc nhật ký GW01 chưa được bật." : "Không tải được nhật ký Firestore.");
      });
    }
    void listen().catch(() => { if (active) setError("Không kết nối được Firestore."); });
    return () => { active = false; unsubscribe?.(); };
  }, [onPackets]);

  const visible = rows?.filter(row => filter === "all" || String(row.nodeId) === filter);
  const newest = visible?.[0];
  return (
    <section aria-label="Nhật ký LoRa qua Wi-Fi" className="scada-panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 sm:px-5 sm:py-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--rice-100)] text-[var(--color-primary)]">
            <Radio size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-bold">Nhật ký LoRa qua Wi-Fi</h2>
            <p role="status" className="num text-xs text-[var(--color-text-muted)]">
              {GATEWAY} · Phân ô từ 19:30 ngày 14/12/26 {newest && `· Nhận lúc ${clock.format(new Date(newest.receivedAt))}`}
            </p>
          </div>
        </div>
        <div className="flex w-full items-center justify-between gap-4 sm:w-auto">
          {visible && <span className="num text-sm text-[var(--color-text-secondary)]">{visible.length} gói</span>}
          <label className="relative flex items-center">
            <SlidersHorizontal size={15} className="pointer-events-none absolute left-3" aria-hidden="true" />
            <select aria-label="Lọc theo nút LoRa" value={filter} onChange={event => setFilter(event.target.value)}
              className="min-h-11 cursor-pointer rounded-lg border border-[var(--color-border-strong)] bg-white pr-3 pl-9 text-sm font-semibold">
              <option value="all">Tất cả nút</option>
              {[1,2,3,4].map(id => <option key={id} value={id}>NODE{id}</option>)}
            </select>
          </label>
        </div>
      </div>
      {error && <p role="alert" className="px-5 pb-4">{error}</p>}
      {!rows && !error && <p className="px-5 pb-4">Đang tải nhật ký…</p>}
      {visible?.length === 0 && <p className="px-5 pb-4">{rows?.length ? `Không có gói NODE${filter} trong ${rows.length} gói gần nhất.` : "Máy chủ chưa nhận bản tin."}</p>}
      {newest && (
        <div key={filter} className="scada-scroll max-h-[440px] overflow-auto">
          <table className="num w-full border-separate border-spacing-0 text-right text-[13px] sm:text-sm">
            <caption className="sr-only">Các gói GW01 theo giờ nhận mới nhất</caption>
            <thead className="sticky top-0 z-10 bg-[var(--scada-800)] text-xs font-semibold text-white">
              <tr className="[&>th]:py-3">
                <th scope="col" className="pl-2 text-left sm:pl-5">Giờ nhận</th>
                <th scope="col" className="text-left">Nút / ô</th>
                {columns.map(col => (
                  <th key={col.key} scope="col" className={`${col.show} px-1 sm:px-2`}>
                    <span className="sm:hidden">{col.short}</span><span className="hidden sm:inline">{col.label}</span>
                    {col.unit && <span className="ml-1 font-normal text-[var(--rice-200)]">{col.unit}</span>}
                  </th>
                ))}
                <th scope="col"><span className="sr-only">Chi tiết</span></th>
              </tr>
            </thead>
            <tbody className="[&>tr:first-child]:bg-[var(--rice-50)] [&>tr>td]:border-b [&>tr>td]:border-[var(--color-border)] [&>tr>td]:py-1.5">
              {visible.map(row => <PacketRow key={row.eventId} row={row} />)}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

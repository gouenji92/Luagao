import { useEffect, useRef, useState } from "react";

interface Packet {
  receivedAt: string;
  source: "USB" | "Nhập tay";
  node: string;
  raw: string;
  error?: string;
}

const STORE = "packets";
const DISPLAY_LIMIT = 100;

function openLog(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("luagao-lora-log", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { autoIncrement: true });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function useLoraLog() {
  const dbRef = useRef<Promise<IDBDatabase> | null>(null);
  const [rows, setRows] = useState<Packet[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const opening = openLog();
    dbRef.current = opening;
    opening.then(db => {
      if (!active) return db.close();
      const transaction = db.transaction(STORE);
      const cursor = transaction.objectStore(STORE).openCursor(null, "prev");
      const records: Packet[] = [];
      cursor.onsuccess = () => {
        if (cursor.result && records.length < DISPLAY_LIMIT) {
          records.push(cursor.result.value);
          cursor.result.continue();
        }
      };
      transaction.oncomplete = () => { if (active) setRows(records); };
      transaction.onabort = () => { if (active) setError("Không đọc được nhật ký đã lưu."); };
    }).catch(() => { if (active) setError("Không mở được nhật ký trên trình duyệt."); });
    return () => {
      active = false;
      dbRef.current = null;
      void opening.then(db => db.close(), () => {});
    };
  }, []);

  async function append(packet: Packet) {
    try {
      const db = await dbRef.current;
      if (!db) throw new Error("IndexedDB unavailable");
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).add(packet);
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
    } catch {
      setError("Có gói chưa lưu được vào bộ nhớ trình duyệt. Hãy giữ trang đang mở.");
    }
    setRows(previous => [packet, ...previous].slice(0, DISPLAY_LIMIT));
  }
  return { rows, error, append };
}

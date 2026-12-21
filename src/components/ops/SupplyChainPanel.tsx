"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Eye, EyeOff, Factory, Package, Plus, QrCode, Truck, Wheat, X } from "lucide-react";
import {
  DELIVERY_STATUS_LABELS,
  formatTimestamp,
  formatWeight,
  type DeliveryStatus,
  type HarvestBatch,
  type PartnerKind,
  type PartnerUnit,
  type Plot,
  type SaveFn,
} from "./types";

interface Props {
  seasonId: string;
  plot: Plot;
  partners: PartnerUnit[];
  canEdit: boolean;
  save: SaveFn;
  onOpenQr: (code: string) => void;
}

type StageKey = "milling" | "packaging" | "shipping";

function activePartners(partners: PartnerUnit[], kind: PartnerKind): PartnerUnit[] {
  return partners.filter((p) => p.kind === kind && Boolean(p.active));
}

function deliveryBadge(status?: DeliveryStatus | null): string {
  if (status === "delivered") return "ops-pill ops-pill-ok";
  if (status === "in_transit") return "ops-pill ops-pill-info";
  return "ops-pill ops-pill-warn";
}

function PartnerSelect({ label, placeholder, units, defaultValue }: {
  label: string;
  placeholder: string;
  units: PartnerUnit[];
  defaultValue: string;
}) {
  return (
    <label>
      {label}
      <select name="partner_unit_id" required defaultValue={defaultValue}>
        <option value="" disabled>{placeholder}</option>
        {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
      </select>
    </label>
  );
}

function BatchCard({
  batch,
  partners,
  canEdit,
  save,
  onOpenQr,
}: {
  batch: HarvestBatch;
  partners: PartnerUnit[];
  canEdit: boolean;
  save: SaveFn;
  onOpenQr: (code: string) => void;
}) {
  const [openStage, setOpenStage] = useState<StageKey | null>(null);
  const [milledG, setMilledG] = useState(String(batch.milled_weight_g ?? ""));
  const published = Boolean(batch.published);

  const millingUnits = activePartners(partners, "milling");
  const packagingUnits = activePartners(partners, "packaging");
  const shippingUnits = activePartners(partners, "shipping");
  const toggle = (stage: StageKey) => setOpenStage((prev) => (prev === stage ? null : stage));

  async function submitStage(e: FormEvent<HTMLFormElement>, stage: StageKey) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const partner_unit_id = String(fd.get("partner_unit_id") ?? "");
    const note = String(fd.get("note") ?? "").trim();
    const payload =
      stage === "milling"
        ? { stage, partner_unit_id, weight_g: Number(fd.get("weight_g")), note }
        : stage === "packaging"
          ? { stage, partner_unit_id, pack_count: Number(fd.get("pack_count")), pack_spec: String(fd.get("pack_spec") ?? "").trim(), note }
          : { stage, partner_unit_id, tracking_code: String(fd.get("tracking_code") ?? "").trim(), delivery_status: String(fd.get("delivery_status") ?? "pending"), note };
    const label = stage === "milling" ? "xay lúa" : stage === "packaging" ? "đóng gói" : "vận chuyển";
    const ok = await save(`batches/${batch.batch_id}/stage`, payload, `Đã cập nhật chặng ${label} cho mẻ ${batch.batch_id}.`);
    if (ok) setOpenStage(null);
  }

  const milledKg = Number(milledG) > 0 ? (Number(milledG) / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 2 }) : null;

  return (
    <article className="ops-batch-card">
      <div className="ops-row">
        <div className="ops-batch-head">
          <span className="ops-mono ops-batch-code">{batch.qr_code}</span>
          <span className={published ? "ops-pill ops-pill-ok" : "ops-pill ops-pill-warn"}>
            {published ? "QR đã công bố" : "QR chưa công bố"}
          </span>
        </div>
        <div className="ops-actions">
          {canEdit && (
            <button
              type="button"
              className="ops-btn-sm"
              onClick={() =>
                void save(
                  `batches/${batch.batch_id}/stage`,
                  { stage: "publish", published: !published },
                  published ? `Đã tạm ẩn QR ${batch.qr_code}.` : `Đã công bố QR truy xuất ${batch.qr_code}.`
                )
              }
            >
              {published ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
              {published ? "Tạm ẩn QR" : "Công bố QR truy xuất"}
            </button>
          )}
          <button type="button" className="ops-btn-sm ops-primary" onClick={() => onOpenQr(batch.qr_code)}>
            <QrCode size={15} aria-hidden="true" />
            Xem phiếu truy xuất QR
          </button>
        </div>
      </div>

      <ol className="ops-chain-steps">
        <li className="ops-chain-step ops-step-done">
          <div className="ops-step-head">
            <span className="ops-step-title"><Wheat size={15} aria-hidden="true" />1. Thu hoạch riêng ô</span>
            <span className="ops-pill ops-pill-ok"><CheckCircle2 size={13} aria-hidden="true" />Hoàn tất</span>
          </div>
          <p className="ops-num">Khối lượng: <strong>{formatWeight(batch.weight_g)}</strong> · Lúc {formatTimestamp(batch.harvested_at)}</p>
          {batch.harvest_note && <p className="ops-note">Ghi chú: {batch.harvest_note}</p>}
        </li>

        <li className={`ops-chain-step ${batch.milling_unit_id ? "ops-step-done" : ""}`}>
          <div className="ops-step-head">
            <span className="ops-step-title"><Factory size={15} aria-hidden="true" />2. Bàn giao đơn vị xay lúa</span>
            {canEdit && (
              <button type="button" className="ops-btn-xs" onClick={() => toggle("milling")}>
                {openStage === "milling" ? "Đóng" : batch.milling_unit_id ? "Cập nhật" : "Bàn giao xay"}
              </button>
            )}
          </div>
          {batch.milling_unit_id ? (
            <>
              <p>Đơn vị: <strong>{batch.milling_unit_name || batch.milling_unit_id}</strong></p>
              <p className="ops-num">Gạo thành phẩm: <strong>{formatWeight(batch.milled_weight_g)}</strong> · {formatTimestamp(batch.milling_handed_at)}</p>
              {batch.milling_note && <p className="ops-note">Ghi chú: {batch.milling_note}</p>}
            </>
          ) : (
            <p className="ops-muted">Chưa bàn giao cho đơn vị xay lúa.</p>
          )}
          {canEdit && openStage === "milling" && (
            <form className="ops-subform" onSubmit={(e) => void submitStage(e, "milling")}>
              <PartnerSelect label="Đơn vị xay lúa (doanh nghiệp bố trí)" placeholder="Chọn đơn vị xay lúa đang hoạt động" units={millingUnits} defaultValue={batch.milling_unit_id ?? ""} />
              <label>
                Khối lượng gạo sau xay (gram){milledKg ? ` · ≈ ${milledKg} kg` : ""}
                <input name="weight_g" type="number" min={1} step={1} required value={milledG} onChange={(e) => setMilledG(e.target.value)} placeholder="VD: 145000" />
              </label>
              <label>
                Ghi chú xay xát
                <input name="note" maxLength={200} defaultValue={batch.milling_note ?? ""} placeholder="VD: Tỷ lệ thu hồi 65%, độ ẩm 13,5%" />
              </label>
              <button type="submit" className="ops-primary ops-btn-sm" disabled={millingUnits.length === 0}>Lưu chặng xay lúa</button>
              {millingUnits.length === 0 && <p role="alert">Chưa có đơn vị xay lúa đang hoạt động.</p>}
            </form>
          )}
        </li>

        <li className={`ops-chain-step ${batch.packaging_unit_id ? "ops-step-done" : ""}`}>
          <div className="ops-step-head">
            <span className="ops-step-title"><Package size={15} aria-hidden="true" />3. Đóng gói &amp; Gắn tem QR</span>
            {canEdit && (
              <button type="button" className="ops-btn-xs" onClick={() => toggle("packaging")}>
                {openStage === "packaging" ? "Đóng" : batch.packaging_unit_id ? "Cập nhật" : "Bàn giao đóng gói"}
              </button>
            )}
          </div>
          {batch.packaging_unit_id ? (
            <>
              <p>Đơn vị: <strong>{batch.packaging_unit_name || batch.packaging_unit_id}</strong></p>
              <p className="ops-num">
                Số lượng: <strong>{batch.pack_count?.toLocaleString("vi-VN") ?? "—"} túi</strong>
                {batch.pack_spec ? ` · Quy cách: ${batch.pack_spec}` : ""} · {formatTimestamp(batch.packaged_at)}
              </p>
              {batch.packaging_note && <p className="ops-note">Ghi chú: {batch.packaging_note}</p>}
            </>
          ) : (
            <p className="ops-muted">Chưa bàn giao cho đơn vị đóng gói.</p>
          )}
          {canEdit && openStage === "packaging" && (
            <form className="ops-subform" onSubmit={(e) => void submitStage(e, "packaging")}>
              <PartnerSelect label="Đơn vị đóng gói" placeholder="Chọn đơn vị đóng gói đang hoạt động" units={packagingUnits} defaultValue={batch.packaging_unit_id ?? ""} />
              <div className="ops-form-grid">
                <label>
                  Số túi đóng gói
                  <input name="pack_count" type="number" min={1} step={1} required defaultValue={batch.pack_count ?? ""} placeholder="VD: 29" />
                </label>
                <label>
                  Quy cách túi
                  <input name="pack_spec" required maxLength={80} defaultValue={batch.pack_spec ?? "Túi hút chân không 5 kg"} placeholder="VD: Túi hút chân không 5 kg" />
                </label>
              </div>
              <label>
                Ghi chú đóng gói
                <input name="note" maxLength={200} defaultValue={batch.packaging_note ?? ""} placeholder="VD: Dán tem QR riêng từng túi" />
              </label>
              <button type="submit" className="ops-primary ops-btn-sm" disabled={packagingUnits.length === 0}>Lưu chặng đóng gói</button>
              {packagingUnits.length === 0 && <p role="alert">Chưa có đơn vị đóng gói đang hoạt động.</p>}
            </form>
          )}
        </li>

        <li className={`ops-chain-step ${batch.shipping_unit_id ? "ops-step-done" : ""}`}>
          <div className="ops-step-head">
            <span className="ops-step-title"><Truck size={15} aria-hidden="true" />4. Vận chuyển &amp; Giao nhận</span>
            {canEdit && (
              <button type="button" className="ops-btn-xs" onClick={() => toggle("shipping")}>
                {openStage === "shipping" ? "Đóng" : batch.shipping_unit_id ? "Cập nhật" : "Bàn giao vận chuyển"}
              </button>
            )}
          </div>
          {batch.shipping_unit_id ? (
            <>
              <div className="ops-row">
                <p>Đơn vị: <strong>{batch.shipping_unit_name || batch.shipping_unit_id}</strong></p>
                {batch.delivery_status && <span className={deliveryBadge(batch.delivery_status)}>{DELIVERY_STATUS_LABELS[batch.delivery_status]}</span>}
              </div>
              <p className="ops-num">Mã vận đơn: <span className="ops-mono">{batch.tracking_code || "Chưa có"}</span> · {formatTimestamp(batch.shipped_at)}</p>
              {batch.shipping_note && <p className="ops-note">Ghi chú: {batch.shipping_note}</p>}
            </>
          ) : (
            <p className="ops-muted">Chưa bàn giao cho đơn vị vận chuyển.</p>
          )}
          {canEdit && openStage === "shipping" && (
            <form className="ops-subform" onSubmit={(e) => void submitStage(e, "shipping")}>
              <PartnerSelect label="Đơn vị vận chuyển" placeholder="Chọn đơn vị vận chuyển đang hoạt động" units={shippingUnits} defaultValue={batch.shipping_unit_id ?? ""} />
              <div className="ops-form-grid">
                <label>
                  Mã vận đơn
                  <input name="tracking_code" required maxLength={80} defaultValue={batch.tracking_code ?? ""} placeholder="VD: VTP-HT-202805-001" />
                </label>
                <label>
                  Trạng thái giao hàng
                  <select name="delivery_status" defaultValue={batch.delivery_status ?? "in_transit"}>
                    <option value="pending">{DELIVERY_STATUS_LABELS.pending}</option>
                    <option value="in_transit">{DELIVERY_STATUS_LABELS.in_transit}</option>
                    <option value="delivered">{DELIVERY_STATUS_LABELS.delivered}</option>
                  </select>
                </label>
              </div>
              <label>
                Ghi chú vận chuyển
                <input name="note" maxLength={200} defaultValue={batch.shipping_note ?? ""} placeholder="VD: Giao xe tải kín về điểm nhận TP. Hà Tĩnh" />
              </label>
              <button type="submit" className="ops-primary ops-btn-sm" disabled={shippingUnits.length === 0}>Lưu chặng vận chuyển</button>
              {shippingUnits.length === 0 && <p role="alert">Chưa có đơn vị vận chuyển đang hoạt động.</p>}
            </form>
          )}
        </li>
      </ol>
    </article>
  );
}

export function SupplyChainPanel({ seasonId, plot, partners, canEdit, save, onOpenQr }: Props) {
  const [addingHarvest, setAddingHarvest] = useState(false);
  const [harvestWeightG, setHarvestWeightG] = useState("220000");
  const batches = plot.batches ?? [];

  async function submitHarvest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const ok = await save(
      `plots/${seasonId}/${plot.plot_id}/harvest`,
      { weight_g: Number(fd.get("weight_g")), harvest_note: String(fd.get("harvest_note") ?? "").trim() },
      `Đã ghi nhận thu hoạch và tạo mã QR cho ô ${plot.plot_id}.`
    );
    if (ok) setAddingHarvest(false);
  }

  const previewKg = Number(harvestWeightG) > 0 ? (Number(harvestWeightG) / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 2 }) : null;

  return (
    <section className="ops-card ops-stack" aria-label="Chuỗi thu hoạch và bàn giao sau thu hoạch">
      <div className="ops-row">
        <div>
          <h3 className="ops-card-title"><QrCode size={18} aria-hidden="true" />Thu hoạch &amp; Bàn giao sau thu hoạch (4 chặng)</h3>
          <p>Thu hoạch riêng ô → Xay lúa → Đóng gói → Vận chuyển &amp; Công bố QR</p>
        </div>
        {canEdit && (
          <button type="button" className="ops-btn-sm" aria-expanded={addingHarvest} onClick={() => setAddingHarvest((v) => !v)}>
            {addingHarvest ? <X size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
            {addingHarvest ? "Đóng" : "Ghi nhận thu hoạch ô"}
          </button>
        )}
      </div>

      {canEdit && addingHarvest && (
        <form className="ops-subform" onSubmit={submitHarvest}>
          <h4>Ghi nhận thu hoạch riêng ô {plot.plot_id} (tự động cấp mã QR)</h4>
          <div className="ops-form-grid">
            <label>
              Khối lượng lúa thu hoạch (gram){previewKg ? ` · ≈ ${previewKg} kg` : ""}
              <input name="weight_g" type="number" min={1} step={1} required value={harvestWeightG} onChange={(e) => setHarvestWeightG(e.target.value)} placeholder="VD: 220000" />
            </label>
            <label>
              Ghi chú thu hoạch tại bờ
              <input name="harvest_note" maxLength={220} placeholder="VD: Gặt riêng ô, cân tại bờ, độ ẩm hạt 19%" />
            </label>
          </div>
          <div className="ops-actions">
            <button type="submit" className="ops-primary ops-btn-sm"><Wheat size={15} aria-hidden="true" />Xác nhận thu hoạch &amp; Cấp mã QR</button>
            <button type="button" className="ops-btn-sm" onClick={() => setAddingHarvest(false)}>Hủy</button>
          </div>
        </form>
      )}

      {batches.length === 0 ? (
        <div className="ops-empty">
          <Wheat size={20} aria-hidden="true" />
          <span>Ô {plot.plot_id} chưa ghi nhận mẻ thu hoạch nào trong vụ này.</span>
        </div>
      ) : (
        <div className="ops-stack">
          {batches.map((batch) => (
            <BatchCard key={batch.batch_id} batch={batch} partners={partners} canEdit={canEdit} save={save} onOpenQr={onOpenQr} />
          ))}
        </div>
      )}
    </section>
  );
}

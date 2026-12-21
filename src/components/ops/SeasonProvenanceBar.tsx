"use client";

import { useState, type FormEvent } from "react";
import { Calendar, Check, FileCode2, MapPin, Pencil, Sprout, Store, Wheat, X } from "lucide-react";
import type { SaveFn, Season } from "./types";

interface Props {
  season: Season;
  canEdit: boolean;
  save: SaveFn;
}

function seasonModelLabel(model?: string): string {
  if (model === "main") return "Mô hình chính 5,0 ha";
  if (model === "pilot") return "Thí điểm 0,5 ha";
  return model ?? "";
}

export function SeasonProvenanceBar({ season, canEdit, save }: Props) {
  const [editing, setEditing] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      crop_type: String(fd.get("crop_type") ?? "").trim(),
      seed_variety: String(fd.get("seed_variety") ?? "").trim(),
      seed_origin: String(fd.get("seed_origin") ?? "").trim(),
      seed_lot_code: String(fd.get("seed_lot_code") ?? "").trim(),
      seed_supplier: String(fd.get("seed_supplier") ?? "").trim(),
      sowing_date: String(fd.get("sowing_date") ?? "").trim(),
    };
    const ok = await save(`seasons/${season.id}`, payload, `Đã cập nhật nguồn giống cho ${season.label}.`);
    if (ok) setEditing(false);
  }

  return (
    <section className="ops-panel ops-provenance" aria-label="Thông tin mùa vụ và nguồn giống">
      <div className="ops-row">
        <div className="ops-provenance-head">
          <span className="ops-pill ops-pill-ok">
            <Sprout size={14} aria-hidden="true" />
            {season.label}
          </span>
          {season.model && <span className="ops-pill ops-pill-muted">{seasonModelLabel(season.model)}</span>}
          <span className="ops-provenance-title">Hồ sơ mùa vụ &amp; Nguồn gốc giống lúa</span>
        </div>
        {canEdit && (
          <button
            type="button"
            className="ops-btn-sm"
            aria-expanded={editing}
            onClick={() => setEditing((v) => !v)}
          >
            {editing ? <X size={15} aria-hidden="true" /> : <Pencil size={15} aria-hidden="true" />}
            {editing ? "Đóng biểu mẫu" : "Cập nhật nguồn giống"}
          </button>
        )}
      </div>

      <dl className="ops-provenance-grid">
        <div className="ops-prov-item">
          <dt>
            <Wheat size={14} aria-hidden="true" />
            Vụ sản xuất
          </dt>
          <dd>{season.crop_type || "Chưa cập nhật"}</dd>
        </div>
        <div className="ops-prov-item">
          <dt>
            <Sprout size={14} aria-hidden="true" />
            Giống lúa
          </dt>
          <dd className="ops-strong">{season.seed_variety || "Chưa cập nhật"}</dd>
        </div>
        <div className="ops-prov-item ops-prov-wide">
          <dt>
            <MapPin size={14} aria-hidden="true" />
            Nguồn giống chi tiết
          </dt>
          <dd>{season.seed_origin || "Chưa cập nhật"}</dd>
        </div>
        <div className="ops-prov-item">
          <dt>
            <FileCode2 size={14} aria-hidden="true" />
            Mã lô giống
          </dt>
          <dd className="ops-mono">{season.seed_lot_code || "Chưa cập nhật"}</dd>
        </div>
        <div className="ops-prov-item ops-prov-wide">
          <dt>
            <Store size={14} aria-hidden="true" />
            Đơn vị cung ứng
          </dt>
          <dd>{season.seed_supplier || "Chưa cập nhật"}</dd>
        </div>
        <div className="ops-prov-item">
          <dt>
            <Calendar size={14} aria-hidden="true" />
            Ngày gieo sạ
          </dt>
          <dd className="ops-num">{season.sowing_date || "Chưa cập nhật"}</dd>
        </div>
      </dl>

      {canEdit && editing && (
        <form className="ops-subform ops-section" onSubmit={onSubmit}>
          <h3>Cập nhật thông tin vụ &amp; nguồn giống · {season.label}</h3>
          <div className="ops-form-grid">
            <label>
              Vụ sản xuất
              <input
                name="crop_type"
                required
                maxLength={60}
                defaultValue={season.crop_type ?? ""}
                placeholder="VD: Đông Xuân"
              />
            </label>
            <label>
              Giống lúa
              <input
                name="seed_variety"
                required
                maxLength={60}
                defaultValue={season.seed_variety ?? ""}
                placeholder="VD: ST25"
              />
            </label>
            <label>
              Mã lô giống
              <input
                name="seed_lot_code"
                required
                maxLength={80}
                defaultValue={season.seed_lot_code ?? ""}
                placeholder="VD: ST25-ST-2028X-01"
              />
            </label>
            <label>
              Ngày gieo sạ
              <input
                name="sowing_date"
                required
                maxLength={32}
                defaultValue={season.sowing_date ?? ""}
                placeholder="VD: 2028-01-15"
              />
            </label>
            <label className="ops-col-span-2">
              Nguồn giống chi tiết
              <input
                name="seed_origin"
                required
                maxLength={180}
                defaultValue={season.seed_origin ?? ""}
                placeholder="VD: Mỹ Xuyên, Sóc Trăng (lúa giống nguyên chủng)"
              />
            </label>
            <label className="ops-col-span-2">
              Đơn vị cung ứng giống
              <input
                name="seed_supplier"
                required
                maxLength={180}
                defaultValue={season.seed_supplier ?? ""}
                placeholder="VD: DNTN Hồ Quang Trí - Sóc Trăng"
              />
            </label>
          </div>
          <div className="ops-actions">
            <button type="submit" className="ops-primary">
              <Check size={16} aria-hidden="true" />
              Lưu hồ sơ nguồn giống
            </button>
            <button type="button" onClick={() => setEditing(false)}>
              Hủy
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

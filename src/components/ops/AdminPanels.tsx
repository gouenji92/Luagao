"use client";

import { useState, type FormEvent } from "react";
import {
  Building2,
  ChevronRight,
  Factory,
  Lock,
  MapPin,
  Package,
  Phone,
  Plus,
  ShieldCheck,
  Truck,
  Unlock,
  Users,
} from "lucide-react";
import {
  PARTNER_KIND_LABELS,
  roleBadgeLabel,
  roleFullLabel,
  type PartnerKind,
  type PartnerUnit,
  type SaveFn,
  type Session,
} from "./types";

const PARTNER_KINDS: readonly PartnerKind[] = ["milling", "packaging", "shipping"];

function partnerIcon(kind: PartnerKind) {
  if (kind === "milling") return <Factory size={17} aria-hidden="true" />;
  if (kind === "packaging") return <Package size={17} aria-hidden="true" />;
  return <Truck size={17} aria-hidden="true" />;
}

export function AccountsPanel({ session, save }: { session: Session; save: SaveFn }) {
  const [busy, setBusy] = useState(false);

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    try {
      const ok = await save("accounts", fields, "Đã tạo tài khoản vận hành mới.");
      if (ok) form.reset();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ops-admin-columns">
      <section className="ops-panel ops-stack" aria-label="Danh sách tài khoản vận hành">
        <div className="ops-row">
          <div>
            <h2 className="ops-card-title">
              <Users size={19} aria-hidden="true" />
              Danh sách tài khoản · {session.people.length}
            </h2>
            <p>Phân quyền cứng 2 cấp quản lý chính: Toàn quyền hệ thống và Quản lý ô đất được phân công</p>
          </div>
        </div>

        <div className="ops-stack">
          {session.people.map((p) => {
            const enabled = Boolean(p.enabled);
            const officer = p.role === "commune_officer";
            return (
              <div key={p.id} className="ops-line-card">
                <div className="ops-line-meta">
                  <div className="ops-row">
                    <strong>{p.name}</strong>
                    <span className={officer ? "ops-pill ops-pill-dark" : "ops-pill ops-pill-ok"}>
                      {officer ? <ShieldCheck size={13} aria-hidden="true" /> : <MapPin size={13} aria-hidden="true" />}
                      {roleBadgeLabel(p.role)}
                    </span>
                    {!enabled && <span className="ops-pill ops-pill-danger">Đã khóa</span>}
                  </div>
                  <p>
                    <span className="ops-mono">{p.login}</span> · {roleFullLabel(p.role)}
                  </p>
                </div>

                {p.id !== session.user.id && (
                  <button
                    type="button"
                    className={enabled ? "ops-btn-sm ops-btn-danger" : "ops-btn-sm"}
                    onClick={() =>
                      void save(
                        `accounts/${p.id}`,
                        { enabled: !enabled },
                        enabled ? "Đã khóa tài khoản và thu hồi phiên đăng nhập." : "Đã mở khóa tài khoản."
                      )
                    }
                  >
                    {enabled ? <Lock size={14} aria-hidden="true" /> : <Unlock size={14} aria-hidden="true" />}
                    {enabled ? "Khóa" : "Mở khóa"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <form className="ops-panel ops-stack" onSubmit={onCreate}>
        <h2 className="ops-card-title">
          <Plus size={19} aria-hidden="true" />
          Tạo tài khoản mới
        </h2>
        <p>Chọn rõ cấp quản lý để giới hạn phạm vi dữ liệu theo đúng quy trình vận hành.</p>

        <label>
          Họ và tên
          <input name="name" required minLength={2} maxLength={80} autoComplete="off" placeholder="VD: Nguyễn Văn An" />
        </label>

        <label>
          Cấp quản lý / Vai trò
          <select name="role" defaultValue="farmer">
            <option value="farmer">Quản lý ô đất (chỉ xem ô được phân công)</option>
            <option value="commune_officer">Quản lý toàn quyền (toàn bộ hệ thống)</option>
            <option value="coop_tech">Quản lý ô đất · Kỹ thuật viên HTX (chỉ xem ô được phân công)</option>
            <option value="customer">Khách hàng (chỉ xem ô mua suất)</option>
          </select>
        </label>

        <label>
          Tên đăng nhập
          <input
            name="login"
            required
            maxLength={48}
            pattern="[a-z0-9][a-z0-9._\-]{2,47}"
            title="3–48 ký tự thường, số, dấu chấm, gạch ngang hoặc gạch dưới"
            autoComplete="off"
            placeholder="VD: quanly_a01"
          />
        </label>

        <label>
          Mật khẩu (tối thiểu 12 ký tự)
          <input
            name="password"
            type="password"
            required
            minLength={12}
            maxLength={128}
            placeholder="Từ 12 ký tự trở lên"
            autoComplete="new-password"
          />
        </label>

        <button type="submit" className="ops-primary" disabled={busy}>
          Tạo tài khoản
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

export function PartnersPanel({ session, save }: { session: Session; save: SaveFn }) {
  const [busy, setBusy] = useState(false);

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setBusy(true);
    try {
      const ok = await save(
        "partners",
        {
          kind: String(fd.get("kind") ?? "milling"),
          name: String(fd.get("name") ?? "").trim(),
          contact: String(fd.get("contact") ?? "").trim(),
          address: String(fd.get("address") ?? "").trim(),
        },
        "Đã thêm đơn vị doanh nghiệp sau thu hoạch."
      );
      if (ok) form.reset();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ops-admin-columns">
      <div className="ops-stack">
        {PARTNER_KINDS.map((kind) => {
          const items: PartnerUnit[] = session.partners.filter((u) => u.kind === kind);
          return (
            <section key={kind} className="ops-panel ops-stack" aria-label={PARTNER_KIND_LABELS[kind]}>
              <div className="ops-row">
                <h2 className="ops-card-title">
                  {partnerIcon(kind)}
                  {PARTNER_KIND_LABELS[kind]} · {items.length}
                </h2>
                <span className="ops-pill ops-pill-muted">Doanh nghiệp bố trí</span>
              </div>

              {items.length === 0 ? (
                <div className="ops-empty">
                  <span>Chưa có đơn vị nào trong nhóm {PARTNER_KIND_LABELS[kind].toLowerCase()}.</span>
                </div>
              ) : (
                <div className="ops-stack">
                  {items.map((unit) => {
                    const active = Boolean(unit.active);
                    return (
                      <div key={unit.id} className="ops-line-card">
                        <div className="ops-line-meta">
                          <div className="ops-row">
                            <strong>{unit.name}</strong>
                            <span className={active ? "ops-pill ops-pill-ok" : "ops-pill ops-pill-danger"}>
                              {active ? "Đang hợp tác" : "Tạm ngưng"}
                            </span>
                          </div>
                          {unit.contact && (
                            <p className="ops-inline-icon">
                              <Phone size={13} aria-hidden="true" />
                              {unit.contact}
                            </p>
                          )}
                          {unit.address && (
                            <p className="ops-inline-icon">
                              <MapPin size={13} aria-hidden="true" />
                              {unit.address}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          className={active ? "ops-btn-sm ops-btn-danger" : "ops-btn-sm"}
                          onClick={() =>
                            void save(
                              `partners/${unit.id}`,
                              { active: !active },
                              active
                                ? `Đã tạm ngưng đơn vị "${unit.name}".`
                                : `Đã kích hoạt lại đơn vị "${unit.name}".`
                            )
                          }
                        >
                          {active ? "Tạm ngưng" : "Kích hoạt"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <form className="ops-panel ops-stack" onSubmit={onCreate}>
        <h2 className="ops-card-title">
          <Building2 size={19} aria-hidden="true" />
          Thêm đơn vị doanh nghiệp
        </h2>
        <p>Khai báo đơn vị xay lúa, đóng gói, vận chuyển phục vụ chuỗi bàn giao sau thu hoạch và phiếu truy xuất QR.</p>

        <label>
          Nhóm đơn vị
          <select name="kind" defaultValue="milling">
            <option value="milling">{PARTNER_KIND_LABELS.milling}</option>
            <option value="packaging">{PARTNER_KIND_LABELS.packaging}</option>
            <option value="shipping">{PARTNER_KIND_LABELS.shipping}</option>
          </select>
        </label>

        <label>
          Tên đơn vị / Nhà máy / Hãng vận chuyển
          <input
            name="name"
            required
            minLength={2}
            maxLength={140}
            placeholder="VD: Nhà máy Xay xát Lúa gạo Đồng Tiến"
          />
        </label>

        <label>
          Đầu mối liên hệ / Điện thoại
          <input name="contact" maxLength={120} placeholder="VD: Phòng Điều vận · 0239 3888 123" />
        </label>

        <label>
          Địa chỉ cơ sở
          <input name="address" maxLength={200} placeholder="VD: Xã Đồng Tiến, tỉnh Hà Tĩnh" />
        </label>

        <button type="submit" className="ops-primary" disabled={busy}>
          <Plus size={16} aria-hidden="true" />
          Lưu đơn vị doanh nghiệp
        </button>
      </form>
    </div>
  );
}

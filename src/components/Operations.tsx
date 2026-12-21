"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Building2,
  ChevronRight,
  LandPlot,
  Lock,
  LogOut,
  MapPin,
  QrCode,
  Radio,
  RotateCcw,
  Search,
  ShieldCheck,
  Sprout,
  Users,
  Video,
} from "lucide-react";
import { AccountsPanel, PartnersPanel } from "./ops/AdminPanels";
import { DEMO_ACCOUNTS, resetDemoOpsStore } from "./ops/demo-store";
import { PlotDetailPanel } from "./ops/PlotDetailPanel";
import { QrTraceModal } from "./ops/QrTraceModal";
import { SeasonProvenanceBar } from "./ops/SeasonProvenanceBar";
import {
  DEMO_QR_CODE,
  Failure,
  getOpsTransport,
  isOfficer,
  opsApi,
  roleBadgeLabel,
  setOpsTransport,
  type OpsTransport,
  type PartnerUnit,
  type Person,
  type Plot,
  type SaveFn,
  type Season,
  type Session,
  type User,
} from "./ops/types";
import "./operations.css";

type ActiveTab = "plots" | "accounts" | "partners";

function LoginForm({
  mode,
  onOpenQr,
  onAuthenticated,
}: {
  mode: OpsTransport;
  onOpenQr: (code: string) => void;
  onAuthenticated: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function loginWith(fields: { login: string; password: string }) {
    setBusy(true);
    setError("");
    try {
      await opsApi("login", fields);
      if (mode === "demo") {
        await onAuthenticated();
      } else {
        location.reload();
      }
    } catch (err) {
      setError(err instanceof Failure ? err.message : "Không kết nối được máy chủ vận hành.");
    } finally { setBusy(false); }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await loginWith({ login: String(fd.get("login") ?? ""), password: String(fd.get("password") ?? "") });
  }

  return (
    <div className="ops-auth-grid">
      <form className="ops-panel ops-stack" onSubmit={onSubmit}>
        <div>
          <h2>Đăng nhập hệ thống điều hành</h2>
          <p>Xác thực theo 2 cấp quản lý: Quản lý toàn quyền hoặc Quản lý ô đất.</p>
        </div>

        {mode === "demo" && (
          <div className="ops-demo-quick">
            <span className="ops-demo-label">Đăng nhập nhanh tài khoản mẫu</span>
            <div className="ops-demo-actions">
              <button
                type="button"
                className="ops-primary ops-btn-sm"
                disabled={busy}
                onClick={() => void loginWith(DEMO_ACCOUNTS.admin)}
              >
                <ShieldCheck size={15} aria-hidden="true" />
                Đăng nhập Quản lý toàn quyền
              </button>
              <button
                type="button"
                className="ops-btn-sm"
                disabled={busy}
                onClick={() => void loginWith(DEMO_ACCOUNTS.plotManager)}
              >
                <MapPin size={15} aria-hidden="true" />
                Đăng nhập Quản lý ô đất · Ô A01
              </button>
            </div>
          </div>
        )}
        <label>
          Tên đăng nhập
          <input
            name="login"
            required
            maxLength={48}
            pattern="[a-z0-9][a-z0-9._\-]{2,47}"
            title="3–48 ký tự thường, số, dấu chấm, gạch ngang hoặc gạch dưới"
            autoComplete="username"
          />
        </label>
        <label>
          Mật khẩu
          <input
            name="password"
            type="password"
            required
            minLength={12}
            maxLength={128}
            autoComplete="current-password"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="ops-primary" disabled={busy}>
          {busy ? "Đang xác thực…" : "Đăng nhập"}
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </form>

      <aside className="ops-panel ops-stack ops-public-qr-card">
        <span className="ops-pill ops-pill-ok">
          <QrCode size={14} aria-hidden="true" />
          Truy xuất công khai · Không cần đăng nhập
        </span>
        <h2>Tra cứu nguồn gốc lúa gạo ST25</h2>
        <p>
          Kiểm tra công khai vụ sản xuất, giống lúa, nguồn giống chi tiết, 9 chỉ số cảm biến LoRa và 4 chặng bàn giao
          (Thu hoạch → Xay lúa → Đóng gói → Vận chuyển) với 0 thông tin cá nhân.
        </p>
        <button type="button" className="ops-primary" onClick={() => onOpenQr(DEMO_QR_CODE)}>
          <QrCode size={16} aria-hidden="true" />
          Mở phiếu truy xuất mẫu ({DEMO_QR_CODE})
        </button>
      </aside>
    </div>
  );
}

function PlotsWorkspace({
  session,
  save,
  onOpenQr,
}: {
  session: Session;
  save: SaveFn;
  onOpenQr: (code: string) => void;
}) {
  const admin = isOfficer(session.user);
  const [zone, setZone] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");

  const currentSeason = session.seasons.find((s) => s.id === session.season) ?? session.seasons[0];
  const staff = new Map(session.people.map((p) => [p.id, p]));
  const zones = Array.from(new Set(session.plots.map((p) => p.zone)));

  const q = search.trim().toLowerCase();
  const visible = session.plots.filter((p) => {
    if (zone && p.zone !== zone) return false;
    if (q && !p.plot_id.toLowerCase().includes(q) && !p.zone.toLowerCase().includes(q)) return false;
    return true;
  });
  const current = visible.find((p) => p.plot_id === selected) ?? visible[0];

  return (
    <div className="ops-stack">
      {currentSeason && (
        <SeasonProvenanceBar
          key={`${currentSeason.id}:${currentSeason.seed_lot_code ?? ""}:${currentSeason.sowing_date ?? ""}`}
          season={currentSeason}
          canEdit={admin}
          save={save}
        />
      )}

      {!admin && (
        <div className="ops-scope-banner" role="note">
          <Lock size={16} aria-hidden="true" />
          <span>
            <strong>Phạm vi: Chỉ ô được phân công</strong> — Tài khoản của bạn chỉ xem được thông số môi trường, camera
            và tiến độ thu hoạch của các ô đất đã được bàn giao phụ trách.
          </span>
        </div>
      )}

      <div className="ops-master-detail">
        <section className="ops-panel ops-stack ops-master" aria-label="Danh sách ô ruộng theo mùa vụ">
          <div className="ops-row">
            <h2>Ô ruộng · {visible.length}</h2>
            <select aria-label="Lọc theo khu" value={zone} onChange={(e) => setZone(e.target.value)}>
              <option value="">Tất cả khu ({session.plots.length})</option>
              {zones.map((z) => (
                <option key={z} value={z}>
                  Khu {z}
                </option>
              ))}
            </select>
          </div>

          <div className="ops-search-box">
            <Search size={15} aria-hidden="true" />
            <input
              aria-label="Tìm theo mã ô ruộng"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã ô (VD: A01, CT1-1)…"
            />
          </div>

          {!current && (
            <div className="ops-empty">
              <span>Chưa có ô ruộng nào phù hợp bộ lọc hoặc được phân công trong vụ này.</span>
            </div>
          )}

          <div className="ops-plot-scroll">
            <div className="ops-plot-grid">
              {visible.map((p) => {
                const assigned = p.worker_id ? staff.get(p.worker_id) : undefined;
                const camCount = p.cameras?.length ?? 0;
                const batchList = p.batches ?? [];
                const hasPublishedQr = batchList.some((b) => Boolean(b.published));
                const readings = p.latest_telemetry?.readings;
                const active = current?.plot_id === p.plot_id;

                return (
                  <button
                    key={p.plot_id}
                    type="button"
                    className="ops-plot-card"
                    aria-pressed={active}
                    onClick={() => setSelected(p.plot_id)}
                  >
                    <div className="ops-plot-card-top">
                      <b>{p.plot_id}</b>
                      <span className="ops-num">{p.area_m2.toLocaleString("vi-VN")} m²</span>
                    </div>

                    <div className="ops-plot-indicators">
                      <span className="ops-chip">Khu {p.zone}</span>
                      {camCount > 0 && (
                        <span className="ops-chip ops-chip-info" title={`Có ${camCount} camera quan sát`}>
                          <Video size={12} aria-hidden="true" />{camCount}
                        </span>
                      )}
                      {batchList.length > 0 && (
                        <span
                          className={hasPublishedQr ? "ops-chip ops-chip-ok" : "ops-chip ops-chip-warn"}
                          title={hasPublishedQr ? "Đã công bố QR truy xuất" : "Đã thu hoạch, chưa công bố QR"}
                        >
                          <QrCode size={12} aria-hidden="true" />{hasPublishedQr ? "QR" : `${batchList.length} mẻ`}
                        </span>
                      )}
                      {!!p.devices?.length && (
                        <span className="ops-chip ops-chip-muted" title={p.devices.join(", ")}>
                          <Radio size={12} aria-hidden="true" />LoRa
                        </span>
                      )}
                    </div>

                    {readings ? (
                      <div className="ops-plot-snapshot ops-num">
                        <span>{readings.airTemp.toFixed(1)}°C</span>
                        <span>Ẩm đất {Math.round(readings.soil)}%</span>
                        <span>pH {readings.ph.toFixed(1)}</span>
                      </div>
                    ) : (
                      <div className="ops-plot-snapshot ops-muted">Chưa có số liệu cảm biến</div>
                    )}

                    {admin && (
                      <small className="ops-plot-worker">
                        {assigned
                          ? `${assigned.name}${!assigned.enabled ? " · Đã khóa" : ""}`
                          : "Chưa phân công"}
                      </small>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {current && (
          <PlotDetailPanel
            key={`${session.season}:${current.plot_id}:${current.worker_id ?? ""}`}
            plot={current}
            session={session}
            save={save}
            onOpenQr={onOpenQr}
          />
        )}
      </div>
    </div>
  );
}

async function loadSession(season?: string): Promise<Session> {
  const user = await opsApi<User>("me");
  const seasons = await opsApi<Season[]>("seasons");
  const id = season ?? seasons[0]?.id ?? "";
  const officer = isOfficer(user);
  const [plots, people, partners] = await Promise.all([
    id ? opsApi<Plot[]>("plots/" + id) : Promise.resolve([]),
    officer ? opsApi<Person[]>("accounts") : Promise.resolve([]),
    officer ? opsApi<PartnerUnit[]>("partners") : Promise.resolve([]),
  ]);
  return { user, plots, people, partners, seasons, season: id };
}

export function Operations({ mode = "server" }: { mode?: OpsTransport }) {
  if (getOpsTransport() !== mode) setOpsTransport(mode);

  const [session, setSession] = useState<Session>();
  const [ready, setReady] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<ActiveTab>("plots");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [qrOpen, setQrOpen] = useState(false);
  const [qrCode, setQrCode] = useState(DEMO_QR_CODE);

  function openQr(code = DEMO_QR_CODE) {
    setQrCode(code);
    setQrOpen(true);
  }

  function problem(err: unknown) {
    if (err instanceof Failure && err.status === 401) setSession(undefined);
    setError(err instanceof Failure ? err.message : "Không thể xác nhận kết quả. Hãy tải lại trang trước khi thử lại.");
  }

  useEffect(() => {
    setOpsTransport(mode);
    let active = true;
    async function start() {
      try {
        const status = await opsApi<{ ready: boolean; authenticated: boolean }>("status");
        if (!active) return;
        if (status.authenticated) {
          const loaded = await loadSession();
          if (active) setSession(loaded);
        }
        if (active) setReady(status.ready);
      } catch (err) {
        if (!active) return;
        if (err instanceof Failure && err.status === 401) setReady(true);
        else problem(err);
      }
    }
    void start();
    return () => {
      active = false;
      if (mode === "demo") setOpsTransport("server");
    };
  }, [mode]);

  async function run(task: () => Promise<Session | undefined>, message = ""): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      setSession(await task());
      setNotice(message);
      return true;
    } catch (err) {
      problem(err);
      return false;
    } finally { setBusy(false); }
  }

  const save: SaveFn = (path, data, message) =>
    run(async () => {
      await opsApi(path, data);
      return loadSession(session?.season);
    }, message);

  const admin = session ? isOfficer(session.user) : false;

  async function reloadAfterDemoLogin() {
    const loaded = await loadSession();
    setTab("plots");
    setNotice("");
    setError("");
    setSession(loaded);
  }

  return (
    <div className={mode === "demo" ? "ops ops-embedded" : "ops"}>
      <header className="ops-header">
        <div className="ops-header-brand">
          <div className="ops-eyebrow">
            <Sprout size={18} aria-hidden="true" />
            LUAGAO ST25 · XÃ ĐỒNG TIẾN, HÀ TĨNH
          </div>
          <h1>Điều hành mùa vụ &amp; Truy xuất nguồn gốc</h1>
          <p>
            {mode === "demo"
              ? "Mô hình mẫu trực tuyến · Lưu cục bộ trên trình duyệt (chạy npm run ops để dùng CSDL SQLite)"
              : "Quản lý ô đất 2 cấp · Cảm biến LoRa 9 chỉ số · Camera theo ô · Chuỗi thu hoạch & QR công khai"}
          </p>
        </div>

        <div className="ops-header-actions">
          <button
            type="button"
            className="ops-header-qr-btn"
            onClick={() => openQr(DEMO_QR_CODE)}
          >
            <QrCode size={16} aria-hidden="true" />
            Tra cứu QR
          </button>

          {session && (
            <div className="ops-user-box">
              <div className="ops-user-info">
                <strong>{session.user.name}</strong>
                <span className={admin ? "ops-role-badge ops-role-admin" : "ops-role-badge ops-role-plot"}>
                  {admin ? <ShieldCheck size={13} aria-hidden="true" /> : <MapPin size={13} aria-hidden="true" />}
                  {roleBadgeLabel(session.user.role)}
                </span>
              </div>
              <button
                type="button"
                className="ops-header-logout"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await opsApi("logout", {});
                    if (mode === "demo") {
                      setTab("plots");
                      return undefined;
                    }
                    location.reload();
                    return undefined;
                  })
                }
              >
                <LogOut size={16} aria-hidden="true" />
                Đăng xuất
              </button>
            </div>
          )}
        </div>
      </header>

      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}

      {ready === undefined && !error && <p role="status">Đang kết nối cơ sở dữ liệu vận hành…</p>}

      {ready === false && (
        <section className="ops-panel ops-stack">
          <h2>Thiết lập tài khoản Quản lý toàn quyền đầu tiên</h2>
          <p>
            Trong thư mục dự án <code>Luagao</code>, mở PowerShell và chạy <code>npm run ops:init</code>. Nhập thông
            tin quản trị viên trên máy rồi tải lại trang.
          </p>
          <div>
            <button type="button" className="ops-primary" onClick={() => location.reload()}>
              Đã tạo tài khoản · Tải lại trang
            </button>
          </div>
        </section>
      )}

      {ready && !session && <LoginForm mode={mode} onOpenQr={openQr} onAuthenticated={reloadAfterDemoLogin} />}

      {session && (
        <fieldset className="ops-fieldset" disabled={busy}>
          <nav className="ops-toolbar" aria-label="Điều hướng phân hệ điều hành">
            <div className="ops-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "plots"}
                aria-pressed={tab === "plots"}
                onClick={() => setTab("plots")}
              >
                <LandPlot size={17} aria-hidden="true" />
                Ô ruộng &amp; Mùa vụ
              </button>
              {admin && (
                <>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "accounts"}
                    aria-pressed={tab === "accounts"}
                    onClick={() => setTab("accounts")}
                  >
                    <Users size={17} aria-hidden="true" />
                    Tài khoản (2 cấp)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "partners"}
                    aria-pressed={tab === "partners"}
                    onClick={() => setTab("partners")}
                  >
                    <Building2 size={17} aria-hidden="true" />
                    Đơn vị doanh nghiệp
                  </button>
                </>
              )}
            </div>

            <div className="ops-actions">
              {mode === "demo" && admin && (
                <button
                  type="button"
                  className="ops-btn-sm"
                  onClick={() =>
                    void run(async () => {
                      resetDemoOpsStore(session.user.id);
                      return loadSession();
                    }, "Đã khôi phục toàn bộ dữ liệu mẫu ban đầu.")
                  }
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  Khôi phục dữ liệu mẫu
                </button>
              )}

              {tab === "plots" && (
                <div className="ops-season-picker">
                  <label htmlFor="ops-season-select">Mùa vụ:</label>
                  <select
                    id="ops-season-select"
                    aria-label="Mùa vụ"
                    value={session.season}
                    onChange={(e) => void run(() => loadSession(e.target.value))}
                  >
                    {session.seasons.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </nav>

          {tab === "accounts" && admin && <AccountsPanel session={session} save={save} />}
          {tab === "partners" && admin && <PartnersPanel session={session} save={save} />}
          {(tab === "plots" || !admin) && (
            <PlotsWorkspace key={session.season} session={session} save={save} onOpenQr={openQr} />
          )}
        </fieldset>
      )}

      <QrTraceModal open={qrOpen} initialCode={qrCode} onClose={() => setQrOpen(false)} />
    </div>
  );
}

"use client";

import Image from "next/image";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  PackageCheck,
  QrCode,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Video,
} from "lucide-react";
import { TRACE_TIMELINE } from "@/lib/st25-ui-data";

export function TraceClient() {
  const [view, setView] = useState<"qr" | "customer">("qr");
  const [showSupplementCase, setShowSupplementCase] = useState(false);
  const [careMode, setCareMode] = useState<"auto" | "organic_awd">("auto");

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header + View Switcher */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-100)] px-3 py-1 text-xs font-bold text-[var(--gold-800)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Phân hệ 4 · Mô hình &ldquo;Hạt gạo tôi trồng&rdquo; (≥ 32 khách/vụ)
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-3xl">
            Ứng dụng Khách hàng &amp; Truy xuất QR Túi gạo ST25
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Minh bạch trọn hành trình từng ô ruộng 300 m² — không lộ thông tin cá nhân trên trang QR công khai và trung thực tuyệt đối nguồn gốc gạo bù.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--color-border-strong)] bg-white p-1">
          <button
            type="button"
            onClick={() => setView("qr")}
            className={`touch-target cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold ${
              view === "qr"
                ? "bg-[var(--color-primary)] text-white"
                : "text-[var(--color-text-secondary)] hover:bg-[var(--rice-50)]"
            }`}
          >
            Quét QR công khai (Túi gạo)
          </button>
          <button
            type="button"
            onClick={() => setView("customer")}
            className={`touch-target cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold ${
              view === "customer"
                ? "bg-[var(--color-primary)] text-white"
                : "text-[var(--color-text-secondary)] hover:bg-[var(--rice-50)]"
            }`}
          >
            App Khách mua suất (Ô A-01)
          </button>
        </div>
      </div>

      {view === "qr" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Rice Bag & Verified Lot Summary */}
          <section className="surface-card overflow-hidden lg:col-span-5">
            <div className="relative h-56 w-full">
              <Image
                src="/images/st25-rice-harvest.jpg"
                alt="Gạo ST25 Đồng Tiến đóng túi truy xuất QR"
                fill
                className="object-cover"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#0C2D12]/90 via-[#0C2D12]/30 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
                <div>
                  <span className="mono-code rounded bg-[#F6C445] px-2 py-0.5 text-[11px] font-extrabold text-[#0F172A]">
                    LOT-27X-A01 · Ô A-01
                  </span>
                  <h2 className="mt-1.5 text-lg font-extrabold">Gạo ST25 Xã Đồng Tiến</h2>
                  <p className="text-xs text-white/85">Thu hoạch &amp; xay xát riêng mẻ · Không lộ PII khách hàng</p>
                </div>
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white text-[#0F172A] shadow">
                  <QrCode className="h-9 w-9" aria-hidden="true" />
                </span>
              </div>
            </div>

            <div className="space-y-4 p-5">
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[var(--surface-50)] p-3">
                  <dt className="text-[var(--color-text-muted)]">Vụ mùa &amp; Khu</dt>
                  <dd className="mt-1 font-extrabold text-[var(--color-text)]">Xuân 2027 · Khu A</dd>
                </div>
                <div className="rounded-xl bg-[var(--surface-50)] p-3">
                  <dt className="text-[var(--color-text-muted)]">Tỷ lệ xay xát</dt>
                  <dd className="num mt-1 font-extrabold text-[var(--color-primary)]">65,2% (Riêng mẻ)</dd>
                </div>
                <div className="rounded-xl bg-[var(--surface-50)] p-3">
                  <dt className="text-[var(--color-text-muted)]">Chất lượng hạt ST25</dt>
                  <dd className="num mt-1 font-bold text-[var(--color-text)]">Amylose 18,4% · Thơm tự nhiên</dd>
                </div>
                <div className="rounded-xl bg-[var(--surface-50)] p-3">
                  <dt className="text-[var(--color-text-muted)]">Bằng chứng thu hoạch</dt>
                  <dd className="mt-1 inline-flex items-center gap-1 font-bold text-[var(--water-800)]">
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Video tại bờ đã lưu</span>
                  </dd>
                </div>
              </dl>

              {/* Toggle to demonstrate mandatory honest rice-supplement disclosure */}
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--surface-50)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--color-text)]">
                    Kiểm chứng quy tắc trung thực gạo bù:
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSupplementCase((v) => !v)}
                    className="touch-target cursor-pointer rounded-lg border border-[var(--color-border-strong)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-primary)] hover:bg-[var(--rice-50)]"
                  >
                    {showSupplementCase ? "Về trường hợp đủ sản lượng" : "Xem ca ô hụt sản lượng"}
                  </button>
                </div>

                {showSupplementCase ? (
                  <div
                    role="status"
                    className="mt-3 flex items-start gap-2.5 rounded-xl border border-[var(--gold-500)] bg-[var(--gold-50)] p-3 text-xs text-[var(--gold-800)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-extrabold">Công khai phần gạo bù theo thỏa thuận</p>
                      <p className="mt-1 leading-relaxed">
                        Ô <strong className="mono-code">A-01</strong> thu hoạch thực tế <strong className="num">78 kg</strong> gạo (hụt <strong className="num">12 kg</strong> do mưa bão cuối vụ). Phần bù <strong className="num">12 kg</strong> được đóng túi riêng, ghi rõ nguồn gốc thật từ{" "}
                        <strong className="mono-code">Khu B — Thửa B-01 (cùng quy trình ST25 Đồng Tiến)</strong>, tuyệt đối không gộp giả vào mã ô A-01.
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--color-primary)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>100% gạo trong túi thuộc đúng ô A-01 (không cần bù gạo).</span>
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Right: Closed-loop Growth & Harvest Timeline */}
          <section className="surface-card p-5 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[var(--color-text)]">
                  Chuỗi truy xuất khép kín ô A-01 → Túi gạo QR
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Mọi mốc canh tác và phê duyệt AI đều đối chiếu được nhật ký gốc tại UBND xã Đồng Tiến.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--badge-ok-bg)] px-3 py-1 text-xs font-bold text-[var(--badge-ok-fg)]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Xác thực KHCN
              </span>
            </div>

            <ol className="space-y-4">
              {TRACE_TIMELINE.map((step, idx) => (
                <li key={step.date} className="flex gap-3.5">
                  <div className="flex flex-col items-center">
                    <span className="num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] text-xs font-extrabold text-white">
                      {idx + 1}
                    </span>
                    {idx < TRACE_TIMELINE.length - 1 && (
                      <span className="mt-1 w-0.5 flex-1 bg-[var(--rice-200)]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--surface-50)] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-[var(--color-text)]">{step.stage}</h3>
                      <span className="num text-xs font-bold text-[var(--color-primary)]">{step.date}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">{step.detail}</p>
                    <p className="mt-2 text-[11px] font-semibold text-[var(--color-text-muted)]">
                      Xác nhận bởi: {step.verifiedBy}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      ) : (
        /* Customer Portal View (Strict Ownership + Guardrailed Care Options + Deferred Revenue) */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="surface-card space-y-4 p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--rice-100)] text-[var(--color-primary)]">
                  <UserCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-[var(--color-text)]">
                    Ô ruộng của bạn: <span className="mono-code text-[var(--color-primary)]">A-01 (300 m²)</span>
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Phân quyền cứng phía server: tài khoản khách chỉ xem và tương tác đúng ô đã mua suất.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--water-100)] px-3 py-1 text-xs font-bold text-[var(--water-800)]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Cách ly dữ liệu ô
              </span>
            </div>

            <div>
              <h3 className="text-sm font-extrabold text-[var(--color-text)]">
                Chọn chế độ chăm sóc trong giới hạn quy trình đã duyệt
              </h3>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                Mọi lựa chọn đều nằm trong ngưỡng an toàn ST25 và phải qua Cán bộ xã phê duyệt trước khi HTX thực thi.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setCareMode("auto")}
                  className={`touch-field cursor-pointer rounded-xl border p-4 text-left ${
                    careMode === "auto"
                      ? "border-[var(--color-primary)] bg-[var(--rice-50)] ring-2 ring-[var(--color-primary)]"
                      : "border-[var(--color-border-strong)] bg-white hover:bg-[var(--surface-50)]"
                  }`}
                >
                  <p className="text-sm font-extrabold text-[var(--color-text)]">Chế độ tự động chuẩn ST25</p>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    Tưới AWD (-15 cm) + bón phân theo cảm biến, bảng so màu lá và khuyến nghị AI được Cán bộ xã duyệt.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setCareMode("organic_awd")}
                  className={`touch-field cursor-pointer rounded-xl border p-4 text-left ${
                    careMode === "organic_awd"
                      ? "border-[var(--color-primary)] bg-[var(--rice-50)] ring-2 ring-[var(--color-primary)]"
                      : "border-[var(--color-border-strong)] bg-white hover:bg-[var(--surface-50)]"
                  }`}
                >
                  <p className="text-sm font-extrabold text-[var(--color-text)]">Ưu tiên chế phẩm sinh học</p>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    Giữ chuẩn tưới AWD (-15 cm), ưu tiên hữu cơ/sinh học trong ngưỡng kỹ thuật cho phép của quy trình xã.
                  </p>
                </button>
              </div>
            </div>
          </section>

          <aside className="surface-card flex flex-col justify-between space-y-4 p-5 lg:col-span-5">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <PackageCheck className="h-5 w-5 text-[var(--gold-700)]" aria-hidden="true" />
                <h2 className="text-base font-extrabold text-[var(--color-text)]">
                  Minh bạch tài chính suất đặt trước
                </h2>
              </div>
              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface-50)] px-3.5 py-2.5">
                  <dt className="shrink-0 text-[var(--color-text-muted)]">Giá trị suất đặt mùa vụ</dt>
                  <dd className="num text-right text-sm font-extrabold text-[var(--color-text)]">5.000.000 VNĐ</dd>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--gold-50)] px-3.5 py-2.5">
                  <dt className="shrink-0 font-semibold text-[var(--gold-800)]">Trạng thái hạch toán</dt>
                  <dd className="text-right font-extrabold text-[var(--gold-800)]">Tiền thu trước (chưa ghi doanh thu)</dd>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface-50)] px-3.5 py-2.5">
                  <dt className="shrink-0 text-[var(--color-text-muted)]">Điều kiện ghi nhận doanh thu</dt>
                  <dd className="text-right font-bold text-[var(--color-primary)]">Chỉ khi giao đủ gạo tận nhà</dd>
                </div>
              </dl>
            </div>
            <p className="border-t border-[var(--color-border)] pt-3 text-xs leading-relaxed text-[var(--color-text-muted)]">
              Tuân thủ nguyên tắc tài chính đề tài KHCN: hạch toán chi phí–doanh thu nhất quán cùng phương pháp với khu đối chứng.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}

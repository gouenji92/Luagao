# GEMINI.md — Chuẩn Giao diện & Trải nghiệm Luagao (ST25 Đồng Tiến)

Bổ sung trực tiếp cho [AGENTS.md](file:///d:/Project-out/Luagao/AGENTS.md) (không lặp lại quy tắc vận hành/bảo mật để tiết kiệm token ngữ cảnh).

## 1. Hệ thống Thiết kế (Design System)
- **Bảng màu & Design Tokens:** Tập trung biến màu, spacing và typography tại một tệp token chung (`:root` hoặc cấu hình theme), không đặt mã màu lẻ rời rạc trong component.
  - *Định hướng nhận diện nông nghiệp ST25 (đề xuất mặc định cho đến khi chốt bộ nhận diện chính thức):* Tông **Xanh lúa trầm** (chính/trạng thái tốt), **Vàng lúa chín** (điểm nhấn/cảnh báo nhẹ), **Đỏ gạch rõ nét** (cảnh báo sâu bệnh/mực nước vượt ngưỡng `-15 cm`), trên nền sáng sạch có độ tương phản cao khi nhìn ngoài trời.
- **Typography & Số liệu:** Sans-serif hiện đại hỗ trợ dấu tiếng Việt rõ nét (`Be Vietnam Pro` / `Inter` / `system-ui`); mọi chỉ số cảm biến, mực nước AWD (`cm`), lượng đạm (`kg N/ha`), năng suất (`tấn/ha`), độ chính xác AI (`%`), tiền suất (`VNĐ`), `mã ô/thửa` và ngày vụ bắt buộc dùng `font-variant-numeric: tabular-nums`.
- **Biểu tượng & Thuật ngữ:** 100% Tiếng Việt chuyên nghiệp, dùng đúng thuật ngữ dự án (`ô ruộng`, `thửa`, `mực nước AWD`, `bảng so màu lá`, `đạm N nguyên chất`, `công thức CT1–CT4`, `suất "Hạt gạo tôi trồng"`), chỉ giữ ký hiệu chuẩn quốc tế (`ST25`, `QR`, `AWD`, `AI`, `ANOVA`, `OCOP`). Chỉ dùng SVG inline sắc nét hoặc bộ icon chuẩn (Lucide / Material Symbols) — **cấm emoji thô**.

## 2. Trải nghiệm theo 3 Ngữ cảnh Sử dụng & Khả năng tiếp cận
- **Độ tương phản & Chạm (ưu tiên dùng ngoài trời):** Đạt chuẩn **WCAG AA ≥ 4.5:1**; mọi nút/ô nhập/tab có vùng chạm tối thiểu **`44px`** (khuyến khích `48px` cho thao tác chính trên màn hình thu thập đồng ruộng); luôn có `:focus-visible` rõ nét và tôn trọng `prefers-reduced-motion`.
- **Responsive sạch (`375px–1440px`):** Tuyệt đối không tràn ngang (`overflow-x: clip`), có đủ 5 trạng thái giao diện (đang tải, trống, thành công, lỗi, thiếu quyền) cộng thêm **trạng thái đồng bộ mạng** cho luồng nhập liệu ngoài đồng.
- **3 bề mặt giao diện cốt lõi:**
  1. *Thu thập đồng ruộng (Mobile-first cho cán bộ/HTX/nông dân):* Tối giản số chạm — quét cọc QR → chụp ảnh/nhập chỉ số → gửi/lưu tạm khi 4G yếu; phông chữ rõ dưới nắng.
  2. *Dashboard điều hành cấp xã (Desktop/Tablet):* Bản đồ/lưới 5 ha tách rõ 4 khu (`Khu A 32 ô`, `Khu TN 12 ô CT1–CT4`, `Khu B 10 thửa`, `Khu C 1 thửa`); hàng đợi **duyệt khuyến nghị AI** hiển thị đủ chứng cứ (chỉ số cảm biến + ảnh + giới hạn quy trình) trước nút Duyệt / Điều chỉnh / Từ chối; bảng đối chứng KPI sạch, dễ xuất biểu mẫu.
  3. *Ứng dụng khách hàng & Trang quét QR `"Hạt gạo tôi trồng"`:* Trực quan, minh bạch dòng thời gian sinh trưởng ST25 kèm ảnh thực tế tại ô và video thu hoạch tại bờ; phần chọn chế độ chăm sóc phải hiển thị rõ **giới hạn quy trình đã duyệt** và công khai rõ **nguồn gốc phần gạo bù** nếu có hụt sản lượng.
- **Gọn mắt & Phân cấp rõ:** Mỗi thẻ/màn hình ưu tiên 1 hành động chính (`primary`), gom tác vụ phụ vào khối đóng/mở (`<details>` hoặc menu phụ).
- **Kích hoạt `ui-ux-pro-max`:** Dùng khi thiết kế trang/component mới hoặc đại tu bố cục; với sửa nhỏ giữ nguyên token & cấu trúc sẵn có của dự án.

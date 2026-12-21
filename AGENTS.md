# AGENTS.md — Luagao

Rule ưu tiên cao nhất cho `Luagao` — Hệ thống phần mềm, dữ liệu cảm biến, ảnh và AI cho nhiệm vụ KHCN cấp tỉnh: **"Ứng dụng cảm biến, dữ liệu ảnh và trí tuệ nhân tạo trong sản xuất lúa ST25 gắn với mô hình truy xuất, tiêu thụ 'Hạt gạo tôi trồng' tại xã Đồng Tiến, tỉnh Hà Tĩnh"**.
Mục tiêu: **tối ưu token & tài nguyên tính toán · đúng nghiệp vụ KHCN & nông học ST25 · giao diện đẹp dễ dùng ở cấp xã · làm đúng ý · không vượt giới hạn phạm vi**.

## 0. Bản đồ dự án, Nguồn liên kết & Cô lập tuyệt đối
- **Phạm vi cứng:** Chỉ thao tác trong `d:\Project-out\Luagao`. Cấm đọc/sửa/deploy sang bất kỳ dự án nào khác (`Joblink`, `Hethongtuoi`, `VocabApp`, `va1`, `aff`, ...) trừ khi người dùng yêu cầu rõ.
- **Nguồn đặc tả & Bảng theo dõi tiến độ (Source of Truth):**
  - Gemini Notebook: [Ứng dụng AI và Cảm Biến trong Sản Xuất Lúa ST25](https://notebook.google.com/notebook/4953d257-f144-4ccc-9029-fe32767bc3c0) — nguồn gốc `Dat_hang_KHCN_ST25_5ha_Dong_Tien_3SP_3vu.docx` (UBND xã Đồng Tiến, tỉnh Hà Tĩnh).
  - Google Sheet tiến độ: [Task-Luagao](https://docs.google.com/spreadsheets/d/1qtqCL3Bo-hPf-Eessh129IyDfOtDM1MkgUJmQGOBn-A/edit) (ID: `1qtqCL3Bo-hPf-Eessh129IyDfOtDM1MkgUJmQGOBn-A`, xuất bản sao Excel tại `docs/Task-Luagao.xlsx`).
- **Quy mô & 4 phân hệ mục tiêu (bàn giao trọn bộ phần mềm, mã nguồn, tài liệu & CSDL 3 vụ cho UBND xã Đồng Tiến):**
  - *Thí điểm tiền dự án (Vụ Xuân 2027):* `5.000 m²` (`16 ô × 300 m²`: 8 ô bán suất + 8 ô đối chứng; 02 bộ cảm biến luân phiên).
  - *Mô hình chính (10/2027–07/2029, 3 vụ Xuân 2028 / Hè Thu 2028 / Xuân 2029, 5,0 ha):* **Khu A** (`1,0 ha` — `32 ô × 300 m²`, bờ & cống riêng cho `"Hạt gạo tôi trồng"`), **Khu Thí nghiệm** (`0,5 ha` — `12 ô × 400 m²`, 4 công thức `CT1..CT4` × 3 lần nhắc RCBD), **Khu B** (`2,9 ha` — `10 thửa` sản xuất theo quy trình), **Khu C** (`0,5 ha` — `01 thửa` đối chứng tập quán), kênh mương/bờ (`0,1 ha`).
  - *4 phân hệ:* (1) **Thu thập dữ liệu đồng ruộng** trên điện thoại (2 trạm thời tiết, 12 cảm biến mực nước tự động, 10 cảm biến đất cầm tay luân phiên, ống AWD, giờ bơm + lưu lượng, ảnh tại cọc QR, ảnh UAV `8 lần/vụ`, 04 camera — tổng hợp tự động theo `mã ô/thửa`); (2) **AI hỗ trợ quyết định** hằng ngày (giai đoạn sinh trưởng ST25, cảnh báo sâu bệnh, gợi ý tưới/bón, mục tiêu `≥ 80%`); (3) **Dashboard điều hành** cho cán bộ xã & HTX; (4) **Ứng dụng khách hàng & Truy xuất QR `"Hạt gạo tôi trồng"`** (`≥ 32 khách/vụ`, `100%` túi gạo có QR theo ô/mẻ).
- **Runtime & Stack (đã chốt):** `Next.js (App Router) + TypeScript` · `Three.js` (`three` WebGL 3D bản đồ đồng ruộng 5,0 ha) · `PostgreSQL` (production / Docker bàn giao cấp xã) & `SQLite` (local dev/test) · `PWA Offline-first` (IndexedDB + đồng bộ mạng 4G yếu ngoài đồng) · `Gemini API` (phân tích ảnh ST25 & sinh khuyến nghị AI có cán bộ duyệt); đóng gói chi phí thấp, không vendor lock-in.
- **Cấu trúc cốt lõi:**
  - `src/app/`: Next.js 15 App Router (`tokens.css` 3 tầng ST25 + Agri-SCADA + Liquid Glass, `globals.css`, `layout.tsx`, `page.tsx` Trung tâm Monitor 3D 5,0 ha, `quan-ly/page.tsx` Demo Quản lý 2 cấp trên Hosting, `dashboard/page.tsx`, `field/page.tsx`, `trace/page.tsx`).
  - `src/components/`: `SiteShell.tsx` (thanh tiêu đề Liquid Glass 6 tab: Monitor, Quản lý 2 cấp, Điều hành, Đồng ruộng, Truy xuất QR, Gian hàng), `MonitorWorkspace.tsx` (buồng lái Monitor 3 cột kèm phân quyền, phân công trực ô & HUD kính mờ 9 thông số LoRa trong khung 3D), `LoraGatewayDock.tsx` (giám sát 1 Master – 4 Slave LoRa, nạp `WEB_DATA`, kết nối Web Serial USB 9600 bps, nhật ký nhận cục bộ qua `src/lib/use-lora-log.ts`), `DutyAssignmentModal.tsx`, `Field3DScene.tsx` (bản đồ WebGL 3D 55 ô/thửa + lọc theo người trực + thiết bị AIoT + mương tưới), `DashboardClient.tsx`, `FieldCollectorClient.tsx`, `TraceClient.tsx`.
  - `src/lib/`: `st25-ui-data.ts` (kịch bản mẫu UI GĐ1 đầy đủ 55 ô/thửa, 9 cụm thiết bị AIoT & quy trình 8 bước), `duty-rbac.ts` (RBAC 3 vai trò vận hành & phân công trực ô; sẽ nối DB/RBAC server ở STT 2–3), `lora-protocol.ts` (parser/validator chuẩn giao thức `Master_doc_du_lieu_4_Slave.ino` & `Slave_NODE.ino`, 9 trường cảm biến).
  - `tests/`: `duty-rbac.test.mjs`, `lora-protocol.test.mjs`, `shop.test.mjs`, `ops.test.mjs`, `demo-ops-store.test.mjs` (kiểm thử tự động bằng `npm test`).
  - `public/`: `manifest.json`, `icons/icon.svg`, `images/{hero-dong-tien-st25.jpg,st25-rice-harvest.jpg}`.
  - `db/001-*.sql`, `db/002-demo-ops.sql`, `db/002-postgres.sql`, `server/`, `src/components/Operations.tsx`, `src/components/operations.css`, `src/components/ops/*` (gồm `demo-store.ts` cho `/quan-ly` trên Hosting) — STT 2–3 & Demo Ops: migration SQLite/PostgreSQL, máy chủ vận hành cục bộ `npm run ops` (SQLite `127.0.0.1:3210`), RBAC 2 cấp, nguồn giống, telemetry LoRa 9 thông số, camera tùy chọn theo ô, đối tác doanh nghiệp, chuỗi 4 công đoạn sau thu hoạch & truy xuất QR công khai 0-PII.
  - `src/app/gian-hang/`, `src/components/Shop.tsx`, `ShopForms.tsx`, `src/lib/shop.ts`, `use-shop.ts` — gian hàng COD, tài khoản email, Firestore `shopSellers`, `shopProducts`, `shopOrders`.
  - `firestore.rules`, `firestore.indexes.json`, `src/components/LoraServerLog.tsx`: nhật ký nhận LoRa qua Wi-Fi trên Firestore Spark, bảng GW01 công khai.
  - `firmware/`: `Nap-GW01.ps1` (nạp Master Windows), `GW01-ESP32-4MB.bin` (ảnh gộp), `esp32_master_lora/esp32_master_lora.ino`, `esp32_slave_node/esp32_slave_node.ino` (mã khung ESP32 `Serial2` khớp chuẩn `WEB_DATA` & `lora-protocol.ts`).
  - `docs/`: `TECHNICAL.md` (tài liệu kỹ thuật sống), `ESP32_FIRMWARE_HANDOFF.md` (đặc tả bàn giao kỹ thuật ESP32), `VALI_DEMO_HARDWARE_DESIGN.md` & `vali-demo-layout.svg` (thiết kế phần cứng & bản vẽ 2D Vali Demo AIoT 50×40×15 cm), `Task-Luagao.xlsx` (bản sao Excel).
  - `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `package.json`, `next.config.ts`, `firebase.json`, `.firebaserc` (Hosting live: `https://luast25-vlu.web.app`), `.env.example`, `start-server.bat`.
- **Cấm đọc / quét / index:** `.agents/`, `node_modules/`, `.venv/`, `venv/`, `graphify-out/cache/`, `dist/`, `build/`, `*.zip`, `*.db`, `*.sqlite`, `*.sqlite3`, `.env`.

## 1. Quy tắc Nghiệp vụ & Toàn vẹn Khoa học ST25 (Bất khả xâm phạm)
1. **Con người quyết định (Human-in-the-Loop cứng):**
   - AI **chỉ được khuyến nghị trong giới hạn kỹ thuật**, tuyệt đối **không tự thực thi** lệnh tưới/bón và không thay thế quyết định của cán bộ xã.
   - Mọi khuyến nghị AI phải qua trạng thái duyệt của cán bộ (`pending → approved / rejected / adjusted`) và ghi **nhật ký kiểm toán bất biến**: đầu vào cảm biến/ảnh + khuyến nghị AI + quyết định duyệt + người duyệt + kết quả thực hiện.
2. **Phân quyền cứng theo vai trò (RBAC) & Cô lập dữ liệu:**
   - `Cán bộ xã (UBND)`: cấu hình quy trình/ngưỡng, duyệt khuyến nghị AI, quản trị thí nghiệm `CT1..CT4`, xem toàn bộ dữ liệu & báo cáo.
   - `HTX / Kỹ thuật viên / Nông dân`: nhập liệu hiện trường theo `mã ô/thửa`, ghi nhật ký canh tác/bơm tưới/thu hoạch, thực thi lệnh đã duyệt.
   - `Khách hàng ("Hạt gạo tôi trồng")`: **chỉ xem được đúng ô ruộng mình đã mua suất** (kiểm sở hữu tại server, không tin `plot_id` từ client) và chỉ chọn phương án chăm sóc nằm trong giới hạn quy trình đã duyệt (hoặc chế độ tự động).
   - `Truy xuất QR công khai`: chỉ trả thông tin truy xuất công khai của đúng ô/mẻ đóng gói, không lộ PII của khách hàng/nông dân.
3. **Toàn vẹn dữ liệu thí nghiệm & KPI KHCN:**
   - Mọi bản ghi đo đạc (thời tiết, mực nước AWD, đất, bơm tưới, lượng `N nguyên chất`, bảng so màu lá, sâu bệnh, ảnh QR/UAV, năng suất, chất lượng hạt `amylose / protein / độ thơm`) bắt buộc gắn `season_id` + `zone (A|TN|B|C)` + `plot_id` + `measured_at` + `source/device`.
   - Bảo toàn ranh giới 4 công thức thí nghiệm (`CT1`: ngập liên tục + bón tập quán; `CT2`: AWD tưới lại tại **`-15 cm`** + bón theo quy trình; `CT3`: AWD + bón theo cảm biến/bảng so màu lá/AI duyệt; `CT4`: ngập liên tục + bón theo cảm biến/bảng so màu lá/AI duyệt) để xuất dữ liệu sạch cho kiểm định **ANOVA (α = 5%)** và đối chứng KPI (`≥ 5,0 tấn/ha`, giảm nước `≥ 20%`, giảm đạm N `≥ 15%`, tăng lợi nhuận `≥ 30%`, AI `≥ 80%`).
   - Không ghi đè làm mất dữ liệu đo gốc; mọi hiệu chỉnh phải lưu bản ghi điều chỉnh kèm lý do và người thực hiện để phục vụ nghiệm thu KHCN.
4. **Minh bạch truy xuất & Tài chính `"Hạt gạo tôi trồng"`:**
   - Chuỗi truy xuất khép kín theo ô/mẻ: `Ô ruộng (cọc QR)` → `Nhật ký & ảnh sinh trưởng` → `Thu hoạch riêng ô (video tại bờ, cân, bao gắn mã ô)` → `Sấy & xay xát riêng mẻ` → `Túi gạo in mã ô + QR`.
   - **Trung thực nguồn gốc:** Nếu sản lượng ô hụt và phải bù gạo theo thỏa thuận, hệ thống **bắt buộc hiển thị rõ nguồn gốc thật của phần gạo bù**, cấm gộp giả vào mã truy xuất của ô ruộng khách.
   - **Hạch toán tiền thu trước:** Tiền đặt suất trước mùa vụ chỉ được ghi nhận doanh thu khi hoàn tất giao gạo; chi phí–doanh thu mô hình và đối chứng phải hạch toán nhất quán cùng phương pháp.
5. **Vận hành thực tế ngoài đồng (Mobile & Mạng yếu):**
   - Luồng nhập liệu đồng ruộng/chụp ảnh tại cọc QR phải chịu được mạng 4G yếu hoặc mất kết nối tạm thời (xác thực/lưu tạm an toàn, không mất dữ liệu vừa nhập), không yêu cầu phần cứng đắt đỏ ngoài năng lực vận hành cấp xã.

## 2. Cách dùng Skill, Tối ưu tài nguyên & Quy trình làm việc
1. **Cách kích hoạt & nguyên tắc chung (tương đồng các dự án khác):**
   - Áp dụng xuyên suốt bộ 3: **`ponytail`** (thay đổi nhỏ nhất, dùng lại code có sẵn, không thêm dependency thừa) + **`CodeGraph → graphify`** (tra cứu có mục tiêu) + **`superpowers`** (chọn đúng workflow theo cỡ việc).
   - Với **mỗi yêu cầu có hành động**: mở đầu bằng khối ngắn `🔎 Phân tích / 🧩 Skill / ✍️ Prompt / ❓ Thiếu` rồi nạp skill thật (gọi `Skill` tool hoặc đọc `SKILL.md` tương ứng) và thực hiện đến cùng. Chỉ dừng chờ khi thao tác không hoàn tác được/chạm production hoặc yêu cầu mơ hồ (≥ 2 hướng làm khác nhau).
   - **Tiết kiệm nạp skill:** Mỗi skill chỉ nạp **1 lần/phiên**; câu hỏi thuần hoặc sửa nhỏ rõ ràng (`≤ 5` dòng) không nạp skill. Không tuyên bố đã chạy skill khi mới đề xuất; skill không tự cấp quyền commit/push, xóa dữ liệu, chạm production hay bỏ qua bước cán bộ xã duyệt AI.
2. **Chọn đúng Skill theo loại việc:**
   - *Sửa nhỏ, rõ ý:* Làm trực tiếp theo `ponytail`, sửa tối thiểu bằng `Edit`/`Write`.
   - *Tính năng mới nhiều bước / thay đổi nghiệp vụ:* `brainstorming` (chốt phạm vi, hỏi tối đa 1–2 câu trọng tâm kèm đề xuất mặc định) → `writing-plans` → `executing-plans` (hoặc `subagent-driven-development` / `dispatching-parallel-agents` khi có nhiều phần độc lập được phép giao agent).
   - *Bug / test đỏ / dữ liệu cảm biến–AI–truy xuất sai:* `systematic-debugging` (tái hiện + nêu nguyên nhân gốc 1 câu) → `test-driven-development` (test RED → sửa tại gốc theo `ponytail` → GREEN).
   - *Giao diện (UI/UX mới hoặc sửa bố cục):* `ui-ux-pro-max` + `GEMINI.md`; kiểm UI thật bằng `playwright-cli` / `browser` (snapshot/find trước, screenshot chỉ khi cần bằng chứng) chỉ khi sửa giao diện hoặc lỗi trình duyệt.
   - *API / Webhook / AI tích hợp:* `api-engineer` (nhóm Postman khi thiết kế/test/mock/doc API); `gemini-api-dev` khi viết code gọi Gemini API (phân tích ảnh ST25, gợi ý AI).
   - *Review / Audit / Nối phiên / Git:* `ponytail-review` · `requesting-code-review` · `receiving-code-review` · `ponytail-audit` (chỉ khi audit toàn repo) · `ponytail-debt`; nối session cũ tra `mem-search` trước khi đọc code; nhánh Git cô lập dùng `using-git-worktrees` / `finishing-a-development-branch` (chỉ khi được yêu cầu).
   - *Trước khi báo "Xong":* Bắt buộc chạy `verification-before-completion` (chứng cứ thực tế trước khẳng định).
3. **Tiết kiệm token & lượt gọi công cụ:**
   - Tra cứu theo thứ tự: mục 0 → `.codegraph/` (`codegraph_explore`) → `graphify-out/` (`graphify query`) → đọc đúng đoạn file cần thiết (`≤ 300` dòng/lần). Cấm quét toàn repo (`ls -R`, `find .`).
   - Gộp các thao tác đọc/kiểm tra độc lập chạy song song; **không đọc lại file hoặc chạy lại lệnh** đã có kết quả hợp lệ trong context; không mở subagent/workflow nặng cho tác vụ đơn giản.
4. **Bắt buộc cập nhật đầy đủ tài liệu kỹ thuật & báo cáo tiến độ khi xong việc (Cổng hoàn thành):** Sau mỗi lượt có thay đổi mã nguồn, CSDL, API, tính năng, cấu hình hoặc deploy, cập nhật đồng bộ `docs/TECHNICAL.md` (khi đã có), mục 0 của `AGENTS.md`/`CLAUDE.md` (nếu thêm/xóa/đổi cấu trúc chính) và **cập nhật tiến độ liên tục vào Google Sheet `Task-Luagao`** (`1qtqCL3Bo-hPf-Eessh129IyDfOtDM1MkgUJmQGOBn-A` qua `gsheets` CLI): **chỉ ghi công việc liên quan trực tiếp tới task dự án** (không ghi thiết lập Antigravity/rule/cài công cụ); trên tab `Lịch theo ngày` (`K`: Trạng thái, `L`: Ghi chú/Phát sinh, `M`: Minh chứng hoàn thành, `N`: **Link tài liệu** tách riêng), **luôn cập nhật từng hạng mục vào đúng dòng ngày theo lịch của hạng mục đó** (ghi `[Hoàn thành sớm <ngày>]` nếu làm trước hạn; chỉ gom việc phát sinh ngoài lịch vào đúng dòng ngày phát sinh đó), đồng bộ vào tab `Kế hoạch chi tiết` (`K:M` tiến độ/ghi chú, `N`: Minh chứng, `O`: **Link tài liệu** tách riêng) và ghi chi tiết kiểm toán/vá lỗi vào tab `Quá trình làm việc` (`G`: Minh chứng, `H`: **Link tài liệu** tách riêng), không phá công thức; xuất lại bản sao Excel `docs/Task-Luagao.xlsx` sau mỗi mốc hoàn thành giai đoạn hoặc khi người dùng yêu cầu. Không tự tạo thêm file tài liệu khác trừ khi được yêu cầu.

## 3. Giới hạn phạm vi, An toàn & Deploy (Bất khả xâm phạm)
- **Không vượt giới hạn phạm vi:** Chỉ làm đúng yêu cầu; cấm tự ý refactor, đổi tên ngoài phạm vi, thêm tính năng "tiện thể" hoặc thêm thư viện ngoài. Không dùng mock/dữ liệu giả trong code production (mock chỉ trong `tests/`).
- **Bắt buộc dừng hỏi trước khi thực hiện:** Mọi thao tác không hoàn tác được hoặc chạm production (xóa dữ liệu, SQL ghi DB production, deploy production, `git commit`/`push`), hoặc yêu cầu có ≥ 2 cách hiểu dẫn tới code khác nhau.
- **Cấm tuyệt đối:** Không upload/ghi đè tệp nhạy cảm môi trường (`.env`, `.htaccess`, cấu hình server); không commit `.env`/DB/zip; không in secret/API key/token/mật khẩu ra log hay output.
- **Cổng trước khi deploy:** Bắt buộc chạy build, lint/typecheck, test liên quan và kiểm tra chạy thử (`--dry-run` nếu có) trước khi triển khai thực tế.
- **Git & Windows:** Chỉ commit/push khi được yêu cầu; Conventional Commits `<type>(<vùng>): <mô tả>`; commit nhỏ 1 mục đích. Trên Windows PowerShell 5.1 không dùng `&&`.

## 4. Chuẩn Code, Bảo mật & Thiết kế
- **Bảo mật & Toàn vẹn:** Validate mọi đầu vào ở biên (`400`), kiểm đăng nhập + phân quyền cứng (`401`/`403`), không tin ID phạm vi từ client; SQL/shell 100% tham số hóa (tên cột/bảng động phải whitelist); mật khẩu hash chuẩn (`bcrypt`/`argon2`/`password_hash`), token dùng CSPRNG; frontend escape HTML trước khi render, cấm `eval`.
- **Không nuốt lỗi im lặng:** Lỗi xác thực/phân quyền/DB/mạng/cảm biến phải log nội bộ và trả thông báo tiếng Việt rõ ràng (không lộ SQL/stack/đường dẫn máy chủ). Ghi nhiều bảng dùng transaction + rollback; gọi mạng/DB có timeout; danh sách có `LIMIT`/phân trang.
- **Vệ sinh code & Kiểm thử:** Hàm mới `≤ ~50` dòng, lồng `≤ 4` cấp (return sớm), file mới `≤ ~600` dòng; cấm debug log/code chết/TODO vô chủ. Logic rủi ro mới (phê duyệt AI, ngưỡng AWD/phân bón, truy xuất QR, tính tiền/doanh thu, phân quyền, ghi DB) phải có ≥ 1 test tự động có ý nghĩa; chỉ chạy test liên quan.
- **Mức review:** **CRITICAL** (lỗ hổng, sai/mất dữ liệu thí nghiệm, bỏ qua bước cán bộ duyệt AI, sai nguồn gốc truy xuất) → chặn · **HIGH** (bug, thiếu xử lý lỗi) → sửa trước khi giao · **MEDIUM** → ghi chú · **LOW** → bỏ qua.
- **Giao diện đẹp & nhất quán:** Tuân thủ hệ thống thiết kế tại `GEMINI.md` (100% Tiếng Việt, chỉ dùng SVG, `tabular-nums`, WCAG AA ≥ 4.5:1, vùng chạm ≥ `44px`, responsive `375px–1440px`, tái sử dụng design tokens).

## 5. Cách trả lời
- Tiếng Việt súc tích: **kết quả → tệp đã sửa (kèm link) → kiểm chứng đã chạy → điều chưa kiểm chứng / rủi ro**.
- Không kể lại quá trình làm việc dài dòng, không dán lại toàn bộ code vừa sửa.
- Chỉ báo **"Xong"** khi test/lint liên quan đã pass, không còn lỗi CRITICAL/HIGH, đã cập nhật tài liệu cần thiết và đã nêu rõ mọi phần chưa kiểm chứng.

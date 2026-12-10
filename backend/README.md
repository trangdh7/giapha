# Backend — Ứng dụng Gia Phả

Node.js + Express + TypeScript + SQL Server (Express Edition).
Toàn bộ thao tác dữ liệu đi qua **stored procedures** trong script `GiaPha_Database.sql`
(bảng Users, Members, Marriages, Photos, FeatureFlags, AuditLogs).

## Cấu hình `.env`

| Biến | Ý nghĩa |
|---|---|
| `PORT` | Cổng API (mặc định 3000) |
| `DB_SERVER` | Server SQL (mặc định `localhost`) |
| `DB_NAME` | Database (mặc định `GiaPha`) |
| `DB_USER` / `DB_PASSWORD` | SQL account cho backend (`gia_app`), bắt buộc — driver không hỗ trợ Windows auth |
| `DB_PORT` | Nối thẳng host:port, bỏ qua SQL Browser (`1433` cho SQLEXPRESS) |
| `DB_INSTANCE` | Chỉ dùng khi không có `DB_PORT` |

## Thiết lập máy (đã làm sẵn trên máy này)

1. Bật TCP/IP cho SQLEXPRESS, cổng tĩnh 1433 (`scripts/enable-tcp.ps1`, chạy elevated).
2. Bật mixed-mode authentication (`scripts/enable-sqlauth.ps1`, chạy elevated).
3. Tạo login `gia_app` + user `db_owner` trong DB `GiaPha` (bằng `sqlcmd -E`).
4. Chạy script SQL `GiaPha_Database.sql` trong SSMS để tạo bảng + dữ liệu mẫu.

## Chạy

```bash
npm install
npm run db:check    # kiểm tra kết nối + đếm bảng/thành viên
npm run dev         # API tại http://localhost:3000/api
```

## API

| Method | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/api/health` | Kiểm tra server |
| POST | `/api/auth/login` | `{username, password}` → user (bcrypt) |
| POST | `/api/auth/change-password` | `{userId, newPassword}` |
| GET | `/api/members` | Tìm kiếm/lọc/phân trang (`keyword, gender, generation, isAlive, page, pageSize`) |
| GET | `/api/members/pending` | Danh sách chờ admin duyệt |
| GET | `/api/members/tree` | `{members, marriages}` dựng cây |
| GET | `/api/members/:id` | `{profile, spouses, children, photos}` |
| GET | `/api/members/:id/descendants` | Toàn bộ con cháu |
| POST | `/api/members` | Thêm; admin → `daDuyet`, user → `choDuyet` |
| PUT | `/api/members/:id` | Sửa |
| DELETE | `/api/members/:id` | Xóa mềm |
| POST | `/api/members/:id/restore` | Khôi phục |
| POST | `/api/members/:id/approve` | Duyệt cho user |
| POST/PUT/DELETE | `/api/marriages` | Quan hệ vợ/chồng |
| GET/POST/DELETE | `/api/photos` | Ảnh thành viên (lưu URL) |
| GET/POST | `/api/users` | Danh sách / tạo tài khoản (bcrypt hash) |
| POST | `/api/users/:id/change-password`, `/set-active` | Đổi mật khẩu / khóa-mở |
| DELETE | `/api/users/:id` | Xóa tài khoản (sp_User_Delete — cắt FK, ghi audit) |
| GET | `/api/flags` | Quyền trang Cài đặt |
| POST | `/api/flags/:key/set` | Bật/tắt quyền |
| GET | `/api/dashboard/stats`, `/recent-members` | Thống kê trang chủ |
| GET | `/api/audit/recent` | Nhật ký thay đổi |

## Ghi chú

- Cột `ApprovalStatus` (do `src/db/patch.ts` thêm lúc khởi động) phục vụ luồng duyệt:
  `NULL`/`daDuyet` = hiển thị, `choDuyet` = chỉ admin thấy trong `/members/pending`.
- Lỗi `THROW` từ stored procedure (50001–50099) trả về 400 kèm thông báo tiếng Việt.

## Build production

```bash
npm run build
npm start
```
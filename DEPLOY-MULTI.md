# Triển khai nhiều bản gia phả (mỗi dòng họ một bản)

Cùng một mã nguồn, mỗi dòng họ có **database + backend + frontend riêng** nên dữ liệu và tài khoản tách biệt hoàn toàn.

| | Họ nội | Họ ngoại |
|---|---|---|
| Database | `GiaPha_Noi` | `GiaPha_Ngoai` |
| Backend `.env` | `DB_NAME=GiaPha_Noi`, `PORT=3001`, `APP_NAME=Gia phả họ Nội` | `DB_NAME=GiaPha_Ngoai`, `PORT=3002`, `APP_NAME=Gia phả họ Ngoại` |
| Frontend | `npm run build:noi` | `npm run build:ngoai` |
| Cấu hình FE | `Front-end/src/environments/environment.noi.ts` | `environment.ngoai.ts` |

## 1. Database (làm 1 lần cho mỗi họ)
1. Tạo DB mới và chạy script schema `GiaPha_Database.sql` (bảng + stored procedure). Backend tự tạo DB nếu `DB_SKIP_CREATE=false`, nhưng schema vẫn phải chạy tay.
2. Chạy backend một lần: nó tự vá thêm cột `ApprovalStatus`, `Users.Email`...
3. **Không** dùng dữ liệu mẫu / tài khoản demo (`admin/Admin@123`). Tạo admin của họ rồi xoá hoặc đổi mật khẩu tài khoản mẫu.

## 2. Backend (mỗi họ một tiến trình, port khác nhau)
```
cd backend
cp .env.example .env     # điền DB_*, PORT, APP_NAME, SMTP_*, ADMIN_EMAIL, CORS_ORIGIN
npm install && npm run build && npm start
```
- `CORS_ORIGIN` = địa chỉ web frontend của họ đó.
- `ADMIN_EMAIL` = email người quản trị của họ đó (nhận mail duyệt người mới, nhắc giỗ/sinh nhật).
- Chạy nền bằng pm2 / dịch vụ: `pm2 start dist/server.js --name giapha-noi` (mỗi họ một tên).

## 3. Frontend
1. Sửa `apiUrl` (URL backend) và `appName`, `appTitle` trong `environment.noi.ts` / `environment.ngoai.ts`.
2. `cd Front-end && npm run build:noi` → copy `dist/front-end` ra thư mục riêng (ví dụ `site-noi/`), rồi build họ còn lại.
   Hai lần build cùng ghi vào `dist/front-end` nên phải copy ra trước khi build lần sau.
3. Mỗi thư mục là một site tĩnh (nginx/IIS/…), mỗi họ một tên miền hoặc một đường dẫn.

## Kiểm tra trước khi bàn giao
- Đăng nhập thử, tạo người, gửi thử mail "Quên mật khẩu".
- Trang đăng nhập không còn nút "Tài khoản demo".
- Đổi mật khẩu admin mặc định.

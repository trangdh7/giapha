-- Patch: đổi trạng thái hôn nhân 'Góa' thành 'Mất'
-- Bảng Marriages: ràng buộc CK_Marriages_Status cũ cho phép (N'Đang kết hôn', N'Góa', N'Ly hôn')
-- -> giờ cho phép (N'Đang kết hôn', N'Ly hôn', N'Mất')
-- Lưu ý: phải UPDATE dữ liệu TRƯỚC khi ADD ràng buộc mới, nếu không các dòng 'Góa' sẽ chặn không cho tạo constraint.

-- 1) Đổi dữ liệu cũ
UPDATE dbo.Marriages SET Status = N'Mất' WHERE Status = N'Góa';
GO

-- 2) Thay ràng buộc trạng thái
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Marriages_Status')
    ALTER TABLE dbo.Marriages DROP CONSTRAINT CK_Marriages_Status;
GO

ALTER TABLE dbo.Marriages ADD CONSTRAINT CK_Marriages_Status
    CHECK ([Status] IN (N'Đang kết hôn', N'Ly hôn', N'Mất'));
GO
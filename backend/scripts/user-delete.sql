-- Xóa tài khoản (trang Quản trị > Tài khoản)
-- Users được Members.CreatedBy / Photos.UploadedBy / FeatureFlags.UpdatedBy tham chiếu (FK),
-- nên trước khi xóa sẽ cắt các tham chiếu về NULL để giữ lại dữ liệu thành viên/ảnh/flag.
USE GiaPha;
GO

CREATE OR ALTER PROCEDURE dbo.sp_User_Delete
    @UserId    INT,
    @DeletedBy INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE UserId = @UserId)
        THROW 50041, N'Không tìm thấy tài khoản.', 1;

    IF @UserId = @DeletedBy
        THROW 50042, N'Không thể xóa chính mình.', 1;

    DECLARE @name NVARCHAR(100) = (SELECT FullName FROM dbo.Users WHERE UserId = @UserId);

    UPDATE dbo.Members      SET CreatedBy  = NULL WHERE CreatedBy  = @UserId;
    UPDATE dbo.Photos       SET UploadedBy = NULL WHERE UploadedBy = @UserId;
    UPDATE dbo.FeatureFlags SET UpdatedBy  = NULL WHERE UpdatedBy  = @UserId;

    DELETE FROM dbo.Users WHERE UserId = @UserId;

    INSERT INTO dbo.AuditLogs (UserId, Action, EntityType, EntityId, Detail)
    VALUES (@DeletedBy, N'DELETE_USER', N'User', @UserId, N'Đã xóa tài khoản "' + @name + N'"');
END
GO
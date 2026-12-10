/* =====================================================================
   GiaPha — Tính năng: Sự kiện sắp tới (sinh nhật, giỗ, kỷ niệm, lễ)
   Chạy trong SSMS trên database GiaPha (hoặc: sqlcmd -S <server> -U gia_app -P <pass> -d GiaPha -i events.sql).
   Idempotent: chạy nhiều lần không sao.
   ===================================================================== */
SET NOCOUNT ON;
GO

/* 1. Bảng Events ------------------------------------------------------ */
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = N'Events' AND schema_id = SCHEMA_ID(N'dbo'))
BEGIN
    CREATE TABLE dbo.Events (
        EventId    INT IDENTITY(1,1) CONSTRAINT PK_Events PRIMARY KEY,
        EventType  NVARCHAR(20)  NOT NULL,   -- N'sinh-nhat' | N'gio' | N'ky-niem' | N'le'
        MemberId   INT           NULL,       -- thành viên liên quan (nếu có)
        Title      NVARCHAR(200) NOT NULL,
        EventDate  DATE          NULL,       -- dương lịch: sinh nhật/kỷ niệm dùng tháng+ngày, lễ có thể cả năm
        LunarMonth INT           NULL,       -- giỗ: tháng âm lịch (số âm = tháng nhuận)
        LunarDay   INT           NULL,       -- giỗ: ngày âm lịch
        Recurring  BIT           NOT NULL DEFAULT 1,  -- 0 = sự kiện một lần
        Note       NVARCHAR(500) NULL,
        CreatedBy  INT           NULL,
        CreatedAt  DATETIME      NOT NULL DEFAULT GETDATE()
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_Events_Type')
BEGIN
    ALTER TABLE dbo.Events ADD CONSTRAINT CK_Events_Type
        CHECK (EventType IN (N'sinh-nhat', N'gio', N'ky-niem', N'le'));
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'FK_Events_Member')
BEGIN
    ALTER TABLE dbo.Events ADD CONSTRAINT FK_Events_Member
        FOREIGN KEY (MemberId) REFERENCES dbo.Members (MemberId);
END
GO

/* 2. Users.Email — để dành cho tính năng gửi email nhắc (chưa dùng) */
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Users') AND name = N'Email')
BEGIN
    ALTER TABLE dbo.Users ADD Email NVARCHAR(200) NULL;
END
GO

/* 3. Stored procedures ------------------------------------------------- */
CREATE OR ALTER PROCEDURE dbo.sp_Event_List
AS
BEGIN
    SET NOCOUNT ON;
    SELECT e.EventId, e.EventType, e.MemberId, e.Title, e.EventDate, e.LunarMonth, e.LunarDay,
           e.Recurring, e.Note, e.CreatedAt, m.FullName AS MemberName
    FROM dbo.Events e
    LEFT JOIN dbo.Members m ON m.MemberId = e.MemberId
    ORDER BY e.EventId;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Event_Add
    @EventType  NVARCHAR(20),
    @Title      NVARCHAR(200),
    @MemberId   INT           = NULL,
    @EventDate  DATE          = NULL,
    @LunarMonth INT           = NULL,
    @LunarDay   INT           = NULL,
    @Recurring  BIT           = 1,
    @Note       NVARCHAR(500) = NULL,
    @CreatedBy  INT           = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @EventType NOT IN (N'sinh-nhat', N'gio', N'ky-niem', N'le')
        THROW 50070, N'Loại sự kiện không hợp lệ.', 1;
    IF LTRIM(RTRIM(ISNULL(@Title, N''))) = N''
        THROW 50071, N'Thiếu tiêu đề sự kiện.', 1;
    IF @EventType = N'gio' AND (@LunarMonth IS NULL OR @LunarDay IS NULL)
        THROW 50072, N'Sự kiện giỗ cần tháng và ngày âm lịch.', 1;
    IF @EventType <> N'gio' AND @EventDate IS NULL
        THROW 50073, N'Thiếu ngày sự kiện.', 1;

    BEGIN TRAN;
        DECLARE @NewId INT;
        INSERT INTO dbo.Events (EventType, MemberId, Title, EventDate, LunarMonth, LunarDay, Recurring, Note, CreatedBy)
        VALUES (@EventType, @MemberId, @Title, @EventDate, @LunarMonth, @LunarDay, @Recurring, @Note, @CreatedBy);
        SET @NewId = SCOPE_IDENTITY();

        INSERT INTO dbo.AuditLogs (UserId, Action, EntityType, EntityId, Detail)
        VALUES (@CreatedBy, N'ADD_EVENT', N'Event', @NewId, CONCAT(N'Thêm sự kiện: ', @Title));
    COMMIT;

    SELECT @NewId AS EventId;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Event_Update
    @EventId    INT,
    @EventType  NVARCHAR(20),
    @Title      NVARCHAR(200),
    @MemberId   INT           = NULL,
    @EventDate  DATE          = NULL,
    @LunarMonth INT           = NULL,
    @LunarDay   INT           = NULL,
    @Recurring  BIT           = 1,
    @Note       NVARCHAR(500) = NULL,
    @UpdatedBy  INT           = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @EventType NOT IN (N'sinh-nhat', N'gio', N'ky-niem', N'le')
        THROW 50070, N'Loại sự kiện không hợp lệ.', 1;
    IF LTRIM(RTRIM(ISNULL(@Title, N''))) = N''
        THROW 50071, N'Thiếu tiêu đề sự kiện.', 1;
    IF @EventType = N'gio' AND (@LunarMonth IS NULL OR @LunarDay IS NULL)
        THROW 50072, N'Sự kiện giỗ cần tháng và ngày âm lịch.', 1;
    IF @EventType <> N'gio' AND @EventDate IS NULL
        THROW 50073, N'Thiếu ngày sự kiện.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.Events WHERE EventId = @EventId)
        THROW 50074, N'Không tìm thấy sự kiện.', 1;

    BEGIN TRAN;
        UPDATE dbo.Events
        SET EventType = @EventType, MemberId = @MemberId, Title = @Title,
            EventDate = @EventDate, LunarMonth = @LunarMonth, LunarDay = @LunarDay,
            Recurring = @Recurring, Note = @Note
        WHERE EventId = @EventId;

        INSERT INTO dbo.AuditLogs (UserId, Action, EntityType, EntityId, Detail)
        VALUES (@UpdatedBy, N'UPDATE_EVENT', N'Event', @EventId, CONCAT(N'Sửa sự kiện: ', @Title));
    COMMIT;

    SELECT @EventId AS EventId;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Event_Delete
    @EventId   INT,
    @DeletedBy INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @Title NVARCHAR(200);
    SELECT @Title = Title FROM dbo.Events WHERE EventId = @EventId;
    IF @Title IS NULL THROW 50075, N'Không tìm thấy sự kiện.', 1;

    BEGIN TRAN;
        DELETE FROM dbo.Events WHERE EventId = @EventId;
        INSERT INTO dbo.AuditLogs (UserId, Action, EntityType, EntityId, Detail)
        VALUES (@DeletedBy, N'DELETE_EVENT', N'Event', @EventId, CONCAT(N'Xoá sự kiện: ', @Title));
    COMMIT;
END
GO

/* 4. Seed: sự kiện giỗ tạo tự động từ LunarDeathDay của thành viên (vd N'15/07') */
INSERT INTO dbo.Events (EventType, MemberId, Title, LunarMonth, LunarDay, Recurring)
SELECT N'gio', m.MemberId, CONCAT(N'Giỗ ', m.FullName),
       TRY_CONVERT(INT, RIGHT(m.LunarDeathDay, 2)),
       TRY_CONVERT(INT, LEFT(m.LunarDeathDay, 2)),
       1
FROM dbo.Members m
WHERE m.IsDeleted = 0
  AND m.LunarDeathDay IS NOT NULL
  AND TRY_CONVERT(INT, LEFT(m.LunarDeathDay, 2)) IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM dbo.Events e WHERE e.MemberId = m.MemberId AND e.EventType = N'gio');
GO

PRINT N'Hoan thanh: bang Events + cac stored procedure.';
GO
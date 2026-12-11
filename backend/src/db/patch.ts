import { getPool } from '../config/db';

// Vá (patch) lên schema gốc: thêm cột duyệt cho Members.
// Script SQL gốc không có khái niệm "chờ admin duyệt"; cột này NULL = đã duyệt/bình thường.
export async function applyPatch(): Promise<void> {
  const pool = getPool();

  // Patch 1: thêm cột ApprovalStatus
  const r = await pool.request().query(
    `SELECT COUNT(*) AS c
     FROM sys.columns c
     JOIN sys.tables t ON t.object_id = c.object_id
     WHERE t.name = 'Members' AND c.name = 'ApprovalStatus'`
  );
  if ((r.recordset[0].c as number) === 0) {
    await pool.request().query(
      'ALTER TABLE dbo.Members ADD ApprovalStatus NVARCHAR(20) NULL'
    );
    console.log('Patch: thêm cột ApprovalStatus vào dbo.Members');
  }

  // Patch 1b: thêm cột Email cho Users (gửi mật khẩu tạm / thông báo)
  const e = await pool.request().query(
    `SELECT COUNT(*) AS c
     FROM sys.columns c
     JOIN sys.tables t ON t.object_id = c.object_id
     WHERE t.name = 'Users' AND c.name = 'Email'`
  );
  if ((e.recordset[0].c as number) === 0) {
    await pool.request().query('ALTER TABLE dbo.Users ADD Email NVARCHAR(150) NULL');
    console.log('Patch: thêm cột Email vào dbo.Users');
  }

  // Patch 2: thêm @Generation vào sp_Member_Update để form sửa có thể đổi đời thủ công
  const p = await pool.request().query(
    `SELECT COUNT(*) AS c FROM INFORMATION_SCHEMA.PARAMETERS
     WHERE SPECIFIC_NAME = 'sp_Member_Update' AND PARAMETER_NAME = '@Generation'`
  );
  if ((p.recordset[0].c as number) === 0) {
    await pool.request().query(`
ALTER PROCEDURE dbo.sp_Member_Update
    @MemberId      INT,
    @FullName      NVARCHAR(100),
    @Gender        NVARCHAR(3),
    @BirthYear     SMALLINT      = NULL,
    @BirthDate     DATE          = NULL,
    @DeathYear     SMALLINT      = NULL,
    @DeathDate     DATE          = NULL,
    @FatherId      INT           = NULL,
    @MotherId      INT           = NULL,
    @Generation    INT           = NULL,
    @BirthPlace    NVARCHAR(200) = NULL,
    @Address       NVARCHAR(300) = NULL,
    @Occupation    NVARCHAR(100) = NULL,
    @Phone         VARCHAR(20)   = NULL,
    @Biography     NVARCHAR(MAX) = NULL,
    @AvatarUrl     NVARCHAR(500) = NULL,
    @BuriedPlace   NVARCHAR(200) = NULL,
    @LunarDeathDay NVARCHAR(20)  = NULL,
    @UpdatedBy     INT           = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    SET @BirthYear = ISNULL(@BirthYear, YEAR(@BirthDate));
    SET @DeathYear = ISNULL(@DeathYear, YEAR(@DeathDate));

    DECLARE @OldGen INT;
    SELECT @OldGen = Generation FROM dbo.Members WHERE MemberId = @MemberId AND IsDeleted = 0;
    IF @OldGen IS NULL THROW 50001, N'Không tìm thấy thành viên.', 1;

    -- Khi không có cha/mẹ, dùng @Generation do form truyền lên (nếu có), không thì giữ đời cũ
    DECLARE @Fallback INT = ISNULL(@Generation, @OldGen);

    DECLARE @NewGen INT;
    EXEC dbo.usp_Member_CheckParents
        @MemberId = @MemberId, @FatherId = @FatherId, @MotherId = @MotherId,
        @BirthYear = @BirthYear, @FallbackGeneration = @Fallback,
        @NewGeneration = @NewGen OUTPUT;

    BEGIN TRAN;
        UPDATE dbo.Members
        SET FullName = @FullName, Gender = @Gender,
            BirthYear = @BirthYear, BirthDate = @BirthDate,
            DeathYear = @DeathYear, DeathDate = @DeathDate,
            IsAlive = CASE WHEN @DeathYear IS NULL AND @DeathDate IS NULL THEN 1 ELSE 0 END,
            LunarDeathDay = @LunarDeathDay,
            Generation = @NewGen, FatherId = @FatherId, MotherId = @MotherId,
            BirthPlace = @BirthPlace, Address = @Address, Occupation = @Occupation,
            Phone = @Phone, Biography = @Biography, AvatarUrl = @AvatarUrl,
            BuriedPlace = @BuriedPlace,
            UpdatedAt = SYSDATETIME(), UpdatedBy = @UpdatedBy
        WHERE MemberId = @MemberId;

        IF @NewGen <> @OldGen
        BEGIN
            DECLARE @Delta INT = @NewGen - @OldGen;
            ;WITH D AS (
                SELECT MemberId FROM dbo.Members WHERE FatherId = @MemberId OR MotherId = @MemberId
                UNION ALL
                SELECT c.MemberId
                FROM dbo.Members c
                JOIN D ON c.FatherId = D.MemberId OR c.MotherId = D.MemberId
            )
            UPDATE m
            SET m.Generation = m.Generation + @Delta
            FROM dbo.Members m
            WHERE m.MemberId IN (SELECT MemberId FROM D)
            OPTION (MAXRECURSION 100);
        END

        INSERT INTO dbo.AuditLogs (UserId, Action, EntityType, EntityId, Detail)
        VALUES (@UpdatedBy, N'UPDATE_MEMBER', N'Member', @MemberId, CONCAT(N'Sửa thành viên: ', @FullName));
    COMMIT;
END
    `);
    console.log('Patch: ALTER sp_Member_Update — thêm @Generation');
  }
}
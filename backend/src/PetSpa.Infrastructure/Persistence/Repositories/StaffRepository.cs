using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Npgsql;
using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Enums;
using PetSpa.Domain.Exceptions;
using PetSpa.Infrastructure.Identity;

namespace PetSpa.Infrastructure.Persistence.Repositories;

// Adapter của IStaffRepository. Thao tác chạm cả AppUser và Staff chạy trong một giao dịch.
// Số điện thoại là AppUser.UserName (SA 4.2.4); bảng Staff không có cột số điện thoại.
public sealed class StaffRepository(
    UserManager<AppUser> userManager,
    AppDbContext db,
    IIdentityTokenService identity,
    IAccountChallengeRepository challenges,
    ILogger<StaffRepository> logger) : IStaffRepository
{
    public async Task<Guid> CreateAsync(
        string phone, string fullName, StaffRole staffRole, string password, CancellationToken ct = default)
    {
        // Role luôn là Staff, IsActive mặc định true: không nhận từ client.
        var user = new AppUser { Id = Guid.NewGuid(), UserName = phone, Role = UserRole.Staff };

        try
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);

            var result = await userManager.CreateAsync(user, password);
            if (!result.Succeeded) throw ToBusinessException(result);

            var staff = new Staff
            {
                StaffId = Guid.NewGuid(),
                UserId = user.Id,
                FullName = fullName,
                StaffRole = staffRole,
            };
            db.Set<Staff>().Add(staff);
            await db.SaveChangesAsync(ct);

            await transaction.CommitAsync(ct);
            return staff.StaffId;
        }
        // Hai request cùng tạo một số: ràng buộc UNIQUE của CSDL là chốt cuối.
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            throw new BusinessException(ErrorCodes.DuplicateContact);
        }
    }

    public async Task<PagedResult<StaffSummary>> ListAsync(int page, int pageSize, CancellationToken ct = default)
    {
        // Số điện thoại và trạng thái hoạt động nằm ở AppUser; dùng left join để phát hiện lỗi toàn vẹn.
        var query = from s in db.Set<Staff>().AsNoTracking()
                    join u in db.Users.AsNoTracking() on s.UserId equals u.Id into users
                    from u in users.DefaultIfEmpty()
                    select new { Staff = s, User = u };

        var brokenRows = await query
            .Where(x => x.User == null || x.User.Role != UserRole.Staff)
            .Select(x => new { x.Staff.StaffId, x.Staff.UserId, Role = x.User != null ? (UserRole?)x.User.Role : null })
            .Take(50)
            .ToListAsync(ct);

        foreach (var broken in brokenRows)
        {
            logger.LogError(
                "Lỗi toàn vẹn liên kết nhân viên (đã bỏ qua khỏi danh sách): StaffId={StaffId}, UserId={UserId}, UserExists={UserExists}, UserRole={UserRole}",
                broken.StaffId,
                broken.UserId,
                broken.Role.HasValue,
                broken.Role?.ToString() ?? "null");
        }

        // Loại bản ghi lỗi toàn vẹn khỏi danh sách và tổng đếm để không làm 500 cả trang.
        // Các endpoint thao tác từng bản ghi (B3, B4) vẫn chặn và trả 500.
        query = query.Where(x => x.User != null && x.User.Role == UserRole.Staff);

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderBy(x => x.Staff.FullName).ThenBy(x => x.Staff.StaffId)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(x => new
            {
                x.Staff.StaffId,
                x.User!.UserName,
                x.Staff.FullName,
                x.Staff.StaffRole,
                x.User.IsActive,
            })
            .ToListAsync(ct);

        var items = rows
            .Select(x => new StaffSummary(x.StaffId, x.UserName!, x.FullName, x.StaffRole, x.IsActive))
            .ToList();

        return new PagedResult<StaffSummary>(items, page, pageSize, total);
    }

    public async Task UpdateAsync(Guid staffId, string fullName, StaffRole staffRole, CancellationToken ct = default)
    {
        var staff = await db.Set<Staff>().FirstOrDefaultAsync(s => s.StaffId == staffId, ct)
            ?? throw new BusinessException(ErrorCodes.NotFound);

        staff.FullName = fullName;
        staff.StaffRole = staffRole;
        await db.SaveChangesAsync(ct);
    }

    public async Task<AccountStateChangeResult> DeactivateAsync(Guid staffId, CancellationToken ct = default)
    {
        // Chạy bên trong giao dịch của IConcurrencyGuard.RunAsync (không mở giao dịch lồng).
        // Thứ tự khóa chuẩn: Staff -> AppUser -> AccountChallenge -> RefreshToken
        var staff = await db.Set<Staff>()
            .FromSqlInterpolated($"SELECT * FROM \"Staff\" WHERE \"StaffId\" = {staffId} FOR UPDATE")
            .FirstOrDefaultAsync(ct)
            ?? throw new BusinessException(ErrorCodes.NotFound);

        var user = await db.Users
            .FromSqlInterpolated($"SELECT * FROM \"AppUser\" WHERE \"UserId\" = {staff.UserId} FOR UPDATE")
            .FirstOrDefaultAsync(ct);

        if (user is null || user.Role != UserRole.Staff)
        {
            logger.LogError(
                "Lỗi toàn vẹn khi khóa tài khoản nhân viên: StaffId={StaffId}, UserId={UserId}, UserExists={UserExists}, UserRole={UserRole}",
                staffId,
                staff.UserId,
                user is not null,
                user?.Role.ToString() ?? "null");
            throw new InvalidOperationException("Dữ liệu liên kết tài khoản nhân viên không toàn vẹn.");
        }

        if (!user.IsActive)
            return new AccountStateChangeResult(false, user.SessionVersion, user.SessionVersion);

        var previousVersion = user.SessionVersion;
        user.IsActive = false;
        user.SessionVersion += 1;
        await db.SaveChangesAsync(ct);

        await challenges.RevokePendingForStaffAsync(staffId, ct);
        await identity.RevokeAllAsync(staff.UserId, ct);

        return new AccountStateChangeResult(true, previousVersion, user.SessionVersion);
    }

    public async Task<AccountStateChangeResult> ActivateAsync(Guid staffId, CancellationToken ct = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        // Thứ tự khóa chuẩn: Staff -> AppUser
        var staff = await db.Set<Staff>()
            .FromSqlInterpolated($"SELECT * FROM \"Staff\" WHERE \"StaffId\" = {staffId} FOR UPDATE")
            .FirstOrDefaultAsync(ct)
            ?? throw new BusinessException(ErrorCodes.NotFound);

        var user = await db.Users
            .FromSqlInterpolated($"SELECT * FROM \"AppUser\" WHERE \"UserId\" = {staff.UserId} FOR UPDATE")
            .FirstOrDefaultAsync(ct);

        if (user is null || user.Role != UserRole.Staff)
        {
            logger.LogError(
                "Lỗi toàn vẹn khi mở khóa tài khoản nhân viên: StaffId={StaffId}, UserId={UserId}, UserExists={UserExists}, UserRole={UserRole}",
                staffId,
                staff.UserId,
                user is not null,
                user?.Role.ToString() ?? "null");
            throw new InvalidOperationException("Dữ liệu liên kết tài khoản nhân viên không toàn vẹn.");
        }

        if (user.IsActive)
        {
            await transaction.CommitAsync(ct);
            return new AccountStateChangeResult(false, user.SessionVersion, user.SessionVersion);
        }

        // Giữ nguyên vai trò, ca làm và SessionVersion; không tự gán lại lịch cũ.
        user.IsActive = true;
        await db.SaveChangesAsync(ct);

        await transaction.CommitAsync(ct);
        return new AccountStateChangeResult(true, user.SessionVersion, user.SessionVersion);
    }

    public async Task<IReadOnlyList<Guid>> ListConfirmedSpaAppointmentIdsAsync(
        Guid staffId, CancellationToken ct = default)
    {
        var query =
            from assigned in db.Set<AppointmentStaff>().AsNoTracking()
            join appointment in db.Set<SpaAppointment>().AsNoTracking()
                on assigned.AppointmentId equals appointment.AppointmentId
            where assigned.StaffId == staffId && appointment.Status == AppointmentStatus.Confirmed
            orderby appointment.AppointmentId
            select appointment.AppointmentId;

        return await query.ToListAsync(ct);
    }

    public async Task<StaffConfirmedSpaAssignment?> FindConfirmedSpaAssignmentAsync(
        Guid staffId, Guid appointmentId, CancellationToken ct = default)
    {
        var row = await (
            from assigned in db.Set<AppointmentStaff>().AsNoTracking()
            join appointment in db.Set<SpaAppointment>().AsNoTracking()
                on assigned.AppointmentId equals appointment.AppointmentId
            join customer in db.Set<Customer>().AsNoTracking() on appointment.CustomerId equals customer.CustomerId
            where assigned.StaffId == staffId
                && assigned.AppointmentId == appointmentId
                && appointment.Status == AppointmentStatus.Confirmed
            select new { appointment.AppointmentId, customer.UserId })
            .FirstOrDefaultAsync(ct);

        return row is null ? null : new StaffConfirmedSpaAssignment(row.AppointmentId, row.UserId);
    }

    // Hai hàm dưới giống AccountRepository (ID 62); không sửa AccountRepository để tách dùng chung vì ngoài phạm vi ID 63.
    private static BusinessException ToBusinessException(IdentityResult result)
    {
        if (result.Errors.Any(e => e.Code == "DuplicateUserName"))
            return new BusinessException(ErrorCodes.DuplicateContact);

        if (result.Errors.Any(e => e.Code.StartsWith("Password", StringComparison.Ordinal)))
            return new BusinessException(ErrorCodes.ValidationError,
                "Mật khẩu chưa đạt yêu cầu: tối thiểu 6 ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt.");

        return new BusinessException(ErrorCodes.ValidationError);
    }

    private static bool IsUniqueViolation(DbUpdateException ex) =>
        ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation };
}

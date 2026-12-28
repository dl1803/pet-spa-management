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

// Adapter của IAccountRepository. Thao tác chạm cả AppUser và Customer chạy trong một giao dịch (X-02).
// Email chỉ lưu ở Customer.Email; AppUser.Email không dùng (DatabaseDesign 3.1).
public sealed class AccountRepository(
    UserManager<AppUser> userManager,
    AppDbContext db,
    IIdentityTokenService identity,
    IAccountChallengeRepository challenges,
    ILogger<AccountRepository> logger) : IAccountRepository
{
    public async Task<Guid> CreateCustomerAccountAsync(
        string phone, string fullName, string? email, string password, CancellationToken ct = default)
    {
        if (await db.Set<Customer>().AnyAsync(c => c.Phone == phone, ct))
            throw new BusinessException(ErrorCodes.DuplicateContact);

        var user = new AppUser { Id = Guid.NewGuid(), UserName = phone, Role = UserRole.Customer };

        try
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);

            var result = await userManager.CreateAsync(user, password);
            if (!result.Succeeded) throw ToBusinessException(result);

            db.Set<Customer>().Add(new Customer
            {
                CustomerId = Guid.NewGuid(),
                UserId = user.Id,
                FullName = fullName,
                Phone = phone,
                Email = email,
            });
            await db.SaveChangesAsync(ct);

            await transaction.CommitAsync(ct);
            return user.Id;
        }
        // Hai request cùng đăng ký một số: ràng buộc UNIQUE của CSDL là chốt cuối.
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            throw new BusinessException(ErrorCodes.DuplicateContact);
        }
    }

    public async Task<MeProfile?> GetMeAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return null;

        switch (user.Role)
        {
            case UserRole.Customer:
                var customer = await db.Set<Customer>().AsNoTracking()
                    .FirstOrDefaultAsync(c => c.UserId == userId, ct);
                return new MeProfile(user.Id, user.UserName!, user.Role, null,
                    customer?.FullName, customer?.Phone, customer?.Email);

            case UserRole.Staff:
                var staff = await db.Set<Staff>().AsNoTracking()
                    .FirstOrDefaultAsync(s => s.UserId == userId, ct);
                return new MeProfile(user.Id, user.UserName!, user.Role, staff?.StaffRole,
                    staff?.FullName, null, null);

            default:
                return new MeProfile(user.Id, user.UserName!, user.Role, null, null, null, null);
        }
    }

    public async Task UpdateCustomerProfileAsync(
        Guid userId, string fullName, string? phone, string? email, CancellationToken ct = default)
    {
        try
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);

            // Thứ tự khóa chuẩn: Customer -> AppUser -> AccountChallenge (tránh deadlock với luồng cấp/xác minh mã).
            var customer = await db.Set<Customer>()
                .FromSqlInterpolated($"SELECT * FROM \"Customer\" WHERE \"UserId\" = {userId} FOR UPDATE")
                .FirstOrDefaultAsync(ct)
                ?? throw new BusinessException(ErrorCodes.Forbidden);

            if (phone is not null && phone != customer.Phone)
            {
                var user = await db.Users
                    .FromSqlInterpolated($"SELECT * FROM \"AppUser\" WHERE \"UserId\" = {userId} FOR UPDATE")
                    .FirstOrDefaultAsync(ct)
                    ?? throw new BusinessException(ErrorCodes.Unauthenticated);

                if (await db.Set<Customer>().AnyAsync(c => c.Phone == phone, ct))
                    throw new BusinessException(ErrorCodes.DuplicateContact);

                var result = await userManager.SetUserNameAsync(user, phone);
                if (!result.Succeeded) throw ToBusinessException(result);

                customer.Phone = phone;
            }

            // Theo quy ước bảo mật: PUT /me có truyền số điện thoại thì hủy mã đang chờ, kể cả khi đổi về số cũ.
            if (phone is not null)
            {
                var now = DateTimeOffset.UtcNow;
                await db.Set<AccountChallenge>()
                    .Where(c => c.CustomerId == customer.CustomerId && c.ConsumedAt == null && c.RevokedAt == null)
                    .ExecuteUpdateAsync(s => s.SetProperty(c => c.RevokedAt, (DateTimeOffset?)now), ct);
            }

            customer.FullName = fullName;
            customer.Email = email;
            await db.SaveChangesAsync(ct);

            await transaction.CommitAsync(ct);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            throw new BusinessException(ErrorCodes.DuplicateContact);
        }
    }

    public async Task UpdateStaffFullNameAsync(Guid userId, string fullName, CancellationToken ct = default)
    {
        var staff = await db.Set<Staff>().FirstOrDefaultAsync(s => s.UserId == userId, ct)
            ?? throw new BusinessException(ErrorCodes.Forbidden);

        staff.FullName = fullName;
        await db.SaveChangesAsync(ct);
    }

    public async Task<Guid> CreateWalkInAsync(string fullName, string phone, CancellationToken ct = default)
    {
        const string duplicateDetail = "Thông tin liên hệ đã có, vui lòng chọn khách hàng hiện có.";

        if (await db.Set<Customer>().AnyAsync(c => c.Phone == phone, ct))
            throw new BusinessException(ErrorCodes.DuplicateContact, duplicateDetail);

        var customer = new Customer
        {
            CustomerId = Guid.NewGuid(),
            UserId = null,
            FullName = fullName,
            Phone = phone,
        };
        db.Set<Customer>().Add(customer);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            throw new BusinessException(ErrorCodes.DuplicateContact, duplicateDetail);
        }

        return customer.CustomerId;
    }

    public async Task<PagedResult<CustomerSummary>> SearchCustomersAsync(
        string? phone, bool onlyLocked, int page, int pageSize, CancellationToken ct = default)
    {
        var query = db.Set<Customer>().AsNoTracking();
        if (onlyLocked) query = query.Where(c => c.IsBookingLocked);
        if (phone is not null) query = query.Where(c => c.Phone.Contains(phone));

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderBy(c => c.FullName).ThenBy(c => c.CustomerId)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(c => new CustomerSummary(c.CustomerId, c.FullName, c.Phone, c.Email, c.IsBookingLocked))
            .ToListAsync(ct);

        return new PagedResult<CustomerSummary>(items, page, pageSize, total);
    }

    public async Task<PagedResult<CustomerDetail>> GetCustomerDirectoryAsync(
        string? search,
        string? normalizedPhoneSearch,
        CustomerAccountStatus? accountStatus,
        bool? isBookingLocked,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var baseQuery =
            from c in db.Set<Customer>().AsNoTracking()
            join u in db.Users.AsNoTracking() on c.UserId equals (Guid?)u.Id into users
            from u in users.DefaultIfEmpty()
            select new { Customer = c, User = u };

        if (!string.IsNullOrEmpty(search))
        {
            var namePattern = $"%{EscapeLikePattern(search)}%";
            if (!string.IsNullOrEmpty(normalizedPhoneSearch))
            {
                var phonePattern = $"%{EscapeLikePattern(normalizedPhoneSearch)}%";
                baseQuery = baseQuery.Where(x =>
                    EF.Functions.ILike(x.Customer.FullName, namePattern, "\\")
                    || EF.Functions.Like(x.Customer.Phone, phonePattern, "\\"));
            }
            else
            {
                baseQuery = baseQuery.Where(x =>
                    EF.Functions.ILike(x.Customer.FullName, namePattern, "\\"));
            }
        }

        if (isBookingLocked.HasValue)
            baseQuery = baseQuery.Where(x => x.Customer.IsBookingLocked == isBookingLocked.Value);

        if (accountStatus != CustomerAccountStatus.WalkIn)
        {
            var brokenRows = await baseQuery
                .Where(x => x.Customer.UserId != null && (x.User == null || x.User.Role != UserRole.Customer))
                .Select(x => new { x.Customer.CustomerId, x.Customer.UserId, Role = x.User != null ? (UserRole?)x.User.Role : null })
                .Take(50)
                .ToListAsync(ct);

            foreach (var broken in brokenRows)
            {
                logger.LogError(
                    "Lỗi toàn vẹn liên kết khách hàng (đã bỏ qua khỏi danh bạ): CustomerId={CustomerId}, UserId={UserId}, UserExists={UserExists}, UserRole={UserRole}",
                    broken.CustomerId,
                    broken.UserId,
                    broken.Role.HasValue,
                    broken.Role?.ToString() ?? "null");
            }

            // Loại bản ghi lỗi toàn vẹn khỏi danh bạ và tổng đếm để không làm 500 cả trang; không coi là WalkIn.
            // Các endpoint chi tiết/thao tác từng bản ghi (C2, B1, B2) vẫn chặn và trả 500.
            baseQuery = baseQuery.Where(x =>
                x.Customer.UserId == null || (x.User != null && x.User.Role == UserRole.Customer));
        }

        var filtered = accountStatus switch
        {
            CustomerAccountStatus.WalkIn => baseQuery.Where(x => x.Customer.UserId == null),
            CustomerAccountStatus.Active => baseQuery.Where(x => x.Customer.UserId != null && x.User != null && x.User.Role == UserRole.Customer && x.User.IsActive),
            CustomerAccountStatus.Disabled => baseQuery.Where(x => x.Customer.UserId != null && x.User != null && x.User.Role == UserRole.Customer && !x.User.IsActive),
            _ => baseQuery,
        };

        var total = await filtered.CountAsync(ct);
        var rows = await filtered
            .OrderByDescending(x => x.Customer.CreatedAt)
            .ThenBy(x => x.Customer.CustomerId)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new
            {
                x.Customer.CustomerId,
                x.Customer.FullName,
                x.Customer.Phone,
                x.Customer.Email,
                x.Customer.UserId,
                x.Customer.IsBookingLocked,
                x.Customer.CreatedAt,
                UserExists = x.User != null,
                UserRole = x.User != null ? (UserRole?)x.User.Role : null,
                UserIsActive = x.User != null && x.User.IsActive,
            })
            .ToListAsync(ct);

        var items = rows
            .Select(r => new CustomerDetail(
                r.CustomerId,
                r.FullName,
                r.Phone,
                r.Email,
                ResolveCustomerAccountStatus(r.CustomerId, r.UserId, r.UserExists, r.UserRole, r.UserIsActive),
                r.IsBookingLocked,
                r.CreatedAt))
            .ToList();

        return new PagedResult<CustomerDetail>(items, page, pageSize, total);
    }

    public async Task<CustomerDetail?> GetCustomerDetailAsync(Guid customerId, CancellationToken ct = default)
    {
        var row = await (
            from c in db.Set<Customer>().AsNoTracking()
            where c.CustomerId == customerId
            join u in db.Users.AsNoTracking() on c.UserId equals (Guid?)u.Id into users
            from u in users.DefaultIfEmpty()
            select new
            {
                c.CustomerId,
                c.FullName,
                c.Phone,
                c.Email,
                c.UserId,
                c.IsBookingLocked,
                c.CreatedAt,
                UserExists = u != null,
                UserRole = u != null ? (UserRole?)u.Role : null,
                UserIsActive = u != null && u.IsActive,
            })
            .FirstOrDefaultAsync(ct);

        if (row is null) return null;

        var status = ResolveCustomerAccountStatus(
            row.CustomerId, row.UserId, row.UserExists, row.UserRole, row.UserIsActive);

        return new CustomerDetail(
            row.CustomerId,
            row.FullName,
            row.Phone,
            row.Email,
            status,
            row.IsBookingLocked,
            row.CreatedAt);
    }

    private CustomerAccountStatus ResolveCustomerAccountStatus(
        Guid customerId, Guid? userId, bool userExists, UserRole? userRole, bool userIsActive)
    {
        if (userId is null) return CustomerAccountStatus.WalkIn;

        if (!userExists || userRole != UserRole.Customer)
        {
            logger.LogError(
                "Lỗi toàn vẹn liên kết khách hàng: CustomerId={CustomerId}, UserId={UserId}, UserExists={UserExists}, UserRole={UserRole}",
                customerId,
                userId,
                userExists,
                userRole?.ToString() ?? "null");
            throw new InvalidOperationException("Dữ liệu liên kết tài khoản khách hàng không toàn vẹn.");
        }

        return userIsActive ? CustomerAccountStatus.Active : CustomerAccountStatus.Disabled;
    }

    private static string EscapeLikePattern(string value) =>
        value
            .Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal)
            .Replace("_", "\\_", StringComparison.Ordinal);

    public async Task<UnlockBookingResult> UnlockBookingAsync(Guid customerId, CancellationToken ct = default)
    {
        // Cập nhật có điều kiện: hai quản lý gỡ cùng lúc thì chỉ một người thành công, người còn lại nhận NotLocked.
        var updated = await db.Set<Customer>()
            .Where(c => c.CustomerId == customerId && c.IsBookingLocked)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.IsBookingLocked, false), ct);

        if (updated > 0) return UnlockBookingResult.Unlocked;

        return await db.Set<Customer>().AsNoTracking().AnyAsync(c => c.CustomerId == customerId, ct)
            ? UnlockBookingResult.NotLocked
            : UnlockBookingResult.NotFound;
    }

    public async Task<AccountStateChangeResult> DeactivateCustomerAsync(
        Guid customerId, CancellationToken ct = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        // Thứ tự khóa chuẩn: Customer -> AppUser -> AccountChallenge -> RefreshToken
        var customer = await db.Set<Customer>()
            .FromSqlInterpolated($"SELECT * FROM \"Customer\" WHERE \"CustomerId\" = {customerId} FOR UPDATE")
            .FirstOrDefaultAsync(ct)
            ?? throw new BusinessException(ErrorCodes.NotFound);

        if (customer.UserId is null)
            throw new BusinessException(ErrorCodes.AccountNotLinked);

        var user = await db.Users
            .FromSqlInterpolated($"SELECT * FROM \"AppUser\" WHERE \"UserId\" = {customer.UserId.Value} FOR UPDATE")
            .FirstOrDefaultAsync(ct);

        if (user is null || user.Role != UserRole.Customer)
        {
            logger.LogError(
                "Lỗi toàn vẹn khi khóa đăng nhập khách hàng: CustomerId={CustomerId}, UserId={UserId}, UserExists={UserExists}, UserRole={UserRole}",
                customerId,
                customer.UserId.Value,
                user is not null,
                user?.Role.ToString() ?? "null");
            throw new InvalidOperationException("Dữ liệu liên kết tài khoản khách hàng không toàn vẹn.");
        }

        if (!user.IsActive)
        {
            await transaction.CommitAsync(ct);
            return new AccountStateChangeResult(false, user.SessionVersion, user.SessionVersion);
        }

        var previousVersion = user.SessionVersion;
        user.IsActive = false;
        user.SessionVersion += 1;
        await db.SaveChangesAsync(ct);

        await challenges.RevokePendingForCustomerAsync(customerId, ct);
        await identity.RevokeAllAsync(user.Id, ct);

        await transaction.CommitAsync(ct);
        return new AccountStateChangeResult(true, previousVersion, user.SessionVersion);
    }

    public async Task<AccountStateChangeResult> ActivateCustomerAsync(
        Guid customerId, CancellationToken ct = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        // Thứ tự khóa chuẩn: Customer -> AppUser
        var customer = await db.Set<Customer>()
            .FromSqlInterpolated($"SELECT * FROM \"Customer\" WHERE \"CustomerId\" = {customerId} FOR UPDATE")
            .FirstOrDefaultAsync(ct)
            ?? throw new BusinessException(ErrorCodes.NotFound);

        if (customer.UserId is null)
            throw new BusinessException(ErrorCodes.AccountNotLinked);

        var user = await db.Users
            .FromSqlInterpolated($"SELECT * FROM \"AppUser\" WHERE \"UserId\" = {customer.UserId.Value} FOR UPDATE")
            .FirstOrDefaultAsync(ct);

        if (user is null || user.Role != UserRole.Customer)
        {
            logger.LogError(
                "Lỗi toàn vẹn khi mở khóa đăng nhập khách hàng: CustomerId={CustomerId}, UserId={UserId}, UserExists={UserExists}, UserRole={UserRole}",
                customerId,
                customer.UserId.Value,
                user is not null,
                user?.Role.ToString() ?? "null");
            throw new InvalidOperationException("Dữ liệu liên kết tài khoản khách hàng không toàn vẹn.");
        }

        if (user.IsActive)
        {
            await transaction.CommitAsync(ct);
            return new AccountStateChangeResult(false, user.SessionVersion, user.SessionVersion);
        }

        // Không giảm SessionVersion, không cấp lại token cũ, giữ nguyên IsBookingLocked.
        user.IsActive = true;
        await db.SaveChangesAsync(ct);

        await transaction.CommitAsync(ct);
        return new AccountStateChangeResult(true, user.SessionVersion, user.SessionVersion);
    }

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

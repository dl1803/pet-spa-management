using System.Globalization;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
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
public sealed class AccountRepository(UserManager<AppUser> userManager, AppDbContext db) : IAccountRepository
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
        var customer = await db.Set<Customer>().FirstOrDefaultAsync(c => c.UserId == userId, ct)
            ?? throw new BusinessException(ErrorCodes.Forbidden);

        try
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);

            if (phone is not null && phone != customer.Phone)
            {
                if (await db.Set<Customer>().AnyAsync(c => c.Phone == phone, ct))
                    throw new BusinessException(ErrorCodes.DuplicateContact);

                var user = await userManager.FindByIdAsync(userId.ToString())
                    ?? throw new BusinessException(ErrorCodes.Unauthenticated);
                var result = await userManager.SetUserNameAsync(user, phone);
                if (!result.Succeeded) throw ToBusinessException(result);

                customer.Phone = phone;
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

    public async Task<PagedResult<CustomerListItem>> ListCustomersForManagerAsync(
        CustomerListFilter filter, CancellationToken ct = default)
    {
        var baseQuery =
            from c in db.Set<Customer>().AsNoTracking()
            join u in db.Users.AsNoTracking() on c.UserId equals u.Id into users
            from u in users.DefaultIfEmpty()
            select new
            {
                Customer = c,
                IsAccountActive = u != null ? (bool?)u.IsActive : null,
            };

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var trimmed = filter.Search.Trim();
            var escaped = EscapeLike(trimmed);
            var unaccentTerm = EscapeLike(RemoveDiacritics(trimmed));
            var phoneTerm = PhoneNumber.Normalize(trimmed);

            baseQuery = baseQuery.Where(x =>
                EF.Functions.ILike(EF.Functions.Unaccent(x.Customer.FullName), $"%{unaccentTerm}%", "\\")
                || (phoneTerm.Length > 0 && x.Customer.Phone.Contains(phoneTerm))
                || (x.Customer.Email != null && EF.Functions.ILike(x.Customer.Email, $"%{escaped}%", "\\")));
        }

        baseQuery = filter.AccountStatus switch
        {
            CustomerAccountStatus.Active => baseQuery.Where(x => x.Customer.UserId != null && x.IsAccountActive == true),
            CustomerAccountStatus.Locked => baseQuery.Where(x => x.Customer.UserId != null && x.IsAccountActive == false),
            CustomerAccountStatus.NoAccount => baseQuery.Where(x => x.Customer.UserId == null),
            _ => baseQuery,
        };

        if (filter.BookingLocked is { } bookingLocked)
            baseQuery = baseQuery.Where(x => x.Customer.IsBookingLocked == bookingLocked);

        var total = await baseQuery.CountAsync(ct);

        var projected = baseQuery.Select(x => new
        {
            x.Customer.CustomerId,
            x.Customer.FullName,
            x.Customer.Phone,
            x.Customer.Email,
            HasAccount = x.Customer.UserId != null,
            x.IsAccountActive,
            x.Customer.IsBookingLocked,
            x.Customer.CreatedAt,
            PetCount = db.Set<Pet>().Count(p => p.CustomerId == x.Customer.CustomerId && p.IsActive),
            AppointmentCount = db.Set<Appointment>().Count(a => a.CustomerId == x.Customer.CustomerId),
            LastAppointmentAt = db.Set<Appointment>()
                .Where(a => a.CustomerId == x.Customer.CustomerId)
                .Max(a => a is SpaAppointment
                    ? (DateTimeOffset?)((SpaAppointment)a).SlotStart
                    : ((HotelAppointment)a).PlannedCheckIn),
        });

        var ordered = filter.Sort switch
        {
            CustomerSort.NameAsc => projected.OrderBy(x => x.FullName).ThenBy(x => x.CustomerId),
            CustomerSort.LastAppointmentDesc => projected
                .OrderByDescending(x => x.LastAppointmentAt != null)
                .ThenByDescending(x => x.LastAppointmentAt)
                .ThenBy(x => x.CustomerId),
            _ => projected.OrderByDescending(x => x.CreatedAt).ThenBy(x => x.CustomerId),
        };

        var rows = await ordered
            .Skip((filter.Page - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .ToListAsync(ct);

        var items = rows.Select(x => new CustomerListItem(
            x.CustomerId,
            x.FullName,
            x.Phone,
            x.Email,
            x.HasAccount,
            !x.HasAccount
                ? CustomerAccountStatus.NoAccount
                : x.IsAccountActive == true
                    ? CustomerAccountStatus.Active
                    : CustomerAccountStatus.Locked,
            x.IsBookingLocked,
            x.CreatedAt,
            x.PetCount,
            x.AppointmentCount,
            x.LastAppointmentAt)).ToList();

        return new PagedResult<CustomerListItem>(items, filter.Page, filter.PageSize, total);
    }

    public async Task<CustomerCounts> GetCustomerCountsAsync(CancellationToken ct = default)
    {
        var row = await (
            from c in db.Set<Customer>().AsNoTracking()
            join u in db.Users.AsNoTracking() on c.UserId equals u.Id into users
            from u in users.DefaultIfEmpty()
            group new { c, u } by 1 into g
            select new CustomerCounts(
                g.Count(),
                g.Count(x => x.c.UserId != null && x.u!.IsActive),
                g.Count(x => x.c.UserId != null && !x.u!.IsActive),
                g.Count(x => x.c.UserId == null),
                g.Count(x => x.c.IsBookingLocked)))
            .FirstOrDefaultAsync(ct);

        return row ?? new CustomerCounts(0, 0, 0, 0, 0);
    }

    private static string EscapeLike(string value) =>
        value
            .Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal)
            .Replace("_", "\\_", StringComparison.Ordinal);

    private static string RemoveDiacritics(string value)
    {
        var normalized = value.Normalize(NormalizationForm.FormD);
        var builder = new StringBuilder(normalized.Length);
        foreach (var ch in normalized)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) == UnicodeCategory.NonSpacingMark)
                continue;

            builder.Append(ch switch
            {
                'đ' => 'd',
                'Đ' => 'D',
                _ => ch,
            });
        }

        return builder.ToString().Normalize(NormalizationForm.FormC);
    }

    public async Task<UnlockBookingResult> UnlockBookingAsync(Guid customerId, CancellationToken ct = default)
    {
        // Cập nhật có điều kiện: hai quản lý gỡ cùng lúc thì chỉ một người thành công, người còn lại nhận NotLocked.
        var updated = await db.Set<Customer>()
            .Where(c => c.CustomerId == customerId && c.IsBookingLocked)
            .ExecuteUpdateAsync(s => s
                .SetProperty(c => c.IsBookingLocked, false)
                .SetProperty(c => c.BookingLockedAt, (DateTimeOffset?)null), ct);

        if (updated > 0) return UnlockBookingResult.Unlocked;

        return await db.Set<Customer>().AsNoTracking().AnyAsync(c => c.CustomerId == customerId, ct)
            ? UnlockBookingResult.NotLocked
            : UnlockBookingResult.NotFound;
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

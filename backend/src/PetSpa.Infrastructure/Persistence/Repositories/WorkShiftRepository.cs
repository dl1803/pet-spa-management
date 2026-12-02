using Microsoft.EntityFrameworkCore;
using Npgsql;
using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Enums;
using PetSpa.Domain.Exceptions;

namespace PetSpa.Infrastructure.Persistence.Repositories;

public sealed class WorkShiftRepository(AppDbContext db) : IWorkShiftRepository
{
    public async Task<PagedResult<WorkShiftSummary>> ListAsync(WorkShiftFilter filter, CancellationToken ct = default)
    {
        var query = db.Set<WorkShift>().AsNoTracking();

        if (filter.StaffId is { } staffId)
            query = query.Where(w => w.StaffId == staffId);

        if (filter.From is { } from)
        {
            var fromUtc = from.ToUniversalTime();
            query = query.Where(w => w.ShiftEnd > fromUtc);
        }

        if (filter.To is { } to)
        {
            var toUtc = to.ToUniversalTime();
            query = query.Where(w => w.ShiftStart < toUtc);
        }

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderBy(w => w.ShiftStart)
            .ThenBy(w => w.StaffId)
            .ThenBy(w => w.ShiftId)
            .Skip((filter.Page - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .Select(w => new WorkShiftSummary(w.ShiftId, w.StaffId, w.ShiftStart, w.ShiftEnd))
            .ToListAsync(ct);

        return new PagedResult<WorkShiftSummary>(items, filter.Page, filter.PageSize, total);
    }

    public Task<WorkShift?> FindAsync(Guid shiftId, CancellationToken ct = default) =>
        db.Set<WorkShift>().FirstOrDefaultAsync(w => w.ShiftId == shiftId, ct);

    public Task<bool> IsActiveSpaStaffAsync(Guid staffId, CancellationToken ct = default) =>
        (from staff in db.Set<Staff>().AsNoTracking()
         join user in db.Users.AsNoTracking() on staff.UserId equals user.Id
         where staff.StaffId == staffId && staff.StaffRole == StaffRole.SpaStaff && user.IsActive
         select staff.StaffId)
        .AnyAsync(ct);

    public Task<bool> HasOverlapAsync(
        Guid staffId,
        DateTimeOffset shiftStart,
        DateTimeOffset shiftEnd,
        Guid? excludeShiftId = null,
        CancellationToken ct = default)
    {
        var startUtc = shiftStart.ToUniversalTime();
        var endUtc = shiftEnd.ToUniversalTime();

        var query = db.Set<WorkShift>().AsNoTracking()
            .Where(w => w.StaffId == staffId && w.ShiftStart < endUtc && w.ShiftEnd > startUtc);

        if (excludeShiftId is { } excludedId)
            query = query.Where(w => w.ShiftId != excludedId);

        return query.AnyAsync(ct);
    }

    public Task<bool> HasConfirmedSpaAppointmentInRangesAsync(
        Guid staffId,
        IReadOnlyList<(DateTimeOffset Start, DateTimeOffset End)> ranges,
        CancellationToken ct = default)
    {
        if (ranges.Count == 0)
            return Task.FromResult(false);

        var query =
            from assigned in db.Set<AppointmentStaff>().AsNoTracking()
            join appointment in db.Set<SpaAppointment>().AsNoTracking()
                on assigned.AppointmentId equals appointment.AppointmentId
            where assigned.StaffId == staffId && appointment.Status == AppointmentStatus.Confirmed
            select assigned;

        if (ranges.Count == 1)
        {
            var start = ranges[0].Start.ToUniversalTime();
            var end = ranges[0].End.ToUniversalTime();
            return query.AnyAsync(a => a.BusyFrom < end && a.BusyUntil > start, ct);
        }

        var start1 = ranges[0].Start.ToUniversalTime();
        var end1 = ranges[0].End.ToUniversalTime();
        var start2 = ranges[1].Start.ToUniversalTime();
        var end2 = ranges[1].End.ToUniversalTime();

        return query.AnyAsync(
            a => (a.BusyFrom < end1 && a.BusyUntil > start1) || (a.BusyFrom < end2 && a.BusyUntil > start2),
            ct);
    }

    public async Task AddAsync(WorkShift shift, CancellationToken ct = default)
    {
        db.Set<WorkShift>().Add(shift);
        await SaveWithOverlapGuardAsync(ct);
    }

    public Task UpdateAsync(WorkShift shift, CancellationToken ct = default) =>
        SaveWithOverlapGuardAsync(ct);

    public async Task DeleteAsync(WorkShift shift, CancellationToken ct = default)
    {
        db.Set<WorkShift>().Remove(shift);
        await db.SaveChangesAsync(ct);
    }

    private async Task SaveWithOverlapGuardAsync(CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (IsShiftOverlapViolation(ex))
        {
            throw new BusinessException(ErrorCodes.ShiftOverlap);
        }
    }

    private static bool IsShiftOverlapViolation(DbUpdateException ex) =>
        ex.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.ExclusionViolation,
            ConstraintName: "ex_shift_overlap"
        };
}

using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Exceptions;

namespace PetSpa.Application.Services.StaffManagement;

public sealed class WorkShiftService(IWorkShiftRepository shifts, IConcurrencyGuard concurrency)
{
    public Task<PagedResult<WorkShiftSummary>> ListAsync(
        Guid? staffId,
        DateTimeOffset? from,
        DateTimeOffset? to,
        int page,
        int pageSize,
        CancellationToken ct = default) =>
        shifts.ListAsync(new WorkShiftFilter(staffId, from, to, page, pageSize), ct);

    public async Task<Guid> CreateAsync(
        Guid staffId,
        DateTimeOffset shiftStart,
        DateTimeOffset shiftEnd,
        CancellationToken ct = default)
    {
        EnsureValidRange(shiftStart, shiftEnd);

        var startUtc = shiftStart.ToUniversalTime();
        var endUtc = shiftEnd.ToUniversalTime();

        return await concurrency.RunAsync(async () =>
        {
            if (!await shifts.IsActiveSpaStaffAsync(staffId, ct))
                throw new BusinessException(
                    ErrorCodes.ValidationError,
                    "Chỉ phân ca cho nhân viên spa đang hoạt động.");

            if (await shifts.HasOverlapAsync(staffId, startUtc, endUtc, excludeShiftId: null, ct))
                throw new BusinessException(ErrorCodes.ShiftOverlap);

            var shift = new WorkShift
            {
                ShiftId = Guid.NewGuid(),
                StaffId = staffId,
                ShiftStart = startUtc,
                ShiftEnd = endUtc,
            };

            await shifts.AddAsync(shift, ct);
            return shift.ShiftId;
        }, ct);
    }

    public async Task UpdateAsync(
        Guid shiftId,
        DateTimeOffset shiftStart,
        DateTimeOffset shiftEnd,
        CancellationToken ct = default)
    {
        EnsureValidRange(shiftStart, shiftEnd);

        var startUtc = shiftStart.ToUniversalTime();
        var endUtc = shiftEnd.ToUniversalTime();

        await concurrency.RunAsync(async () =>
        {
            var shift = await shifts.FindAsync(shiftId, ct)
                ?? throw new BusinessException(ErrorCodes.NotFound);

            if (await shifts.HasOverlapAsync(shift.StaffId, startUtc, endUtc, excludeShiftId: shiftId, ct))
                throw new BusinessException(ErrorCodes.ShiftOverlap);

            var removed = GetRemovedIntervals(shift.ShiftStart, shift.ShiftEnd, startUtc, endUtc);
            if (removed.Count > 0 && await shifts.HasConfirmedSpaAppointmentInRangesAsync(shift.StaffId, removed, ct))
                throw new BusinessException(ErrorCodes.ShiftHasAppointments);

            shift.ShiftStart = startUtc;
            shift.ShiftEnd = endUtc;
            await shifts.UpdateAsync(shift, ct);
        }, ct);
    }

    public async Task DeleteAsync(Guid shiftId, CancellationToken ct = default)
    {
        await concurrency.RunAsync(async () =>
        {
            var shift = await shifts.FindAsync(shiftId, ct)
                ?? throw new BusinessException(ErrorCodes.NotFound);

            if (await shifts.HasConfirmedSpaAppointmentInRangesAsync(
                shift.StaffId, [(shift.ShiftStart, shift.ShiftEnd)], ct))
            {
                throw new BusinessException(ErrorCodes.ShiftHasAppointments);
            }

            await shifts.DeleteAsync(shift, ct);
        }, ct);
    }

    private static void EnsureValidRange(DateTimeOffset shiftStart, DateTimeOffset shiftEnd)
    {
        if (shiftEnd <= shiftStart)
            throw new BusinessException(ErrorCodes.ValidationError, "Giờ kết thúc phải sau giờ bắt đầu.");
    }

    public static IReadOnlyList<(DateTimeOffset Start, DateTimeOffset End)> GetRemovedIntervals(
        DateTimeOffset oldStart,
        DateTimeOffset oldEnd,
        DateTimeOffset newStart,
        DateTimeOffset newEnd)
    {
        if (newEnd <= oldStart || newStart >= oldEnd)
            return [(oldStart, oldEnd)];

        var removed = new List<(DateTimeOffset Start, DateTimeOffset End)>(2);
        if (newStart > oldStart)
            removed.Add((oldStart, newStart));
        if (newEnd < oldEnd)
            removed.Add((newEnd, oldEnd));

        return removed;
    }
}

using PetSpa.Application.Common;
using PetSpa.Domain.Entities;

namespace PetSpa.Application.Ports;

public sealed record WorkShiftSummary(Guid ShiftId, Guid StaffId, DateTimeOffset ShiftStart, DateTimeOffset ShiftEnd);

public sealed record WorkShiftFilter(
    Guid? StaffId,
    DateTimeOffset? From,
    DateTimeOffset? To,
    int Page,
    int PageSize);

public interface IWorkShiftRepository
{
    Task<PagedResult<WorkShiftSummary>> ListAsync(WorkShiftFilter filter, CancellationToken ct = default);

    Task<WorkShift?> FindAsync(Guid shiftId, CancellationToken ct = default);

    Task<bool> IsActiveSpaStaffAsync(Guid staffId, CancellationToken ct = default);

    Task<bool> HasOverlapAsync(
        Guid staffId,
        DateTimeOffset shiftStart,
        DateTimeOffset shiftEnd,
        Guid? excludeShiftId = null,
        CancellationToken ct = default);

    Task<bool> HasConfirmedSpaAppointmentInRangesAsync(
        Guid staffId,
        IReadOnlyList<(DateTimeOffset Start, DateTimeOffset End)> ranges,
        CancellationToken ct = default);

    Task AddAsync(WorkShift shift, CancellationToken ct = default);

    Task UpdateAsync(WorkShift shift, CancellationToken ct = default);

    Task DeleteAsync(WorkShift shift, CancellationToken ct = default);
}

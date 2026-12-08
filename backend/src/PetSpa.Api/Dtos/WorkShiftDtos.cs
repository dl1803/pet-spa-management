namespace PetSpa.Api.Dtos;

public sealed record CreateWorkShiftRequest(Guid StaffId, DateTimeOffset ShiftStart, DateTimeOffset ShiftEnd);

public sealed record CreateWorkShiftResponse(Guid ShiftId);

public sealed record UpdateWorkShiftRequest(DateTimeOffset ShiftStart, DateTimeOffset ShiftEnd);

public sealed class ListWorkShiftsQuery
{
    public Guid? StaffId { get; init; }
    public DateTimeOffset? From { get; init; }
    public DateTimeOffset? To { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 20;
}

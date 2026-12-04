using PetSpa.Application.Ports;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Enums;

namespace PetSpa.Api.Dtos;

// GET /appointments?type=&status=&petId=&page=&pageSize=
public sealed class ListAppointmentsQuery
{
    public AppointmentType? Type { get; init; }
    public AppointmentStatus? Status { get; init; }
    public Guid? PetId { get; init; }
    public DateOnly? Date { get; init; }
    public bool? Overdue { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 20;
}

// Một lịch hẹn trong danh sách (khớp schema Appointment trong openapi).
// Trường chỉ có ở lịch spa hoặc chỉ có ở lịch lưu trú là null khi không áp dụng.
public record AppointmentResponse(
    Guid AppointmentId,
    AppointmentType Type,
    Guid CustomerId,
    string CustomerName,
    Guid PetId,
    string PetName,
    AppointmentStatus Status,
    CancelReason? CancelReason,
    DateTimeOffset? CancelledAt,
    SizeGroup SizeGroup,
    decimal? ActualWeightKg,
    DateTimeOffset? SlotStart,
    DateTimeOffset? SlotEnd,
    int? StaffRequired,
    DateTimeOffset? PlannedCheckIn,
    DateTimeOffset? PlannedCheckOut,
    DateTimeOffset? ActualCheckOut,
    Guid? CageId,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    public static AppointmentResponse From(Appointment appointment, string petName, string customerName)
    {
        var spa = appointment as SpaAppointment;
        var hotel = appointment as HotelAppointment;

        return new AppointmentResponse(
            appointment.AppointmentId,
            spa is not null ? AppointmentType.Spa : AppointmentType.Hotel,
            appointment.CustomerId,
            customerName,
            appointment.PetId,
            petName,
            appointment.Status,
            appointment.CancelReason,
            appointment.CancelledAt,
            appointment.SizeGroup,
            appointment.ActualWeightKg,
            spa?.SlotStart,
            spa?.SlotEnd,
            spa?.StaffRequired,
            hotel?.PlannedCheckIn,
            hotel?.PlannedCheckOut,
            hotel?.ActualCheckOut,
            hotel?.CageId,
            appointment.CreatedAt,
            appointment.UpdatedAt);
    }
}

public sealed record AppointmentServiceItemResponse(
    Guid ServiceId, string Name, bool IsDone, DateTimeOffset? DoneAt, string? Note);

public sealed record AppointmentStaffItemResponse(
    Guid StaffId, string FullName, bool IsHolding, DateTimeOffset AssignedAt);

public sealed record PendingCostConfirmationResponse(
    Guid ConfirmationId,
    decimal ActualWeightKg,
    SizeGroup NewSizeGroup,
    long OldAmount,
    long NewAmount,
    DateTimeOffset ExpiresAt);

// Chi tiết lịch hẹn (khớp schema AppointmentDetail trong openapi): các trường của lịch hẹn, thêm services, staff, pendingCostConfirmation, hasValidBeforePhoto và cageCode.
public sealed record AppointmentDetailResponse : AppointmentResponse
{
    public AppointmentDetailResponse(
        AppointmentResponse appointment,
        IReadOnlyList<AppointmentServiceItemResponse> services,
        IReadOnlyList<AppointmentStaffItemResponse> staff,
        PendingCostConfirmationResponse? pendingCostConfirmation = null,
        bool? hasValidBeforePhoto = null,
        string? cageCode = null) : base(appointment)
    {
        Services = services;
        Staff = staff;
        PendingCostConfirmation = pendingCostConfirmation;
        HasValidBeforePhoto = hasValidBeforePhoto;
        CageCode = cageCode;
    }

    public IReadOnlyList<AppointmentServiceItemResponse> Services { get; init; }
    public IReadOnlyList<AppointmentStaffItemResponse> Staff { get; init; }
    public PendingCostConfirmationResponse? PendingCostConfirmation { get; init; }
    public bool? HasValidBeforePhoto { get; init; }
    public string? CageCode { get; init; }

    public static AppointmentDetailResponse From(AppointmentDetailData data) => new(
        AppointmentResponse.From(data.Appointment, data.PetName, data.CustomerName),
        data.Services.Select(s => new AppointmentServiceItemResponse(s.ServiceId, s.Name, s.IsDone, s.DoneAt, s.Note)).ToList(),
        data.Staff.Select(s => new AppointmentStaffItemResponse(s.StaffId, s.FullName, s.IsHolding, s.AssignedAt)).ToList(),
        data.PendingCostConfirmation is { } pending
            ? new PendingCostConfirmationResponse(
                pending.ConfirmationId,
                pending.ActualWeightKg,
                pending.NewSizeGroup,
                (long)pending.OldAmount,
                (long)pending.NewAmount,
                pending.ExpiresAt)
            : null,
        data.HasValidBeforePhoto,
        data.CageCode);
}


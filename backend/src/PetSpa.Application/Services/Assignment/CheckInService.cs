using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Application.Security;
using PetSpa.Application.Services.Notifications;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Enums;
using PetSpa.Domain.Exceptions;
using PetSpa.Domain.Services;

namespace PetSpa.Application.Services.Assignment;

public sealed record WeightCheckOutcome(
    WeightCheckResult Result,
    SizeGroup? NewSizeGroup,
    decimal? OldAmount = null,
    decimal? NewAmount = null,
    DateTimeOffset? ExpiresAt = null);

public sealed record SpaCheckInResult(AppointmentStatus Status, WeightCheckOutcome WeightCheck);

public sealed class CheckInService(
    IAssignmentRepository assignments,
    IConcurrencyGuard concurrency,
    IStaffRoleReader staffRoles,
    IPetRepository pets,
    IHotelAssignmentRepository hotelAssignments,
    IHotelCatalogRepository hotelCatalog,
    ShopTimeZone shopTimeZone,
    ICostConfirmationRepository costConfirmations,
    IPaymentRepository payments = null!,
    AppointmentNotifier notifier = null!)
{
    private const int EarlyCheckInWindowMinutes = 60;

    public async Task<SpaCheckInResult> CheckInSpaAsync(
        CurrentUser user, Guid appointmentId, decimal actualWeightKg, CancellationToken ct = default)
    {
        await EnsureReceptionistOrManagerAsync(user, ct);

        var result = await concurrency.RunAsync(async () =>
        {
            await concurrency.LockAppointmentAsync(appointmentId, ct);

            var appointment = await assignments.FindSpaAppointmentAsync(appointmentId, ct)
                ?? throw new BusinessException(ErrorCodes.NotFound);

            var now = DateTimeOffset.UtcNow;
            var holdMinutes = await assignments.GetHoldMinutesAsync(ct);
            if (now > appointment.SlotStart.AddMinutes(holdMinutes) || now < appointment.SlotStart.AddMinutes(-EarlyCheckInWindowMinutes))
                throw new BusinessException(ErrorCodes.InvalidTransition);

            if (costConfirmations is not null && await costConfirmations.HasPendingAsync(appointmentId, ct))
                throw new BusinessException(ErrorCodes.CostConfirmationPending);

            appointment.Receive();
            var weightCheck = await RecordWeightAsync(
                appointment,
                actualWeightKg,
                (oldGroup, newGroup) => QuoteSpaAsync(appointmentId, oldGroup, newGroup, ct),
                ct);
            await assignments.UpdateSpaAppointmentAsync(appointment, ct);

            return new SpaCheckInResult(appointment.Status, weightCheck);
        }, ct);

        await NotifyStatusAsync(appointmentId, result.Status, ct);
        await NotifyCostConfirmationAsync(appointmentId, actualWeightKg, result.WeightCheck, ct);

        return result;
    }

    public async Task<WeightCheckOutcome> CheckHotelWeightAsync(
        CurrentUser user, Guid appointmentId, decimal actualWeightKg, CancellationToken ct = default)
    {
        await EnsureReceptionistOrManagerAsync(user, ct);

        var outcome = await concurrency.RunAsync(async () =>
        {
            await concurrency.LockAppointmentAsync(appointmentId, ct);

            var found = await hotelAssignments.FindHotelAppointmentAsync(appointmentId, ct)
                ?? throw new BusinessException(ErrorCodes.NotFound);
            var stay = found.Appointment;

            if (stay.Status != AppointmentStatus.Confirmed)
                throw new BusinessException(ErrorCodes.InvalidTransition);

            if (await costConfirmations.HasPendingAsync(appointmentId, ct))
                throw new BusinessException(ErrorCodes.CostConfirmationPending);

            var weightCheck = await RecordWeightAsync(
                stay,
                actualWeightKg,
                (oldGroup, newGroup) => QuoteStayAsync(stay, found.Species, oldGroup, newGroup, ct),
                ct);

            if (payments is not null && weightCheck.Result != WeightCheckResult.NEEDS_CONFIRMATION)
            {
                var stayAmount = weightCheck.NewAmount
                    ?? await QuoteSingleStayAsync(stay, found.Species, stay.SizeGroup, ct);
                await EnsureUnpaidStayPaymentAsync(payments, stay.AppointmentId, stayAmount, ct);
            }

            await hotelAssignments.UpdateHotelAppointmentAsync(stay, ct);

            return weightCheck;
        }, ct);

        await NotifyCostConfirmationAsync(appointmentId, actualWeightKg, outcome, ct);

        return outcome;
    }

    public async Task<AppointmentStatus> CheckInHotelAsync(
        CurrentUser user, Guid appointmentId, CancellationToken ct = default)
    {
        await EnsureReceptionistOrManagerAsync(user, ct);

        var status = await concurrency.RunAsync(async () =>
        {
            await concurrency.LockAppointmentAsync(appointmentId, ct);

            var found = await hotelAssignments.FindHotelAppointmentAsync(appointmentId, ct)
                ?? throw new BusinessException(ErrorCodes.NotFound);
            var stay = found.Appointment;

            var now = DateTimeOffset.UtcNow;
            var holdMinutes = await assignments.GetHoldMinutesAsync(ct);
            if (now > stay.PlannedCheckIn.AddMinutes(holdMinutes) || now < stay.PlannedCheckIn.AddMinutes(-EarlyCheckInWindowMinutes))
                throw new BusinessException(ErrorCodes.InvalidTransition);

            await EnsureHotelCheckInCostAndPaymentAsync(stay, ct);

            var cage = stay.CageId is { } cageId
                ? await hotelAssignments.FindCageAsync(cageId, ct)
                : null;
            if (!stay.IsCageSuitable(cage, found.Species))
                throw new BusinessException(
                    ErrorCodes.CageConflict,
                    "Chuồng đã phân không còn phù hợp với loài hoặc nhóm kích cỡ hiện tại của thú cưng, cần phân bổ lại chuồng trước khi tiếp nhận.");

            stay.CheckIn();
            await hotelAssignments.UpdateHotelAppointmentAsync(stay, ct);

            return stay.Status;
        }, ct);

        await NotifyStatusAsync(appointmentId, status, ct);

        return status;
    }

    public async Task EnsureHotelCheckInCostAndPaymentAsync(HotelAppointment stay, CancellationToken ct = default)
    {
        if (payments is null)
            throw new InvalidOperationException("CheckInService cần IPaymentRepository để kiểm tra thanh toán lưu trú.");

        if (stay.Status != AppointmentStatus.Confirmed)
            throw new BusinessException(ErrorCodes.InvalidTransition);

        if (stay.ActualWeightKg is null)
            throw new BusinessException(ErrorCodes.InvalidTransition, "Chưa đối chiếu cân nặng thực tế của thú cưng.");

        if (await costConfirmations.HasPendingAsync(stay.AppointmentId, ct))
            throw new BusinessException(ErrorCodes.CostConfirmationPending);

        var stayPayments = await payments.ListByAppointmentAsync(stay.AppointmentId, ct);
        if (!stayPayments.Any(p => p.Kind == PaymentKind.Stay && p.Status == PaymentStatus.Paid))
            throw new BusinessException(ErrorCodes.PaymentNotDue);
    }

    private async Task<WeightCheckOutcome> RecordWeightAsync(
        Appointment appointment,
        decimal actualWeightKg,
        Func<SizeGroup, SizeGroup, Task<(decimal OldAmount, decimal NewAmount)>> quoteAsync,
        CancellationToken ct)
    {
        var found = await pets.FindWithOwnerAsync(appointment.PetId, ct)
            ?? throw new BusinessException(ErrorCodes.NotFound);
        var pet = found.Pet;

        var sizeRules = await pets.GetSizeRulesAsync(pet.Species, ct);
        var tolerances = await pets.GetWeightTolerancesAsync(pet.Species, ct);

        var currentGroup = appointment.SizeGroup;
        WeightComparison comparison;
        try
        {
            comparison = WeightComparisonService.Compare(
                pet, currentGroup, actualWeightKg, sizeRules, tolerances);
        }
        catch (InvalidOperationException ex)
        {
            throw new BusinessException(ErrorCodes.ValidationError, ex.Message);
        }

        if (comparison.Result == WeightCheckResult.OK)
        {
            appointment.RecordWeight(actualWeightKg);
            UpdatePetProfile(pet, sizeRules, actualWeightKg);

            return new WeightCheckOutcome(WeightCheckResult.OK, null);
        }

        var (oldAmount, newAmount) = await quoteAsync(currentGroup, comparison.NewSizeGroup);

        if (comparison.Result == WeightCheckResult.PRICE_DECREASED)
        {
            appointment.RecordWeight(actualWeightKg, comparison.NewSizeGroup);
            UpdatePetProfile(pet, sizeRules, actualWeightKg);

            return new WeightCheckOutcome(
                WeightCheckResult.PRICE_DECREASED, comparison.NewSizeGroup, oldAmount, newAmount);
        }

        appointment.RecordWeight(actualWeightKg);

        var expiresAt = await CreateConfirmationAsync(
            appointment.AppointmentId, actualWeightKg, comparison.NewSizeGroup, oldAmount, newAmount, ct);

        return new WeightCheckOutcome(
            WeightCheckResult.NEEDS_CONFIRMATION, comparison.NewSizeGroup, oldAmount, newAmount, expiresAt);
    }

    private async Task<DateTimeOffset> CreateConfirmationAsync(
        Guid appointmentId,
        decimal actualWeightKg,
        SizeGroup newSizeGroup,
        decimal oldAmount,
        decimal newAmount,
        CancellationToken ct)
    {
        var timeoutMinutes = await costConfirmations.GetTimeoutMinutesAsync(ct);
        var now = DateTimeOffset.UtcNow;

        var confirmation = new CostConfirmation
        {
            ConfirmationId = Guid.NewGuid(),
            AppointmentId = appointmentId,
            ActualWeightKg = actualWeightKg,
            NewSizeGroup = newSizeGroup,
            OldAmount = oldAmount,
            NewAmount = newAmount,
            Status = ConfirmationStatus.Pending,
            CreatedAt = now,
            ExpiresAt = now.AddMinutes(timeoutMinutes),
        };

        costConfirmations.Add(confirmation);

        return confirmation.ExpiresAt;
    }

    private static void UpdatePetProfile(Pet pet, IReadOnlyList<SizeRule> sizeRules, decimal actualWeightKg)
    {
        pet.WeightKg = actualWeightKg;
        pet.DetermineSizeGroup(sizeRules);
    }

    private async Task<(decimal OldAmount, decimal NewAmount)> QuoteSpaAsync(
        Guid appointmentId, SizeGroup oldGroup, SizeGroup newGroup, CancellationToken ct)
    {
        var input = await assignments.GetSpaAmountInputAsync(appointmentId, ct)
            ?? throw new BusinessException(ErrorCodes.NotFound);

        try
        {
            return (
                PricingService.SpaAmount(input.Species, oldGroup, input.ServiceIds, input.Pricing),
                PricingService.SpaAmount(input.Species, newGroup, input.ServiceIds, input.Pricing));
        }
        catch (InvalidOperationException ex)
        {
            throw new BusinessException(ErrorCodes.ValidationError, ex.Message);
        }
    }

    private async Task<decimal> QuoteSingleStayAsync(
        HotelAppointment stay, Species species, SizeGroup sizeGroup, CancellationToken ct)
    {
        var checkInDate = shopTimeZone.ToLocal(stay.PlannedCheckIn).Date;
        var checkOutDate = shopTimeZone.ToLocal(stay.PlannedCheckOut).Date;
        var pricing = await hotelCatalog.ListPricingAsync(ct);

        try
        {
            return PricingService.StayAmount(species, sizeGroup, checkInDate, checkOutDate, pricing);
        }
        catch (Exception ex) when (ex is InvalidOperationException or ArgumentException)
        {
            throw new BusinessException(ErrorCodes.ValidationError, ex.Message);
        }
    }

    internal static async Task EnsureUnpaidStayPaymentAsync(
        IPaymentRepository payments, Guid appointmentId, decimal amount, CancellationToken ct)
    {
        var existing = (await payments.ListByAppointmentAsync(appointmentId, ct))
            .FirstOrDefault(p => p.Kind == PaymentKind.Stay);

        if (existing is null)
        {
            payments.Add(new Payment
            {
                PaymentId = Guid.NewGuid(),
                AppointmentId = appointmentId,
                Kind = PaymentKind.Stay,
                Amount = amount,
                Status = PaymentStatus.Unpaid,
            });
            return;
        }

        if (existing.Status == PaymentStatus.Unpaid)
        {
            var tracked = await payments.FindForUpdateAsync(existing.PaymentId, ct);
            if (tracked is not null && tracked.Payment.Status == PaymentStatus.Unpaid)
                tracked.Payment.Amount = amount;
        }
    }

    private async Task<(decimal OldAmount, decimal NewAmount)> QuoteStayAsync(
        HotelAppointment stay, Species species, SizeGroup oldGroup, SizeGroup newGroup, CancellationToken ct)
    {
        var checkInDate = shopTimeZone.ToLocal(stay.PlannedCheckIn).Date;
        var checkOutDate = shopTimeZone.ToLocal(stay.PlannedCheckOut).Date;
        var pricing = await hotelCatalog.ListPricingAsync(ct);

        try
        {
            return (
                PricingService.StayAmount(species, oldGroup, checkInDate, checkOutDate, pricing),
                PricingService.StayAmount(species, newGroup, checkInDate, checkOutDate, pricing));
        }
        catch (Exception ex) when (ex is InvalidOperationException or ArgumentException)
        {
            throw new BusinessException(ErrorCodes.ValidationError, ex.Message);
        }
    }

    private async Task NotifyStatusAsync(Guid appointmentId, AppointmentStatus status, CancellationToken ct)
    {
        if (notifier is null) return;

        await notifier.StatusChangedAsync(appointmentId, status, ct);
    }

    private async Task NotifyCostConfirmationAsync(
        Guid appointmentId, decimal actualWeightKg, WeightCheckOutcome weightCheck, CancellationToken ct)
    {
        if (notifier is null) return;

        if (weightCheck is { Result: WeightCheckResult.NEEDS_CONFIRMATION, NewAmount: { } newAmount, ExpiresAt: { } expiresAt })
            await notifier.CostConfirmationRequestedAsync(appointmentId, actualWeightKg, newAmount, expiresAt, ct);
    }

    private async Task EnsureReceptionistOrManagerAsync(CurrentUser user, CancellationToken ct)
    {
        if (user.Role == UserRole.Manager) return;

        if (user.Role == UserRole.Staff
            && await staffRoles.GetStaffRoleAsync(user.UserId, ct) == StaffRole.Receptionist)
            return;

        throw new BusinessException(ErrorCodes.Forbidden);
    }
}

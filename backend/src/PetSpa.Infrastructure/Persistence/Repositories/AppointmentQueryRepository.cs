using Microsoft.EntityFrameworkCore;
using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Enums;

namespace PetSpa.Infrastructure.Persistence.Repositories;

// Adapter của IAppointmentQueryRepository.
public sealed class AppointmentQueryRepository(AppDbContext db, ShopTimeZone shopTimeZone) : IAppointmentQueryRepository
{
    public async Task<PagedResult<AppointmentListItem>> ListByCustomerUserAsync(
        Guid customerUserId, AppointmentType? type, AppointmentStatus? status, Guid? petId, DateOnly? date, int page, int pageSize,
        CancellationToken ct = default, bool? overdue = null)
    {
        var appointments = db.Set<Appointment>().AsNoTracking();

        if (type == AppointmentType.Spa) appointments = appointments.Where(a => a is SpaAppointment);
        else if (type == AppointmentType.Hotel) appointments = appointments.Where(a => a is HotelAppointment);

        if (status is { } wantedStatus) appointments = appointments.Where(a => a.Status == wantedStatus);

        if (petId is { } wantedPetId) appointments = appointments.Where(a => a.PetId == wantedPetId);

        appointments = WhereInDay(appointments, date, type);
        appointments = WhereOverdue(appointments, overdue);

        // Phạm vi theo token (BR-16): chỉ lịch của khách có Customer.UserId trùng người gọi.
        var query =
            from a in appointments
            join c in db.Set<Customer>() on a.CustomerId equals c.CustomerId
            join p in db.Set<Pet>() on a.PetId equals p.PetId
            where c.UserId == customerUserId
            select new { Appointment = a, PetName = p.Name, CustomerName = c.FullName };

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderByDescending(x => x.Appointment.CreatedAt)
            .ThenByDescending(x => x.Appointment.AppointmentId)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var items = await MapListItemsAsync(rows.Select(r => (r.Appointment, r.PetName, r.CustomerName)), ct);
        return new PagedResult<AppointmentListItem>(items, page, pageSize, total);
    }

    public async Task<PagedResult<AppointmentListItem>> ListAllAsync(
        AppointmentType? type, AppointmentStatus? status, Guid? petId, DateOnly? date, int page, int pageSize,
        CancellationToken ct = default, bool? overdue = null)
    {
        var appointments = db.Set<Appointment>().AsNoTracking();

        if (type == AppointmentType.Spa) appointments = appointments.Where(a => a is SpaAppointment);
        else if (type == AppointmentType.Hotel) appointments = appointments.Where(a => a is HotelAppointment);

        if (status is { } wantedStatus) appointments = appointments.Where(a => a.Status == wantedStatus);

        if (petId is { } wantedPetId) appointments = appointments.Where(a => a.PetId == wantedPetId);

        appointments = WhereInDay(appointments, date, type);
        appointments = WhereOverdue(appointments, overdue);

        var query =
            from a in appointments
            join c in db.Set<Customer>() on a.CustomerId equals c.CustomerId
            join p in db.Set<Pet>() on a.PetId equals p.PetId
            select new { Appointment = a, PetName = p.Name, CustomerName = c.FullName };

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderBy(x => x.Appointment.CreatedAt)
            .ThenBy(x => x.Appointment.AppointmentId)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var items = await MapListItemsAsync(rows.Select(r => (r.Appointment, r.PetName, r.CustomerName)), ct);
        return new PagedResult<AppointmentListItem>(items, page, pageSize, total);
    }

    public async Task<PagedResult<AppointmentListItem>> ListBySpaStaffUserAsync(
        Guid staffUserId, AppointmentType? type, AppointmentStatus? status, Guid? petId, DateOnly? date, int page, int pageSize,
        CancellationToken ct = default, bool? overdue = null)
    {
        var appointments = db.Set<Appointment>().AsNoTracking();

        if (type == AppointmentType.Spa) appointments = appointments.Where(a => a is SpaAppointment);
        else if (type == AppointmentType.Hotel) appointments = appointments.Where(a => a is HotelAppointment);

        if (status is { } wantedStatus) appointments = appointments.Where(a => a.Status == wantedStatus);

        if (petId is { } wantedPetId) appointments = appointments.Where(a => a.PetId == wantedPetId);

        appointments = WhereInDay(appointments, date, AppointmentType.Spa);
        appointments = WhereOverdue(appointments, overdue);

        var query =
            from a in appointments
            join assignment in db.Set<AppointmentStaff>() on a.AppointmentId equals assignment.AppointmentId
            join staff in db.Set<Staff>() on assignment.StaffId equals staff.StaffId
            join p in db.Set<Pet>() on a.PetId equals p.PetId
            join c in db.Set<Customer>() on a.CustomerId equals c.CustomerId
            where staff.UserId == staffUserId
                && a.Status != AppointmentStatus.Pending
                && (assignment.IsHolding || a.Status == AppointmentStatus.Completed)
            select new { Appointment = a, PetName = p.Name, CustomerName = c.FullName };

        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderBy(x => x.Appointment.CreatedAt)
            .ThenBy(x => x.Appointment.AppointmentId)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var items = await MapListItemsAsync(rows.Select(r => (r.Appointment, r.PetName, r.CustomerName)), ct);
        return new PagedResult<AppointmentListItem>(items, page, pageSize, total);
    }

    public Task<bool> IsAssignedToSpaStaffAsync(Guid appointmentId, Guid staffUserId, CancellationToken ct = default) =>
        (from assignment in db.Set<AppointmentStaff>().AsNoTracking()
         join appointment in db.Set<Appointment>().AsNoTracking() on assignment.AppointmentId equals appointment.AppointmentId
         join staff in db.Set<Staff>().AsNoTracking() on assignment.StaffId equals staff.StaffId
         where assignment.AppointmentId == appointmentId
             && staff.UserId == staffUserId
             && appointment.Status != AppointmentStatus.Pending
             && (assignment.IsHolding || appointment.Status == AppointmentStatus.Completed)
         select assignment.AppointmentId)
        .AnyAsync(ct);

    public async Task<AppointmentDetailData?> FindDetailAsync(Guid appointmentId, CancellationToken ct = default)
    {
        var row = await (
            from a in db.Set<Appointment>().AsNoTracking()
            join c in db.Set<Customer>() on a.CustomerId equals c.CustomerId
            join p in db.Set<Pet>() on a.PetId equals p.PetId
            where a.AppointmentId == appointmentId
            select new { Appointment = a, OwnerUserId = c.UserId, PetName = p.Name, CustomerName = c.FullName })
            .FirstOrDefaultAsync(ct);

        if (row is null) return null;

        var pendingConfirmation = await db.Set<CostConfirmation>().AsNoTracking()
            .Where(c => c.AppointmentId == appointmentId && c.Status == ConfirmationStatus.Pending)
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new PendingCostConfirmationData(
                c.ConfirmationId, c.ActualWeightKg, c.NewSizeGroup, c.OldAmount, c.NewAmount, c.ExpiresAt))
            .FirstOrDefaultAsync(ct);

        // Dịch vụ và nhân viên chỉ có ở lịch spa.
        if (row.Appointment is not SpaAppointment)
        {
            string? cageCode = null;
            if (row.Appointment is HotelAppointment { CageId: { } cageId })
            {
                cageCode = await db.Set<Cage>().AsNoTracking()
                    .Where(c => c.CageId == cageId)
                    .Select(c => c.Code)
                    .FirstOrDefaultAsync(ct);
            }

            return new AppointmentDetailData(
                row.Appointment, row.OwnerUserId, row.PetName, [], [], row.CustomerName, pendingConfirmation,
                CageCode: cageCode);
        }

        var serviceRows = await (
            from s in db.Set<AppointmentService>().AsNoTracking()
            join sv in db.Set<Service>() on s.ServiceId equals sv.ServiceId
            where s.AppointmentId == appointmentId
            orderby sv.Name, sv.ServiceId
            select new { s.ServiceId, sv.Name, s.IsDone, s.DoneAt, s.Note })
            .ToListAsync(ct);

        var staffRows = await (
            from s in db.Set<AppointmentStaff>().AsNoTracking()
            join st in db.Set<Staff>() on s.StaffId equals st.StaffId
            where s.AppointmentId == appointmentId
            orderby s.AssignedAt, s.StaffId
            select new { s.StaffId, st.FullName, s.IsHolding, s.AssignedAt })
            .ToListAsync(ct);

        var validityDays = await AppointmentPhotoRepository.GetValidityDaysAsync(db, ct);
        var latestBeforePhoto = await AppointmentPhotoRepository.FindLatestBeforePhotoUploadedAtByPetAsync(
            db, row.Appointment.PetId, ct);
        var hasValidBeforePhoto = SpaAppointment.IsBeforePhotoValid(
            latestBeforePhoto, validityDays, DateTimeOffset.UtcNow);

        return new AppointmentDetailData(
            row.Appointment,
            row.OwnerUserId,
            row.PetName,
            serviceRows.Select(r => new AppointmentServiceLine(r.ServiceId, r.Name, r.IsDone, r.DoneAt, r.Note)).ToList(),
            staffRows.Select(r => new AppointmentStaffLine(r.StaffId, r.FullName, r.IsHolding, r.AssignedAt)).ToList(),
            row.CustomerName,
            pendingConfirmation,
            hasValidBeforePhoto);
    }

    public Task<AppointmentType?> FindTypeAsync(Guid appointmentId, CancellationToken ct = default) =>
        db.Set<Appointment>().AsNoTracking()
            .Where(a => a.AppointmentId == appointmentId)
            .Select(a => (AppointmentType?)(a is SpaAppointment ? AppointmentType.Spa : AppointmentType.Hotel))
            .FirstOrDefaultAsync(ct);

    internal IQueryable<Appointment> WhereInDay(IQueryable<Appointment> appointments, DateOnly? date, AppointmentType? type)
    {
        if (date is not { } day) return appointments;

        var dayStart = shopTimeZone.ToUtc(day, TimeOnly.MinValue);
        var dayEnd = shopTimeZone.ToUtc(day.AddDays(1), TimeOnly.MinValue);

        IQueryable<Guid> SpaIds() => db.Set<SpaAppointment>().AsNoTracking()
            .Where(s => s.SlotStart >= dayStart && s.SlotStart < dayEnd)
            .Select(s => s.AppointmentId);

        IQueryable<Guid> StayIds() => db.Set<HotelAppointment>().AsNoTracking()
            .Where(h => h.PlannedCheckIn < dayEnd && h.PlannedCheckOut > dayStart)
            .Select(h => h.AppointmentId);

        if (type == AppointmentType.Spa)
        {
            var spaIds = SpaIds();
            return appointments.Where(a => spaIds.Contains(a.AppointmentId));
        }

        if (type == AppointmentType.Hotel)
        {
            var stayIds = StayIds();
            return appointments.Where(a => stayIds.Contains(a.AppointmentId));
        }

        var allSpaIds = SpaIds();
        var allStayIds = StayIds();
        return appointments.Where(a => allSpaIds.Contains(a.AppointmentId) || allStayIds.Contains(a.AppointmentId));
    }

    internal IQueryable<Appointment> WhereOverdue(IQueryable<Appointment> appointments, bool? overdue)
    {
        if (overdue != true) return appointments;

        var now = DateTimeOffset.UtcNow;
        var overdueStayIds = db.Set<HotelAppointment>().AsNoTracking()
            .Where(h => h.Status == AppointmentStatus.InStay && h.PlannedCheckOut < now)
            .Select(h => h.AppointmentId);

        return appointments.Where(a => overdueStayIds.Contains(a.AppointmentId));
    }

    private async Task<List<AppointmentListItem>> MapListItemsAsync(
        IEnumerable<(Appointment Appointment, string PetName, string CustomerName)> rows,
        CancellationToken ct)
    {
        var rowList = rows.ToList();
        var cageIds = rowList
            .Select(r => r.Appointment)
            .OfType<HotelAppointment>()
            .Where(h => h.CageId is not null)
            .Select(h => h.CageId!.Value)
            .Distinct()
            .ToList();

        var cageCodes = cageIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.Set<Cage>().AsNoTracking()
                .Where(c => cageIds.Contains(c.CageId))
                .ToDictionaryAsync(c => c.CageId, c => c.Code, ct);

        return rowList.Select(r => new AppointmentListItem(
            r.Appointment,
            r.PetName,
            r.CustomerName,
            r.Appointment is HotelAppointment { CageId: { } cageId } && cageCodes.TryGetValue(cageId, out var code)
                ? code
                : null)).ToList();
    }
}


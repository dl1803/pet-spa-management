using Microsoft.Extensions.DependencyInjection;
using PetSpa.Application.Ports;
using PetSpa.Application.Services;
using PetSpa.Application.Services.Assignment;
using PetSpa.Application.Services.Auth;
using PetSpa.Application.Services.Booking;
using PetSpa.Application.Services.Config;
using PetSpa.Application.Services.Notifications;
using PetSpa.Application.Services.Payments;
using PetSpa.Application.Services.Pets;
using PetSpa.Application.Services.StaffManagement;

namespace PetSpa.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<PetService>();
        services.AddScoped<StaffService>();
        services.AddScoped<WorkShiftService>();
        services.AddScoped<ServiceCatalogService>();
        services.AddScoped<HotelCatalogService>();
        services.AddScoped<BookingService>();
        services.AddScoped<AccountService>();
        services.AddScoped<AccountChallengeService>();
        services.AddScoped<AuthService>();
        services.AddScoped<NotificationService>();
        services.AddScoped<AppointmentNotifier>();
        services.AddScoped<AppointmentQueryService>();
        services.AddScoped<PaymentService>(sp => new PaymentService(
            sp.GetRequiredService<IPaymentRepository>(),
            () => sp.GetRequiredService<IPaymentGateway>(),
            sp.GetRequiredService<IConcurrencyGuard>(),
            sp.GetRequiredService<IStaffRoleReader>(),
            sp.GetRequiredService<ICostConfirmationRepository>(),
            sp.GetRequiredService<AppointmentQueryService>(),
            sp.GetRequiredService<AppointmentNotifier>()));
        services.AddScoped<AssignmentService>();
        services.AddScoped<CheckInService>();
        services.AddScoped<CheckOutService>();
        services.AddScoped<CostConfirmationService>();
        services.AddScoped<AppointmentPhotoService>(sp => new AppointmentPhotoService(
            sp.GetRequiredService<IAppointmentQueryRepository>(),
            sp.GetRequiredService<IAppointmentPhotoRepository>(),
            () => sp.GetRequiredService<IPhotoStorage>(),
            sp.GetRequiredService<IConcurrencyGuard>(),
            sp.GetRequiredService<IStaffRoleReader>()));
        services.AddScoped<AppointmentProgressService>();
        services.AddScoped<HotelAssignmentService>();
        services.AddScoped<HotelBookingService>();
        services.AddScoped<AppointmentChangeService>();
        services.AddScoped<AppointmentInterventionService>();
        services.AddScoped<AutoCancellationService>();
        services.AddScoped<NoShowStatisticsService>();
        services.AddScoped<SystemConfigService>();
        return services;
    }
}

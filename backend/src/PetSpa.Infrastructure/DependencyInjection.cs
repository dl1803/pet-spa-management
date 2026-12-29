using System.Reflection;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Application.Security;
using PetSpa.Infrastructure.Identity;
using PetSpa.Infrastructure.Payments.Vnpay;
using PetSpa.Infrastructure.Persistence;
using PetSpa.Infrastructure.Persistence.Repositories;
using PetSpa.Infrastructure.Storage;

namespace PetSpa.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration config)
    {
        var connectionString = config.GetConnectionString("Default")
            ?? throw new InvalidOperationException("Thiếu biến môi trường ConnectionStrings__Default.");

        // Chừa kết nối cho các tác vụ khác trên PostgreSQL nhỏ. Tôn trọng cấu hình riêng của từng môi trường.
        var database = new Npgsql.NpgsqlConnectionStringBuilder(connectionString);
        if (!database.ShouldSerialize(nameof(database.MaxPoolSize)))
            database.MaxPoolSize = Math.Max(8, database.MinPoolSize);
        services.AddDbContext<AppDbContext>(o => o.UseNpgsql(database.ConnectionString));

        services.AddDataProtection();
        services.AddHttpContextAccessor();

        services.AddIdentityCore<AppUser>()
            .AddEntityFrameworkStores<AppDbContext>()
            .AddDefaultTokenProviders();

        var jwt = config.GetSection("Jwt").Get<JwtOptions>() ?? new JwtOptions();

        var isDevelopmentOrDesignTime =
            string.Equals(Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT"), "Development", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(config["ASPNETCORE_ENVIRONMENT"], "Development", StringComparison.OrdinalIgnoreCase) ||
            Assembly.GetEntryAssembly()?.GetName().Name?.Equals("ef", StringComparison.OrdinalIgnoreCase) == true;

        if (Encoding.UTF8.GetByteCount(jwt.SigningKey) < 32)
        {
            if (isDevelopmentOrDesignTime)
            {
                // Fallback key cho môi trường Development / Design-time (dotnet ef) để không phụ thuộc secret
                jwt.SigningKey = "DevelopmentFallbackSecretKey_MustBeAtLeast32BytesLong!";
            }
            else
            {
                throw new InvalidOperationException("Thiếu hoặc quá ngắn biến môi trường Jwt__SigningKey (tối thiểu 32 ký tự).");
            }
        }

        if (jwt.AccessTokenMinutes <= 0 || jwt.RefreshTokenDays <= 0)
            throw new InvalidOperationException("Jwt__AccessTokenMinutes và Jwt__RefreshTokenDays phải lớn hơn 0.");
        var challengeOptions = config.GetSection("AccountChallenge").Get<AccountChallengeOptions>() ?? new AccountChallengeOptions();
        if (Encoding.UTF8.GetByteCount(challengeOptions.HmacSecret) < 32)
        {
            if (isDevelopmentOrDesignTime)
            {
                challengeOptions.HmacSecret = "DevelopmentFallbackChallengeHmacSecret_AtLeast32Bytes!";
            }
            else
            {
                throw new InvalidOperationException("Thiếu hoặc quá ngắn biến môi trường AccountChallenge__HmacSecret (tối thiểu 32 ký tự).");
            }
        }
        if (challengeOptions.CodeTtlMinutes <= 0 || challengeOptions.MaxFailedAttempts <= 0)
            throw new InvalidOperationException("AccountChallenge__CodeTtlMinutes và AccountChallenge__MaxFailedAttempts phải lớn hơn 0.");
        services.AddSingleton(challengeOptions);

        services.AddSingleton(jwt);
        var shopTimeZoneId = config["App:TimeZone"] ?? "Asia/Ho_Chi_Minh";
        services.AddSingleton(new ShopTimeZone(TimeZoneInfo.FindSystemTimeZoneById(shopTimeZoneId)));

        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                // Giữ nguyên tên claim "sub", "role" như trong token (không đổi sang tên dài của Microsoft).
                options.MapInboundClaims = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.SigningKey)),
                    ValidAlgorithms = new[] { SecurityAlgorithms.HmacSha256 },
                    ValidateIssuer = false,    // chỉ một backend vừa phát hành vừa kiểm tra token
                    ValidateAudience = false,
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.Zero, // hết hạn đúng thời điểm, không cộng thêm 5 phút
                    NameClaimType = TokenClaims.UserId,
                    RoleClaimType = TokenClaims.Role,
                };

                // Mỗi request đã xác thực kiểm tra thêm AppUser.IsActive (FR-STF-03) và SessionVersion (claim sv).
                // Token hợp lệ nhưng thiếu sv, sv lệch hoặc tài khoản bị vô hiệu hóa -> xác thực thất bại -> 401.
                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = async context =>
                    {
                        var identity = context.HttpContext.RequestServices.GetRequiredService<IIdentityTokenService>();
                        var userIdText = context.Principal?.FindFirst(TokenClaims.UserId)?.Value;
                        var versionText = context.Principal?.FindFirst(TokenClaims.SessionVersion)?.Value;

                        if (!Guid.TryParse(userIdText, out var userId)
                            || !int.TryParse(versionText, out var sessionVersion)
                            || !await identity.IsSessionValidAsync(userId, sessionVersion, context.HttpContext.RequestAborted))
                        {
                            context.Fail("Tài khoản không hợp lệ, phiên đã hết hiệu lực hoặc tài khoản đã bị vô hiệu hóa.");
                        }
                    },
                };
            });

        services.AddScoped<IIdentityTokenService, IdentityTokenService>();
        services.AddScoped<IAccountAuditLogger, AccountAuditLogger>();
        services.AddScoped<IAccountChallengeRepository, AccountChallengeRepository>();
        services.AddScoped<IStaffRoleReader, StaffRoleReader>();
        services.AddScoped<IPetRepository, PetRepository>();
        services.AddScoped<IStaffRepository, StaffRepository>();
        services.AddScoped<IWorkShiftRepository, WorkShiftRepository>();
        services.AddScoped<IServiceCatalogRepository, ServiceCatalogRepository>();
        services.AddScoped<IHotelCatalogRepository, HotelCatalogRepository>();
        services.AddScoped<ISpaScheduleRepository, SpaScheduleRepository>();
        services.AddScoped<IAssignmentRepository, AssignmentRepository>();
        services.AddScoped<IHotelBookingRepository, HotelBookingRepository>();
        services.AddScoped<IHotelAssignmentRepository, HotelAssignmentRepository>();
        services.AddScoped<IAppointmentChangeRepository, AppointmentChangeRepository>();
        services.AddScoped<ICostConfirmationRepository, CostConfirmationRepository>();
        services.AddScoped<IAutoCancellationRepository, AutoCancellationRepository>();
        services.AddScoped<INoShowStatisticsRepository, NoShowStatisticsRepository>();
        services.AddScoped<IConcurrencyGuard, PostgresConcurrencyGuard>();
        services.AddScoped<IAccountRepository, AccountRepository>();
        services.AddScoped<INotificationRepository, NotificationRepository>();
        services.AddScoped<IAppointmentNotificationReader, AppointmentNotificationReader>();
        services.AddScoped<IAppointmentQueryRepository, AppointmentQueryRepository>();
        services.AddScoped<IPaymentRepository, PaymentRepository>();
        services.AddScoped<IAppointmentPhotoRepository, AppointmentPhotoRepository>();
        services.AddScoped<IAppointmentProgressRepository, AppointmentProgressRepository>();
        services.AddScoped<ISystemConfigRepository, SystemConfigRepository>();
        services.AddScoped<IPaymentGateway>(_ => new VnpayPaymentGateway(
            config.GetSection("Payment:Vnpay").Get<VnpayOptions>() ?? new VnpayOptions()));
        services.AddSingleton(config.GetSection("Storage").Get<StorageOptions>() ?? new StorageOptions());
        // Làm mới kết nối nhàn rỗi sớm hơn mốc đóng của Supabase/Cloudflare để tránh ResponseEnded/EOF.
        services.AddHttpClient<IPhotoStorage, SupabasePhotoStorage>()
            .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
            {
                PooledConnectionLifetime = TimeSpan.FromMinutes(2),
                PooledConnectionIdleTimeout = TimeSpan.FromSeconds(20),
                ConnectTimeout = TimeSpan.FromSeconds(10),
            });

        return services;
    }
}

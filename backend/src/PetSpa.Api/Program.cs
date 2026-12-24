using System.Reflection;
using System.Text.Json.Serialization;
using FluentValidation;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.OpenApi.Models;
using PetSpa.Api.Filters;
using PetSpa.Api.Middleware;
using PetSpa.Api.Security;
using PetSpa.Application;
using PetSpa.Domain.Exceptions;
using PetSpa.Infrastructure;
using PetSpa.Infrastructure.Persistence;
using PetSpa.Infrastructure.Storage;
using Serilog;
using Serilog.Events;

DotEnv.Load();

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((context, configuration) => configuration
    .ReadFrom.Configuration(context.Configuration)
    .MinimumLevel.Override("Microsoft.AspNetCore", LogEventLevel.Warning)
    .WriteTo.Console());

builder.Services.AddControllers(options =>
    {
        options.Filters.Add<ValidationFilter>();
        // Để FluentValidation là nơi duy nhất kiểm tra trường bắt buộc.
        options.SuppressImplicitRequiredAttributeForNonNullableReferenceTypes = true;
    })
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    })
    .ConfigureApiBehaviorOptions(options =>
    {
        // Body sai định dạng JSON hoặc sai kiểu dữ liệu: trả cùng error envelope VALIDATION_ERROR qua middleware.
        options.InvalidModelStateResponseFactory = _ =>
            throw new BusinessException(ErrorCodes.ValidationError, "Dữ liệu gửi lên không hợp lệ hoặc sai định dạng.");
    });

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddPetSpaAuthorization();
var allowedOrigins = (builder.Configuration["Cors:AllowedOrigins"] ?? string.Empty)
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
    .Select(o => o.TrimEnd('/'))
    .ToArray();

builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy => policy
        .WithOrigins(allowedOrigins)
        .AllowAnyHeader()
        .AllowAnyMethod()
        .WithExposedHeaders("Retry-After")));
builder.Services.AddValidatorsFromAssemblyContaining<ValidationFilter>();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddPetSpaRateLimiting(builder.Configuration);
builder.Services.AddSingleton(builder.Configuration.GetSection("Jobs").Get<JobsOptions>() ?? new JobsOptions());
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();
});
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Pet Spa Management API",
        Version = "v1",
        Description = "Backend phục vụ Web Khách hàng, Web Nhân viên và Web Quản lý."
    });

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Nhập JWT token (Swagger tự thêm tiền tố Bearer)."
    });

    options.OperationFilter<AuthorizeOperationFilter>();

    var xmlFile = $"{Assembly.GetExecutingAssembly().GetName().Name}.xml";
    options.IncludeXmlComments(Path.Combine(AppContext.BaseDirectory, xmlFile));
});

var app = builder.Build();

await app.Services.SeedDatabaseAsync();

if (!SupabasePhotoStorage.IsConfigured(app.Services.GetRequiredService<StorageOptions>()))
{
    app.Logger.LogWarning(
        "Thiếu hoặc sai cấu hình Storage__Url, Storage__ServiceKey, Storage__Bucket; các thao tác tải lên hoặc tạo đường dẫn tạm thời cho ảnh minh chứng sẽ trả HTTP 503.");
}

app.UseForwardedHeaders();
app.UseSerilogRequestLogging();
app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment() || builder.Configuration.GetValue<bool>("Swagger:Enabled"))
{
    app.UseSwagger();
    app.UseSwaggerUI(options => options.SwaggerEndpoint("/swagger/v1/swagger.json", "Pet Spa API v1"));
}

app.UseHttpsRedirection();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapMethods("/health", ["GET", "HEAD"], () => Results.Ok(new { status = "ok" })).AllowAnonymous();
app.MapControllers();

app.Run();

static class DotEnv
{
    public static void Load()
    {
        static string? FindEnvFile(string startPath)
        {
            var dir = new DirectoryInfo(startPath);
            while (dir is not null)
            {
                var atDir = Path.Combine(dir.FullName, ".env");
                if (File.Exists(atDir)) return atDir;

                var atBackend = Path.Combine(dir.FullName, "backend", ".env");
                if (File.Exists(atBackend)) return atBackend;

                dir = dir.Parent;
            }
            return null;
        }

        var envFile = FindEnvFile(Directory.GetCurrentDirectory()) ?? FindEnvFile(AppContext.BaseDirectory);
        if (envFile is null) return;

        foreach (var line in File.ReadAllLines(envFile))
        {
            var trimmed = line.Trim();
            if (string.IsNullOrWhiteSpace(trimmed) || trimmed.StartsWith('#')) continue;

            var separatorIndex = trimmed.IndexOf('=');
            if (separatorIndex <= 0) continue;

            var key = trimmed[..separatorIndex].Trim();
            var value = trimmed[(separatorIndex + 1)..].Trim();

            if (value.Length >= 2 && ((value.StartsWith('"') && value.EndsWith('"')) || (value.StartsWith('\'') && value.EndsWith('\''))))
                value = value[1..^1];

            if (!string.IsNullOrEmpty(value) && Environment.GetEnvironmentVariable(key) is null)
            {
                Environment.SetEnvironmentVariable(key, value);
            }
        }
    }
}

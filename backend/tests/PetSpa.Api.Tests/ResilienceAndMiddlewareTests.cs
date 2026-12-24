using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using PetSpa.Api.Middleware;
using PetSpa.Application;
using PetSpa.Application.Ports;
using PetSpa.Application.Security;
using PetSpa.Application.Services.Assignment;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Enums;
using PetSpa.Infrastructure;
using PetSpa.Infrastructure.Storage;

internal static class ResilienceAndMiddlewareTests
{
    public static (string Name, Func<Task> Run)[] All =>
    [
        ("ExceptionHandlingMiddleware treats client-aborted OperationCanceledException as 499 without error log", async () =>
        {
            using var abortedCts = new CancellationTokenSource();
            abortedCts.Cancel();
            var logger = new RecordingMiddlewareLogger();

            var (status1, body1) = await RunMiddlewareAsync(
                _ => throw new TaskCanceledException("Query cancelled by client."),
                abortedCts.Token,
                logger);
            Check(status1 == 499, $"Expected status 499 for client-aborted TaskCanceledException, got {status1}.");
            Check(body1.Length == 0, "Client-aborted request must not write an error body.");

            var (status2, body2) = await RunMiddlewareAsync(
                _ => throw new InvalidOperationException("Wrapped Npgsql cancel", new OperationCanceledException()),
                abortedCts.Token,
                logger);
            Check(status2 == 499, $"Expected status 499 for wrapped OperationCanceledException when RequestAborted, got {status2}.");
            Check(body2.Length == 0, "Wrapped client-aborted request must not write an error body.");

            Check(logger.Levels.All(l => l != LogLevel.Error),
                "Client-aborted requests must never be logged as Error.");
            Check(logger.Levels.Count(l => l == LogLevel.Information) == 2,
                "Client-aborted requests must be logged at Information level.");
        }),
        ("ExceptionHandlingMiddleware still logs 500 when OperationCanceledException occurs without RequestAborted", async () =>
        {
            using var activeCts = new CancellationTokenSource();
            var logger = new RecordingMiddlewareLogger();

            var (status, body) = await RunMiddlewareAsync(
                _ => throw new TaskCanceledException("Internal HttpClient timeout."),
                activeCts.Token,
                logger);

            Check(status == 500, $"Expected status 500 for non-aborted cancellation/timeout, got {status}.");
            Check(logger.Levels.Contains(LogLevel.Error),
                "Internal timeout cancellation must still be logged as Error.");

            using var doc = JsonDocument.Parse(body);
            Check(doc.RootElement.GetProperty("status").GetInt32() == 500, "JSON status must be 500.");
        }),
        ("ExceptionHandlingMiddleware suppresses client-aborted OperationCanceledException even after response started", async () =>
        {
            using var abortedCts = new CancellationTokenSource();
            abortedCts.Cancel();
            var logger = new RecordingMiddlewareLogger();
            var middleware = new ExceptionHandlingMiddleware(async ctx =>
            {
                await ctx.Response.WriteAsync("partial");
                throw new OperationCanceledException(abortedCts.Token);
            }, logger);

            var context = new DefaultHttpContext { RequestAborted = abortedCts.Token };
            var bodyStream = new MemoryStream();
            context.Response.Body = bodyStream;
            context.Features.Set<IHttpResponseFeature>(new StartedResponseFeature(bodyStream));

            await middleware.InvokeAsync(context);

            Check(logger.Levels.All(l => l != LogLevel.Error),
                "Client-aborted cancellation after response started must not log Error.");
        }),
        ("SupabasePhotoStorage.CreateTemporaryUrlsAsync retries transient HttpRequestException and gateway 5xx then succeeds", async () =>
        {
            var attempt = 0;
            var handler = new AsyncHttpHandler((_, _) =>
            {
                attempt++;
                if (attempt == 1)
                    throw new HttpRequestException("SSL connection error", new IOException("Received an unexpected EOF or 0 bytes from the transport stream."));
                if (attempt == 2)
                    return Task.FromResult(new HttpResponseMessage(HttpStatusCode.BadGateway) { Content = new StringContent("bad gateway") });

                return Task.FromResult(JsonOk(
                    "[{\"error\":null,\"path\":\"k1\",\"signedURL\":\"/object/sign/appointment-photos/k1?token=ok\"}]"));
            });

            var storage = CreateStorage(handler, TimeSpan.FromSeconds(5), [TimeSpan.Zero, TimeSpan.Zero]);
            var urls = await storage.CreateTemporaryUrlsAsync(["k1"], TimeSpan.FromMinutes(60));

            Check(attempt == 3, $"Expected 3 attempts, got {attempt}.");
            Check(urls.Single() == "https://proj.supabase.co/storage/v1/object/sign/appointment-photos/k1?token=ok",
                "Retry must return the signed absolute URL on recovery.");

            var exhaustedCalls = 0;
            var exhausted = new AsyncHttpHandler((_, _) =>
            {
                exhaustedCalls++;
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.ServiceUnavailable)
                {
                    Content = new StringContent("storage unavailable"),
                });
            });
            var exhaustedStorage = CreateStorage(exhausted, TimeSpan.FromSeconds(5), [TimeSpan.Zero, TimeSpan.Zero]);
            var threw = false;
            try
            {
                await exhaustedStorage.CreateTemporaryUrlsAsync(["k1"], TimeSpan.FromMinutes(60));
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("503"))
            {
                threw = true;
            }
            Check(threw && exhaustedCalls == 3,
                "Persistent 503 must exhaust retries (3 attempts) and throw InvalidOperationException.");
        }),
        ("SupabasePhotoStorage.CreateTemporaryUrlsAsync retries per-attempt timeout and does not retry caller cancellation", async () =>
        {
            var attempt = 0;
            var timeoutHandler = new AsyncHttpHandler(async (_, ct) =>
            {
                attempt++;
                if (attempt == 1)
                    await Task.Delay(TimeSpan.FromSeconds(5), ct);

                return JsonOk(
                    "[{\"error\":null,\"path\":\"k1\",\"signedURL\":\"/object/sign/appointment-photos/k1?token=after-timeout\"}]");
            });

            var timeoutStorage = CreateStorage(timeoutHandler, TimeSpan.FromMilliseconds(40), [TimeSpan.Zero]);
            var urls = await timeoutStorage.CreateTemporaryUrlsAsync(["k1"], TimeSpan.FromMinutes(10));
            Check(attempt == 2 && urls.Single().EndsWith("token=after-timeout"),
                "Per-attempt timeout must trigger retry and recover on next attempt.");

            var cancelledCalls = 0;
            var cancelHandler = new AsyncHttpHandler((_, ct) =>
            {
                cancelledCalls++;
                ct.ThrowIfCancellationRequested();
                return Task.FromResult(JsonOk("[]"));
            });

            using var callerCts = new CancellationTokenSource();
            callerCts.Cancel();
            var cancelStorage = CreateStorage(cancelHandler, TimeSpan.FromSeconds(5), [TimeSpan.Zero, TimeSpan.Zero]);

            var threwCancelled = false;
            try
            {
                await cancelStorage.CreateTemporaryUrlsAsync(["k1"], TimeSpan.FromMinutes(10), callerCts.Token);
            }
            catch (OperationCanceledException)
            {
                threwCancelled = true;
            }

            Check(threwCancelled && cancelledCalls == 0,
                "Cancelled caller token must abort immediately without retrying.");
        }),
        ("SupabasePhotoStorage.UploadAsync retries seekable stream on transient failure without disposing caller stream", async () =>
        {
            var attempt = 0;
            var uploadedBodies = new List<byte[]>();
            var handler = new AsyncHttpHandler(async (req, ct) =>
            {
                attempt++;
                var body = await req.Content!.ReadAsByteArrayAsync(ct);
                uploadedBodies.Add(body);
                if (attempt == 1)
                    throw new HttpRequestException("The response ended prematurely. (ResponseEnded)");

                return new HttpResponseMessage(HttpStatusCode.OK);
            });

            var bytes = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 4 };
            await using var stream = new MemoryStream(bytes);
            var storage = CreateStorage(handler, TimeSpan.FromSeconds(5), [TimeSpan.Zero]);

            await storage.UploadAsync("appointments/a1/before-p1.jpg", stream, "image/jpeg");

            Check(attempt == 2, $"Expected 2 upload attempts, got {attempt}.");
            Check(uploadedBodies[1].SequenceEqual(bytes), "Retry upload must rewind and send identical bytes.");
            Check(stream.CanRead, "UploadAsync must leave the caller-owned stream open.");
        }),
        ("ExceptionHandlingMiddleware maps PhotoStorageUnavailableException to 503 and logs error without leaking details", async () =>
        {
            using var cts = new CancellationTokenSource();
            var logger = new RecordingMiddlewareLogger();

            var (status, body) = await RunMiddlewareAsync(
                _ => throw new PhotoStorageUnavailableException("Thiếu hoặc sai cấu hình Storage__Url, Storage__ServiceKey, Storage__Bucket."),
                cts.Token,
                logger);

            Check(status == 503, $"Expected status 503 for PhotoStorageUnavailableException, got {status}.");
            Check(logger.Levels.Contains(LogLevel.Error), "Storage dependency unavailability must be logged at Error level.");

            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            Check(root.GetProperty("status").GetInt32() == 503, "JSON status must be 503.");
            Check(!root.TryGetProperty("code", out _), "503 dependency error must omit business error code.");
            Check(!string.IsNullOrWhiteSpace(root.GetProperty("title").GetString()), "503 title must not be empty.");
            Check(!body.Contains("Storage__ServiceKey", StringComparison.Ordinal), "503 response must not leak internal config keys.");
        }),
        ("SupabasePhotoStorage.CreateTemporaryUrlsAsync wraps exhausted transient HttpRequestException into PhotoStorageUnavailableException", async () =>
        {
            var attempts = 0;
            var handler = new AsyncHttpHandler((_, _) =>
            {
                attempts++;
                throw new HttpRequestException("Connection reset by peer");
            });

            var storage = CreateStorage(handler, TimeSpan.FromSeconds(5), [TimeSpan.Zero, TimeSpan.Zero]);
            var threw = false;
            try
            {
                await storage.CreateTemporaryUrlsAsync(["k1"], TimeSpan.FromMinutes(10));
            }
            catch (PhotoStorageUnavailableException)
            {
                threw = true;
            }

            Check(threw && attempts == 3,
                $"Expected 3 attempts and PhotoStorageUnavailableException, got attempts={attempts}, threw={threw}.");
        }),
        ("SupabasePhotoStorage.IsConfigured validates StorageOptions", () =>
        {
            Check(!SupabasePhotoStorage.IsConfigured(null), "Null options must be unconfigured.");
            Check(!SupabasePhotoStorage.IsConfigured(new StorageOptions()), "Empty options must be unconfigured.");
            Check(!SupabasePhotoStorage.IsConfigured(new StorageOptions
            {
                Url = "not-a-url",
                ServiceKey = "svc-key",
                Bucket = "appointment-photos",
            }), "Invalid URL must be unconfigured.");
            Check(SupabasePhotoStorage.IsConfigured(new StorageOptions
            {
                Url = "https://proj.supabase.co",
                ServiceKey = "svc-key",
                Bucket = "appointment-photos",
            }), "Complete valid StorageOptions must be configured.");
            return Task.CompletedTask;
        }),
        ("AppointmentPhotoService resolved from DI without Storage__* returns empty list when no photos exist and fails with 503-mapped exception only when storage is needed", async () =>
        {
            var settings = new Dictionary<string, string?>
            {
                ["ConnectionStrings:Default"] = "Host=localhost;Database=petspa;Username=test;Password=test",
                ["Jwt:SigningKey"] = "this-is-a-valid-32-byte-secret-key-12345",
                ["Jwt:AccessTokenMinutes"] = "15",
                ["Jwt:RefreshTokenDays"] = "7",
                ["AccountChallenge:HmacSecret"] = "this-is-a-valid-32-byte-challenge-hmac-secret-123",
            };
            var services = new ServiceCollection();
            services.AddApplication();
            services.AddInfrastructure(new ConfigurationBuilder().AddInMemoryCollection(settings).Build());

            var ownerId = Guid.NewGuid();
            var appointmentId = Guid.NewGuid();
            var photoRepo = new TestAppointmentPhotoRepo(new TestConcurrencyGuard());
            var queryRepo = new TestAppointmentQueryRepo
            {
                DetailResult = new AppointmentDetailData(
                    new SpaAppointment { AppointmentId = appointmentId, Status = AppointmentStatus.Received },
                    ownerId,
                    "Milo",
                    [],
                    []),
            };
            services.AddScoped<IAppointmentPhotoRepository>(_ => photoRepo);
            services.AddScoped<IAppointmentQueryRepository>(_ => queryRepo);
            services.AddScoped<IConcurrencyGuard, TestConcurrencyGuard>();
            services.AddScoped<IStaffRoleReader>(_ => new TestStaffRoleReader(StaffRole.SpaStaff));

            using var provider = services.BuildServiceProvider();
            using var scope = provider.CreateScope();
            var service = scope.ServiceProvider.GetRequiredService<AppointmentPhotoService>();

            var empty = await service.ListAsync(new CurrentUser(ownerId, UserRole.Customer), appointmentId);
            Check(empty.Count == 0, "ListAsync with 0 photos must return an empty list even when Storage__* is missing.");

            photoRepo.Existing.Add(new AppointmentPhoto
            {
                PhotoId = Guid.NewGuid(),
                AppointmentId = appointmentId,
                Kind = PhotoKind.Before,
                StorageKey = "appointments/a1/before-p1.jpg",
                UploadedByStaffId = Guid.NewGuid(),
                UploadedAt = DateTimeOffset.UtcNow,
            });

            var threw = false;
            try
            {
                await service.ListAsync(new CurrentUser(ownerId, UserRole.Customer), appointmentId);
            }
            catch (PhotoStorageUnavailableException)
            {
                threw = true;
            }

            Check(threw, "ListAsync with existing photos must throw PhotoStorageUnavailableException when Storage__* is missing.");
        }),
    ];

    private static SupabasePhotoStorage CreateStorage(
        HttpMessageHandler handler, TimeSpan attemptTimeout, TimeSpan[] retryDelays) =>
        new(new HttpClient(handler), new StorageOptions
        {
            Url = "https://proj.supabase.co/",
            ServiceKey = "svc-key",
            Bucket = "appointment-photos",
        }, logger: null, attemptTimeout, retryDelays);

    private static HttpResponseMessage JsonOk(string json) =>
        new(HttpStatusCode.OK) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    private static async Task<(int Status, string Body)> RunMiddlewareAsync(
        RequestDelegate next,
        CancellationToken requestAborted,
        ILogger<ExceptionHandlingMiddleware>? logger = null)
    {
        var middleware = new ExceptionHandlingMiddleware(next, logger ?? NullLogger<ExceptionHandlingMiddleware>.Instance);
        var context = new DefaultHttpContext { RequestAborted = requestAborted };
        var responseBodyStream = new MemoryStream();
        context.Response.Body = responseBodyStream;

        await middleware.InvokeAsync(context);

        responseBodyStream.Seek(0, SeekOrigin.Begin);
        using var reader = new StreamReader(responseBodyStream);
        return (context.Response.StatusCode, await reader.ReadToEndAsync());
    }

    private static void Check(bool condition, string message)
    {
        if (!condition)
            throw new InvalidOperationException(message);
    }

    private sealed class RecordingMiddlewareLogger : ILogger<ExceptionHandlingMiddleware>
    {
        public List<LogLevel> Levels { get; } = [];
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel logLevel) => true;
        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter) => Levels.Add(logLevel);
    }

    private sealed class StartedResponseFeature(Stream body) : IHttpResponseFeature
    {
        public int StatusCode { get; set; } = 200;
        public string? ReasonPhrase { get; set; }
        public IHeaderDictionary Headers { get; set; } = new HeaderDictionary();
        public Stream Body { get; set; } = body;
        public bool HasStarted => true;
        public void OnStarting(Func<object, Task> callback, object state) { }
        public void OnCompleted(Func<object, Task> callback, object state) { }
    }

    private sealed class AsyncHttpHandler(Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> respond)
        : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            respond(request, cancellationToken);
    }
}

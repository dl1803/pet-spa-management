using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using PetSpa.Api.Dtos;
using PetSpa.Api.Middleware;
using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Enums;
using PetSpa.Infrastructure.Persistence;
using PetSpa.Infrastructure.Persistence.Repositories;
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
        ("AppointmentDetailResponse.From maps cageCode for assigned hotel appointments and null otherwise", () =>
        {
            var cageId = Guid.NewGuid();
            var assignedHotel = new HotelAppointment
            {
                AppointmentId = Guid.NewGuid(),
                CustomerId = Guid.NewGuid(),
                PetId = Guid.NewGuid(),
                Status = AppointmentStatus.Confirmed,
                CageId = cageId,
            };
            var unassignedHotel = new HotelAppointment
            {
                AppointmentId = Guid.NewGuid(),
                CustomerId = Guid.NewGuid(),
                PetId = Guid.NewGuid(),
                Status = AppointmentStatus.Pending,
                CageId = null,
            };
            var spa = new SpaAppointment
            {
                AppointmentId = Guid.NewGuid(),
                CustomerId = Guid.NewGuid(),
                PetId = Guid.NewGuid(),
                Status = AppointmentStatus.Confirmed,
            };

            var withCode = AppointmentDetailResponse.From(
                new AppointmentDetailData(assignedHotel, Guid.NewGuid(), "Cốm", [], [], "Huy", CageCode: "B1"));
            var withoutCode = AppointmentDetailResponse.From(
                new AppointmentDetailData(unassignedHotel, Guid.NewGuid(), "Cốm", [], [], "Huy"));
            var spaDetail = AppointmentDetailResponse.From(
                new AppointmentDetailData(spa, Guid.NewGuid(), "Milo", [], [], "An", HasValidBeforePhoto: true));

            Check(withCode.CageCode == "B1" && withCode.CageId == cageId,
                "Assigned hotel appointment detail must include CageCode alongside CageId.");
            Check(withoutCode.CageCode is null && withoutCode.CageId is null,
                "Unassigned hotel appointment detail must return null CageCode.");
            Check(spaDetail.CageCode is null,
                "Spa appointment detail must return null CageCode.");

            var jsonOptions = new JsonSerializerOptions(JsonSerializerDefaults.Web);
            using var doc = JsonDocument.Parse(JsonSerializer.Serialize(withCode, jsonOptions));
            Check(doc.RootElement.GetProperty("cageCode").GetString() == "B1",
                "JSON payload for AppointmentDetail must serialize camelCase cageCode.");

            var listRow = AppointmentResponse.From(assignedHotel, "Cốm", "Huy");
            using var listDoc = JsonDocument.Parse(JsonSerializer.Serialize(listRow, jsonOptions));
            Check(!listDoc.RootElement.TryGetProperty("cageCode", out _),
                "List item AppointmentResponse must remain unchanged without cageCode.");

            return Task.CompletedTask;
        }),
        ("AppointmentQueryRepository.FindCageCodeQuery translates Npgsql SQL by CageId", () =>
        {
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseNpgsql("Host=localhost;Database=petspa;Username=test;Password=test")
                .Options;
            using var db = new AppDbContext(options);
            var zone = TimeZoneInfo.CreateCustomTimeZone("UTC+7", TimeSpan.FromHours(7), "UTC+7", "UTC+7");
            var repo = new AppointmentQueryRepository(db, new ShopTimeZone(zone));

            var sql = repo.FindCageCodeQuery(Guid.NewGuid()).ToQueryString();
            Check(sql.Contains("\"Code\"", StringComparison.Ordinal) && sql.Contains("\"CageId\"", StringComparison.Ordinal),
                $"Expected Npgsql query selecting Code by CageId, got: {sql}");

            return Task.CompletedTask;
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

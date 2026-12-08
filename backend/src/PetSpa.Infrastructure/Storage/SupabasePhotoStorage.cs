using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using PetSpa.Application.Ports;

namespace PetSpa.Infrastructure.Storage;

public sealed class SupabasePhotoStorage : IPhotoStorage
{
    private const string ApiPrefix = "/storage/v1";
    private static readonly TimeSpan DefaultAttemptTimeout = TimeSpan.FromSeconds(15);
    private static readonly TimeSpan[] DefaultRetryDelays =
    [
        TimeSpan.FromMilliseconds(200),
        TimeSpan.FromMilliseconds(500),
    ];

    private readonly HttpClient http;
    private readonly string bucket;
    private readonly string origin;
    private readonly ILogger<SupabasePhotoStorage>? logger;
    private readonly TimeSpan attemptTimeout;
    private readonly TimeSpan[] retryDelays;

    public SupabasePhotoStorage(HttpClient http, StorageOptions options)
        : this(http, options, logger: null)
    {
    }

    [ActivatorUtilitiesConstructor]
    public SupabasePhotoStorage(HttpClient http, StorageOptions options, ILogger<SupabasePhotoStorage>? logger)
        : this(http, options, logger, DefaultAttemptTimeout, DefaultRetryDelays)
    {
    }

    public static bool IsConfigured(StorageOptions? options) =>
        options is not null
        && !string.IsNullOrWhiteSpace(options.Url)
        && !string.IsNullOrWhiteSpace(options.ServiceKey)
        && !string.IsNullOrWhiteSpace(options.Bucket)
        && Uri.TryCreate(options.Url, UriKind.Absolute, out var uri)
        && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);

    internal SupabasePhotoStorage(
        HttpClient http,
        StorageOptions options,
        ILogger<SupabasePhotoStorage>? logger,
        TimeSpan attemptTimeout,
        TimeSpan[] retryDelays)
    {
        if (!IsConfigured(options))
        {
            throw new PhotoStorageUnavailableException(
                "Thiếu hoặc sai cấu hình Storage__Url, Storage__ServiceKey, Storage__Bucket.",
                isConfigurationError: true);
        }

        this.http = http;
        this.logger = logger;
        this.attemptTimeout = attemptTimeout;
        this.retryDelays = retryDelays;
        bucket = options.Bucket;
        origin = options.Url.TrimEnd('/');

        http.BaseAddress = new Uri(origin + ApiPrefix + "/");
        http.DefaultRequestHeaders.Add("apikey", options.ServiceKey);
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", options.ServiceKey);
    }

    public async Task UploadAsync(string storageKey, Stream content, string contentType, CancellationToken ct = default)
    {
        if (!content.CanSeek)
        {
            using var body = new StreamContent(new NonDisposingStream(content));
            body.Headers.ContentType = new MediaTypeHeaderValue(contentType);

            using var response = await http.PostAsync($"object/{bucket}/{storageKey}", body, ct);
            await EnsureSuccessAsync(response, "tải tệp lên", ct);
            return;
        }

        var startPosition = content.Position;
        // Tải tệp có thể tới 50 MB nên giữ nguyên HttpClient.Timeout thay vì cắt ngắn ở 15 giây.
        await ExecuteWithRetryAsync(
            "tải tệp lên",
            async (attempt, attemptCt) =>
            {
                if (attempt > 0)
                    content.Position = startPosition;

                using var body = new StreamContent(new NonDisposingStream(content));
                body.Headers.ContentType = new MediaTypeHeaderValue(contentType);

                using var response = await http.PostAsync($"object/{bucket}/{storageKey}", body, attemptCt);
                await EnsureSuccessOrThrowTransientAsync(response, "tải tệp lên", attemptCt);
                return true;
            },
            perAttemptTimeout: Timeout.InfiniteTimeSpan,
            ct);
    }

    public async Task<IReadOnlyList<string>> CreateTemporaryUrlsAsync(
        IReadOnlyList<string> storageKeys, TimeSpan lifetime, CancellationToken ct = default)
    {
        if (storageKeys.Count == 0) return [];

        var items = await ExecuteWithRetryAsync(
            "tạo đường dẫn tạm thời",
            async (_, attemptCt) =>
            {
                using var response = await http.PostAsJsonAsync(
                    $"object/sign/{bucket}", new SignRequest((int)lifetime.TotalSeconds, storageKeys), attemptCt);
                await EnsureSuccessOrThrowTransientAsync(response, "tạo đường dẫn tạm thời", attemptCt);

                return await response.Content.ReadFromJsonAsync<List<SignedItem>>(attemptCt) ?? [];
            },
            attemptTimeout,
            ct);

        var signedByPath = new Dictionary<string, string>();
        foreach (var item in items)
        {
            if (item.Path is not null && !string.IsNullOrEmpty(item.SignedUrl))
                signedByPath[item.Path] = item.SignedUrl;
        }

        var urls = new List<string>(storageKeys.Count);
        foreach (var key in storageKeys)
        {
            if (!signedByPath.TryGetValue(key, out var signed))
                throw new PhotoStorageUnavailableException("Supabase Storage không trả đường dẫn tạm thời cho một tệp được yêu cầu.");

            urls.Add(ToAbsoluteUrl(signed));
        }

        return urls;
    }

    public async Task DeleteAsync(string storageKey, CancellationToken ct = default)
    {
        await ExecuteWithRetryAsync(
            "xóa tệp",
            async (_, attemptCt) =>
            {
                using var response = await http.DeleteAsync($"object/{bucket}/{storageKey}", attemptCt);
                await EnsureSuccessOrThrowTransientAsync(response, "xóa tệp", attemptCt);
                return true;
            },
            attemptTimeout,
            ct);
    }

    private async Task<T> ExecuteWithRetryAsync<T>(
        string action,
        Func<int, CancellationToken, Task<T>> operation,
        TimeSpan perAttemptTimeout,
        CancellationToken ct)
    {
        var maxAttempts = retryDelays.Length + 1;

        for (var attempt = 0; attempt < maxAttempts; attempt++)
        {
            ct.ThrowIfCancellationRequested();

            using var timeoutCts = perAttemptTimeout > TimeSpan.Zero
                ? CancellationTokenSource.CreateLinkedTokenSource(ct)
                : null;
            if (timeoutCts is not null)
                timeoutCts.CancelAfter(perAttemptTimeout);

            var attemptCt = timeoutCts?.Token ?? ct;

            try
            {
                return await operation(attempt, attemptCt);
            }
            catch (TransientStorageException ex) when (attempt < retryDelays.Length)
            {
                var delay = retryDelays[attempt];
                logger?.LogWarning(
                    "Supabase Storage trả HTTP {StatusCode} khi {Action} (lần {Attempt}/{MaxAttempts}); thử lại sau {DelayMs} ms.",
                    (int)ex.StatusCode, action, attempt + 1, maxAttempts, delay.TotalMilliseconds);
                await DelayBeforeRetryAsync(delay, ct);
            }
            catch (TransientStorageException ex)
            {
                throw ex.ToOperationException(action);
            }
            catch (Exception ex) when (IsTransientException(ex, ct) && attempt < retryDelays.Length)
            {
                var delay = retryDelays[attempt];
                logger?.LogWarning(
                    ex,
                    "Supabase Storage gặp lỗi kết nối tạm thời khi {Action} (lần {Attempt}/{MaxAttempts}); thử lại sau {DelayMs} ms.",
                    action, attempt + 1, maxAttempts, delay.TotalMilliseconds);
                await DelayBeforeRetryAsync(delay, ct);
            }
            catch (Exception ex) when (IsTransientException(ex, ct))
            {
                throw new PhotoStorageUnavailableException(
                    $"Supabase Storage không phản hồi khi {action}.", ex);
            }
        }

        throw new UnreachableException();
    }

    private static bool IsTransientException(Exception ex, CancellationToken callerCt)
    {
        if (callerCt.IsCancellationRequested)
            return false;

        return ex is HttpRequestException or IOException or OperationCanceledException;
    }

    private static bool IsTransientStatus(HttpStatusCode statusCode) =>
        statusCode is HttpStatusCode.RequestTimeout
            or HttpStatusCode.TooManyRequests
            or HttpStatusCode.BadGateway
            or HttpStatusCode.ServiceUnavailable
            or HttpStatusCode.GatewayTimeout;

    private static async Task DelayBeforeRetryAsync(TimeSpan delay, CancellationToken ct)
    {
        if (delay > TimeSpan.Zero)
            await Task.Delay(delay, ct);
    }

    private string ToAbsoluteUrl(string signedUrl)
    {
        if (signedUrl.StartsWith(ApiPrefix + "/", StringComparison.Ordinal))
            return origin + signedUrl;

        if (signedUrl.StartsWith("/object/", StringComparison.Ordinal))
            return origin + ApiPrefix + signedUrl;

        throw new PhotoStorageUnavailableException("Supabase Storage trả đường dẫn tạm thời có định dạng không nhận ra.");
    }

    private static async Task EnsureSuccessOrThrowTransientAsync(
        HttpResponseMessage response, string action, CancellationToken ct)
    {
        if (response.IsSuccessStatusCode) return;

        var body = await ReadBoundedBodyAsync(response, ct);

        if (IsTransientStatus(response.StatusCode))
            throw new TransientStorageException(response.StatusCode, body);

        throw new PhotoStorageUnavailableException(
            $"Supabase Storage lỗi khi {action}: HTTP {(int)response.StatusCode}. {body}");
    }

    private static async Task EnsureSuccessAsync(HttpResponseMessage response, string action, CancellationToken ct)
    {
        if (response.IsSuccessStatusCode) return;

        var body = await ReadBoundedBodyAsync(response, ct);
        throw new PhotoStorageUnavailableException(
            $"Supabase Storage lỗi khi {action}: HTTP {(int)response.StatusCode}. {body}");
    }

    private static async Task<string> ReadBoundedBodyAsync(HttpResponseMessage response, CancellationToken ct)
    {
        var body = await response.Content.ReadAsStringAsync(ct);
        return body.Length > 300 ? body[..300] : body;
    }

    private sealed class TransientStorageException(HttpStatusCode statusCode, string body) : Exception
    {
        public HttpStatusCode StatusCode { get; } = statusCode;

        public PhotoStorageUnavailableException ToOperationException(string action) =>
            new($"Supabase Storage lỗi khi {action}: HTTP {(int)StatusCode}. {body}");
    }

    // StreamContent.Dispose đóng stream bên dưới; bọc để retry hoặc caller vẫn giữ stream mở.
    private sealed class NonDisposingStream(Stream inner) : Stream
    {
        public override bool CanRead => inner.CanRead;
        public override bool CanSeek => inner.CanSeek;
        public override bool CanWrite => inner.CanWrite;
        public override long Length => inner.Length;
        public override long Position
        {
            get => inner.Position;
            set => inner.Position = value;
        }

        public override void Flush() => inner.Flush();
        public override Task FlushAsync(CancellationToken cancellationToken) => inner.FlushAsync(cancellationToken);
        public override int Read(byte[] buffer, int offset, int count) => inner.Read(buffer, offset, count);
        public override ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken cancellationToken = default) =>
            inner.ReadAsync(buffer, cancellationToken);
        public override Task<int> ReadAsync(byte[] buffer, int offset, int count, CancellationToken cancellationToken) =>
            inner.ReadAsync(buffer, offset, count, cancellationToken);
        public override long Seek(long offset, SeekOrigin origin) => inner.Seek(offset, origin);
        public override void SetLength(long value) => inner.SetLength(value);
        public override void Write(byte[] buffer, int offset, int count) => inner.Write(buffer, offset, count);
        protected override void Dispose(bool disposing) { }
        public override ValueTask DisposeAsync() => ValueTask.CompletedTask;
    }

    private sealed record SignRequest(int ExpiresIn, IReadOnlyList<string> Paths);

    private sealed class SignedItem
    {
        [JsonPropertyName("path")]
        public string? Path { get; set; }

        [JsonPropertyName("signedURL")]
        public string? SignedUrl { get; set; }

        [JsonPropertyName("error")]
        public string? Error { get; set; }
    }
}

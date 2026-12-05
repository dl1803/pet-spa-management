namespace PetSpa.Application.Ports;

/// <summary>
/// Ngoại lệ biểu thị phụ thuộc kho lưu trữ ảnh chưa sẵn sàng (thiếu cấu hình hoặc lỗi từ dịch vụ lưu trữ).
/// Kế thừa <see cref="InvalidOperationException"/> để giữ tương thích với các bộ kiểm thử hiện có.
/// </summary>
public sealed class PhotoStorageUnavailableException : InvalidOperationException
{
    public PhotoStorageUnavailableException(
        string message,
        bool isConfigurationError = false,
        Exception? innerException = null)
        : base(message, innerException)
    {
        IsConfigurationError = isConfigurationError;
    }

    public PhotoStorageUnavailableException(string message, Exception innerException)
        : this(message, isConfigurationError: false, innerException)
    {
    }

    public bool IsConfigurationError { get; }
}

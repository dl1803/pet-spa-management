namespace PetSpa.Api.Security;

public sealed class RateLimitOptions
{
    public int AuthPermitPerMinute { get; set; } = 10;
    public int RefreshPermitPerMinute { get; set; } = 60;
    public int BookingPermitPerMinute { get; set; } = 10;
    public int PasswordChangePermitPer15Minutes { get; set; } = 5;
    public int IssueChallengePermitPer15Minutes { get; set; } = 3;
    public int CompleteAccountActionPermitPer15Minutes { get; set; } = 10;
}

namespace PetSpa.Infrastructure.Identity;

public sealed class AccountChallengeOptions
{
    public string HmacSecret { get; set; } = string.Empty;
    public int CodeTtlMinutes { get; set; } = 15;
    public int MaxFailedAttempts { get; set; } = 5;
}


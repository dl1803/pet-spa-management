using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Enums;
using PetSpa.Infrastructure.Identity;

namespace PetSpa.Infrastructure.Persistence.Configurations;

public class AccountChallengeConfiguration : IEntityTypeConfiguration<AccountChallenge>
{
    public void Configure(EntityTypeBuilder<AccountChallenge> b)
    {
        var purposes = string.Join(", ", Enum.GetNames<AccountChallengePurpose>().Select(p => $"'{p}'"));
        var subjects = string.Join(", ", Enum.GetNames<AccountChallengeSubjectType>().Select(s => $"'{s}'"));

        b.ToTable("AccountChallenge", t =>
        {
            t.HasCheckConstraint("CK_AccountChallenge_Purpose", $"\"Purpose\" IN ({purposes})");
            t.HasCheckConstraint("CK_AccountChallenge_SubjectType", $"\"SubjectType\" IN ({subjects})");
            t.HasCheckConstraint(
                "CK_AccountChallenge_SingleTarget",
                "(\"SubjectType\" = 'Customer' AND \"CustomerId\" IS NOT NULL AND \"StaffId\" IS NULL) OR " +
                "(\"SubjectType\" = 'Staff' AND \"StaffId\" IS NOT NULL AND \"CustomerId\" IS NULL)");
            t.HasCheckConstraint(
                "CK_AccountChallenge_ActivateCustomerOnly",
                "\"Purpose\" <> 'Activate' OR (\"SubjectType\" = 'Customer' AND \"UserId\" IS NULL AND \"SessionVersion\" IS NULL)");
            t.HasCheckConstraint(
                "CK_AccountChallenge_ResetHasUser",
                "\"Purpose\" <> 'ResetPassword' OR (\"UserId\" IS NOT NULL AND \"SessionVersion\" IS NOT NULL)");
        });

        b.HasKey(c => c.ChallengeId);

        b.Property(c => c.Purpose).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(c => c.SubjectType).HasConversion<string>().HasMaxLength(20).IsRequired();
        b.Property(c => c.PhoneDigest).HasMaxLength(128).IsRequired();
        b.Property(c => c.CodeDigest).HasMaxLength(128).IsRequired();
        b.Property(c => c.CreatedAt).IsRequired();
        b.Property(c => c.ExpiresAt).IsRequired();
        b.Property(c => c.FailedAttempts).HasDefaultValue(0).IsRequired();

        b.HasIndex(c => new { c.SubjectType, c.CustomerId, c.Purpose });
        b.HasIndex(c => new { c.SubjectType, c.StaffId, c.Purpose });
        b.HasIndex(c => new { c.PhoneDigest, c.SubjectType, c.Purpose });
        b.HasIndex(c => new { c.UserId, c.Purpose });

        b.HasOne<Customer>().WithMany().HasForeignKey(c => c.CustomerId);
        b.HasOne<Staff>().WithMany().HasForeignKey(c => c.StaffId);
        b.HasOne<AppUser>().WithMany().HasForeignKey(c => c.IssuedByUserId);
        b.HasOne<AppUser>().WithMany().HasForeignKey(c => c.UserId);
    }
}


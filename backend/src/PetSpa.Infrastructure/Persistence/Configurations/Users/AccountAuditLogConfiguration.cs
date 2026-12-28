using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PetSpa.Domain.Entities;

namespace PetSpa.Infrastructure.Persistence.Configurations;

public class AccountAuditLogConfiguration : IEntityTypeConfiguration<AccountAuditLog>
{
    public void Configure(EntityTypeBuilder<AccountAuditLog> b)
    {
        b.ToTable("AccountAuditLog");
        b.HasKey(x => x.AuditLogId);

        b.Property(x => x.Action).HasMaxLength(100).IsRequired();
        b.Property(x => x.TargetType).HasMaxLength(50).IsRequired();
        b.Property(x => x.PreviousState).HasMaxLength(200);
        b.Property(x => x.NewState).HasMaxLength(200);
        b.Property(x => x.TraceId).HasMaxLength(100);
        b.Property(x => x.CreatedAt).IsRequired();

        b.HasIndex(x => new { x.TargetType, x.TargetId, x.CreatedAt });
        b.HasIndex(x => x.ActorUserId);
        b.HasIndex(x => x.CreatedAt);
    }
}

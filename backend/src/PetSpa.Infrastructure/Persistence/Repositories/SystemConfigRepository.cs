using Microsoft.EntityFrameworkCore;
using PetSpa.Application.Ports;
using PetSpa.Domain.Entities;

namespace PetSpa.Infrastructure.Persistence.Repositories;

public sealed class SystemConfigRepository(AppDbContext db) : ISystemConfigRepository
{
    public async Task<SystemConfigSnapshot> GetAsync(CancellationToken ct = default)
    {
        var settings = await db.Set<SystemConfig>()
            .AsNoTracking()
            .ToDictionaryAsync(c => c.ConfigKey, c => c.ConfigValue, StringComparer.Ordinal, ct);

        var sizeRules = await db.Set<SizeRule>()
            .AsNoTracking()
            .OrderBy(r => r.Species)
            .ThenBy(r => r.Criterion)
            .ToListAsync(ct);

        var weightTolerances = await db.Set<WeightTolerance>()
            .AsNoTracking()
            .OrderBy(t => t.Species)
            .ThenBy(t => t.FromGroup)
            .ThenBy(t => t.ToGroup)
            .ToListAsync(ct);

        return new SystemConfigSnapshot(settings, sizeRules, weightTolerances);
    }

    public async Task UpdateAsync(SystemConfigUpdate update, CancellationToken ct = default)
    {
        if (update.Settings is { Count: > 0 })
        {
            var keys = update.Settings.Keys.ToList();
            var existing = await db.Set<SystemConfig>()
                .Where(c => keys.Contains(c.ConfigKey))
                .ToDictionaryAsync(c => c.ConfigKey, StringComparer.Ordinal, ct);

            foreach (var (key, value) in update.Settings)
            {
                if (existing.TryGetValue(key, out var entity))
                    entity.ConfigValue = value;
                else
                    db.Set<SystemConfig>().Add(new SystemConfig { ConfigKey = key, ConfigValue = value });
            }
        }

        if (update.SizeRules is { Count: > 0 })
        {
            var existing = await db.Set<SizeRule>()
                .ToDictionaryAsync(r => (r.Species, r.Criterion), ct);

            foreach (var rule in update.SizeRules)
            {
                if (existing.TryGetValue((rule.Species, rule.Criterion), out var entity))
                {
                    entity.SmallUpper = rule.SmallUpper;
                    entity.MediumUpper = rule.MediumUpper;
                }
                else
                {
                    db.Set<SizeRule>().Add(rule);
                }
            }
        }

        if (update.WeightTolerances is { Count: > 0 })
        {
            var existing = await db.Set<WeightTolerance>()
                .ToDictionaryAsync(t => (t.Species, t.FromGroup, t.ToGroup), ct);

            foreach (var tolerance in update.WeightTolerances)
            {
                if (existing.TryGetValue((tolerance.Species, tolerance.FromGroup, tolerance.ToGroup), out var entity))
                    entity.ToleranceKg = tolerance.ToleranceKg;
                else
                    db.Set<WeightTolerance>().Add(tolerance);
            }
        }

        await db.SaveChangesAsync(ct);
    }
}


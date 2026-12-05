using PetSpa.Domain.Entities;

namespace PetSpa.Application.Ports;

public sealed record SystemConfigSnapshot(
    IReadOnlyDictionary<string, string> Settings,
    IReadOnlyList<SizeRule> SizeRules,
    IReadOnlyList<WeightTolerance> WeightTolerances);

public sealed record SystemConfigUpdate(
    IReadOnlyDictionary<string, string>? Settings,
    IReadOnlyList<SizeRule>? SizeRules,
    IReadOnlyList<WeightTolerance>? WeightTolerances);

public interface ISystemConfigRepository
{
    Task<SystemConfigSnapshot> GetAsync(CancellationToken ct = default);
    Task UpdateAsync(SystemConfigUpdate update, CancellationToken ct = default);
}


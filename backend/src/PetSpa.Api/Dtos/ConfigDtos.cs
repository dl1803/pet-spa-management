using System.Text.Json.Serialization;
using PetSpa.Application.Services.Config;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Enums;
using PetSpa.Domain.Exceptions;

namespace PetSpa.Api.Dtos;

public sealed record ConfigSettingsDto(
    [property: JsonPropertyName(SystemConfigService.Keys.ChangeCancelDeadlineMinutes)] int? ChangeCancelDeadlineMinutes = null,
    [property: JsonPropertyName(SystemConfigService.Keys.HoldMinutes)] int? HoldMinutes = null,
    [property: JsonPropertyName(SystemConfigService.Keys.BufferMinutes)] int? BufferMinutes = null,
    [property: JsonPropertyName(SystemConfigService.Keys.SlotTimes)] IReadOnlyList<string>? SlotTimes = null,
    [property: JsonPropertyName(SystemConfigService.Keys.SuggestLookbackDays)] int? SuggestLookbackDays = null,
    [property: JsonPropertyName(SystemConfigService.Keys.NoShowLockThreshold)] int? NoShowLockThreshold = null,
    [property: JsonPropertyName(SystemConfigService.Keys.NoShowWindowDays)] int? NoShowWindowDays = null,
    [property: JsonPropertyName(SystemConfigService.Keys.CostConfirmTimeoutMinutes)] int? CostConfirmTimeoutMinutes = null,
    [property: JsonPropertyName(SystemConfigService.Keys.HotelLateGraceMinutes)] int? HotelLateGraceMinutes = null,
    [property: JsonPropertyName(SystemConfigService.Keys.HotelLateBlockMinutes)] int? HotelLateBlockMinutes = null,
    [property: JsonPropertyName(SystemConfigService.Keys.PhotoValidityDays)] int? PhotoValidityDays = null,
    [property: JsonPropertyName(SystemConfigService.Keys.HotelLateFeePerBlock)] int? HotelLateFeePerBlock = null)
{
    public static ConfigSettingsDto From(ConfigSettingsSnapshot s) => new(
        ChangeCancelDeadlineMinutes: s.ChangeCancelDeadlineMinutes,
        HoldMinutes: s.HoldMinutes,
        BufferMinutes: s.BufferMinutes,
        SlotTimes: s.SlotTimes,
        SuggestLookbackDays: s.SuggestLookbackDays,
        NoShowLockThreshold: s.NoShowLockThreshold,
        NoShowWindowDays: s.NoShowWindowDays,
        CostConfirmTimeoutMinutes: s.CostConfirmTimeoutMinutes,
        HotelLateGraceMinutes: s.HotelLateGraceMinutes,
        HotelLateBlockMinutes: s.HotelLateBlockMinutes,
        PhotoValidityDays: s.PhotoValidityDays,
        HotelLateFeePerBlock: s.HotelLateFeePerBlock);

    public ConfigSettingsUpdate ToUpdate() => new(
        ChangeCancelDeadlineMinutes: ChangeCancelDeadlineMinutes,
        HoldMinutes: HoldMinutes,
        BufferMinutes: BufferMinutes,
        SlotTimes: SlotTimes,
        SuggestLookbackDays: SuggestLookbackDays,
        NoShowLockThreshold: NoShowLockThreshold,
        NoShowWindowDays: NoShowWindowDays,
        CostConfirmTimeoutMinutes: CostConfirmTimeoutMinutes,
        HotelLateGraceMinutes: HotelLateGraceMinutes,
        HotelLateBlockMinutes: HotelLateBlockMinutes,
        PhotoValidityDays: PhotoValidityDays);
}

public sealed record SizeRuleDto(
    Species Species,
    SizeCriterion Criterion,
    decimal SmallUpper,
    decimal? MediumUpper)
{
    public static SizeRuleDto From(SizeRule r) => new(r.Species, r.Criterion, r.SmallUpper, r.MediumUpper);

    public SizeRuleInput ToInput() => new(Species, Criterion, SmallUpper, MediumUpper);
}

public sealed record WeightToleranceDto(
    Species Species,
    SizeGroup FromGroup,
    SizeGroup ToGroup,
    decimal ToleranceKg)
{
    public static WeightToleranceDto From(WeightTolerance t) => new(t.Species, t.FromGroup, t.ToGroup, t.ToleranceKg);

    public WeightToleranceInput ToInput() => new(Species, FromGroup, ToGroup, ToleranceKg);
}

public sealed record ConfigResponse(
    ConfigSettingsDto Settings,
    IReadOnlyList<SizeRuleDto> SizeRules,
    IReadOnlyList<WeightToleranceDto> WeightTolerances)
{
    public static ConfigResponse From(ConfigSnapshot snapshot) => new(
        ConfigSettingsDto.From(snapshot.Settings),
        snapshot.SizeRules.Select(SizeRuleDto.From).ToList(),
        snapshot.WeightTolerances.Select(WeightToleranceDto.From).ToList());
}

public sealed record UpdateConfigRequest(
    ConfigSettingsDto? Settings,
    IReadOnlyList<SizeRuleDto?>? SizeRules,
    IReadOnlyList<WeightToleranceDto?>? WeightTolerances)
{
    public ConfigUpdateInput ToUpdateInput()
    {
        List<SizeRuleInput>? rules = null;
        if (SizeRules is not null)
        {
            if (SizeRules.Any(r => r is null))
                throw new BusinessException(ErrorCodes.ValidationError, "Danh sách sizeRules không được chứa phần tử null.");
            rules = SizeRules.Select(r => r!.ToInput()).ToList();
        }

        List<WeightToleranceInput>? tolerances = null;
        if (WeightTolerances is not null)
        {
            if (WeightTolerances.Any(t => t is null))
                throw new BusinessException(ErrorCodes.ValidationError, "Danh sách weightTolerances không được chứa phần tử null.");
            tolerances = WeightTolerances.Select(t => t!.ToInput()).ToList();
        }

        return new ConfigUpdateInput(Settings?.ToUpdate(), rules, tolerances);
    }
}


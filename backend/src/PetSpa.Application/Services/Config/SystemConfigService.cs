using System.Globalization;
using PetSpa.Application.Ports;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Enums;
using PetSpa.Domain.Exceptions;

namespace PetSpa.Application.Services.Config;

public sealed record ConfigSettingsSnapshot(
    int ChangeCancelDeadlineMinutes,
    int HoldMinutes,
    int BufferMinutes,
    IReadOnlyList<string> SlotTimes,
    int SuggestLookbackDays,
    int NoShowLockThreshold,
    int NoShowWindowDays,
    int CostConfirmTimeoutMinutes,
    int HotelLateGraceMinutes,
    int HotelLateBlockMinutes,
    int PhotoValidityDays,
    int HotelLateFeePerBlock);

public sealed record ConfigSnapshot(
    ConfigSettingsSnapshot Settings,
    IReadOnlyList<SizeRule> SizeRules,
    IReadOnlyList<WeightTolerance> WeightTolerances);

public sealed record ConfigSettingsUpdate(
    int? ChangeCancelDeadlineMinutes = null,
    int? HoldMinutes = null,
    int? BufferMinutes = null,
    IReadOnlyList<string>? SlotTimes = null,
    int? SuggestLookbackDays = null,
    int? NoShowLockThreshold = null,
    int? NoShowWindowDays = null,
    int? CostConfirmTimeoutMinutes = null,
    int? HotelLateGraceMinutes = null,
    int? HotelLateBlockMinutes = null,
    int? PhotoValidityDays = null);

public sealed record SizeRuleInput(
    Species Species,
    SizeCriterion Criterion,
    decimal SmallUpper,
    decimal? MediumUpper);

public sealed record WeightToleranceInput(
    Species Species,
    SizeGroup FromGroup,
    SizeGroup ToGroup,
    decimal ToleranceKg);

public sealed record ConfigUpdateInput(
    ConfigSettingsUpdate? Settings = null,
    IReadOnlyList<SizeRuleInput>? SizeRules = null,
    IReadOnlyList<WeightToleranceInput>? WeightTolerances = null);

public sealed class SystemConfigService(ISystemConfigRepository repository)
{
    public static class Keys
    {
        public const string ChangeCancelDeadlineMinutes = "Booking.ChangeCancelDeadlineMinutes";
        public const string HoldMinutes = "Booking.HoldMinutes";
        public const string BufferMinutes = "Booking.BufferMinutes";
        public const string SlotTimes = "Booking.SlotTimes";
        public const string SuggestLookbackDays = "Suggest.LookbackDays";
        public const string NoShowLockThreshold = "NoShow.LockThreshold";
        public const string NoShowWindowDays = "NoShow.WindowDays";
        public const string CostConfirmTimeoutMinutes = "CostConfirm.TimeoutMinutes";
        public const string HotelLateGraceMinutes = "Hotel.LateGraceMinutes";
        public const string HotelLateBlockMinutes = "Hotel.LateBlockMinutes";
        public const string PhotoValidityDays = "Photo.ValidityDays";
        public const string HotelLateFeePerBlock = "Hotel.LateFeePerBlock";
    }

    private const string DefaultSlotTimes = "09:00,10:00,11:00,12:00,13:00,14:00,15:00,16:00,17:00,18:00,19:00";

    public async Task<ConfigSnapshot> GetAsync(CancellationToken ct = default)
    {
        var snapshot = await repository.GetAsync(ct);

        var settings = new ConfigSettingsSnapshot(
            ChangeCancelDeadlineMinutes: ReadInt(snapshot.Settings, Keys.ChangeCancelDeadlineMinutes, 60),
            HoldMinutes: ReadInt(snapshot.Settings, Keys.HoldMinutes, 15),
            BufferMinutes: ReadInt(snapshot.Settings, Keys.BufferMinutes, 15),
            SlotTimes: ReadSlotTimes(snapshot.Settings),
            SuggestLookbackDays: ReadInt(snapshot.Settings, Keys.SuggestLookbackDays, 30),
            NoShowLockThreshold: ReadInt(snapshot.Settings, Keys.NoShowLockThreshold, 3),
            NoShowWindowDays: ReadInt(snapshot.Settings, Keys.NoShowWindowDays, 30),
            CostConfirmTimeoutMinutes: ReadInt(snapshot.Settings, Keys.CostConfirmTimeoutMinutes, 30),
            HotelLateGraceMinutes: ReadInt(snapshot.Settings, Keys.HotelLateGraceMinutes, 30),
            HotelLateBlockMinutes: ReadInt(snapshot.Settings, Keys.HotelLateBlockMinutes, 60),
            PhotoValidityDays: ReadInt(snapshot.Settings, Keys.PhotoValidityDays, 7),
            HotelLateFeePerBlock: ReadInt(snapshot.Settings, Keys.HotelLateFeePerBlock, 0));

        var sizeRules = snapshot.SizeRules
            .OrderBy(r => r.Species)
            .ThenBy(r => r.Criterion)
            .ToList();

        var tolerances = snapshot.WeightTolerances
            .OrderBy(t => t.Species)
            .ThenBy(t => t.FromGroup)
            .ThenBy(t => t.ToGroup)
            .ToList();

        return new ConfigSnapshot(settings, sizeRules, tolerances);
    }

    public async Task UpdateAsync(ConfigUpdateInput input, CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(input);

        var settingsMap = input.Settings is null ? null : BuildValidatedSettings(input.Settings);
        var sizeRules = input.SizeRules is null ? null : BuildValidatedSizeRules(input.SizeRules);
        var tolerances = input.WeightTolerances is null ? null : BuildValidatedWeightTolerances(input.WeightTolerances);

        if ((settingsMap is null || settingsMap.Count == 0) && sizeRules is null && tolerances is null)
            return;

        await repository.UpdateAsync(new SystemConfigUpdate(settingsMap, sizeRules, tolerances), ct);
    }

    private static Dictionary<string, string> BuildValidatedSettings(ConfigSettingsUpdate settings)
    {
        var updates = new Dictionary<string, string>(StringComparer.Ordinal);

        if (settings.ChangeCancelDeadlineMinutes is { } deadline)
        {
            if (deadline < 60 || deadline > 120)
                throw new BusinessException(ErrorCodes.ValidationError, "Giá trị Booking.ChangeCancelDeadlineMinutes phải từ 60 đến 120 phút.");
            updates[Keys.ChangeCancelDeadlineMinutes] = deadline.ToString(CultureInfo.InvariantCulture);
        }

        if (settings.HoldMinutes is { } hold)
        {
            AddPositiveInt(updates, Keys.HoldMinutes, hold);
        }

        if (settings.BufferMinutes is { } buffer)
        {
            if (buffer < 15 || buffer > 20)
                throw new BusinessException(ErrorCodes.ValidationError, "Giá trị Booking.BufferMinutes phải từ 15 đến 20 phút.");
            updates[Keys.BufferMinutes] = buffer.ToString(CultureInfo.InvariantCulture);
        }

        if (settings.SlotTimes is { } slotTimes)
        {
            updates[Keys.SlotTimes] = ValidateAndJoinSlotTimes(slotTimes);
        }

        if (settings.SuggestLookbackDays is { } lookback)
            AddPositiveInt(updates, Keys.SuggestLookbackDays, lookback);

        if (settings.NoShowLockThreshold is { } lockThreshold)
            AddPositiveInt(updates, Keys.NoShowLockThreshold, lockThreshold);

        if (settings.NoShowWindowDays is { } windowDays)
            AddPositiveInt(updates, Keys.NoShowWindowDays, windowDays);

        if (settings.CostConfirmTimeoutMinutes is { } confirmTimeout)
            AddPositiveInt(updates, Keys.CostConfirmTimeoutMinutes, confirmTimeout);

        if (settings.HotelLateGraceMinutes is { } grace)
            AddPositiveInt(updates, Keys.HotelLateGraceMinutes, grace);

        if (settings.HotelLateBlockMinutes is { } block)
            AddPositiveInt(updates, Keys.HotelLateBlockMinutes, block);

        if (settings.PhotoValidityDays is { } photoDays)
            AddPositiveInt(updates, Keys.PhotoValidityDays, photoDays);

        return updates;
    }

    private static void AddPositiveInt(Dictionary<string, string> updates, string key, int value)
    {
        if (value <= 0)
            throw new BusinessException(ErrorCodes.ValidationError, $"Giá trị {key} phải là số nguyên dương.");
        updates[key] = value.ToString(CultureInfo.InvariantCulture);
    }

    private static string ValidateAndJoinSlotTimes(IReadOnlyList<string> slotTimes)
    {
        if (slotTimes.Count == 0)
            throw new BusinessException(ErrorCodes.ValidationError, "Booking.SlotTimes phải có ít nhất một mốc giờ.");

        var normalized = new List<string>(slotTimes.Count);
        TimeOnly? previous = null;

        foreach (var raw in slotTimes)
        {
            if (string.IsNullOrWhiteSpace(raw)
                || !TimeOnly.TryParseExact(raw.Trim(), "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed))
            {
                throw new BusinessException(ErrorCodes.ValidationError, "Mốc giờ trong Booking.SlotTimes phải đúng định dạng HH:mm.");
            }

            if (previous is not null && parsed <= previous.Value)
            {
                throw new BusinessException(ErrorCodes.ValidationError, "Danh sách Booking.SlotTimes phải tăng dần và không trùng lặp.");
            }

            previous = parsed;
            normalized.Add(parsed.ToString("HH:mm", CultureInfo.InvariantCulture));
        }

        return string.Join(',', normalized);
    }

    private static List<SizeRule> BuildValidatedSizeRules(IReadOnlyList<SizeRuleInput> inputs)
    {
        var seen = new HashSet<(Species, SizeCriterion)>();
        var rules = new List<SizeRule>(inputs.Count);

        foreach (var item in inputs)
        {
            if (!Enum.IsDefined(item.Species) || !Enum.IsDefined(item.Criterion))
                throw new BusinessException(ErrorCodes.ValidationError, "Loài hoặc tiêu chí phân nhóm kích cỡ không hợp lệ.");

            if (item.Criterion == SizeCriterion.Height && item.Species != Species.Dog)
                throw new BusinessException(ErrorCodes.ValidationError, "Tiêu chí chiều cao (Height) chỉ áp dụng cho loài Dog.");

            if (!seen.Add((item.Species, item.Criterion)))
                throw new BusinessException(ErrorCodes.ValidationError, "Không được trùng cặp loài và tiêu chí trong sizeRules.");

            if (item.SmallUpper <= 0)
                throw new BusinessException(ErrorCodes.ValidationError, "Ngưỡng smallUpper phải lớn hơn 0.");

            if (item.Species == Species.GuineaPig)
            {
                if (item.MediumUpper is not null)
                    throw new BusinessException(ErrorCodes.ValidationError, "Loài GuineaPig không có nhóm Medium nên mediumUpper phải là null.");
            }
            else if (item.MediumUpper is null || item.MediumUpper <= item.SmallUpper)
            {
                throw new BusinessException(ErrorCodes.ValidationError, "Ngưỡng kích cỡ phải tăng dần (mediumUpper > smallUpper > 0).");
            }

            rules.Add(new SizeRule
            {
                Species = item.Species,
                Criterion = item.Criterion,
                SmallUpper = item.SmallUpper,
                MediumUpper = item.MediumUpper,
            });
        }

        return rules;
    }

    private static List<WeightTolerance> BuildValidatedWeightTolerances(IReadOnlyList<WeightToleranceInput> inputs)
    {
        var seen = new HashSet<(Species, SizeGroup, SizeGroup)>();
        var tolerances = new List<WeightTolerance>(inputs.Count);

        foreach (var item in inputs)
        {
            if (!Enum.IsDefined(item.Species) || !Enum.IsDefined(item.FromGroup) || !Enum.IsDefined(item.ToGroup))
                throw new BusinessException(ErrorCodes.ValidationError, "Loài hoặc nhóm kích cỡ trong weightTolerances không hợp lệ.");

            if (item.ToGroup <= item.FromGroup)
                throw new BusinessException(ErrorCodes.ValidationError, "Ngưỡng dung sai phải theo chiều tăng nhóm kích cỡ (toGroup > fromGroup).");

            if (item.Species == Species.GuineaPig && (item.FromGroup == SizeGroup.Medium || item.ToGroup == SizeGroup.Medium))
                throw new BusinessException(ErrorCodes.ValidationError, "Loài GuineaPig không có nhóm kích cỡ Medium.");

            if (item.ToleranceKg < 0)
                throw new BusinessException(ErrorCodes.ValidationError, "Dung sai cân nặng (toleranceKg) phải lớn hơn hoặc bằng 0.");

            if (!seen.Add((item.Species, item.FromGroup, item.ToGroup)))
                throw new BusinessException(ErrorCodes.ValidationError, "Không được trùng cặp (species, fromGroup, toGroup) trong weightTolerances.");

            tolerances.Add(new WeightTolerance
            {
                Species = item.Species,
                FromGroup = item.FromGroup,
                ToGroup = item.ToGroup,
                ToleranceKg = item.ToleranceKg,
            });
        }

        return tolerances;
    }

    private static int ReadInt(IReadOnlyDictionary<string, string> settings, string key, int fallback) =>
        settings.TryGetValue(key, out var raw) && int.TryParse(raw, CultureInfo.InvariantCulture, out var parsed)
            ? parsed
            : fallback;

    private static List<string> ReadSlotTimes(IReadOnlyDictionary<string, string> settings)
    {
        var raw = settings.TryGetValue(Keys.SlotTimes, out var value) && !string.IsNullOrWhiteSpace(value)
            ? value
            : DefaultSlotTimes;

        return raw
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToList();
    }
}


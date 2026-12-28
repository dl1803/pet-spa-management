using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using PetSpa.Api.Dtos;
using PetSpa.Api.Middleware;
using PetSpa.Api.Security;
using PetSpa.Api.Validators;
using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Application.Security;
using PetSpa.Application.Services.Auth;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Enums;
using PetSpa.Domain.Exceptions;
using PetSpa.Infrastructure.Identity;
using PetSpa.Infrastructure.Persistence;

namespace PetSpa.Auth.UnitTests;

public sealed class AccountChallengeTests
{
    [Theory]
    [InlineData("Abcdef1!")]
    [InlineData("P@ssw0rd123")]
    [InlineData(" A1b2c3d4!")]
    [InlineData("A1b2c3d4~")]
    public void PasswordPolicy_AcceptsValidPasswords(string password)
    {
        Assert.True(PasswordPolicy.IsValid(password));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Ab1!xyz")] // 7 chars
    [InlineData("abcdef1!")] // missing upper
    [InlineData("ABCDEF1!")] // missing lower
    [InlineData("Abcdefg!")] // missing digit
    [InlineData("Abcdef1 ")] // space does not count as symbol
    [InlineData("Abcdef12")] // missing symbol
    public void PasswordPolicy_RejectsInvalidPasswords(string? password)
    {
        Assert.False(PasswordPolicy.IsValid(password));
    }

    [Fact]
    public void PasswordPolicy_EnforcesMaxLength128()
    {
        var valid128 = "A1!" + new string('a', 125);
        var invalid129 = "A1!" + new string('a', 126);
        Assert.True(PasswordPolicy.IsValid(valid128));
        Assert.False(PasswordPolicy.IsValid(invalid129));
    }

    [Theory]
    [InlineData("01234567", true)]
    [InlineData("00000000", true)]
    [InlineData("1234567", false)]
    [InlineData("123456789", false)]
    [InlineData("1234567a", false)]
    [InlineData("1234 567", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void IsValidCode_Enforces8AsciiDigits(string? code, bool expected)
    {
        Assert.Equal(expected, AccountChallengeService.IsValidCode(code));
    }

    [Fact]
    public async Task ChangePassword_RejectsManager()
    {
        var repo = new FakeAccountChallengeRepository();
        var service = new AccountChallengeService(repo);
        var manager = new CurrentUser(Guid.NewGuid(), UserRole.Manager);

        var ex = await Assert.ThrowsAsync<BusinessException>(() =>
            service.ChangePasswordAsync(manager, "OldPass1!", "NewPass1!", "NewPass1!"));

        Assert.Equal(ErrorCodes.Forbidden, ex.Code);
        Assert.Equal(0, repo.ChangeCalls);
    }

    [Fact]
    public async Task ChangePassword_RejectsMismatchedConfirm()
    {
        var repo = new FakeAccountChallengeRepository();
        var service = new AccountChallengeService(repo);
        var customer = new CurrentUser(Guid.NewGuid(), UserRole.Customer);

        var ex = await Assert.ThrowsAsync<BusinessException>(() =>
            service.ChangePasswordAsync(customer, "OldPass1!", "NewPass1!", "Different1!"));

        Assert.Equal(ErrorCodes.ValidationError, ex.Code);
        Assert.Equal(0, repo.ChangeCalls);
    }

    [Fact]
    public async Task IssueCodes_RequireManagerAndIdentityVerified()
    {
        var repo = new FakeAccountChallengeRepository();
        var service = new AccountChallengeService(repo);
        var targetId = Guid.NewGuid();
        var customer = new CurrentUser(Guid.NewGuid(), UserRole.Customer);
        var manager = new CurrentUser(Guid.NewGuid(), UserRole.Manager);

        var forbidden = await Assert.ThrowsAsync<BusinessException>(() =>
            service.IssueCustomerResetCodeAsync(customer, targetId, true));
        Assert.Equal(ErrorCodes.Forbidden, forbidden.Code);

        var unverified1 = await Assert.ThrowsAsync<BusinessException>(() =>
            service.IssueCustomerResetCodeAsync(manager, targetId, false));
        Assert.Equal(ErrorCodes.ValidationError, unverified1.Code);

        var unverified2 = await Assert.ThrowsAsync<BusinessException>(() =>
            service.IssueStaffResetCodeAsync(manager, targetId, false));
        Assert.Equal(ErrorCodes.ValidationError, unverified2.Code);

        var unverified3 = await Assert.ThrowsAsync<BusinessException>(() =>
            service.IssueCustomerActivationCodeAsync(manager, targetId, false));
        Assert.Equal(ErrorCodes.ValidationError, unverified3.Code);

        var issued = await service.IssueCustomerActivationCodeAsync(manager, targetId, true);
        Assert.Equal("01234567", issued.Code);
    }

    [Fact]
    public async Task CompleteAccountAction_RejectsStaffActivateAndBadInputs()
    {
        var repo = new FakeAccountChallengeRepository();
        var service = new AccountChallengeService(repo);

        var staffActivate = await Assert.ThrowsAsync<BusinessException>(() =>
            service.CompleteAccountActionAsync("0900000000", AccountChallengeSubjectType.Staff,
                AccountChallengePurpose.Activate, "01234567", "NewPass1!", "NewPass1!"));
        Assert.Equal(ErrorCodes.ValidationError, staffActivate.Code);

        var badPhone = await Assert.ThrowsAsync<BusinessException>(() =>
            service.CompleteAccountActionAsync("12345", AccountChallengeSubjectType.Customer,
                AccountChallengePurpose.Activate, "01234567", "NewPass1!", "NewPass1!"));
        Assert.Equal(ErrorCodes.ValidationError, badPhone.Code);

        var badCode = await Assert.ThrowsAsync<BusinessException>(() =>
            service.CompleteAccountActionAsync("0900000000", AccountChallengeSubjectType.Customer,
                AccountChallengePurpose.Activate, "1234", "NewPass1!", "NewPass1!"));
        Assert.Equal(ErrorCodes.ValidationError, badCode.Code);

        await service.CompleteAccountActionAsync("+84 900.000.000", AccountChallengeSubjectType.Customer,
            AccountChallengePurpose.Activate, "01234567", "NewPass1!", "NewPass1!");
        Assert.Equal("0900000000", repo.LastNormalizedPhone);
    }

    [Fact]
    public void Validators_EnforceRulesForA1ToA5()
    {
        var changeValidator = new ChangePasswordRequestValidator();
        Assert.True(changeValidator.Validate(new ChangePasswordRequest("old", "NewPass1!", "NewPass1!")).IsValid);
        Assert.False(changeValidator.Validate(new ChangePasswordRequest("", "NewPass1!", "NewPass1!")).IsValid);
        Assert.False(changeValidator.Validate(new ChangePasswordRequest("old", "weak", "weak")).IsValid);
        Assert.False(changeValidator.Validate(new ChangePasswordRequest("old", "NewPass1!", "Other1!")).IsValid);

        var issueValidator = new IssueCodeRequestValidator();
        Assert.True(issueValidator.Validate(new IssueCodeRequest(true)).IsValid);
        Assert.False(issueValidator.Validate(new IssueCodeRequest(false)).IsValid);

        var completeValidator = new CompleteAccountActionRequestValidator();
        Assert.True(completeValidator.Validate(new CompleteAccountActionRequest(
            "0900000000", "Customer", "Activate", "01234567", "NewPass1!", "NewPass1!")).IsValid);
        Assert.False(completeValidator.Validate(new CompleteAccountActionRequest(
            "0900000000", "Staff", "Activate", "01234567", "NewPass1!", "NewPass1!")).IsValid);
        Assert.False(completeValidator.Validate(new CompleteAccountActionRequest(
            "0900000000", "Customer", "ResetPassword", "123", "NewPass1!", "NewPass1!")).IsValid);
    }

    [Theory]
    [InlineData(ErrorCodes.CurrentPasswordInvalid, 400)]
    [InlineData(ErrorCodes.PasswordReused, 400)]
    [InlineData(ErrorCodes.CodeInvalidOrExpired, 400)]
    [InlineData(ErrorCodes.AccountNotLinked, 409)]
    [InlineData(ErrorCodes.AccountDisabled, 409)]
    [InlineData(ErrorCodes.AccountAlreadyLinked, 409)]
    public async Task ExceptionHandlingMiddleware_MapsAllNewAccountErrorCodes(string code, int expectedStatus)
    {
        var middleware = new ExceptionHandlingMiddleware(
            _ => throw new BusinessException(code),
            NullLogger<ExceptionHandlingMiddleware>.Instance);
        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();

        await middleware.InvokeAsync(context);

        Assert.Equal(expectedStatus, context.Response.StatusCode);
    }

    [Fact]
    public void EfModel_MapsSessionVersionAndAccountChallengeConstraints()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql("Host=localhost;Database=petspa;Username=test;Password=test")
            .Options;

        using var db = new AppDbContext(options);
        var model = db.GetService<IDesignTimeModel>().Model;

        var userType = model.FindEntityType(typeof(AppUser));
        Assert.NotNull(userType?.FindProperty(nameof(AppUser.SessionVersion)));

        var tokenType = model.FindEntityType(typeof(RefreshToken));
        Assert.NotNull(tokenType?.FindProperty(nameof(RefreshToken.SessionVersion)));

        var challengeType = model.FindEntityType(typeof(AccountChallenge));
        Assert.NotNull(challengeType);
        Assert.Equal("AccountChallenge", challengeType!.GetTableName());

        var checkNames = challengeType.GetCheckConstraints().Select(c => c.Name).ToHashSet();
        Assert.Contains("CK_AccountChallenge_Purpose", checkNames);
        Assert.Contains("CK_AccountChallenge_SubjectType", checkNames);
        Assert.Contains("CK_AccountChallenge_SingleTarget", checkNames);
        Assert.Contains("CK_AccountChallenge_ActivateCustomerOnly", checkNames);
        Assert.Contains("CK_AccountChallenge_ResetHasUser", checkNames);
    }

    [Fact]
    public void BuildIssueChallengePartitionKey_NormalizesTrailingSlashAndGuidFormats()
    {
        var id = Guid.Parse("f649a642-13d6-4c00-86a1-042223aee572");
        var otherId = Guid.NewGuid();

        string KeyFor(string path, string controller, string action, string routeId)
        {
            var context = new DefaultHttpContext();
            context.Request.Path = path;
            context.Request.RouteValues["controller"] = controller;
            context.Request.RouteValues["action"] = action;
            context.Request.RouteValues["id"] = routeId;
            return RateLimitPolicies.BuildIssueChallengePartitionKey(context);
        }

        var keyD = KeyFor($"/api/v1/customers/{id:D}/password-reset-code", "AccountCodes", "IssueCustomerResetCode", id.ToString("D"));
        var keyTrailingSlash = KeyFor($"/api/v1/customers/{id:D}/password-reset-code/", "AccountCodes", "IssueCustomerResetCode", id.ToString("D"));
        var keyN = KeyFor($"/api/v1/customers/{id:N}/password-reset-code", "AccountCodes", "IssueCustomerResetCode", id.ToString("N").ToUpperInvariant());
        var keyB = KeyFor($"/api/v1/customers/{id:B}/password-reset-code", "AccountCodes", "IssueCustomerResetCode", id.ToString("B"));
        var keyP = KeyFor($"/api/v1/customers/{id:P}/password-reset-code", "AccountCodes", "IssueCustomerResetCode", id.ToString("P"));

        Assert.Equal(keyD, keyTrailingSlash);
        Assert.Equal(keyD, keyN);
        Assert.Equal(keyD, keyB);
        Assert.Equal(keyD, keyP);

        var keyDifferentAction = KeyFor($"/api/v1/customers/{id:D}/activation-code", "AccountCodes", "IssueCustomerActivationCode", id.ToString("D"));
        var keyDifferentTarget = KeyFor($"/api/v1/customers/{otherId:D}/password-reset-code", "AccountCodes", "IssueCustomerResetCode", otherId.ToString("D"));

        Assert.NotEqual(keyD, keyDifferentAction);
        Assert.NotEqual(keyD, keyDifferentTarget);
    }

    [Fact]
    public void AccountAuditLogger_DoesNotThrowWhenDatabaseSaveFails_AndLogsError()
    {
        var services = new ServiceCollection();
        services.AddDbContext<AppDbContext>(o =>
            o.UseNpgsql("Host=127.0.0.1;Port=1;Database=missing;Username=x;Password=y;Timeout=1"));
        using var provider = services.BuildServiceProvider();

        var logger = new CapturingLogger<AccountAuditLogger>();
        var auditLogger = new AccountAuditLogger(
            logger,
            provider.GetRequiredService<IServiceScopeFactory>(),
            new HttpContextAccessor());

        var entry = new AccountAuditEntry(
            "CustomerDeactivated", Guid.NewGuid(), "Customer", Guid.NewGuid(), "Active,sv=0", "Disabled,sv=1");

        var ex = Record.Exception(() => auditLogger.Log(entry));

        Assert.Null(ex);
        Assert.Contains(logger.Levels, l => l == LogLevel.Information);
        Assert.Contains(logger.Levels, l => l == LogLevel.Error);
    }

    private sealed class CapturingLogger<T> : ILogger<T>
    {
        public List<LogLevel> Levels { get; } = [];
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;
        public bool IsEnabled(LogLevel logLevel) => true;
        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception,
            Func<TState, Exception?, string> formatter) => Levels.Add(logLevel);
    }

    private sealed class FakeAccountChallengeRepository : IAccountChallengeRepository
    {
        public int ChangeCalls { get; private set; }
        public string? LastNormalizedPhone { get; private set; }

        public Task ChangePasswordAsync(Guid userId, string currentPassword, string newPassword, CancellationToken ct = default)
        {
            ChangeCalls++;
            return Task.CompletedTask;
        }

        public Task<IssuedAccountCode> IssueCustomerResetCodeAsync(Guid actorUserId, Guid customerId, CancellationToken ct = default) =>
            Task.FromResult(new IssuedAccountCode("01234567", DateTimeOffset.UtcNow.AddMinutes(15)));

        public Task<IssuedAccountCode> IssueStaffResetCodeAsync(Guid actorUserId, Guid staffId, CancellationToken ct = default) =>
            Task.FromResult(new IssuedAccountCode("01234567", DateTimeOffset.UtcNow.AddMinutes(15)));

        public Task<IssuedAccountCode> IssueCustomerActivationCodeAsync(Guid actorUserId, Guid customerId, CancellationToken ct = default) =>
            Task.FromResult(new IssuedAccountCode("01234567", DateTimeOffset.UtcNow.AddMinutes(15)));

        public Task CompleteAccountActionAsync(
            string normalizedUserName, AccountChallengeSubjectType subjectType, AccountChallengePurpose purpose,
            string code, string newPassword, CancellationToken ct = default)
        {
            LastNormalizedPhone = normalizedUserName;
            return Task.CompletedTask;
        }

        public Task RevokePendingForCustomerAsync(Guid customerId, CancellationToken ct = default) => Task.CompletedTask;
        public Task RevokePendingForStaffAsync(Guid staffId, CancellationToken ct = default) => Task.CompletedTask;
        public Task RevokePendingForUserAsync(Guid userId, CancellationToken ct = default) => Task.CompletedTask;
    }
}

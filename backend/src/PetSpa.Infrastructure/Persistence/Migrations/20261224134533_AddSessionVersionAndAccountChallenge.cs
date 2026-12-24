using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PetSpa.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSessionVersionAndAccountChallenge : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "SessionVersion",
                table: "RefreshToken",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            // Vô hiệu hóa toàn bộ refresh token cũ khi chuyển đổi sang cơ chế SessionVersion.
            migrationBuilder.Sql(
                "UPDATE \"RefreshToken\" SET \"SessionVersion\" = -1, \"RevokedAt\" = COALESCE(\"RevokedAt\", NOW());");

            migrationBuilder.AddColumn<int>(
                name: "SessionVersion",
                table: "AppUser",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "AccountChallenge",
                columns: table => new
                {
                    ChallengeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Purpose = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    SubjectType = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    CustomerId = table.Column<Guid>(type: "uuid", nullable: true),
                    StaffId = table.Column<Guid>(type: "uuid", nullable: true),
                    IssuedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: true),
                    SessionVersion = table.Column<int>(type: "integer", nullable: true),
                    PhoneDigest = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    CodeDigest = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ExpiresAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    FailedAttempts = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    ConsumedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    RevokedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AccountChallenge", x => x.ChallengeId);
                    table.CheckConstraint("CK_AccountChallenge_ActivateCustomerOnly", "\"Purpose\" <> 'Activate' OR (\"SubjectType\" = 'Customer' AND \"UserId\" IS NULL AND \"SessionVersion\" IS NULL)");
                    table.CheckConstraint("CK_AccountChallenge_Purpose", "\"Purpose\" IN ('ResetPassword', 'Activate')");
                    table.CheckConstraint("CK_AccountChallenge_ResetHasUser", "\"Purpose\" <> 'ResetPassword' OR (\"UserId\" IS NOT NULL AND \"SessionVersion\" IS NOT NULL)");
                    table.CheckConstraint("CK_AccountChallenge_SingleTarget", "(\"SubjectType\" = 'Customer' AND \"CustomerId\" IS NOT NULL AND \"StaffId\" IS NULL) OR (\"SubjectType\" = 'Staff' AND \"StaffId\" IS NOT NULL AND \"CustomerId\" IS NULL)");
                    table.CheckConstraint("CK_AccountChallenge_SubjectType", "\"SubjectType\" IN ('Customer', 'Staff')");
                    table.ForeignKey(
                        name: "FK_AccountChallenge_AppUser_IssuedByUserId",
                        column: x => x.IssuedByUserId,
                        principalTable: "AppUser",
                        principalColumn: "UserId");
                    table.ForeignKey(
                        name: "FK_AccountChallenge_AppUser_UserId",
                        column: x => x.UserId,
                        principalTable: "AppUser",
                        principalColumn: "UserId");
                    table.ForeignKey(
                        name: "FK_AccountChallenge_Customer_CustomerId",
                        column: x => x.CustomerId,
                        principalTable: "Customer",
                        principalColumn: "CustomerId");
                    table.ForeignKey(
                        name: "FK_AccountChallenge_Staff_StaffId",
                        column: x => x.StaffId,
                        principalTable: "Staff",
                        principalColumn: "StaffId");
                });

            migrationBuilder.CreateIndex(
                name: "IX_AccountChallenge_PhoneDigest_SubjectType_Purpose",
                table: "AccountChallenge",
                columns: new[] { "PhoneDigest", "SubjectType", "Purpose" });

            migrationBuilder.CreateIndex(
                name: "IX_AccountChallenge_SubjectType_CustomerId_Purpose",
                table: "AccountChallenge",
                columns: new[] { "SubjectType", "CustomerId", "Purpose" });

            migrationBuilder.CreateIndex(
                name: "IX_AccountChallenge_SubjectType_StaffId_Purpose",
                table: "AccountChallenge",
                columns: new[] { "SubjectType", "StaffId", "Purpose" });

            migrationBuilder.CreateIndex(
                name: "IX_AccountChallenge_UserId_Purpose",
                table: "AccountChallenge",
                columns: new[] { "UserId", "Purpose" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AccountChallenge");

            migrationBuilder.DropColumn(
                name: "SessionVersion",
                table: "RefreshToken");

            migrationBuilder.DropColumn(
                name: "SessionVersion",
                table: "AppUser");
        }
    }
}

using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PetSpa.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCustomerAccountLock : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:PostgresExtension:btree_gist", ",,")
                .Annotation("Npgsql:PostgresExtension:unaccent", ",,")
                .OldAnnotation("Npgsql:PostgresExtension:btree_gist", ",,");

            migrationBuilder.AddColumn<string>(
                name: "AccountLockReason",
                table: "Customer",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "AccountLockedAt",
                table: "Customer",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "BookingLockedAt",
                table: "Customer",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Customer_CreatedAt",
                table: "Customer",
                column: "CreatedAt");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Customer_AccountLock",
                table: "Customer",
                sql: "(\"AccountLockedAt\" IS NULL) = (\"AccountLockReason\" IS NULL)");

            migrationBuilder.Sql("UPDATE \"Customer\" SET \"BookingLockedAt\" = now() WHERE \"IsBookingLocked\" = true AND \"BookingLockedAt\" IS NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Customer_CreatedAt",
                table: "Customer");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Customer_AccountLock",
                table: "Customer");

            migrationBuilder.DropColumn(
                name: "AccountLockReason",
                table: "Customer");

            migrationBuilder.DropColumn(
                name: "AccountLockedAt",
                table: "Customer");

            migrationBuilder.DropColumn(
                name: "BookingLockedAt",
                table: "Customer");

            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:PostgresExtension:btree_gist", ",,")
                .OldAnnotation("Npgsql:PostgresExtension:btree_gist", ",,")
                .OldAnnotation("Npgsql:PostgresExtension:unaccent", ",,");
        }
    }
}

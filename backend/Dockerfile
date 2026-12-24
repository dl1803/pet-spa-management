# Build stage
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

COPY PetSpa.sln ./
COPY src/PetSpa.Api/PetSpa.Api.csproj src/PetSpa.Api/
COPY src/PetSpa.Application/PetSpa.Application.csproj src/PetSpa.Application/
COPY src/PetSpa.Domain/PetSpa.Domain.csproj src/PetSpa.Domain/
COPY src/PetSpa.Infrastructure/PetSpa.Infrastructure.csproj src/PetSpa.Infrastructure/
RUN dotnet restore src/PetSpa.Api/PetSpa.Api.csproj

COPY src/ src/
RUN dotnet publish src/PetSpa.Api/PetSpa.Api.csproj -c Release -o /app/publish --no-restore

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .

ENV ASPNETCORE_ENVIRONMENT=Production
ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=http://0.0.0.0:${PORT:-10000} exec dotnet PetSpa.Api.dll"]


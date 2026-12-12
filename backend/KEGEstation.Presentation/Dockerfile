FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine AS base

EXPOSE 8080
EXPOSE 8081

FROM mcr.microsoft.com/dotnet/sdk:10.0-alpine AS build

# Установка инструментов .NET CLI
ENV PATH="$PATH:/root/.dotnet/tools" \
    DOTNET_CLI_TELEMETRY_OPTOUT=1 \
    DOTNET_NOLOGO=1

WORKDIR /app

COPY *.slnx .
COPY --parents ./src/**/*.csproj ./

ARG TARGET=linux-musl-x64

RUN dotnet restore "KEGEstation.Presentation/KEGEstation.Presentation.csproj" -r $TARGET

COPY . .

WORKDIR /app/KEGEstation.Presentation

ARG BUILD_CONFIGURATION=Release

RUN dotnet build "./KEGEstation.Presentation.csproj" -c $BUILD_CONFIGURATION -r $TARGET --no-restore
RUN dotnet publish "./KEGEstation.Presentation.csproj" -c $BUILD_CONFIGURATION -r $TARGET -o /app/publish /p:UseAppHost=false --no-build


FROM base AS final

WORKDIR /app

COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "KEGEstation.Presentation.dll"]

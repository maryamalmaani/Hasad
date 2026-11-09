# Build context is the repository root:  docker build -f api/Dockerfile .
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY api/ExamManager.Api.csproj api/
RUN dotnet restore api/ExamManager.Api.csproj
COPY api/ api/
RUN dotnet publish api/ExamManager.Api.csproj -c Release -o /out --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /out .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "ExamManager.Api.dll"]

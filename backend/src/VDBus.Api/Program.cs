using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using VDBus.Api.Data;
using VDBus.Api.Middlewares;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.Services;
using VDBus.Infrastructure.Persistence;
using VDBus.Infrastructure.Providers.EInvoice;
using VDBus.Infrastructure.Providers.Telematics;
using VDBus.Infrastructure.Providers.Vetc;
using VDBus.Infrastructure.Services;

var builder = WebApplication.CreateBuilder(args);

// 1. Database Configuration
var defaultConnectionString = builder.Configuration.GetConnectionString("DefaultConnection");
builder.Services.AddDbContext<ApplicationDbContext>((sp, options) =>
{
    // Sử dụng PostgreSQL nếu chuỗi kết nối hợp lệ, fallback InMemory cho môi trường test/cục bộ
    if (builder.Environment.IsEnvironment("Testing") || string.IsNullOrEmpty(defaultConnectionString))
    {
        options.UseInMemoryDatabase("VDBus_Dev_Db");
    }
    else
    {
        options.UseNpgsql(defaultConnectionString);
    }
});

builder.Services.AddScoped<IApplicationDbContext>(sp => sp.GetRequiredService<ApplicationDbContext>());
builder.Services.AddScoped<ICurrentTenantService, CurrentTenantService>();

// 2. Application & Infrastructure Services
builder.Services.AddScoped<IPasswordHasher, PasswordHasher>();
builder.Services.AddScoped<IJwtTokenGenerator, JwtTokenGenerator>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IDispatchRecommendationService, DispatchRecommendationService>();
builder.Services.AddScoped<IPodService, PodService>();
builder.Services.AddScoped<IHosService, HosService>();
builder.Services.AddScoped<IGeofenceService, GeofenceService>();
builder.Services.AddScoped<ITollReconciliationService, TollReconciliationService>();
builder.Services.AddScoped<IAxleLoadService, AxleLoadService>();
builder.Services.AddScoped<IRoutingService, RoutingService>();
builder.Services.AddScoped<ITelematicsService, TelematicsService>();
builder.Services.AddScoped<IFuelService, FuelService>();
builder.Services.AddScoped<IPnLService, PnLService>();
builder.Services.AddScoped<IVietQrService, VietQrService>();
builder.Services.AddScoped<IMeteringService, MeteringService>();
builder.Services.AddScoped<IAiCopilotService, AiCopilotService>(sp =>
{
    var groq = builder.Configuration.GetSection("Groq").Get<VDBus.Application.Services.GroqSettings>()
               ?? new VDBus.Application.Services.GroqSettings();
    if (string.IsNullOrWhiteSpace(groq.ApiKey))
        groq.ApiKey = Environment.GetEnvironmentVariable("GROQ_API_KEY") ?? string.Empty;
    return new AiCopilotService(sp.GetRequiredService<IApplicationDbContext>(), groq);
});
builder.Services.AddScoped<ICustomerService, CustomerService>();
builder.Services.AddScoped<IAccountingService, AccountingService>();
builder.Services.AddScoped<IHrService, HrService>();
builder.Services.AddScoped<ITelematicsNotificationService, VDBus.Api.Services.SignalRTelematicsNotificationService>();
builder.Services.AddSignalR();

// 3. Mock vs Real Providers Configuration
var useMockVetc = builder.Configuration.GetValue<bool>("Providers:Vetc:UseMock", true);
if (useMockVetc)
{
    builder.Services.AddScoped<IVetcProvider, MockVetcProvider>();
}
else
{
    builder.Services.AddScoped<IVetcProvider, RealVetcProvider>();
}

var useMockTelematics = builder.Configuration.GetValue<bool>("Providers:Telematics:UseMock", true);
if (useMockTelematics)
{
    builder.Services.AddScoped<ITelematicsProvider, MockTelematicsProvider>();
}
else
{
    builder.Services.AddScoped<ITelematicsProvider, RealTelematicsProvider>();
}

var useMockEInvoice = builder.Configuration.GetValue<bool>("Providers:EInvoice:UseMock", true);
if (useMockEInvoice)
{
    builder.Services.AddScoped<IEInvoiceProvider, MockEInvoiceProvider>();
}
else
{
    builder.Services.AddScoped<IEInvoiceProvider, RealEInvoiceProvider>();
}

// 4. JWT Authentication
var jwtSecret = builder.Configuration["Jwt:Secret"] ?? "vdbus_super_secret_jwt_key_at_least_32_chars_long!";
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "VDBusPlatform";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "VDBusClients";
var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret));

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = false;
    options.SaveToken = true;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = key,
        ValidateIssuer = true,
        ValidIssuer = jwtIssuer,
        ValidateAudience = true,
        ValidAudience = jwtAudience,
        ClockSkew = System.TimeSpan.Zero
    };
    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            var accessToken = context.Request.Query["access_token"];
            var path = context.HttpContext.Request.Path;
            if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs/telematics"))
            {
                context.Token = accessToken;
            }
            return Task.CompletedTask;
        }
    };
});

builder.Services.AddAuthorization();

// 5. CORS for Web Applications
builder.Services.AddCors(options =>
{
    options.AddPolicy("DefaultCors", policy =>
    {
        // Khong dung AllowAnyOrigin cung AllowCredentials: SignalR va axios gui
        // credentials='include' se bi chan boi trinh duyet.
        var origins = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "http://localhost:3000", "http://localhost:3001", "http://localhost:3002",
            "http://localhost:3010", "http://localhost:5173", "http://127.0.0.1:3000",
            "http://127.0.0.1:3001", "http://127.0.0.1:3002", "http://127.0.0.1:3010",
        };
        foreach (var extra in (builder.Configuration["Cors:AdditionalOrigins"] ?? string.Empty)
                     .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            origins.Add(extra);

        policy.WithOrigins(origins.ToArray())
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// 6. Controllers & Swagger OpenAPI v1
builder.Services.AddControllers(options =>
    {
        // Moi DateTime tu query/route duoc chuan hoa Kind=Utc truoc khi vao controller,
        // tranh loi Npgsql "Cannot write DateTime with Kind=Unspecified".
        options.ModelBinderProviders.Insert(0, new VDBus.Api.Data.UtcDateTimeModelBinderProvider());
    })
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;
        options.JsonSerializerOptions.DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull;
        // Chấp nhận cả enum dạng chuỗi ("Delay") lẫn số (3) từ mobile/web.
        options.JsonSerializerOptions.Converters.Add(
            new System.Text.Json.Serialization.JsonStringEnumConverter());
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "VDBus Logistics Platform API",
        Version = "v1",
        Description = "Nền tảng Quản trị Vận tải Đường bộ (B2B SaaS Multi-tenant TMS)"
    });

    // Cấu hình JWT Bearer trong Swagger UI
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "Nhập JWT token theo định dạng: Bearer {token}",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// Ensure Database is created on startup (bootstrap schema + du lieu tham chieu)
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    await SchemaBootstrapper.InitializeAsync(db, app.Logger);
}

// 7. Middlewares Pipeline
app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "VDBus API v1");
    });
}

app.UseCors("DefaultCors");
app.UseAuthentication();
app.UseMiddleware<TenantMiddleware>();
app.UseAuthorization();

app.MapControllers();
app.MapHub<VDBus.Api.Hubs.TelematicsHub>("/hubs/telematics");

app.Run();

// Cho phép WebApplicationFactory trong Integration Tests
public partial class Program { }

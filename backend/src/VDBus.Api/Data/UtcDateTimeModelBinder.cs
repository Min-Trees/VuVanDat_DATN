using System.Globalization;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace VDBus.Api.Data;

/// <summary>
/// ASP.NET parse "2026-12-16" thanh DateTime Kind=Unspecified. Npgsql tu choi
/// ghi/so sanh Kind=Unspecified voi cot timestamp with time zone. Binder nay
/// chuan hoa moi DateTime den tu query/route ve Kind=Utc (coi nhu gio UTC).
/// </summary>
public sealed class UtcDateTimeModelBinder : IModelBinder
{
    public Task BindModelAsync(ModelBindingContext bindingContext)
    {
        var valueProviderResult = bindingContext.ValueProvider.GetValue(bindingContext.ModelName);
        if (valueProviderResult == ValueProviderResult.None) return Task.CompletedTask;

        bindingContext.ModelState.SetModelValue(bindingContext.ModelName, valueProviderResult);
        var raw = valueProviderResult.FirstValue;
        if (string.IsNullOrWhiteSpace(raw)) return Task.CompletedTask;

        if (!DateTime.TryParse(raw, CultureInfo.InvariantCulture,
                DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out var parsed))
        {
            bindingContext.ModelState.TryAddModelError(bindingContext.ModelName, "Định dạng ngày giờ không hợp lệ.");
            return Task.CompletedTask;
        }

        var utc = parsed.Kind == DateTimeKind.Utc ? parsed : DateTime.SpecifyKind(parsed, DateTimeKind.Utc);
        bindingContext.Result = ModelBindingResult.Success(utc);
        return Task.CompletedTask;
    }
}

public sealed class UtcDateTimeModelBinderProvider : IModelBinderProvider
{
    public IModelBinder? GetBinder(ModelBinderProviderContext context)
    {
        if (context.Metadata.ModelType == typeof(DateTime) ||
            context.Metadata.ModelType == typeof(DateTime?))
            return new UtcDateTimeModelBinder();
        return null;
    }
}

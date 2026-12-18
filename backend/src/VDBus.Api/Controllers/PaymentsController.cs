using System;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using VDBus.Application.Common.Interfaces;
using VDBus.Application.DTOs.Payments;

namespace VDBus.Api.Controllers;

public class GenerateVietQrRequest
{
    public Guid InvoiceId { get; set; }
}

[ApiController]
[Route("api/v1/[controller]")]
public class PaymentsController : ControllerBase
{
    private readonly IVietQrService _vietQrService;
    private readonly IConfiguration _configuration;

    public PaymentsController(IVietQrService vietQrService, IConfiguration configuration)
    {
        _vietQrService = vietQrService;
        _configuration = configuration;
    }

    [HttpPost("vietqr/generate")]
    [Authorize(Roles = "Admin,Accountant,Dispatcher")]
    public async Task<ActionResult<VietQrResponseDto>> GenerateVietQr([FromBody] GenerateVietQrRequest request, CancellationToken ct)
    {
        try
        {
            var qr = await _vietQrService.GenerateInvoiceVietQrAsync(request.InvoiceId, ct);
            return Ok(qr);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("vietqr/webhook")]
    [AllowAnonymous]
    public async Task<ActionResult<BankingWebhookResultDto>> HandleBankingWebhook([FromBody] BankingWebhookPayloadDto payload, CancellationToken ct)
    {
        try
        {
            var signature = Request.Headers["X-Webhook-Signature"].ToString().Trim();
            if (string.IsNullOrWhiteSpace(signature))
                signature = payload.Signature?.Trim() ?? string.Empty;
            var secret = _configuration["VietQr:WebhookSecret"];
            if (string.IsNullOrWhiteSpace(secret) || string.IsNullOrWhiteSpace(signature))
            {
                return Unauthorized(new BankingWebhookResultDto
                {
                    Success = false,
                    Message = "Thiếu chữ ký HMAC-SHA256 hợp lệ trên webhook thanh toán."
                });
            }

            var signingPayload = $"{payload.TransactionId}|{payload.AmountVnd:0}|{payload.Content}";
            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
            var expectedHex = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(signingPayload)));
            if (!CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(expectedHex.ToUpperInvariant()),
                Encoding.UTF8.GetBytes(signature.ToUpperInvariant())))
            {
                return Unauthorized(new BankingWebhookResultDto
                {
                    Success = false,
                    Message = "Chữ ký X-Webhook-Signature không khớp."
                });
            }

            var result = await _vietQrService.ProcessBankingWebhookAsync(payload, ct);
            if (!result.Success)
            {
                return BadRequest(result);
            }
            return Ok(result);
        }
        catch (Exception ex)
        {
            return StatusCode(500, new BankingWebhookResultDto
            {
                Success = false,
                Message = $"Lỗi xử lý webhook ngân hàng: {ex.Message}"
            });
        }
    }
}

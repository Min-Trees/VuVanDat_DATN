import 'dart:convert';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import '../core/theme/theme.dart';

class SignaturePad extends StatefulWidget {
  final ValueChanged<bool>? onSignatureChanged;

  const SignaturePad({
    super.key,
    this.onSignatureChanged,
  });

  @override
  State<SignaturePad> createState() => SignaturePadState();
}

class SignaturePadState extends State<SignaturePad> {
  final List<Offset?> _points = [];

  bool get hasSignature => _points.where((p) => p != null).isNotEmpty;

  void clear() {
    setState(() {
      _points.clear();
    });
    widget.onSignatureChanged?.call(false);
  }

  /// Tra ve chu ky duoc ve tren canvas duoi dang chuoi Base64 (PNG).
  ///
  /// Backend luu `signatureBase64` va tinh ma bam SHA-256 tren chuoi nay,
  /// nen chuoi phai phan anh dung duong ve cua nguoi nhan.
  Future<String?> exportBase64() async {
    if (!hasSignature) return null;

    // Khoi tao canvas o do phan giai 2x de chu ky ro net tren man hinh.
    const scale = 2.0;
    final bounds = const Rect.fromLTWH(0, 0, 720, 180);
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder, bounds);

    final paint = Paint()
      ..color = const Color(0xFF101828)
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 2.5 * scale;

    for (int i = 0; i < _points.length - 1; i++) {
      if (_points[i] != null && _points[i + 1] != null) {
        canvas.drawLine(
          Offset(_points[i]!.dx * scale, _points[i]!.dy * scale),
          Offset(_points[i + 1]!.dx * scale, _points[i + 1]!.dy * scale),
          paint,
        );
      }
    }

    final picture = recorder.endRecording();
    final image = await picture.toImage(
      (bounds.width * scale).round(),
      (bounds.height * scale).round(),
    );
    final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
    picture.dispose();
    image.dispose();

    if (byteData == null) return null;
    return base64Encode(byteData.buffer.asUint8List());
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          height: 180,
          decoration: BoxDecoration(
            color: VDBusColors.surface,
            border: Border.all(color: VDBusColors.borderDefault, width: 1.5),
            borderRadius: BorderRadius.circular(4),
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: GestureDetector(
              onPanStart: (details) {
                setState(() {
                  _points.add(details.localPosition);
                });
                widget.onSignatureChanged?.call(true);
              },
              onPanUpdate: (details) {
                setState(() {
                  _points.add(details.localPosition);
                });
              },
              onPanEnd: (_) {
                setState(() {
                  _points.add(null);
                });
              },
              child: CustomPaint(
                painter: _SignaturePainter(points: _points),
                size: Size.infinite,
              ),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Row(
              children: [
                Icon(Icons.touch_app_outlined, size: 16, color: VDBusColors.textMuted),
                SizedBox(width: 4),
                Text(
                  'Ký bằng ngón tay vào khung bên trên',
                  style: TextStyle(
                    fontSize: 12,
                    color: VDBusColors.textMuted,
                  ),
                ),
              ],
            ),
            TextButton.icon(
              onPressed: clear,
              icon: const Icon(Icons.refresh, size: 16, color: VDBusColors.primary),
              label: const Text(
                'KÝ LẠI',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                  color: VDBusColors.primary,
                ),
              ),
              style: TextButton.styleFrom(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                minimumSize: const Size(60, 36),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _SignaturePainter extends CustomPainter {
  final List<Offset?> points;

  _SignaturePainter({required this.points});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = VDBusColors.textPrimary
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 2.5;

    // Draw watermark baseline
    final linePaint = Paint()
      ..color = VDBusColors.borderSubtle
      ..strokeWidth = 1.0;
    canvas.drawLine(
      Offset(20, size.height - 35),
      Offset(size.width - 20, size.height - 35),
      linePaint,
    );

    for (int i = 0; i < points.length - 1; i++) {
      if (points[i] != null && points[i + 1] != null) {
        canvas.drawLine(points[i]!, points[i + 1]!, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _SignaturePainter oldDelegate) {
    return oldDelegate.points.length != points.length;
  }
}

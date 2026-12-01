import 'package:flutter/material.dart';

/// ============================================================================
/// VDBUS DESIGN TOKENS (Flutter) - Enterprise B2B SaaS TMS
///
/// Nguon suy doi 1:1 voi `packages/design-system/src/tokens/tokens.css` (Web).
/// KHONG dung `Colors.*` cua Material trong code ung dung - chi dung token day du.
/// ============================================================================
class VDBusColors {
  // Brand Primary (Deep Blue)
  static const Color primary = Color(0xFF1E3A8A);
  static const Color primaryHover = Color(0xFF172554);
  static const Color primaryActive = Color(0xFF0F172A);
  static const Color primarySubtle = Color(0xFFEFF6FF);
  static const Color primaryBorder = Color(0xFFBFDBFE);
  static const Color primaryFocus = Color(0x591E3A8A);

  // Canvas & Surfaces
  static const Color canvas = Color(0xFFF8FAFC);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color subtle = Color(0xFFF1F5F9);
  static const Color hover = Color(0xFFE2E8F0);
  static const Color bgCanvas = canvas;
  static const Color bgSurface = surface;

  // Text Colors (High contrast for sunlight readability)
  static const Color textPrimary = Color(0xFF0F172A);
  static const Color textSecondary = Color(0xFF475569);
  static const Color textMuted = Color(0xFF64748B);
  static const Color textInverse = Color(0xFFFFFFFF);

  // Borders
  static const Color borderSubtle = Color(0xFFE2E8F0);
  static const Color borderDefault = Color(0xFFCBD5E1);
  static const Color borderStrong = Color(0xFF94A3B8);

  // Status Tints
  static const Color successBg = Color(0xFFF0FDF4);
  static const Color successText = Color(0xFF14532D);
  static const Color warningBg = Color(0xFFFFFBEB);
  static const Color warningText = Color(0xFF78350F);
  static const Color errorBg = Color(0xFFFEF2F2);
  static const Color errorText = Color(0xFF7F1D1D);
  static const Color infoBg = Color(0xFFEFF6FF);
  static const Color infoText = Color(0xFF1E3A8A);
  static const Color mockBg = Color(0xFFFEFCE8);
  static const Color mockText = Color(0xFF854D0E);

  // Single Action Amber Accent (Enterprise TMS Action Token)
  static const Color amberAction = Color(0xFFD97706);
  static const Color amberActionHover = Color(0xFFB45309);
  static const Color amberActionSubtle = Color(0xFFFEF3C7);
  static const Color amberActionText = Color(0xFF78350F);

  // Purple Accent (Port Terminal / Geofence)
  static const Color purpleText = Color(0xFF5B21B6);
  static const Color purpleBg = Color(0xFFF5F3FF);
  static const Color purpleBorder = Color(0xFFDDD6FE);
  static const Color purple = purpleText;

  // Status Aliases & Borders
  static const Color error = errorText;
  static const Color warning = warningText;
  static const Color success = successText;
  static const Color info = infoText;
  static const Color successBorder = Color(0xFF86EFAC);
  static const Color warningBorder = Color(0xFFFCD34D);
  static const Color errorBorder = Color(0xFFFCA5A5);
  static const Color infoBorder = Color(0xFFBFDBFE);

  // Overlays & Shadows (thay the cho VDBusColors.shadowMd / VDBusColors.shadowSm)
  static const Color overlay = Color(0x730F172A);
  static const Color shadowSm = Color(0x0D000000);
  static const Color shadowMd = Color(0x1A000000);
  static const Color shadowLg = Color(0x26000000);

  // On-primary / on-dark surface color used for icon foregrounds
  static const Color onPrimary = Color(0xFFFFFFFF);
  static const Color onPrimary70 = Color(0xB3FFFFFF);
}

/// ============================================================================
/// DARK THEME TOKENS
/// ============================================================================
class VDBusColorsDark {
  static const Color primary = Color(0xFF3B82F6);
  static const Color primaryHover = Color(0xFF60A5FA);
  static const Color primaryActive = Color(0xFF93C5FD);
  static const Color primarySubtle = Color(0xFF1E293B);
  static const Color primaryBorder = Color(0xFF1D4ED8);

  static const Color canvas = Color(0xFF090D16);
  static const Color surface = Color(0xFF111827);
  static const Color subtle = Color(0xFF1F2937);
  static const Color hover = Color(0xFF374151);

  static const Color textPrimary = Color(0xFFF9FAFB);
  static const Color textSecondary = Color(0xFF9CA3AF);
  static const Color textMuted = Color(0xFF6B7280);
  static const Color textInverse = Color(0xFF111827);

  static const Color borderSubtle = Color(0xFF1F2937);
  static const Color borderDefault = Color(0xFF374151);
  static const Color borderStrong = Color(0xFF4B5563);

  static const Color successBg = Color(0xFF052E16);
  static const Color successText = Color(0xFF86EFAC);
  static const Color warningBg = Color(0xFF451A03);
  static const Color warningText = Color(0xFFFDE047);
  static const Color errorBg = Color(0xFF450A0A);
  static const Color errorText = Color(0xFFFCA5A5);
  static const Color infoBg = Color(0xFF172554);
  static const Color infoText = Color(0xFF93C5FD);
  static const Color mockBg = Color(0xFF422006);
  static const Color mockText = Color(0xFFFEF08A);

  static const Color purpleText = Color(0xFFC4B5FD);
  static const Color purpleBg = Color(0xFF2E1065);
  static const Color purpleBorder = Color(0xFF4C1D95);

  static const Color amberAction = Color(0xFFF59E0B);
  static const Color amberActionHover = Color(0xFFFBBF24);
  static const Color amberActionSubtle = Color(0xFF451A03);
  static const Color amberActionText = Color(0xFFFCD34D);

  static const Color error = errorText;
  static const Color warning = warningText;
  static const Color success = successText;
  static const Color info = infoText;
  static const Color successBorder = Color(0xFF14532D);
  static const Color warningBorder = Color(0xFF78350F);
  static const Color errorBorder = Color(0xFF7F1D1D);

  static const Color overlay = Color(0xB3000000);
  static const Color shadowSm = Color(0x66000000);
  static const Color shadowMd = Color(0x66000000);
  static const Color shadowLg = Color(0x80000000);
  static const Color onPrimary = Color(0xFF0F172A);
}

/// Spacing scale - 4px grid, dung chuan voi web tokens
class VDBusSpace {
  static const double xs = 4.0;
  static const double sm = 8.0;
  static const double md = 12.0;
  static const double lg = 16.0;
  static const double xl = 24.0;
  static const double xxl = 32.0;
}

/// Radius scale - dung chuan voi web tokens (2/3/4px + full)
class VDBusRadius {
  static const double xs = 2.0;
  static const double sm = 3.0;
  static const double md = 4.0;
  static const double lg = 8.0;
  static const double full = 999.0;

  static const BorderRadius card = BorderRadius.all(Radius.circular(md));
  static const BorderRadius control = BorderRadius.all(Radius.circular(md));
  static const BorderRadius pill = BorderRadius.all(Radius.circular(full));
}

/// Font sizes - dong bo voi web tokens
class VDBusFontSize {
  static const double xs = 12.0;
  static const double sm = 13.0;
  static const double base = 14.0;
  static const double md = 16.0;
  static const double lg = 20.0;
  static const double xl = 24.0;
  static const double xxl = 32.0;
}

/// Font weights - dong bo voi web tokens
class VDBusFontWeight {
  static const FontWeight regular = FontWeight.w400;
  static const FontWeight medium = FontWeight.w500;
  static const FontWeight semibold = FontWeight.w600;
  static const FontWeight bold = FontWeight.w700;
}

class VDBusTheme {
  static ThemeData get lightTheme => _buildTheme(
        brightness: Brightness.light,
        primary: VDBusColors.primary,
        primaryHover: VDBusColors.primaryHover,
        primarySubtle: VDBusColors.primarySubtle,
        canvas: VDBusColors.canvas,
        surface: VDBusColors.surface,
        subtle: VDBusColors.subtle,
        textPrimary: VDBusColors.textPrimary,
        textSecondary: VDBusColors.textSecondary,
        textMuted: VDBusColors.textMuted,
        textInverse: VDBusColors.textInverse,
        borderDefault: VDBusColors.borderDefault,
        error: VDBusColors.errorText,
        info: VDBusColors.infoText,
        success: VDBusColors.successText,
        warning: VDBusColors.warningText,
        onPrimary: VDBusColors.onPrimary,
      );

  static ThemeData get darkTheme => _buildTheme(
        brightness: Brightness.dark,
        primary: VDBusColorsDark.primary,
        primaryHover: VDBusColorsDark.primaryHover,
        primarySubtle: VDBusColorsDark.primarySubtle,
        canvas: VDBusColorsDark.canvas,
        surface: VDBusColorsDark.surface,
        subtle: VDBusColorsDark.subtle,
        textPrimary: VDBusColorsDark.textPrimary,
        textSecondary: VDBusColorsDark.textSecondary,
        textMuted: VDBusColorsDark.textMuted,
        textInverse: VDBusColorsDark.textInverse,
        borderDefault: VDBusColorsDark.borderDefault,
        error: VDBusColorsDark.errorText,
        info: VDBusColorsDark.infoText,
        success: VDBusColorsDark.successText,
        warning: VDBusColorsDark.warningText,
        onPrimary: VDBusColorsDark.onPrimary,
      );

  static ThemeData _buildTheme({
    required Brightness brightness,
    required Color primary,
    required Color primaryHover,
    required Color primarySubtle,
    required Color canvas,
    required Color surface,
    required Color subtle,
    required Color textPrimary,
    required Color textSecondary,
    required Color textMuted,
    required Color textInverse,
    required Color borderDefault,
    required Color error,
    required Color info,
    required Color success,
    required Color warning,
    required Color onPrimary,
  }) {
    final isDark = brightness == Brightness.dark;

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      scaffoldBackgroundColor: canvas,
      canvasColor: canvas,
      colorScheme: ColorScheme(
        brightness: brightness,
        primary: primary,
        onPrimary: onPrimary,
        primaryContainer: primarySubtle,
        onPrimaryContainer: textPrimary,
        secondary: info,
        onSecondary: onPrimary,
        secondaryContainer: subtle,
        onSecondaryContainer: textPrimary,
        tertiary: success,
        onTertiary: onPrimary,
        tertiaryContainer: subtle,
        onTertiaryContainer: textPrimary,
        error: error,
        onError: textInverse,
        errorContainer: isDark ? VDBusColorsDark.errorBg : VDBusColors.errorBg,
        onErrorContainer: error,
        surface: surface,
        onSurface: textPrimary,
        surfaceContainerHighest: subtle,
        onSurfaceVariant: textSecondary,
        outline: borderDefault,
        outlineVariant: borderDefault,
        shadow: VDBusColors.shadowLg,
        scrim: VDBusColors.overlay,
        inverseSurface: surface,
        onInverseSurface: textPrimary,
        inversePrimary: primary,
      ),
      fontFamily: 'Roboto',
      textTheme: TextTheme(
        displaySmall: TextStyle(
          fontSize: VDBusFontSize.xxl,
          fontWeight: VDBusFontWeight.bold,
          color: textPrimary,
        ),
        headlineMedium: TextStyle(
          fontSize: VDBusFontSize.xl,
          fontWeight: VDBusFontWeight.semibold,
          color: textPrimary,
        ),
        titleLarge: TextStyle(
          fontSize: VDBusFontSize.lg,
          fontWeight: VDBusFontWeight.semibold,
          color: textPrimary,
        ),
        titleMedium: TextStyle(
          fontSize: VDBusFontSize.md,
          fontWeight: VDBusFontWeight.semibold,
          color: textPrimary,
        ),
        bodyLarge: TextStyle(
          fontSize: VDBusFontSize.base,
          fontWeight: VDBusFontWeight.regular,
          color: textPrimary,
        ),
        bodyMedium: TextStyle(
          fontSize: VDBusFontSize.sm,
          fontWeight: VDBusFontWeight.regular,
          color: textSecondary,
        ),
        bodySmall: TextStyle(
          fontSize: VDBusFontSize.xs,
          fontWeight: VDBusFontWeight.regular,
          color: textMuted,
        ),
        labelLarge: TextStyle(
          fontSize: VDBusFontSize.base,
          fontWeight: VDBusFontWeight.semibold,
          color: textPrimary,
        ),
        labelSmall: TextStyle(
          fontSize: VDBusFontSize.xs,
          fontWeight: VDBusFontWeight.medium,
          color: textMuted,
        ),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: surface,
        foregroundColor: textPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          color: textPrimary,
          fontSize: VDBusFontSize.lg,
          fontWeight: VDBusFontWeight.semibold,
        ),
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: VDBusRadius.card,
          side: BorderSide(color: borderDefault),
        ),
      ),
      // Enterprise Driver strict minimum 48dp button height
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
          backgroundColor: primary,
          foregroundColor: onPrimary,
          elevation: 0,
          shape: const RoundedRectangleBorder(borderRadius: VDBusRadius.control),
          textStyle: const TextStyle(
            fontSize: VDBusFontSize.md,
            fontWeight: VDBusFontWeight.semibold,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
          foregroundColor: textPrimary,
          side: BorderSide(color: borderDefault, width: 1),
          shape: const RoundedRectangleBorder(borderRadius: VDBusRadius.control),
          textStyle: const TextStyle(
            fontSize: VDBusFontSize.md,
            fontWeight: VDBusFontWeight.medium,
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: primary,
          textStyle: const TextStyle(
            fontSize: VDBusFontSize.base,
            fontWeight: VDBusFontWeight.semibold,
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surface,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: const OutlineInputBorder(
          borderRadius: VDBusRadius.control,
          borderSide: BorderSide(color: VDBusColors.borderDefault, width: 1),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: VDBusRadius.control,
          borderSide: BorderSide(color: borderDefault, width: 1),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: VDBusRadius.control,
          borderSide: BorderSide(color: primary, width: 1.5),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: VDBusRadius.control,
          borderSide: BorderSide(color: error, width: 1),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: VDBusRadius.control,
          borderSide: BorderSide(color: error, width: 1.5),
        ),
        labelStyle: TextStyle(color: textSecondary, fontSize: VDBusFontSize.base),
        helperStyle: TextStyle(color: textMuted, fontSize: VDBusFontSize.xs),
      ),
      dividerTheme: DividerThemeData(color: borderDefault, thickness: 1, space: 1),
      dialogTheme: DialogThemeData(
        backgroundColor: surface,
        shape: const RoundedRectangleBorder(borderRadius: VDBusRadius.control),
        titleTextStyle: TextStyle(
          color: textPrimary,
          fontSize: VDBusFontSize.md,
          fontWeight: VDBusFontWeight.semibold,
        ),
        contentTextStyle: TextStyle(
          color: textSecondary,
          fontSize: VDBusFontSize.base,
        ),
      ),
      bottomNavigationBarTheme: BottomNavigationBarThemeData(
        backgroundColor: surface,
        selectedItemColor: primary,
        unselectedItemColor: textMuted,
        selectedLabelStyle: const TextStyle(fontSize: VDBusFontSize.xs),
        unselectedLabelStyle: const TextStyle(fontSize: 11),
        type: BottomNavigationBarType.fixed,
        elevation: 0,
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: primary,
        contentTextStyle: TextStyle(color: onPrimary, fontSize: VDBusFontSize.base),
        behavior: SnackBarBehavior.floating,
        shape: const RoundedRectangleBorder(borderRadius: VDBusRadius.control),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: subtle,
        side: BorderSide(color: borderDefault),
        labelStyle: TextStyle(color: textPrimary, fontSize: VDBusFontSize.xs),
      ),
      listTileTheme: ListTileThemeData(
        iconColor: primary,
        textColor: textPrimary,
      ),
      progressIndicatorTheme: ProgressIndicatorThemeData(
        color: primary,
        linearTrackColor: subtle,
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStatePropertyAll(onPrimary),
        trackColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected) ? primary : subtle,
        ),
      ),
    );
  }
}

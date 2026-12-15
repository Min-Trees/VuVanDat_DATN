import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'core/sync/sync_queue.dart';
import 'core/theme/theme.dart';
import 'core/theme/theme_controller.dart';
import 'screens/driver_main_screen.dart';

void main() {
  runApp(const VDBusDriverApp());
}

/// Doc man hinh khoi dong tu intent Android (`--es screen documents`).
/// Tra ve null neu khong co yeu cau.
Future<String?> readInitialScreen() async {
  try {
    const channel = MethodChannel('vn.vdbus.driver/screen');
    return await channel.invokeMethod<String>('getInitialScreen');
  } catch (_) {
    return null;
  }
}

class VDBusDriverApp extends StatefulWidget {
  final Widget? home;
  final String? debugInitialScreen;

  const VDBusDriverApp({super.key, this.home, this.debugInitialScreen});

  @override
  State<VDBusDriverApp> createState() => _VDBusDriverAppState();
}

class _VDBusDriverAppState extends State<VDBusDriverApp> {
  late Future<String?> _screen;
  final ThemeController _themeController = ThemeController();

  @override
  void initState() {
    super.initState();
    _screen = widget.debugInitialScreen != null
        ? Future.value(widget.debugInitialScreen)
        : readInitialScreen();

    // Nap che do sang/toi da luu va khoi tao hang doi dong bo offline.
    _themeController.load();
    SyncQueueService().init();
  }

  @override
  void dispose() {
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _themeController,
      builder: (context, _) {
        return MaterialApp(
          title: 'VDBus Driver',
          theme: VDBusTheme.lightTheme,
          darkTheme: VDBusTheme.darkTheme,
          themeMode: _themeController.themeMode,
          debugShowCheckedModeBanner: false,
          home: widget.home ??
              FutureBuilder<String?>(
                future: _screen,
                builder: (context, snapshot) {
                  final screen = snapshot.data;
                  return DriverMainScreen(debugInitialScreen: screen);
                },
              ),
        );
      },
    );
  }
}

// Retain DriverHomeScreen for backward compatibility with testing suites
class DriverHomeScreen extends StatelessWidget {
  const DriverHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const DriverMainScreen();
  }
}

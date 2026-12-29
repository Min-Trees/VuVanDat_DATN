package vn.vdbus.driver.vdbus_driver

import android.content.Intent
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/**
 * MainActivity cua ung dung tai xe VDBus.
 *
 * Ho tro mo truc tiep mot man hinh cu the thong qua intent extra `screen`.
 * Vi du:
 *   adb shell am start -n vn.vdbus.driver.vdbus_driver/.MainActivity --es screen documents
 *
 * Cac gia tri ho tro: 'trip', 'cockpit', 'epod', 'wallet', 'documents', 'fuel'.
 */
class MainActivity : FlutterActivity() {

    private val channelName = "vn.vdbus.driver/screen"
    private var pendingScreen: String? = null
    private var pendingSimulate = false

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                if (call.method == "getInitialScreen") {
                    result.success(pendingScreen ?: intent?.getStringExtra("screen"))
                    pendingScreen = null
                } else if (call.method == "getSimulateFlag") {
                    result.success(pendingSimulate || intent?.getStringExtra("action") == "simulate")
                    pendingSimulate = false
                } else {
                    result.notImplemented()
                }
            }
    }

    override fun onCreate(savedInstanceState: android.os.Bundle?) {
        super.onCreate(savedInstanceState)
        pendingScreen = intent?.getStringExtra("screen")
        pendingSimulate = intent?.getStringExtra("action") == "simulate"
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val engine = flutterEngine ?: return
        val channel = MethodChannel(engine.dartExecutor.binaryMessenger, channelName)

        // adb shell am start -n vn.vdbus.driver.vdbus_driver/.MainActivity --es action simulate
        if (intent.getStringExtra("action") == "simulate") {
            channel.invokeMethod("toggleSimulation", null)
        }
        val screen = intent.getStringExtra("screen") ?: return
        channel.invokeMethod("openScreen", screen)
    }
}

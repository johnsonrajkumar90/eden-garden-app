package expo.modules.firebaseinit

import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.util.Base64
import androidx.core.graphics.drawable.toBitmap
import java.io.ByteArrayOutputStream
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Firebase is started from the app, with the public settings the website gives (Admin → Push notifications):
 * API key, Android app ID, project ID and sender ID. Then expo-notifications can get the phone's push token.
 */
class FirebaseInitModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FirebaseInit")

    /** Stop a Force search ring that is still sounding (the app is open now and shows its own ringing screen). */
    Function("stopRing") {
      val ctx = appContext.reactContext ?: return@Function false
      Ringer.stop(ctx.applicationContext)
      true
    }

    /** The UPI apps on this phone (Google Pay, PhonePe, Paytm, bank apps…) that can open a upi://pay link: package, name, icon (PNG, base64). */
    AsyncFunction("upiApps") { link: String ->
      val ctx = appContext.reactContext ?: return@AsyncFunction emptyList<Map<String, String>>()
      val pm = ctx.packageManager
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse(link))
      val found = if (Build.VERSION.SDK_INT >= 33) pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(0L))
                  else @Suppress("DEPRECATION") pm.queryIntentActivities(intent, 0)
      found.filter { it.activityInfo.packageName != ctx.packageName }.distinctBy { it.activityInfo.packageName }.map { ri ->
        val icon = try {
          val out = ByteArrayOutputStream()
          ri.loadIcon(pm).toBitmap(96, 96, Bitmap.Config.ARGB_8888).compress(Bitmap.CompressFormat.PNG, 100, out)
          Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        } catch (e: Exception) { "" }
        mapOf("package" to ri.activityInfo.packageName, "name" to ri.loadLabel(pm).toString(), "icon" to icon)
      }
    }

    /** Open a upi://pay link in one chosen UPI app (package), or with Android's "Pay with" chooser when no package is given. */
    Function("openUpi") { link: String, pkg: String ->
      val ctx = appContext.reactContext ?: return@Function false
      val i = Intent(Intent.ACTION_VIEW, Uri.parse(link))
      if (pkg.isNotEmpty()) i.setPackage(pkg)
      val launch = if (pkg.isEmpty()) Intent.createChooser(i, "Pay with") else i
      try {
        val act = appContext.currentActivity
        if (act != null) act.startActivity(launch) else { launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); ctx.startActivity(launch) }
        true
      } catch (e: Exception) { false }
    }

    Function("isReady") {
      val ctx = appContext.reactContext ?: return@Function false
      FirebaseApp.getApps(ctx).isNotEmpty()
    }

    Function("initialize") { apiKey: String, appId: String, projectId: String, senderId: String ->
      val ctx = appContext.reactContext ?: return@Function false
      // kept, so Firebase starts by itself next time — even when Android wakes the closed app for a push
      FirebaseInitStore.save(ctx.applicationContext, apiKey, appId, projectId, senderId)
      if (FirebaseApp.getApps(ctx).isNotEmpty()) return@Function true
      val options = FirebaseOptions.Builder()
        .setApiKey(apiKey)
        .setApplicationId(appId)
        .setProjectId(projectId)
        .setGcmSenderId(senderId)
        .build()
      FirebaseApp.initializeApp(ctx, options)
      true
    }
  }
}

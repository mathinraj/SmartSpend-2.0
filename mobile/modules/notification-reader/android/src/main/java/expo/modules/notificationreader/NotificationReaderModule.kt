package expo.modules.notificationreader

import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.service.notification.NotificationListenerService
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Notification access for SpendTrak: which apps to keep notifications from, and reading what was kept. */
class NotificationReaderModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val component: ComponentName
    get() = ComponentName(context, NotificationCaptureService::class.java)

  override fun definition() = ModuleDefinition {
    Name("NotificationReader")

    Function("hasAccess") {
      val enabled = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners").orEmpty()
      enabled.split(':').any { ComponentName.unflattenFromString(it)?.packageName == context.packageName }
    }

    /** Opens the system's notification access screen (straight to SpendTrak's switch where the phone allows). */
    Function("openAccessSettings") {
      val detail = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
          .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, component.flattenToString())
      } else {
        null
      }
      listOfNotNull(
        detail,
        Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS),
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))
      ).any { start(it) }
    }

    /** Which apps' notifications to keep; nothing is kept while `enabled` is false. */
    Function("configure") { enabled: Boolean, packages: List<String> ->
      context.getSharedPreferences(NotificationQueue.PREFS, Context.MODE_PRIVATE).edit()
        .putBoolean(NotificationQueue.KEY_ENABLED, enabled)
        .putStringSet(NotificationQueue.KEY_PACKAGES, packages.toSet())
        .apply()
      // Phone makers' battery savers unbind listeners; asking again is harmless when it's already bound.
      if (enabled) runCatching { NotificationListenerService.requestRebind(component) }
    }

    /** Kept notifications, oldest first. */
    Function("readQueue") {
      NotificationQueue.read(context).map {
        mapOf(
          "pkg" to it.optString("pkg"),
          "title" to it.optString("title"),
          "text" to it.optString("text"),
          "bigText" to it.optString("bigText"),
          "postedAt" to it.optLong("postedAt").toDouble()
        )
      }
    }

    Function("clearQueue") {
      NotificationQueue.clear(context)
    }

    /** The ones of `packages` installed on this phone (visible through the launcher query in the manifest). */
    Function("installedApps") { packages: List<String> ->
      packages.filter { context.packageManager.getLaunchIntentForPackage(it) != null }
    }

    /** Queues the notifications on screen now from `packages` and returns them; null until access is granted. */
    Function("fetchActive") { packages: List<String> ->
      val service = NotificationCaptureService.instance ?: return@Function null
      val allowed = packages.toSet()
      service.activeNotifications.orEmpty().mapNotNull { NotificationCaptureService.keep(context, it, allowed) }
    }
  }

  private fun start(intent: Intent): Boolean =
    try {
      context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      true
    } catch (e: ActivityNotFoundException) {
      false
    } catch (e: SecurityException) {
      false
    }
}

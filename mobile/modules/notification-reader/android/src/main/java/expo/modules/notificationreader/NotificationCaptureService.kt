package expo.modules.notificationreader

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/** Keeps notifications from the apps the user chose; everything else is dropped here and never stored. Never log text. */
class NotificationCaptureService : NotificationListenerService() {
  override fun onListenerConnected() {
    instance = this
  }

  override fun onListenerDisconnected() {
    instance = null
  }

  override fun onNotificationPosted(sbn: StatusBarNotification) {
    val prefs = getSharedPreferences(NotificationQueue.PREFS, MODE_PRIVATE)
    if (!prefs.getBoolean(NotificationQueue.KEY_ENABLED, false)) return
    keep(this, sbn, prefs.getStringSet(NotificationQueue.KEY_PACKAGES, null) ?: return)
  }

  companion object {
    private const val SHELL = "com.android.shell"

    /** The connected listener, for reading the notifications already on screen. */
    @Volatile
    var instance: NotificationCaptureService? = null

    /** Queues `sbn` if it comes from one of `packages`. Returns what was kept, or null. */
    fun keep(context: Context, sbn: StatusBarNotification, packages: Set<String>): Map<String, Any>? {
      val pkg = sourcePackage(sbn, packages) ?: return null
      val notification = sbn.notification
      if (sbn.isOngoing || notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return null
      val extras = notification.extras
      val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
      val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()
      val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty()
      if (title.isBlank() && text.isBlank() && bigText.isBlank()) return null
      NotificationQueue.add(context, pkg, title, text, bigText, sbn.postTime)
      return mapOf("pkg" to pkg, "title" to title, "text" to text, "bigText" to bigText, "postedAt" to sbn.postTime.toDouble())
    }

    // adb's `cmd notification post <tag> <text>` posts as the shell. With the shell allowed (Developer
    // options), a tag naming an app stands in for that app, so its notifications can be tested.
    private fun sourcePackage(sbn: StatusBarNotification, packages: Set<String>): String? {
      if (sbn.packageName == SHELL) return if (SHELL in packages) sbn.tag?.takeIf { '.' in it } ?: SHELL else null
      return sbn.packageName.takeIf { it in packages }
    }
  }
}

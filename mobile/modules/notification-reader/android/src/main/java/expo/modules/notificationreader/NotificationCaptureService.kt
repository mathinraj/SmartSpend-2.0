package expo.modules.notificationreader

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/** Keeps notifications from the apps the user chose; everything else is dropped here and never stored. Never log text. */
class NotificationCaptureService : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification) {
    val prefs = getSharedPreferences(NotificationQueue.PREFS, MODE_PRIVATE)
    if (!prefs.getBoolean(NotificationQueue.KEY_ENABLED, false)) return
    if (sbn.packageName !in (prefs.getStringSet(NotificationQueue.KEY_PACKAGES, null) ?: return)) return
    val notification = sbn.notification
    if (sbn.isOngoing || notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
    val extras = notification.extras
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
    val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()
    val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString().orEmpty()
    if (title.isBlank() && text.isBlank() && bigText.isBlank()) return
    NotificationQueue.add(this, sbn.packageName, title, text, bigText, sbn.postTime)
  }
}

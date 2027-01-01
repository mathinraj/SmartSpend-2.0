package expo.modules.notificationreader

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Notifications vanish once dismissed, so kept ones wait here until the app reads them: a small JSON file in
 * `noBackupFilesDir` (outside Android Auto Backup), at most 200 entries and 7 days old.
 */
internal object NotificationQueue {
  const val PREFS = "spendtrak_notification_reader"
  const val KEY_ENABLED = "enabled"
  const val KEY_PACKAGES = "packages"
  private const val FILE = "notification-queue.json"
  private const val MAX_ENTRIES = 200
  private const val MAX_AGE_MS = 7L * 24 * 60 * 60 * 1000

  private fun file(context: Context) = File(context.noBackupFilesDir, FILE)

  @Synchronized
  fun read(context: Context): List<JSONObject> {
    val f = file(context)
    if (!f.exists()) return emptyList()
    return try {
      val arr = JSONArray(f.readText())
      (0 until arr.length()).map { arr.getJSONObject(it) }
    } catch (e: Exception) {
      emptyList()
    }
  }

  @Synchronized
  fun add(context: Context, pkg: String, title: String, text: String, bigText: String, postedAt: Long) {
    val kept = read(context).filter { it.optLong("postedAt") >= System.currentTimeMillis() - MAX_AGE_MS }
    // Apps re-post the same notification when it updates; one per text and minute is enough.
    val minute = postedAt / 60_000
    if (kept.any { it.optString("pkg") == pkg && it.optString("text") == text && it.optString("bigText") == bigText && it.optLong("postedAt") / 60_000 == minute }) return
    val entry = JSONObject().put("pkg", pkg).put("title", title).put("text", text).put("bigText", bigText).put("postedAt", postedAt)
    val out = JSONArray()
    (kept + entry).takeLast(MAX_ENTRIES).forEach { out.put(it) }
    val tmp = File(context.noBackupFilesDir, "$FILE.tmp")
    tmp.writeText(out.toString())
    tmp.renameTo(file(context))
  }

  @Synchronized
  fun clear(context: Context) {
    file(context).delete()
  }
}

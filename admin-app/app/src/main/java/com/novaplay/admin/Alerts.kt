package com.novaplay.admin

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONObject
import org.unifiedpush.android.connector.FailedReason
import org.unifiedpush.android.connector.MessagingReceiver
import org.unifiedpush.android.connector.UnifiedPush
import org.unifiedpush.android.connector.data.PushEndpoint
import org.unifiedpush.android.connector.data.PushMessage

/**
 * The admin's alerts (new account, withdrawal, support message, stuck deposit) as this app's own notifications.
 *
 * The server already sends them as Web Push (backend adminAlertService.ts). This app signs up with Google Play
 * services under the server's VAPID key, exactly as Chrome does, so nothing runs in the background and no Firebase
 * project is needed. The message is encrypted for this phone: Google only passes it on and cannot read it.
 *
 * The panel page drives it through window.NovaAlerts (MainActivity): turn on, read the sign-up, hand it to the server.
 */
object Alerts {
    private const val CHANNEL = "alerts"
    private const val INSTANCE = "admin"
    private const val REFRESH_TAG = "alerts-refresh"
    const val EXTRA_PAGE = "page"

    // A page of the panel: "withdrawals", "player-report-12345678". Nothing else is ever opened from a message.
    private val PAGE = Regex("^[A-Za-z0-9_-]{1,80}$")

    /** Set by MainActivity while it is open, to tell the page that something changed. */
    @Volatile
    var onChange: (() -> Unit)? = null

    private fun p(c: Context) = c.getSharedPreferences("alerts", Context.MODE_PRIVATE)

    fun allowed(c: Context) = NotificationManagerCompat.from(c).areNotificationsEnabled() && !channelBlocked(c)

    private fun channelBlocked(c: Context): Boolean {
        val ch = manager(c).getNotificationChannel(CHANNEL) ?: return false
        return ch.importance == NotificationManager.IMPORTANCE_NONE
    }

    private fun manager(c: Context) = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    fun ensureChannel(c: Context) {
        manager(c).createNotificationChannel(
            NotificationChannel(CHANNEL, "Alerts", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "New accounts, withdrawals, support messages and stuck deposits"
                enableVibration(true)
                enableLights(true)
                // Phone numbers and amounts stay hidden on the lock screen if the phone hides private notifications.
                lockscreenVisibility = NotificationCompat.VISIBILITY_PRIVATE
            },
        )
    }

    fun isOn(c: Context) = p(c).getBoolean("on", false)

    /** Signs this phone up under the server's key. The answer comes to [AlertsReceiver]. */
    fun turnOn(c: Context, vapidKey: String) {
        ensureChannel(c)
        p(c).edit().putBoolean("on", true).remove("error").apply()
        try {
            // This app's own Google Play services sign-up, never another push app that happens to be installed.
            if (UnifiedPush.getSavedDistributor(c) != c.packageName) UnifiedPush.saveDistributor(c, c.packageName)
            UnifiedPush.register(c, INSTANCE, null, vapidKey)
        } catch (e: Exception) {
            fail(c, "Could not turn alerts on: ${e.javaClass.simpleName} ${e.message ?: ""}".trim())
        }
    }

    fun turnOff(c: Context) {
        p(c).edit().clear().apply()
        try {
            UnifiedPush.unregister(c, INSTANCE)
        } catch (_: Exception) {
        }
        onChange?.invoke()
    }

    /** What the panel needs, as JSON. `subscription` has the shape of a browser's PushSubscription.toJSON(). */
    fun status(c: Context): String {
        val s = p(c)
        val endpoint = s.getString("endpoint", null)
        return JSONObject()
            .put("on", isOn(c))
            .put("allowed", allowed(c))
            .put("error", s.getString("error", null) ?: "")
            .put("saved", s.getString("savedEndpoint", null) ?: "")
            .put(
                "subscription",
                if (isOn(c) && endpoint != null) {
                    JSONObject().put("endpoint", endpoint)
                        .put("keys", JSONObject().put("p256dh", s.getString("p256dh", "")).put("auth", s.getString("auth", "")))
                } else {
                    JSONObject.NULL
                },
            )
            .toString()
    }

    /** The panel gave this sign-up to the server. */
    fun saved(c: Context, endpoint: String) {
        p(c).edit().putString("savedEndpoint", endpoint).apply()
        NotificationManagerCompat.from(c).cancel(REFRESH_TAG, REFRESH_TAG.hashCode())
    }

    internal fun signedUp(c: Context, endpoint: String, p256dh: String, auth: String) {
        val s = p(c)
        if (!isOn(c)) return
        s.edit().putString("endpoint", endpoint).putString("p256dh", p256dh).putString("auth", auth).remove("error").apply()
        val open = onChange
        if (open != null) {
            open()
            return
        }
        // Google gave this phone a new address while the app is closed. The server learns it when the panel opens.
        val known = s.getString("savedEndpoint", null)
        if (known != null && known != endpoint) {
            notify(c, "Tap to keep alerts on", "Your phone renewed its alert sign-up. Open the admin app once and alerts carry on.", REFRESH_TAG, null)
        }
    }

    internal fun fail(c: Context, message: String) {
        p(c).edit().putString("error", message).apply()
        onChange?.invoke()
    }

    internal fun lost(c: Context) {
        if (!isOn(c)) return
        p(c).edit().remove("endpoint").apply()
        val open = onChange
        if (open != null) open() else notify(c, "Tap to keep alerts on", "Alerts stopped on this phone. Open the admin app once to turn them on again.", REFRESH_TAG, null)
    }

    /** Shows one message of the server: {title, body, tag, url: "/admin.html#<page>"}. */
    internal fun show(c: Context, json: String) {
        if (!isOn(c)) return
        val m = try { JSONObject(json) } catch (_: Exception) { return }
        val title = m.optString("title").ifBlank { "NovaPlay Admin" }
        val page = m.optString("url").substringAfter('#', "")
        notify(c, title, m.optString("body"), m.optString("tag").ifBlank { "novaplay" }, page)
    }

    private fun notify(c: Context, title: String, body: String, tag: String, page: String?) {
        ensureChannel(c)
        val open = Intent(c, MainActivity::class.java)
            .setAction("com.novaplay.admin.OPEN_ALERT")
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        if (safePage(page) != null) open.putExtra(EXTRA_PAGE, page)
        val id = tag.hashCode()
        val n = NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_alert)
            .setColor(0xFFC4172C.toInt())
            .setContentTitle(title)
            .setContentText(body.lineSequence().firstOrNull() ?: "")
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            .build()
        try {
            NotificationManagerCompat.from(c).notify(tag, id, n)
        } catch (_: SecurityException) {
            // Notifications are not allowed (Android 13+); the panel says so.
        }
    }

    fun safePage(page: String?): String? = page?.takeIf { PAGE.matches(it) }

    internal fun reasonText(c: Context, reason: FailedReason): String = when (reason) {
        FailedReason.NETWORK -> "No internet on this phone. Check the connection and try again."
        FailedReason.ACTION_REQUIRED -> "This phone has no Google Play services, so alerts can't come to this app."
        else -> "Google Play services did not answer. Check the internet, then try again" +
            (if (Build.VERSION.SDK_INT >= 23) " (if it stays like this, update Google Play services)." else ".")
    }
}

/** Called by the push library when the sign-up is ready, fails, ends, or a message arrives. */
class AlertsReceiver : MessagingReceiver() {
    override fun onNewEndpoint(context: Context, endpoint: PushEndpoint, instance: String) {
        val keys = endpoint.pubKeySet
        if (keys == null) {
            Alerts.fail(context, "The phone could not make its alert keys. Turn alerts off and on again.")
        } else {
            Alerts.signedUp(context, endpoint.url, keys.pubKey, keys.auth)
        }
    }

    override fun onRegistrationFailed(context: Context, reason: FailedReason, instance: String) =
        Alerts.fail(context, Alerts.reasonText(context, reason))

    override fun onUnregistered(context: Context, instance: String) = Alerts.lost(context)

    override fun onMessage(context: Context, message: PushMessage, instance: String) {
        // Only what our server encrypted for this phone; anything else is not from us.
        if (message.decrypted) Alerts.show(context, String(message.content, Charsets.UTF_8))
    }
}

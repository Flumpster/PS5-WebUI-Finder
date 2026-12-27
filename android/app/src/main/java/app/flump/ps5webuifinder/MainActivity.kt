package app.flump.ps5webuifinder

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.IntentFilter
import android.content.Intent
import android.content.pm.PackageInstaller
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.StateListDrawable
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.Uri
import android.util.Base64
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.text.TextUtils
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.JsResult
import android.net.http.SslError
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.URLUtil
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.OutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.net.SocketTimeoutException
import java.net.URL
import java.nio.channels.SelectionKey
import java.nio.channels.Selector
import java.nio.channels.SocketChannel
import java.security.MessageDigest
import java.security.SecureRandom
import java.security.cert.X509Certificate
import java.util.concurrent.Executors
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

class MainActivity : Activity() {
    // Small drawn icons, always centred in their button.
    private class IconView(ctx: Context, private val kind: Int, sizeDp0: Float = 20f) : View(ctx) {
        var sizeDp: Float = sizeDp0
            set(v) { field = v; invalidate() }
        var tint: Int = 0xFFFFFFFF.toInt()
            set(v) { field = v; invalidate() }
        private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE; strokeWidth = 2.3f; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND
        }
        private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }

        override fun onDraw(c: Canvas) {
            val sc = sizeDp * resources.displayMetrics.density / 24f
            line.color = tint
            fill.color = tint
            c.save()
            c.translate(width / 2f - 12f * sc, height / 2f - 12f * sc)
            c.scale(sc, sc)
            val p = Path()
            when (kind) {
                0 -> { p.moveTo(4f, 11.5f); p.lineTo(12f, 4.5f); p.lineTo(20f, 11.5f); p.moveTo(6f, 10f); p.lineTo(6f, 19.5f); p.lineTo(18f, 19.5f); p.lineTo(18f, 10f) }
                1 -> { p.addArc(RectF(4f, 4f, 20f, 20f), 30f, 290f); p.moveTo(18.13f, 6.86f); p.lineTo(17.74f, 2.38f); p.moveTo(18.13f, 6.86f); p.lineTo(13.78f, 5.7f) }
                3 -> { p.moveTo(15.5f, 5f); p.lineTo(8.5f, 12f); p.lineTo(15.5f, 19f) }
                4 -> { p.moveTo(8.5f, 5f); p.lineTo(15.5f, 12f); p.lineTo(8.5f, 19f) }
                5 -> { p.addRoundRect(RectF(9f, 9f, 20f, 20f), 2.5f, 2.5f, Path.Direction.CW); p.moveTo(5f, 15f); p.lineTo(5f, 6.5f); p.quadTo(5f, 4f, 7.5f, 4f); p.lineTo(15f, 4f) }
                15 -> { p.addRoundRect(RectF(5f, 11f, 19f, 20f), 2.5f, 2.5f, Path.Direction.CW); p.moveTo(8f, 11f); p.lineTo(8f, 8f); p.cubicTo(8f, 5.8f, 9.8f, 4f, 12f, 4f); p.cubicTo(14.2f, 4f, 16f, 5.8f, 16f, 8f); p.lineTo(16f, 11f) }
                9 -> { p.moveTo(12f, 4.5f); p.lineTo(20f, 18.5f); p.lineTo(4f, 18.5f); p.close() }
                10 -> p.addCircle(12f, 12f, 7.5f, Path.Direction.CW)
                11 -> { p.moveTo(5.5f, 5.5f); p.lineTo(18.5f, 18.5f); p.moveTo(18.5f, 5.5f); p.lineTo(5.5f, 18.5f) }
                12 -> p.addRoundRect(RectF(5f, 5f, 19f, 19f), 1.5f, 1.5f, Path.Direction.CW)
                13 -> { p.addRoundRect(RectF(4f, 5f, 20f, 19f), 3f, 3f, Path.Direction.CW); p.moveTo(10f, 5f); p.lineTo(10f, 19f) }
                14 -> { p.addRoundRect(RectF(4f, 5f, 20f, 19f), 3f, 3f, Path.Direction.CW); p.moveTo(4f, 10f); p.lineTo(20f, 10f) }
                7 -> { p.moveTo(6f, 6f); p.lineTo(18f, 18f); p.moveTo(18f, 6f); p.lineTo(6f, 18f) }
                8 -> { p.moveTo(4f, 7f); p.lineTo(20f, 7f); p.moveTo(9f, 7f); p.lineTo(9f, 4.5f); p.lineTo(15f, 4.5f); p.lineTo(15f, 7f); p.moveTo(6f, 7f); p.lineTo(7f, 19.5f); p.lineTo(17f, 19.5f); p.lineTo(18f, 7f); p.moveTo(10f, 11f); p.lineTo(10f, 16f); p.moveTo(14f, 11f); p.lineTo(14f, 16f) }
                6 -> { p.moveTo(14f, 4f); p.lineTo(20f, 4f); p.lineTo(20f, 10f); p.moveTo(20f, 4f); p.lineTo(11f, 13f); p.moveTo(18f, 14f); p.lineTo(18f, 19f); p.lineTo(5f, 19f); p.lineTo(5f, 6f); p.lineTo(10f, 6f) }
            }
            if (kind == 2) {
                c.drawCircle(12f, 5f, 2f, fill); c.drawCircle(12f, 12f, 2f, fill); c.drawCircle(12f, 19f, 2f, fill)
            } else {
                c.drawPath(p, line)
            }
            c.restore()
        }
    }

    // The picture behind the tabs' page. It stays still while the page on top of it moves, so switching tab layouts doesn't shift the background.
    private class StageBg(private val light: Boolean) : android.graphics.drawable.Drawable() {
        private val p = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG)
        override fun draw(c: android.graphics.Canvas) {
            val w = bounds.width().toFloat()
            val h = bounds.height().toFloat()
            if (w <= 0f || h <= 0f) return
            p.shader = android.graphics.LinearGradient(0f, 0f, 0f, h,
                if (light) 0xFFF7F9FE.toInt() else 0xFF0A1A4A.toInt(), if (light) 0xFFE6ECF8.toInt() else 0xFF050B1F.toInt(),
                android.graphics.Shader.TileMode.CLAMP)
            c.drawRect(bounds, p)
            blob(c, w * 0.15f, h * 0.10f, w * 0.7f, if (light) 0x2E0070D1 else 0x590070D1)
            blob(c, w * 0.90f, h * 0.95f, w * 0.6f, if (light) 0x1F7846DC else 0x477846DC)
        }
        private fun blob(c: android.graphics.Canvas, x: Float, y: Float, r: Float, color: Int) {
            p.shader = android.graphics.RadialGradient(x, y, r, color, color and 0x00FFFFFF, android.graphics.Shader.TileMode.CLAMP)
            c.drawRect(bounds, p)
        }
        override fun setAlpha(alpha: Int) {}
        override fun setColorFilter(colorFilter: android.graphics.ColorFilter?) {}
        @Suppress("DEPRECATION")
        override fun getOpacity(): Int = android.graphics.PixelFormat.OPAQUE
    }

    private class Tab(
        val url: String,
        val label: String,
        val web: WebView,
        val chip: View,
        val name: TextView,
        val cross: TextView,
        val color: Int,
        val badgeBox: FrameLayout,
        val badge: IconView
    ) {
        var loading = 100
        var loaded = false   // pages load the first time their tab is shown
        var ms = -2          // last speed check for this tab: -2 none yet, -1 not answering, else milliseconds
        var failed = false
        var errUrl: String? = null
        var errWhy: String = ""
        var clearNext = false  // an error page was just loaded: drop it from the history so Back doesn't light up for it
    }

    private lateinit var web: WebView
    private lateinit var root: FrameLayout
    private lateinit var overlay: LinearLayout
    private lateinit var tabScroll: HorizontalScrollView
    private lateinit var tabRow: LinearLayout
    private lateinit var tabContent: FrameLayout
    private lateinit var bar: LinearLayout
    private lateinit var reloadBtn: IconView
    private lateinit var menuBtn: IconView
    private lateinit var closeBtn: IconView
    private lateinit var homeBtn: IconView
    private lateinit var rail: LinearLayout
    private lateinit var railScroll: ScrollView
    private lateinit var mainRow: LinearLayout
    private lateinit var col: LinearLayout
    private lateinit var railDivider: View
    // Tabs down the left side (wide screens only) instead of along the top. Remembered.
    private var sideTabs = false
    private lateinit var infoRow: LinearLayout
    private lateinit var backBtn: IconView
    private lateinit var fwdBtn: IconView
    private lateinit var copyBtn: IconView
    private lateinit var extBtn: IconView
    private lateinit var addrText: TextView
    private lateinit var addrBox: LinearLayout
    private lateinit var addrLock: IconView
    private lateinit var addrChip: TextView
    private lateinit var addrMs: TextView
    private var latencyMs = -2   // -2 not measured yet, -1 not answering, else milliseconds
    private val latencyHandler = android.os.Handler(android.os.Looper.getMainLooper())
    private lateinit var tabsPill: TextView
    private lateinit var progress: ProgressBar
    private lateinit var accentLine: View
    private val tabs = mutableListOf<Tab>()
    private var current: Tab? = null
    private var tabCounter = 0
    private var showInfoBar = true
    private var recovering = false
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private val fileReq = 4242
    private val maxTabs = 40
    private val pool = Executors.newFixedThreadPool(12)
    // Console discovery and status checks get their own threads so a big scan can never delay them.
    private val lanPool = Executors.newFixedThreadPool(3)
    // The "Discover unknown apps" sweep checks hundreds of ports at once from one thread.
    private val sweepPool = Executors.newSingleThreadExecutor()

    // The four PlayStation symbol colours, handed out to tabs in turn.
    private val accents = intArrayOf(0xFF5FD0A5.toInt(), 0xFFFF5C6C.toInt(), 0xFF6EA4FF.toInt(), 0xFFF08AC7.toInt())

    // Colours follow the light/dark switch in the finder page (it calls Bridge.setTheme).
    private var light = false
    private val bgC: Int get() = if (light) 0xFFEEF1F7.toInt() else 0xFF050B1F.toInt()
    private val barTop: Int get() = if (light) 0xFFFFFFFF.toInt() else 0xFF0E2358.toInt()
    private val barBottom: Int get() = if (light) 0xFFE4EAF6.toInt() else 0xFF081338.toInt()
    private val ink: Int get() = if (light) 0xFF0B1533.toInt() else 0xFFF4F7FF.toInt()
    private val muted: Int get() = if (light) 0xFF4D5D86.toInt() else 0xFF9FB0D6.toInt()
    private val ring: Int get() = if (light) 0xFF0070D1.toInt() else 0xFFFFFFFF.toInt()
    private val ringFill: Int get() = if (light) 0x1F0070D1 else 0x26FFFFFF
    private val chipFill: Int get() = if (light) 0x0F0A1A4A else 0x14FFFFFF
    private val chipEdge: Int get() = if (light) 0x290A1A4A else 0x1FFFFFFF
    private val tabTint: Int get() = if (light) 0x2E else 0x38

    // ---------- local network access (Android 17 and later ask for it) ----------
    private val localNetPerm = "android.permission.ACCESS_LOCAL_NETWORK"
    private val localNetReq = 4344
    private fun localNetOk(): Boolean =
        android.os.Build.VERSION.SDK_INT < 37 || checkSelfPermission(localNetPerm) == android.content.pm.PackageManager.PERMISSION_GRANTED

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == localNetReq) web.evaluateJavascript("window.__netPerm&&window.__netPerm()", null)
    }

    // ---------- pinned apps in the launcher (press and hold the app icon) ----------
    private val openAppAction = "app.flump.ps5webuifinder.OPEN_APP"
    private var pendingOpenPort = 0

    // The port from a tapped shortcut (0 when this is an ordinary start), and marks the intent as handled.
    private fun openPortFrom(i: Intent?): Int {
        if (i?.action != openAppAction) return 0
        val p = i.getIntExtra("port", 0)
        i.action = null
        return if (p in 1..65535) p else 0
    }

    override fun onNewIntent(intent: Intent?) {
        super.onNewIntent(intent)
        setIntent(intent)
        val p = openPortFrom(intent)
        if (p == 0) return
        if (overlay.visibility == View.VISIBLE) hideOverlay()
        // The page opens it; if the page is not ready yet it picks the port up itself when it starts.
        web.evaluateJavascript("(function(){if(window.__openPort){window.__openPort($p);return true}return false})()") { r ->
            if (r != "true") pendingOpenPort = p
        }
    }

    private fun updateShortcuts(json: String) {
        if (android.os.Build.VERSION.SDK_INT < 25) return
        try {
            val sm = getSystemService(android.content.pm.ShortcutManager::class.java) ?: return
            val arr = JSONArray(json)
            val iconRes = resources.getIdentifier("ic_launcher", "mipmap", packageName)
            val list = ArrayList<android.content.pm.ShortcutInfo>()
            for (i in 0 until minOf(arr.length(), 4, sm.maxShortcutCountPerActivity)) {
                val o = arr.optJSONObject(i) ?: continue
                val port = o.optInt("port")
                val label = o.optString("label").trim()
                if (port !in 1..65535 || label.isEmpty()) continue
                val intent = Intent(this, MainActivity::class.java).setAction(openAppAction).putExtra("port", port)
                val b = android.content.pm.ShortcutInfo.Builder(this, "app-$port")
                    .setShortLabel(label.take(14))
                    .setLongLabel(label.take(40))
                    .setIntent(intent)
                if (iconRes != 0) b.setIcon(android.graphics.drawable.Icon.createWithResource(this, iconRes))
                list.add(b.build())
            }
            sm.setDynamicShortcuts(list)
        } catch (e: Exception) { }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        pendingOpenPort = openPortFrom(intent)
        window.statusBarColor = 0xFF050B1F.toInt()
        window.navigationBarColor = 0xFF050B1F.toInt()

        web = WebView(this)
        web.isVerticalScrollBarEnabled = false
        web.isHorizontalScrollBarEnabled = false
        web.setBackgroundColor(0xFF050B1F.toInt())
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.webChromeClient = chrome()
        web.webViewClient = object : WebViewClient() {
            override fun onRenderProcessGone(view: WebView?, detail: RenderProcessGoneDetail?): Boolean {
                if (DevTools.on(this@MainActivity)) DevTools.note(this@MainActivity, "crash", "The app page's process died")
                rendererGone()
                return true
            }

            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                assetLoader.shouldInterceptRequest(request.url)

            // Links to the console's pages open in the phone's browser, not inside this app.
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val scheme = request.url.scheme
                if (request.url.host == "appassets.androidplatform.net") return false
                if (scheme == "http" || scheme == "https") {
                    openExternal(request.url.toString())
                    return true
                }
                return false
            }
        }
        web.addJavascriptInterface(Bridge(), "Android")

        root = FrameLayout(this)
        root.addView(web, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        buildOverlay()
        restoreTabs()
        root.addView(overlay, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        setContentView(root)
        DevTools.watchCrashes(this) { DevTools.on(this) }
        if (DevTools.on(this) && DevTools.slow(this)) DevTools.applySlow(this, true)
        loadFinder()
        // Safety net: if the page never reports the end of its intro, show the pill anyway after a while.
        web.postDelayed({
            if (introPlaying) {
                introPlaying = false
                updateTabsPill()
            }
        }, 12000)
    }

    override fun onBackPressed() {
        if (overlay.visibility == View.VISIBLE) {
            val t = current
            // Back steps through the page's history, then minimises the tabs. Tabs are closed with the x or the menu.
            if (t != null && t.web.canGoBack()) t.web.goBack() else hideOverlay()
        } else {
            // The page gets the first go: it closes Settings or stops a running scan. Otherwise offer to exit.
            web.evaluateJavascript("(function(){try{return window.__onBack?window.__onBack():false}catch(e){return false}})()") { r ->
                if (r != "true") confirmExit()
            }
        }
    }

    private var exitDialog: android.app.Dialog? = null
    private val activeGreen: Int get() = if (light) 0xFF1FA77A.toInt() else 0xFF5FD0A5.toInt()   // same green as the Active pill in the web page

    // The finder page is served from a fixed https address instead of file://, which gives it a proper,
    // stable origin for its saved settings.
    private val appUrl = "https://appassets.androidplatform.net/app/index.html"
    private val assetLoader: WebViewAssetLoader by lazy {
        WebViewAssetLoader.Builder()
            .setDomain("appassets.androidplatform.net")
            .addPathHandler("/app/", WebViewAssetLoader.PathHandler { path -> appPage(path) })
            .build()
    }

    // Serves the interface files (index.html, style.css and the js/ folder) from the app's assets.
    private fun appPage(path: String): WebResourceResponse? {
        if (!Regex("^[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*\\.(html|css|js)$").matches(path)) return null
        val mime = when (path.substringAfterLast('.')) { "html" -> "text/html"; "css" -> "text/css"; else -> "text/javascript" }
        val stream = try { assets.open(path) } catch (e: java.io.IOException) { return null }
        val r = WebResourceResponse(mime, "utf-8", stream)
        r.responseHeaders = mapOf("Cache-Control" to "no-cache")
        return r
    }

    private fun loadFinder() { web.loadUrl(appUrl) }

    private fun isLocalUrl(u: String?): Boolean {
        val h = (Uri.parse(u ?: "").host ?: "").lowercase()
        return isPrivate(h) || h == "localhost" || h.endsWith(".local") || h.endsWith(".lan") || !h.contains(".")
    }

    // Back on the finder asks first, so one stray swipe doesn't close the app and lose the page.
    private fun confirmExit() {
        if (exitDialog?.isShowing == true) return
        val d = android.app.Dialog(this)
        d.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE)
        val box = LinearLayout(this)
        box.orientation = LinearLayout.VERTICAL
        box.setPadding(dp(24), dp(22), dp(24), dp(20))
        // same tint as the sort menu in the finder, slightly see-through
        box.background = pill(if (light) 0xE6E9EAEF.toInt() else 0xEE0E1428.toInt(), tint(ink, 0x40), 1)
        val title = TextView(this)
        title.text = "Exit PS5 Web UI Finder?"
        title.textSize = 18f
        title.typeface = Typeface.DEFAULT_BOLD
        title.setTextColor(ink)
        box.addView(title)
        val msg = TextView(this)
        msg.text = if (tabs.isEmpty()) "Close the app?" else "Your open tabs will be kept for next time."
        msg.textSize = 14f
        msg.setTextColor(muted)
        msg.setPadding(0, dp(8), 0, dp(20))
        box.addView(msg)
        val row = LinearLayout(this)
        row.orientation = LinearLayout.HORIZONTAL
        fun button(label: String, bg: android.graphics.drawable.Drawable, textColor: Int, first: Boolean, act: () -> Unit) {
            val b = TextView(this)
            b.text = label
            b.textSize = 15f
            b.typeface = Typeface.DEFAULT_BOLD
            b.setTextColor(textColor)
            b.gravity = Gravity.CENTER
            b.minHeight = dp(46)
            b.background = bg
            b.isClickable = true
            b.setOnClickListener { act() }
            feedback(b)
            val lp = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            if (first) lp.marginEnd = dp(10)
            row.addView(b, lp)
        }
        button("Stay", btnBg(ringFill, ring, 2), ink, true) { d.dismiss() }
        button("Exit", pill(accents[1], 0, 0), 0xFFFFFFFF.toInt(), false) { d.dismiss(); finish() }
        box.addView(row, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        d.setContentView(box)
        d.window?.setBackgroundDrawable(android.graphics.drawable.ColorDrawable(Color.TRANSPARENT))
        d.window?.setLayout(dp(320), ViewGroup.LayoutParams.WRAP_CONTENT)
        d.setOnDismissListener { exitDialog = null }
        exitDialog = d
        d.show()
    }

    override fun onPause() {
        web.onPause()
        tabs.forEach { it.web.onPause() }
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        if (overlay.visibility != View.VISIBLE) web.onResume()
        current?.web?.onResume()
        web.invalidate()
        // opening the app clears its notifications, so the launcher icon's dot goes away
        (getSystemService(Context.NOTIFICATION_SERVICE) as? android.app.NotificationManager)?.cancelAll()
    }

    override fun onDestroy() {
        installReceiver?.let { try { unregisterReceiver(it) } catch (e: Exception) { } }
        tabContent.removeAllViews()
        tabs.forEach { it.web.destroy() }
        tabs.clear()
        root.removeAllViews()
        web.destroy()
        super.onDestroy()
    }

    // ---------- app updates ----------
    // The page asks for the new APK from this project's GitHub release, shows a progress bar by polling updateStatus(),
    // then asks for it to be installed. Android shows its own "Install" screen, and an APK signed with a different key
    // is refused by Android itself.
    @Volatile private var updPhase = "idle"      // idle, downloading, done, installing, prompt, installed, error
    @Volatile private var updReceived = 0L
    @Volatile private var updTotal = 0L
    @Volatile private var updError = ""
    @Volatile private var updCancel = false
    @Volatile private var updFile: File? = null
    private val updPool = Executors.newSingleThreadExecutor()
    private val installAction = "app.flump.ps5webuifinder.INSTALL_RESULT"
    private var installReceiver: BroadcastReceiver? = null

    // Only https addresses on GitHub (and the servers GitHub hands release files out from).
    private fun updateHostOk(u: String): Boolean {
        return try {
            val uri = java.net.URI(u)
            val h = (uri.host ?: "").lowercase()
            uri.scheme == "https" && uri.userInfo == null && (h == "github.com" || h.endsWith(".github.com") || h.endsWith(".githubusercontent.com"))
        } catch (e: Exception) {
            false
        }
    }

    // GET with the redirects followed by hand, so every hop is checked.
    private fun updateOpen(url: String): HttpURLConnection {
        var u = url
        for (i in 0 until 6) {
            if (!updateHostOk(u)) throw IOException("The download address isn\u2019t allowed.")
            val c = URL(u).openConnection() as HttpURLConnection
            c.instanceFollowRedirects = false
            c.connectTimeout = 15000
            c.readTimeout = 30000
            c.setRequestProperty("User-Agent", "PS5-Web-UI-Finder")
            val code = c.responseCode
            if (code in 300..399) {
                val loc = c.getHeaderField("Location")
                c.disconnect()
                if (loc == null) throw IOException("The download address sent us in a circle.")
                u = URL(URL(u), loc).toString()
                continue
            }
            if (code != 200) {
                c.disconnect()
                throw IOException("The server answered $code.")
            }
            return c
        }
        throw IOException("The download address sent us in a circle.")
    }

    private fun updateRun(url: String, sumsUrl: String, name: String) {
        try {
            val dir = File(cacheDir, "update")
            dir.mkdirs()
            dir.listFiles()?.forEach { it.delete() }
            val dest = File(dir, name)
            val conn = updateOpen(url)
            updTotal = if (conn.contentLengthLong > 0) conn.contentLengthLong else 0L
            conn.inputStream.use { input ->
                dest.outputStream().use { out ->
                    val buf = ByteArray(65536)
                    while (true) {
                        if (updCancel) throw InterruptedException("cancelled")
                        val n = input.read(buf)
                        if (n < 0) break
                        out.write(buf, 0, n)
                        updReceived += n
                    }
                }
            }
            conn.disconnect()
            // The release lists each file's fingerprint; make sure the file arrived whole.
            if (sumsUrl.isNotEmpty()) {
                val c = updateOpen(sumsUrl)
                val text = c.inputStream.use { String(it.readBytes().take(65536).toByteArray(), Charsets.UTF_8) }
                c.disconnect()
                val want = text.lines().mapNotNull { line ->
                    val p = line.trim().split(Regex("\\s+"))
                    if (p.size >= 2 && p[0].length == 64 && p[1].trimStart('*') == name) p[0].lowercase() else null
                }.firstOrNull() ?: throw IOException("The release doesn\u2019t list a fingerprint for this file.")
                val md = MessageDigest.getInstance("SHA-256")
                dest.inputStream().use { input ->
                    val buf = ByteArray(65536)
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        md.update(buf, 0, n)
                    }
                }
                val got = md.digest().joinToString("") { "%02x".format(it) }
                if (got != want) {
                    dest.delete()
                    throw IOException("The downloaded file didn\u2019t match its fingerprint, so it was thrown away.")
                }
            }
            updFile = dest
            updPhase = "done"
        } catch (e: InterruptedException) {
            updPhase = "idle"
        } catch (e: Exception) {
            updError = e.message ?: "The download didn\u2019t work."
            updPhase = "error"
        }
    }

    private fun registerInstallReceiver() {
        if (installReceiver != null) return
        val r = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
                    PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                        updPhase = "prompt"
                        @Suppress("DEPRECATION")
                        val confirm = if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
                                      else intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
                        try {
                            if (confirm != null) startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                        } catch (e: Exception) {
                            updError = "Android didn\u2019t open its install screen."
                            updPhase = "error"
                        }
                    }
                    PackageInstaller.STATUS_SUCCESS -> updPhase = "installed"
                    PackageInstaller.STATUS_FAILURE_ABORTED -> { updError = ""; updPhase = "done" }   // the install screen was cancelled: try again any time
                    else -> {
                        updError = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "Android couldn\u2019t install the update."
                        updPhase = "error"
                    }
                }
            }
        }
        val filter = IntentFilter(installAction)
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(r, filter, Context.RECEIVER_NOT_EXPORTED) else registerReceiver(r, filter)
        installReceiver = r
    }

    private fun updateInstallNow(file: File) {
        updPhase = "installing"
        try {
            val installer = packageManager.packageInstaller
            val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
            params.setAppPackageName(packageName)
            val id = installer.createSession(params)
            val session = installer.openSession(id)
            try {
                file.inputStream().use { input ->
                    session.openWrite("PS5WebUI.apk", 0, file.length()).use { out ->
                        input.copyTo(out)
                        session.fsync(out)
                    }
                }
                registerInstallReceiver()
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
                val pending = PendingIntent.getBroadcast(this, id, Intent(installAction).setPackage(packageName), flags)
                session.commit(pending.intentSender)
            } finally {
                session.close()
            }
        } catch (e: Exception) {
            updError = e.message ?: "Android couldn\u2019t install the update."
            updPhase = "error"
        }
    }

    // ---------- in-app tabs ----------

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun tint(color: Int, alpha: Int): Int = (color and 0x00FFFFFF) or (alpha shl 24)

    private fun pill(fill: Int, stroke: Int = 0, strokeDp: Int = 0, radiusDp: Int = 20): GradientDrawable {
        val d = GradientDrawable()
        d.cornerRadius = dp(radiusDp).toFloat()
        d.setColor(fill)
        if (strokeDp > 0) d.setStroke(dp(strokeDp), stroke)
        return d
    }

    // Brighter version of a colour (mixed toward the ring colour, a little more opaque) for hover / press.
    private fun lift(c: Int, t: Float, addAlpha: Int): Int {
        val r = (Color.red(c) * (1f - t) + Color.red(ring) * t).toInt()
        val g = (Color.green(c) * (1f - t) + Color.green(ring) * t).toInt()
        val b = (Color.blue(c) * (1f - t) + Color.blue(ring) * t).toInt()
        return Color.argb(minOf(255, Color.alpha(c) + addAlpha), r, g, b)
    }

    // Pill background that changes on hover (mouse / stylus) and on press.
    private fun btnBg(fill: Int, stroke: Int, strokeDp: Int, radiusDp: Int = 20): StateListDrawable {
        val sl = StateListDrawable()
        sl.addState(intArrayOf(android.R.attr.state_pressed), pill(lift(fill, 0.30f, 0x34), stroke, strokeDp, radiusDp))
        sl.addState(intArrayOf(android.R.attr.state_hovered), pill(lift(fill, 0.15f, 0x1A), stroke, strokeDp, radiusDp))
        sl.addState(intArrayOf(), pill(fill, stroke, strokeDp, radiusDp))
        return sl
    }

    // Soft round highlight behind the x on a tab.
    private fun crossBg(): StateListDrawable {
        val sl = StateListDrawable()
        sl.addState(intArrayOf(android.R.attr.state_pressed), pill(tint(ink, 0x40), 0, 0))
        sl.addState(intArrayOf(android.R.attr.state_hovered), pill(tint(ink, 0x24), 0, 0))
        sl.addState(intArrayOf(), pill(0, 0, 0))
        return sl
    }

    // Small squeeze when pressed, small grow when hovered.
    @SuppressLint("ClickableViewAccessibility")
    // Press-and-hold label in the app's own look (the system tooltip can't be themed).
    private var tipWindow: android.widget.PopupWindow? = null
    private val tipHandler = android.os.Handler(android.os.Looper.getMainLooper())
    private fun tipOnHold(v: View, text: () -> String) {
        v.setOnLongClickListener {
            showTip(v, text())
            true
        }
    }
    private fun showTip(v: View, text: String) {
        tipWindow?.dismiss(); tipHandler.removeCallbacksAndMessages(null)
        val tv = TextView(this)
        tv.text = text
        tv.textSize = 13f
        tv.typeface = Typeface.DEFAULT_BOLD
        tv.setTextColor(ink)
        tv.maxWidth = dp(260)
        tv.setPadding(dp(12), dp(7), dp(12), dp(7))
        tv.background = pill(if (light) 0xF2E9EAEF.toInt() else 0xF20B1A45.toInt(), tint(ink, 0x40), 1)
        tv.measure(View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED), View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED))
        val pw = android.widget.PopupWindow(tv, ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, false)
        pw.setBackgroundDrawable(android.graphics.drawable.ColorDrawable(0))
        pw.isTouchable = false
        pw.elevation = dp(8).toFloat()
        tipWindow = pw
        try {
            if (sideMode() && (v.parent === rail || v.parent === tabRow)) {
                // beside the rail, centred on the button
                pw.showAsDropDown(v, v.width + dp(10), -v.height + (v.height - tv.measuredHeight) / 2)
            } else {
                pw.showAsDropDown(v, (v.width - tv.measuredWidth) / 2, dp(6))
            }
        } catch (e: Exception) { return }
        tipHandler.postDelayed({ pw.dismiss() }, 1600)
    }

    private fun feedback(v: View) {
        v.setOnTouchListener { view, ev ->
            when (ev.actionMasked) {
                MotionEvent.ACTION_DOWN -> view.animate().scaleX(0.93f).scaleY(0.93f).setDuration(70).start()
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> view.animate().scaleX(1f).scaleY(1f).setDuration(120).start()
            }
            false
        }
        v.setOnHoverListener { view, ev ->
            when (ev.actionMasked) {
                MotionEvent.ACTION_HOVER_ENTER -> view.animate().scaleX(1.05f).scaleY(1.05f).setDuration(100).start()
                MotionEvent.ACTION_HOVER_EXIT -> view.animate().scaleX(1f).scaleY(1f).setDuration(120).start()
            }
            false
        }
    }

    private fun hideOverlay() {
        // Wake the page first and fade the browser out over it, so there is no blank frame while it repaints.
        overlay.animate().cancel()
        web.onResume()
        web.invalidate()
        overlay.animate().alpha(0f).setDuration(160).withEndAction {
            overlay.visibility = View.GONE
            overlay.alpha = 1f
            updateTabsPill()
        }.start()
    }

    // True from the start until the page says its intro animation has finished: no "N tabs open" pill meanwhile.
    private var introPlaying = true

    private fun updateTabsPill() {
        val show = overlay.visibility != View.VISIBLE && tabs.isNotEmpty() && !introPlaying
        tabsPill.visibility = if (show) View.VISIBLE else View.GONE
        tabsPill.text = if (tabs.size == 1) "1 tab open" else "${tabs.size} tabs open"
        styleTabsPill()
    }

    // The "N tabs open" pill: green text and outline plus a green dot, like the Active pill in the web page.
    private fun styleTabsPill() {
        val pc = activeGreen
        tabsPill.setTextColor(pc)
        tabsPill.background = btnBg(barTop, pc, 2)
        val dot = GradientDrawable()
        dot.shape = GradientDrawable.OVAL
        dot.setColor(pc)
        dot.setSize(dp(9), dp(9))
        tabsPill.setCompoundDrawablesRelativeWithIntrinsicBounds(dot, null, null, null)
        tabsPill.compoundDrawablePadding = dp(8)
    }

    private fun reopenTabs() {
        val t = current ?: tabs.firstOrNull() ?: return
        overlay.visibility = View.VISIBLE
        web.onPause()
        overlay.alpha = 0f
        overlay.animate().alpha(1f).setDuration(200).start()
        select(t)
        updateTabsPill()
    }

    private fun iconBtn(kind: Int, desc: String, boxDp: Int, iconDp: Float, onClick: () -> Unit): IconView {
        val v = IconView(this, kind, iconDp)
        v.contentDescription = desc
        v.isClickable = true
        v.setOnClickListener { onClick() }
        tipOnHold(v) { desc }
        feedback(v)
        val lp = LinearLayout.LayoutParams(dp(boxDp), dp(boxDp))
        lp.marginStart = dp(8)
        v.layoutParams = lp
        return v
    }

    // Themed menu (same card, edge and colours as the rest of the app) instead of the plain system popup.
    private fun showMenu() {
        val col = LinearLayout(this)
        col.orientation = LinearLayout.VERTICAL
        col.setPadding(dp(8), dp(8), dp(8), dp(8))
        // light theme matches the sort menu; dark keeps its original navy, just slightly see-through
        col.background = pill(if (light) 0xE6E9EAEF.toInt() else 0xEB0B1A45.toInt(), tint(ink, 0x40), 1)
        val pw = android.widget.PopupWindow(col, ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, true)
        pw.setBackgroundDrawable(android.graphics.drawable.ColorDrawable(0))
        pw.elevation = dp(10).toFloat()
        fun item(icon: Int, label: String, color: Int, act: () -> Unit) {
            val rowV = LinearLayout(this)
            rowV.orientation = LinearLayout.HORIZONTAL
            rowV.gravity = Gravity.CENTER_VERTICAL
            rowV.minimumWidth = dp(230)
            rowV.minimumHeight = dp(46)
            rowV.setPadding(dp(14), dp(8), dp(16), dp(8))
            rowV.background = crossBg()
            rowV.setOnClickListener { pw.dismiss(); act() }
            val ic = IconView(this, icon, 20f)
            ic.tint = color
            rowV.addView(ic, LinearLayout.LayoutParams(dp(24), dp(24)))
            val tv = TextView(this)
            tv.text = label
            tv.textSize = 15f
            tv.typeface = Typeface.DEFAULT_BOLD
            tv.setTextColor(color)
            tv.gravity = Gravity.CENTER_VERTICAL
            tv.setPadding(dp(12), 0, 0, 0)
            rowV.addView(tv, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            col.addView(rowV, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        }
        if (wideEnough()) {
            item(if (sideTabs) 14 else 13, if (sideTabs) "Tabs on the top" else "Tabs on the side", ink) {
                sideTabs = !sideTabs
                getSharedPreferences("ui", MODE_PRIVATE).edit().putBoolean("sideTabs", sideTabs).apply()
                // The page behind the tabs is moved and resized in one go, but the web view only redraws a moment later, so it
                // seemed to jump across the screen. Fade it out, switch the layout, and fade it back in once it has redrawn.
                tabContent.animate().cancel()
                tabContent.animate().alpha(0f).setDuration(80).withEndAction {
                    applyTabLayout()
                    tabContent.postDelayed({ tabContent.animate().alpha(1f).setDuration(160).start() }, 180)
                }.start()
            }
        }
        item(0, "Back to the finder", ink) { hideOverlay() }
        item(7, "Close this tab", ink) { current?.let { t -> closeTab(t) } }
        item(8, "Close all tabs", accents[1]) { closeAll() }
        if (sideMode()) pw.showAtLocation(overlay, Gravity.BOTTOM or Gravity.START, dp(84), dp(16))
        else pw.showAsDropDown(menuBtn, 0, dp(6), Gravity.END)
    }

    private fun copyLink() {
        val t = current ?: return
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
        cm.setPrimaryClip(android.content.ClipData.newPlainText("link", t.url))
        android.widget.Toast.makeText(this, "Link copied", android.widget.Toast.LENGTH_SHORT).show()
    }

    // Address strip: which app and where, plus whether back / forward are available.
    private fun updateInfo() {
        val t = current
        if (t == null) { addrText.text = ""; return }
        val u = Uri.parse(t.url)
        val hp = (u.host ?: "") + (if (u.port > 0) ":" + u.port else "")
        val sb = android.text.SpannableStringBuilder()
        sb.append(t.label)
        sb.setSpan(android.text.style.StyleSpan(Typeface.BOLD), 0, sb.length, 0)
        sb.setSpan(android.text.style.ForegroundColorSpan(ink), 0, sb.length, 0)
        val from = sb.length
        sb.append("   " + hp)
        sb.setSpan(android.text.style.ForegroundColorSpan(muted), from, sb.length, 0)
        addrText.text = sb
        backBtn.alpha = if (t.web.canGoBack()) 1f else 0.4f
        fwdBtn.alpha = if (t.web.canGoForward()) 1f else 0.4f
    }

    private fun buildOverlay() {
        overlay = LinearLayout(this)
        overlay.orientation = LinearLayout.VERTICAL

        // Shown over the finder while tabs are minimized; tap it to go back to them.
        tabsPill = TextView(this)
        tabsPill.textSize = 15f
        tabsPill.typeface = Typeface.DEFAULT_BOLD
        tabsPill.gravity = Gravity.CENTER
        tabsPill.minHeight = dp(46)
        tabsPill.setPadding(dp(22), dp(8), dp(22), dp(8))
        tabsPill.elevation = dp(8).toFloat()
        tabsPill.visibility = View.GONE
        tabsPill.setOnClickListener { reopenTabs() }
        feedback(tabsPill)
        val pillLp = FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM or Gravity.END)
        pillLp.setMargins(dp(16), dp(16), dp(16), dp(16))
        root.addView(tabsPill, pillLp)
        overlay.background = StageBg(light)
        overlay.isClickable = true
        overlay.visibility = View.GONE
        web.onResume()

        bar = LinearLayout(this)
        bar.orientation = LinearLayout.HORIZONTAL
        bar.gravity = Gravity.CENTER_VERTICAL
        bar.background = GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(0xFF0E2358.toInt(), 0xFF081338.toInt())
        )
        bar.setPadding(dp(10), dp(8), dp(10), dp(8))
        bar.elevation = 0f

        tabRow = LinearLayout(this)
        tabRow.orientation = LinearLayout.HORIZONTAL
        tabRow.gravity = Gravity.CENTER_VERTICAL
        tabScroll = HorizontalScrollView(this)
        tabScroll.isHorizontalScrollBarEnabled = false
        tabScroll.isHorizontalFadingEdgeEnabled = true
        tabScroll.setFadingEdgeLength(dp(20))
        tabScroll.addView(tabRow, ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        homeBtn = iconBtn(0, "Back to the finder", 40, 20f) { hideOverlay() }

        reloadBtn = iconBtn(1, "Reload", 40, 20f) { reloadCurrent() }
        menuBtn = iconBtn(2, "More", 40, 20f) { showMenu() }
        closeBtn = iconBtn(7, "Close this tab", 40, 18f) { current?.let { t -> closeTab(t) } }
        overlay.addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

        // The line under the bar (four symbol colours along the top; the active tab's colour in the side layout).
        accentLine = View(this)
        sideTabs = getSharedPreferences("ui", MODE_PRIVATE).getBoolean("sideTabs", false)
        railScroll = ScrollView(this)
        railScroll.isVerticalScrollBarEnabled = false
        railDivider = View(this)
        rail = LinearLayout(this)
        rail.orientation = LinearLayout.VERTICAL
        rail.gravity = Gravity.CENTER_HORIZONTAL
        rail.setPadding(0, dp(12), 0, dp(12))
        rail.visibility = View.GONE
        mainRow = LinearLayout(this)
        mainRow.orientation = LinearLayout.HORIZONTAL
        col = LinearLayout(this)
        col.orientation = LinearLayout.VERTICAL
        overlay.addView(mainRow, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        mainRow.addView(rail, LinearLayout.LayoutParams(dp(76), ViewGroup.LayoutParams.MATCH_PARENT))
        mainRow.addView(col, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f))

        infoRow = LinearLayout(this)
        infoRow.orientation = LinearLayout.HORIZONTAL
        infoRow.gravity = Gravity.CENTER_VERTICAL
        infoRow.setPadding(dp(10), dp(6), dp(10), dp(6))
        backBtn = iconBtn(3, "Back", 36, 18f) { current?.web?.let { w -> if (w.canGoBack()) w.goBack() } }
        (backBtn.layoutParams as LinearLayout.LayoutParams).marginStart = 0
        fwdBtn = iconBtn(4, "Forward", 36, 18f) { current?.web?.let { w -> if (w.canGoForward()) w.goForward() } }
        backBtn.alpha = 0.4f; fwdBtn.alpha = 0.4f
        addrText = TextView(this)
        addrText.textSize = 13f
        addrText.maxLines = 1
        addrText.ellipsize = TextUtils.TruncateAt.END
        addrText.gravity = Gravity.CENTER_VERTICAL
        addrLock = IconView(this, 15, 15f)
        addrLock.tint = activeGreen
        addrChip = TextView(this)
        addrChip.text = "home network"
        addrChip.textSize = 12f
        addrChip.typeface = Typeface.DEFAULT_BOLD
        addrChip.setTextColor(activeGreen)
        addrChip.setPadding(dp(10), dp(3), dp(10), dp(3))
        addrChip.background = pill(0, tint(activeGreen, 0x99), 1)
        addrBox = LinearLayout(this)
        addrBox.orientation = LinearLayout.HORIZONTAL
        addrBox.gravity = Gravity.CENTER_VERTICAL
        addrBox.setPadding(dp(12), 0, dp(6), 0)
        addrBox.addView(addrLock, LinearLayout.LayoutParams(dp(18), dp(18)))
        val textLp = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        textLp.marginStart = dp(8)
        textLp.marginEnd = dp(8)
        addrBox.addView(addrText, textLp)
        addrBox.addView(addrChip, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        addrMs = TextView(this)
        addrMs.textSize = 12f
        addrMs.typeface = Typeface.DEFAULT_BOLD
        addrMs.setPadding(dp(10), dp(3), dp(10), dp(3))
        val msLp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        msLp.marginStart = dp(6)
        addrBox.addView(addrMs, msLp)
        copyBtn = iconBtn(5, "Copy link", 36, 18f) { copyLink() }
        extBtn = iconBtn(6, "Open in the browser", 36, 18f) { current?.let { openExternal(it.url) } }
        infoRow.addView(backBtn)
        infoRow.addView(fwdBtn)
        val addrLp = LinearLayout.LayoutParams(0, dp(36), 1f)
        addrLp.marginStart = dp(8)
        infoRow.addView(addrBox, addrLp)
        infoRow.addView(copyBtn)
        infoRow.addView(extBtn)
        col.addView(infoRow, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        infoRow.visibility = if (showInfoBar) View.VISIBLE else View.GONE

        val body = FrameLayout(this)
        tabContent = FrameLayout(this)
        body.addView(tabContent, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        // Thin load-progress line along the top edge of the page, in the active tab's colour.
        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal)
        progress.max = 100
        progress.isIndeterminate = false
        progress.progressBackgroundTintList = ColorStateList.valueOf(0x00000000)
        progress.visibility = View.GONE
        body.addView(progress, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3), Gravity.TOP))

        col.addView(body, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        applyTabLayout()
        applyTheme(false)
    }

    // The side layout needs a wide screen (tablet, or a phone turned sideways is still too narrow).
    private fun wideEnough(): Boolean = resources.configuration.screenWidthDp >= 720
    private fun sideMode(): Boolean = sideTabs && wideEnough()

    private fun kindFor(color: Int): Int = 9 + accents.indexOf(color).coerceAtLeast(0)

    // Puts the home / reload / menu buttons, the tab row and the line under the bar where the chosen layout wants them.
    private fun applyTabLayout() {
        val side = sideMode()
        bar.removeAllViews(); rail.removeAllViews(); (closeBtn.parent as? ViewGroup)?.removeView(closeBtn); tabScroll.removeAllViews(); railScroll.removeAllViews()
        (accentLine.parent as? ViewGroup)?.removeView(accentLine)
        val lpWrap = ViewGroup.LayoutParams.WRAP_CONTENT
        fun btnLp(top: Int, start: Int, end: Int): LinearLayout.LayoutParams {
            val lp = LinearLayout.LayoutParams(dp(40), dp(40))
            lp.topMargin = top; lp.marginStart = start; lp.marginEnd = end
            return lp
        }
        if (side) {
            tabRow.orientation = LinearLayout.VERTICAL
            tabRow.gravity = Gravity.CENTER_HORIZONTAL
            railScroll.addView(tabRow, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, lpWrap))
            rail.addView(homeBtn, btnLp(0, 0, 0))
            val dl = LinearLayout.LayoutParams(dp(30), dp(1))
            dl.topMargin = dp(12); dl.bottomMargin = dp(12)
            rail.addView(railDivider, dl)
            rail.addView(railScroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
            rail.addView(reloadBtn, btnLp(dp(8), 0, 0))
            rail.addView(closeBtn, btnLp(dp(8), 0, 0))
            rail.addView(menuBtn, btnLp(dp(8), 0, 0))
            bar.visibility = View.GONE
            rail.visibility = View.VISIBLE
            col.addView(accentLine, 1, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)))
        } else {
            tabRow.orientation = LinearLayout.HORIZONTAL
            tabRow.gravity = Gravity.CENTER_VERTICAL
            tabScroll.addView(tabRow, FrameLayout.LayoutParams(lpWrap, lpWrap))
            val homeLp = btnLp(0, 0, dp(8))
            bar.addView(homeBtn, homeLp)
            bar.addView(tabScroll, LinearLayout.LayoutParams(0, lpWrap, 1f))
            bar.addView(reloadBtn, btnLp(0, dp(8), 0))
            bar.addView(menuBtn, btnLp(0, dp(8), 0))
            bar.visibility = View.VISIBLE
            rail.visibility = View.GONE
            overlay.addView(accentLine, 1, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)))
        }
        railDivider.setBackgroundColor(tint(ink, 0x33))
        rail.background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(barTop, barBottom))
        col.setBackgroundColor(0)   // see-through, so the stage background behind it stays put
        styleAddrBox()
        tabs.forEach { styleTab(it, it === current) }
        styleAccent(current)
    }

    // The address pill: lock, app name and address, and a "home network" chip when there is room (not on phones).
    private fun styleAddrBox() {
        val side = sideMode()
        addrBox.background = if (side) null else btnBg(chipFill, chipEdge, 1)
        addrText.textSize = if (side) 15f else 13f
        val room = resources.configuration.screenWidthDp >= 600
        addrChip.visibility = if (room) View.VISIBLE else View.GONE
        addrMs.visibility = if (room) View.VISIBLE else View.GONE
        showLatency()
        addrLock.tint = activeGreen
        addrChip.setTextColor(activeGreen)
        addrChip.background = pill(0, tint(activeGreen, 0x99), 1)
        updateInfo()
    }

    // The little "12 ms" chip: how fast the app answers right now (checked every few seconds while the tabs are showing).
    private fun showLatency() {
        val off = latencyMs == -1
        val c = if (off) accents[1] else muted
        addrMs.text = when {
            latencyMs == -2 -> "\u2026"
            off -> "not answering"
            sideMode() -> "live \u00B7 " + latencyMs + " ms"
            else -> latencyMs.toString() + " ms"
        }
        addrMs.setTextColor(c)
        addrMs.background = pill(tint(ink, 0x14), if (off) tint(c, 0x99) else 0, if (off) 1 else 0)
    }

    private fun pingTab() {
        latencyHandler.removeCallbacksAndMessages(null)
        val t = current ?: return
        if (overlay.visibility != View.VISIBLE) return   // starts again when the tabs are shown
        val u = Uri.parse(t.url)
        val host = u.host ?: return
        val port = if (u.port > 0) u.port else if (u.scheme == "https") 443 else 80
        if (!isPrivate(host)) return
        pool.execute {
            val t0 = System.currentTimeMillis()
            val ms = try {
                Socket().use { it.connect(InetSocketAddress(host, port), 2000) }
                (System.currentTimeMillis() - t0).toInt()
            } catch (e: Exception) { -1 }
            runOnUiThread {
                t.ms = ms
                if (current === t) {
                    latencyMs = ms
                    showLatency()
                    latencyHandler.postDelayed({ pingTab() }, 8000)
                }
            }
        }
    }

    private fun styleAccent(tab: Tab?) {
        if (sideMode() && tab != null) accentLine.setBackgroundColor(tab.color)
        else accentLine.background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, accents)
    }

    private fun styleTab(t: Tab, on: Boolean) {
        val side = sideMode()
        val c = t.color
        t.badge.tint = c
        t.name.setTextColor(if (on) ink else muted)
        t.cross.setTextColor(if (on) ink else muted)
        t.cross.background = crossBg()
        val box = GradientDrawable()
        box.shape = GradientDrawable.OVAL
        if (side) {
            t.name.visibility = View.GONE
            t.cross.visibility = View.GONE
            t.badge.sizeDp = 22f
            t.badgeBox.background = null
            t.chip.background = if (on) btnBg(tint(c, 0x38), c, 2, 16) else btnBg(chipFill, chipEdge, 1, 16)
            val lp = LinearLayout.LayoutParams(dp(48), dp(48))
            lp.bottomMargin = dp(10)
            t.chip.layoutParams = lp
            (t.chip as LinearLayout).gravity = Gravity.CENTER
            (t.badgeBox.layoutParams as LinearLayout.LayoutParams).marginStart = 0
        } else {
            t.name.visibility = View.VISIBLE
            t.cross.visibility = if (on) View.VISIBLE else View.GONE
            t.badge.sizeDp = 16f
            box.setColor(tint(c, 0x26))
            box.setStroke(dp(1), accents[2])   // tabs along the top keep every outline the same blue
            t.badgeBox.background = box
            t.chip.background = if (on) btnBg(tint(c, tabTint), accents[2], 2) else btnBg(chipFill, chipEdge, 1)
            val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            lp.marginEnd = dp(8)
            t.chip.layoutParams = lp
            (t.chip as LinearLayout).gravity = Gravity.CENTER_VERTICAL
            (t.badgeBox.layoutParams as LinearLayout.LayoutParams).marginStart = dp(5)
            t.name.setPadding(dp(8), dp(6), if (on) dp(2) else dp(14), dp(6))
        }
    }

    override fun onConfigurationChanged(newConfig: android.content.res.Configuration) {
        super.onConfigurationChanged(newConfig)
        if (::overlay.isInitialized && ::col.isInitialized) applyTabLayout()
    }

    @Suppress("DEPRECATION")
    private fun applyTheme(isLight: Boolean) {
        light = isLight
        window.statusBarColor = bgC
        window.navigationBarColor = bgC
        var flags = window.decorView.systemUiVisibility
        flags = if (isLight) flags or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR else flags and View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv()
        if (Build.VERSION.SDK_INT >= 26) {
            flags = if (isLight) flags or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR else flags and View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR.inv()
        }
        window.decorView.systemUiVisibility = flags
        web.setBackgroundColor(bgC)
        overlay.background = StageBg(light)
        bar.background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(barTop, barBottom))
        rail.background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(barTop, barBottom))
        railDivider.setBackgroundColor(tint(ink, 0x33))
        col.setBackgroundColor(0)   // see-through, so the stage background behind it stays put
        reloadBtn.tint = ink
        reloadBtn.background = btnBg(ringFill, ring, 2)
        menuBtn.tint = ink
        menuBtn.background = btnBg(ringFill, ring, 2)
        closeBtn.tint = ink
        closeBtn.background = btnBg(ringFill, ring, 2)
        homeBtn.tint = ink
        homeBtn.background = btnBg(ringFill, ring, 2)
        infoRow.setBackgroundColor(if (light) 0x8CFFFFFF.toInt() else 0x40000000)
        listOf(backBtn, fwdBtn, copyBtn, extBtn).forEach {
            it.tint = ink
            it.background = btnBg(chipFill, chipEdge, 1)
        }
        addrText.setTextColor(muted)
        styleAddrBox()
        styleTabsPill()
        tabs.forEach {
            it.web.setBackgroundColor(bgC)
            val u = it.errUrl
            if (it.failed && u != null) {
                it.clearNext = true
                it.web.setBackgroundColor(0)
                it.web.loadDataWithBaseURL(null, errorPage(it.label, u, it.errWhy), "text/html", "utf-8", null)
            }
        }
        current?.let { select(it) }
    }

    private fun showProgress(p: Int) {
        progress.progress = p
        progress.visibility = if (p in 1..99) View.VISIBLE else View.GONE
    }

    private fun friendlyReason(code: Int, raw: String): String = when (code) {
        WebViewClient.ERROR_CONNECT, WebViewClient.ERROR_HOST_LOOKUP ->
            "Nothing answered. The app may not be running on your console right now."
        WebViewClient.ERROR_TIMEOUT ->
            "It took too long to respond. Check your console is awake and on the same Wi-Fi."
        WebViewClient.ERROR_IO ->
            "The connection dropped while loading."
        else -> raw
    }

    private fun errorPage(label: String, url: String, why: String): String {
        val uri = Uri.parse(url)
        val where = TextUtils.htmlEncode((uri.host ?: "") + (if (uri.port > 0) ":" + uri.port else ""))
        val u = TextUtils.htmlEncode(url)
        val n = TextUtils.htmlEncode(label)
        val w = TextUtils.htmlEncode(why)
        val host = TextUtils.htmlEncode(uri.host ?: "")
        val port = if (uri.port > 0) uri.port.toString() else if (uri.scheme == "https") "443" else "80"
        val status = if (why.contains("too long", true) || why.contains("time", true)) "Timed out" else "Not answering"
        val pInk = if (light) "#0b1533" else "#f4f7ff"
        val pMuted = if (light) "#4d5d86" else "#9fb0d6"
        val pCard = if (light) "linear-gradient(160deg,rgba(255,255,255,.9),rgba(255,255,255,.6))" else "linear-gradient(160deg,rgba(255,255,255,.11),rgba(255,255,255,.04))"
        val pEdge = if (light) "rgba(10,26,74,.14)" else "rgba(255,255,255,.14)"
        val pChip = if (light) "rgba(10,26,74,.07)" else "rgba(255,255,255,.1)"
        val pChipText = if (light) "#31416b" else "#c9d6f5"
        val pShadow = if (light) "rgba(10,26,74,.15)" else "rgba(0,0,0,.35)"
        val pBtn = if (light) "#0070d1" else "#ffffff"
        val pBtnInk = if (light) "#ffffff" else "#06102c"
        return """<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:sans-serif;text-align:center;color:$pInk;
background:transparent}
.card{margin:20px;padding:30px 26px;max-width:440px;width:100%;border-radius:28px;border:1px solid $pEdge;
background:$pCard;box-shadow:0 14px 40px $pShadow}
.sym{display:flex;gap:14px;justify-content:center;margin-bottom:18px}
h1{font-weight:300;font-size:1.55rem;margin:0 0 12px;line-height:1.25;overflow-wrap:anywhere}
.where{display:inline-block;padding:6px 16px;border-radius:999px;background:$pChip;border:1px solid $pEdge;font-size:.95rem;color:$pChipText;margin-bottom:14px}
p{color:$pMuted;line-height:1.55;margin:6px 0;font-size:.98rem}
.facts{display:flex;gap:10px;margin:18px 0 4px;text-align:left}
.facts div{flex:1;min-width:0;padding:10px 12px;border-radius:14px;border:1px solid $pEdge;background:$pChip}
.facts b{display:block;font-size:1rem;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.facts span{display:block;margin-top:3px;font-size:.76rem;color:$pMuted;font-weight:600}
ol{list-style:none;margin:16px 0 0;padding:14px 0 0;border-top:1px solid $pEdge;text-align:left}
li{display:flex;align-items:center;gap:12px;margin:0 0 10px;color:$pMuted;line-height:1.4;font-size:.95rem}
li i{flex:none;display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;border:1px solid $pEdge;background:$pChip;color:$pInk;font-style:normal;font-size:.78rem;font-weight:700}
@media (min-width:700px){.card{max-width:560px;padding:34px 40px}h1{font-size:1.8rem}}
a{display:inline-block;margin-top:20px;padding:13px 34px;border-radius:999px;background:$pBtn;color:$pBtnInk;font-weight:700;text-decoration:none}
a{outline:none;-webkit-user-select:none;user-select:none}
a:focus{outline:none}
a:active{transform:scale(.96);filter:brightness(.88)}
</style></head><body><div class="card">
<div class="sym">
<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4L21 20H3Z" stroke="#5fd0a5"/></svg>
<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke-width="2.2"><circle cx="12" cy="12" r="8" stroke="#ff5c6c"/></svg>
<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round"><path d="M5 5L19 19M19 5L5 19" stroke="#6ea4ff"/></svg>
<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="1.5" stroke="#f08ac7"/></svg>
</div>
<h1>Can't reach $n</h1>
<div class="where">$where</div>
<p>$w</p>
<div class="facts"><div><b>$host</b><span>Address</span></div><div><b>$port</b><span>Port</span></div><div><b>$status</b><span>Status</span></div></div>
<ol><li><i>1</i>Check the console is on and not in rest mode.</li><li><i>2</i>Make sure the app is started on the console.</li><li><i>3</i>This device and the console need to be on the same Wi-Fi.</li></ol>
<a href="$u">Try again</a>
</div></body></html>"""
    }

    private var touchView: TouchView? = null

    // the testing tools that watch fingers, both do nothing with developer mode off
    override fun dispatchTouchEvent(ev: android.view.MotionEvent): Boolean {
        val dev = DevTools.on(this)
        if (dev && DevTools.touches(this)) {
            val v = touchView ?: TouchView(this).also { touchView = it; (window.decorView as ViewGroup).addView(it, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT) }
            if (ev.actionMasked == android.view.MotionEvent.ACTION_DOWN) v.bringToFront()
            v.touch(ev)
        } else touchView?.let { (it.parent as? ViewGroup)?.removeView(it); touchView = null }
        if (dev && DevTools.gestureOn(this)) DevTools.gesture(this, ev)
        return super.dispatchTouchEvent(ev)
    }

    private fun chrome(): WebChromeClient = object : WebChromeClient() {
        override fun onConsoleMessage(m: android.webkit.ConsoleMessage): Boolean {
            // only the app's own page, the console's pages have errors of their own
            if (DevTools.on(this@MainActivity) && m.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR && m.sourceId().contains("appassets.androidplatform.net"))
                DevTools.note(this@MainActivity, "error", m.message() + "\n" + m.sourceId().substringAfterLast('/') + " line " + m.lineNumber())
            return false
        }

        override fun onProgressChanged(view: WebView?, newProgress: Int) {
            val t = tabs.firstOrNull { it.web === view } ?: return
            t.loading = newProgress
            if (t === current) { showProgress(newProgress); updateInfo() }
        }

        override fun onJsAlert(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
            val r = result ?: return false
            AlertDialog.Builder(this@MainActivity)
                .setMessage(message)
                .setPositiveButton(android.R.string.ok) { _, _ -> r.confirm() }
                .setOnCancelListener { r.cancel() }
                .show()
            return true
        }

        override fun onJsConfirm(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
            val r = result ?: return false
            AlertDialog.Builder(this@MainActivity)
                .setMessage(message)
                .setPositiveButton(android.R.string.ok) { _, _ -> r.confirm() }
                .setNegativeButton(android.R.string.cancel) { _, _ -> r.cancel() }
                .setOnCancelListener { r.cancel() }
                .show()
            return true
        }

        override fun onShowFileChooser(
            webView: WebView?,
            filePathCallback: ValueCallback<Array<Uri>>?,
            fileChooserParams: WebChromeClient.FileChooserParams?
        ): Boolean {
            val cb = filePathCallback ?: return false
            fileCallback?.onReceiveValue(null)
            fileCallback = cb
            return try {
                val intent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).setType("*/*")
                startActivityForResult(intent, fileReq)
                true
            } catch (e: Exception) {
                fileCallback = null
                false
            }
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        when (requestCode) {
            fileReq -> {
                fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
                fileCallback = null
            }
            saveReq -> {
                pickerOpen = false
                val p = saveQueue.removeFirstOrNull()
                val uri = if (resultCode == RESULT_OK) data?.data else null
                if (p != null) {
                    if (uri != null) pool.execute { p.action(uri) } else p.onCancel()
                }
                nextSavePicker()
            }
            else -> super.onActivityResult(requestCode, resultCode, data)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun addTab(url: String, label: String): Tab {
        val color = accents[tabCounter % accents.size]
        tabCounter++

        val w = WebView(this)
        w.isVerticalScrollBarEnabled = false
        w.isHorizontalScrollBarEnabled = false
        w.setBackgroundColor(bgC)
        w.settings.javaScriptEnabled = true
        w.settings.domStorageEnabled = true
        w.settings.useWideViewPort = true
        w.settings.loadWithOverviewMode = true
        w.settings.setSupportZoom(true)
        w.settings.builtInZoomControls = true
        w.settings.displayZoomControls = false
        w.settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        w.webViewClient = object : WebViewClient() {
            // One heavy page must not take every other tab down: close only the tab whose renderer died.
            override fun onRenderProcessGone(view: WebView?, detail: RenderProcessGoneDetail?): Boolean {
                val dead = tabs.firstOrNull { it.web === view }
                if (dead == null) { rendererGone(); return true }
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "\u201C" + dead.label + "\u201D ran out of memory, so that tab was closed", Toast.LENGTH_LONG).show()
                    closeTab(dead)
                }
                return true
            }

            // Tabs stay on the home network. Anything else opens in the normal browser, away from the download bridge.
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.scheme == "http" || u.scheme == "https") {
                    val h = (u.host ?: "").lowercase()
                    val local = isPrivate(h) || h == "localhost" || h.endsWith(".local") || h.endsWith(".lan") || !h.contains(".")
                    if (!local) { openExternal(u.toString()); return true }
                }
                return false
            }

            override fun onReceivedSslError(view: WebView?, handler: SslErrorHandler?, error: SslError?) {
                if (isLocalUrl(error?.url)) handler?.proceed() else handler?.cancel()
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                val t = tabs.firstOrNull { it.web === view } ?: return
                if (t.clearNext) { t.clearNext = false; view?.clearHistory() }
                if (t === current) updateInfo()
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) {
                if (url != null && url.startsWith("http")) {
                    tabs.firstOrNull { it.web === view }?.failed = false
                    view?.setBackgroundColor(bgC)   // a real page gets its normal solid background back
                }
            }

            override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: WebResourceError?) {
                if (view == null || request == null || !request.isForMainFrame) return
                val t = tabs.firstOrNull { it.web === view }
                val why = friendlyReason(error?.errorCode ?: -1, error?.description?.toString() ?: "Connection failed")
                t?.failed = true
                t?.errUrl = request.url.toString()
                t?.errWhy = why
                t?.clearNext = true
                view.setBackgroundColor(0)   // the stage background behind shows through
                view.loadDataWithBaseURL(null, errorPage(t?.label ?: "this app", request.url.toString(), why), "text/html", "utf-8", null)
            }
        }
        w.webChromeClient = chrome()
        // Downloads (normal links, blob: and data: files) are saved to the Downloads folder.
        w.addJavascriptInterface(DownloadBridge(), "PS5DL")
        w.setDownloadListener { dlUrl, ua, cd, mime, _ -> handleDownload(w, dlUrl, ua, cd, mime) }
        w.visibility = View.GONE
        tabContent.addView(w, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)

        val chip = LinearLayout(this)
        chip.orientation = LinearLayout.HORIZONTAL
        chip.gravity = Gravity.CENTER_VERTICAL

        val badgeBox = FrameLayout(this)
        val badge = IconView(this, kindFor(color), 16f)
        badge.tint = color
        badgeBox.addView(badge, FrameLayout.LayoutParams(dp(28), dp(28), Gravity.CENTER))
        val badgeLp = LinearLayout.LayoutParams(dp(28), dp(28))
        badgeLp.marginStart = dp(5)
        chip.addView(badgeBox, badgeLp)

        val name = TextView(this)
        name.text = label
        name.textSize = 14f
        name.typeface = Typeface.DEFAULT_BOLD
        name.maxLines = 1
        name.ellipsize = TextUtils.TruncateAt.END
        name.maxWidth = dp(150)
        name.minHeight = dp(40)
        name.gravity = Gravity.CENTER_VERTICAL
        name.setPadding(dp(8), dp(6), dp(2), dp(6))
        chip.addView(name, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))

        val cross = TextView(this)
        cross.text = "\u00D7"
        cross.textSize = 20f
        cross.typeface = Typeface.DEFAULT_BOLD
        cross.gravity = Gravity.CENTER
        cross.minWidth = dp(40)
        cross.minHeight = dp(40)
        cross.contentDescription = "Close tab"
        chip.addView(cross, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))

        val lp = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        lp.marginEnd = dp(8)
        tabRow.addView(chip, lp)
        tipOnHold(chip) { label }
        tipOnHold(cross) { "Close tab" }
        chip.contentDescription = label

        val tab = Tab(url, label, w, chip, name, cross, color, badgeBox, badge)
        chip.setOnClickListener { select(tab) }
        cross.setOnClickListener { closeTab(tab) }
        feedback(chip)
        feedback(cross)
        tabs.add(tab)
        styleTab(tab, false)
        return tab
    }

    private fun select(tab: Tab) {
        tabs.forEach { if (it === tab) it.web.onResume() else it.web.onPause() }
        current = tab
        for (t in tabs) {
            val on = t === tab
            t.web.visibility = if (on) View.VISIBLE else View.GONE
            styleTab(t, on)
        }
        styleAccent(tab)
        // Show this tab's last known speed straight away (or keep what is there) so the chip doesn't blink to "..." on every switch.
        if (tab.ms != -2) latencyMs = tab.ms
        showLatency()
        pingTab()
        if (!tab.loaded) { tab.loaded = true; tab.web.loadUrl(tab.url) }
        progress.progressTintList = ColorStateList.valueOf(tab.color)
        showProgress(tab.loading)
        tab.web.requestFocus()
        updateInfo()
        tab.chip.post {
            if (sideMode()) railScroll.smoothScrollTo(0, maxOf(0, tab.chip.top - dp(24)))
            else tabScroll.smoothScrollTo(maxOf(0, tab.chip.left - dp(24)), 0)
        }
    }

    // The open tabs are remembered, so they are still there (not loaded until opened) after the app restarts.
    private fun saveTabs() {
        val arr = JSONArray()
        tabs.forEach { arr.put(org.json.JSONObject().put("url", it.url).put("label", it.label)) }
        getSharedPreferences("tabs", MODE_PRIVATE).edit().putString("list", arr.toString()).apply()
    }

    private fun restoreTabs() {
        val saved = try { JSONArray(getSharedPreferences("tabs", MODE_PRIVATE).getString("list", "[]")) } catch (e: Exception) { return }
        for (i in 0 until saved.length()) {
            val o = saved.optJSONObject(i) ?: continue
            val url = o.optString("url")
            val uri = Uri.parse(url)
            if ((uri.scheme != "http" && uri.scheme != "https") || !isPrivate(uri.host ?: "")) continue
            if (tabs.size < maxTabs) addTab(url, o.optString("label").ifBlank { url }.take(40))
        }
        if (tabs.isNotEmpty()) { current = tabs[0]; updateTabsPill() }
    }

    private fun closeTab(tab: Tab) {
        val idx = tabs.indexOf(tab)
        tabs.remove(tab)
        tabRow.removeView(tab.chip)
        tabContent.removeView(tab.web)
        tab.web.stopLoading()
        tab.web.destroy()
        saveTabs()
        if (tabs.isEmpty()) {
            current = null
            hideOverlay()
        } else {
            select(tabs[minOf(maxOf(idx, 0), tabs.size - 1)])
        }
    }

    private fun reloadCurrent() {
        val t = current ?: return
        if (!t.loaded || t.failed) { t.loaded = true; t.failed = false; t.web.loadUrl(t.url) } else t.web.reload()
    }

    private fun closeAll() {
        tabContent.removeAllViews()
        tabRow.removeAllViews()
        tabs.forEach { it.web.stopLoading(); it.web.destroy() }
        tabs.clear()
        current = null
        saveTabs()
        hideOverlay()
    }

    private fun showTabs(json: String) {
        val arr = try { JSONArray(json) } catch (e: Exception) { return }
        var first: Tab? = null
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val url = o.optString("url")
            val uri = Uri.parse(url)
            // Same rule as the scanner: only http(s) pages on private home-network addresses.
            if ((uri.scheme != "http" && uri.scheme != "https") || !isPrivate(uri.host ?: "")) continue
            val existing = tabs.firstOrNull { it.url.trimEnd('/') == url.trimEnd('/') }
            val tab = existing ?: if (tabs.size < maxTabs) addTab(url, o.optString("label").ifBlank { url }.take(40)) else null
            if (tab != null && first == null) first = tab
        }
        val f = first ?: return
        saveTabs()
        val wasHidden = overlay.visibility != View.VISIBLE
        overlay.visibility = View.VISIBLE
        web.onPause()
        updateTabsPill()
        if (wasHidden) {
            overlay.alpha = 0f
            overlay.animate().alpha(1f).setDuration(200).start()
        }
        select(f)
    }

    // ---------- downloads: every one asks where to save, with an editable file name ----------

    private class PendingSave(val name: String, val mime: String, val onCancel: () -> Unit, val action: (Uri) -> Unit)

    private val saveQueue = ArrayDeque<PendingSave>()
    private var pickerOpen = false
    private val saveReq = 4243
    // Blob downloads are read out of the page straight away (the page may revoke them), kept in a cache file, then saved where you choose.
    private class BlobInfo(val name: String, val mime: String?, val file: File, var out: OutputStream?) {
        var written = 0L
    }
    private val blobDownloads = java.util.concurrent.ConcurrentHashMap<String, BlobInfo>()

    private fun toast(msg: String) {
        runOnUiThread { Toast.makeText(this, msg, Toast.LENGTH_LONG).show() }
    }

    // Shows the system "save as" screen (folder picker + editable name). action runs once a place is chosen.
    private fun askSave(name: String, mime: String?, onCancel: () -> Unit = { toast("Download cancelled") }, action: (Uri) -> Unit) {
        val m = if (mime.isNullOrBlank()) "application/octet-stream" else mime
        runOnUiThread {
            saveQueue.addLast(PendingSave(name, m, onCancel, action))
            if (!pickerOpen) nextSavePicker()
        }
    }

    private fun nextSavePicker() {
        val p = saveQueue.firstOrNull() ?: return
        pickerOpen = true
        try {
            val i = Intent(Intent.ACTION_CREATE_DOCUMENT)
            i.addCategory(Intent.CATEGORY_OPENABLE)
            i.type = p.mime
            i.putExtra(Intent.EXTRA_TITLE, p.name)
            startActivityForResult(i, saveReq)
        } catch (e: Exception) {
            pickerOpen = false
            saveQueue.removeFirstOrNull()
            toast("Couldn't open the save screen")
            p.onCancel()
            nextSavePicker()
        }
    }

    private fun writeTo(uri: Uri, write: (OutputStream) -> Unit): Boolean {
        return try {
            contentResolver.openOutputStream(uri, "wt")?.use { write(it); true } ?: false
        } catch (e: Exception) {
            false
        }
    }

    private fun discard(uri: Uri) {
        try { android.provider.DocumentsContract.deleteDocument(contentResolver, uri) } catch (e: Exception) { }
    }

    private fun displayName(uri: Uri, fallback: String): String {
        try {
            contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) return c.getString(0) ?: fallback
            }
        } catch (e: Exception) { }
        return fallback
    }

    private fun decodeDataUrl(dataUrl: String): ByteArray? {
        val comma = dataUrl.indexOf(',')
        if (!dataUrl.startsWith("data:") || comma < 0) return null
        val meta = dataUrl.substring(5, comma)
        val payload = dataUrl.substring(comma + 1)
        return try {
            if (meta.contains(";base64")) Base64.decode(payload, Base64.DEFAULT) else Uri.decode(payload).toByteArray()
        } catch (e: Exception) {
            null
        }
    }

    private fun saveBytes(uri: Uri, bytes: ByteArray, fallback: String) {
        val ok = writeTo(uri) { it.write(bytes) }
        if (ok) toast("Saved " + displayName(uri, fallback)) else { discard(uri); toast("Couldn't save the file") }
    }

    private fun downloadHttpTo(url: String, ua: String?, referer: String?, uri: Uri, name: String) {
        toast("Downloading " + displayName(uri, name) + "\u2026")
        try {
            val conn = URL(url).openConnection() as HttpURLConnection
            conn.connectTimeout = 15000
            conn.readTimeout = 60000
            if (!ua.isNullOrBlank()) conn.setRequestProperty("User-Agent", ua)
            if (!referer.isNullOrBlank()) conn.setRequestProperty("Referer", referer)
            conn.setRequestProperty("Accept", "*/*")
            CookieManager.getInstance().getCookie(url)?.let { conn.setRequestProperty("Cookie", it) }
            conn.connect()
            if (conn.responseCode !in 200..299) {
                discard(uri)
                toast("Download failed (${conn.responseCode})")
                return
            }
            val ok = writeTo(uri) { out -> conn.inputStream.use { it.copyTo(out) } }
            if (ok) toast("Saved " + displayName(uri, name)) else { discard(uri); toast("Couldn't save the file") }
        } catch (e: Exception) {
            discard(uri)
            toast("Download failed: " + (e.message ?: e.javaClass.simpleName))
        }
    }

    private fun abortBlob(token: String, why: String?) {
        blobDownloads.remove(token)?.let {
            try { it.out?.close() } catch (e: Exception) { }
            it.file.delete()
        }
        toast("Download failed" + (if (why.isNullOrBlank()) "" else ": $why"))
    }

    private fun cleanupBlob(token: String) {
        blobDownloads.remove(token)?.let {
            try { it.out?.close() } catch (e: Exception) { }
            it.file.delete()
        }
    }

    private fun handleDownload(source: WebView, url: String, ua: String?, cd: String?, mime: String?) {
        val name = URLUtil.guessFileName(url, cd, mime)
        when {
            url.startsWith("blob:") && !isLocalUrl(source.url) -> toast("Download blocked: the page is not on your network")
            url.startsWith("blob:") -> {
                // Read the file out of the page right now (pages often revoke the blob a moment later),
                // in chunks so big files don't fill memory. The save screen comes once it has all arrived.
                val token = java.util.UUID.randomUUID().toString()
                blobDownloads[token] = BlobInfo(name, mime, File(cacheDir, "dl-$token"), null)
                toast("Preparing $name\u2026")
                val t = JSONObject.quote(token)
                val js = "(async function(){try{var r=await fetch(" + JSONObject.quote(url) +
                    ");var rd=r.body.getReader();for(;;){var s=await rd.read();if(s.done)break;var b=s.value,bin='';" +
                    "for(var i=0;i<b.length;i+=32768){bin+=String.fromCharCode.apply(null,b.subarray(i,i+32768))}" +
                    "PS5DL.chunk(" + t + ",btoa(bin))}PS5DL.done(" + t + ")}catch(e){PS5DL.fail(" + t + ")}})()"
                source.evaluateJavascript(js, null)
            }
            url.startsWith("data:") -> {
                val bytes = decodeDataUrl(url)
                val dataMime = url.substringBefore(',').removePrefix("data:").substringBefore(';')
                if (bytes == null) toast("Download failed") else askSave(name, dataMime) { uri -> saveBytes(uri, bytes, name) }
            }
            url.startsWith("http://") || url.startsWith("https://") -> askSave(name, mime) { uri -> downloadHttpTo(url, ua, source.url, uri, name) }
            else -> toast("This kind of download isn't supported")
        }
    }

    private fun saveDone(result: String) {
        runOnUiThread { web.evaluateJavascript("window.__saveDone&&window.__saveDone(" + JSONObject.quote(result) + ")", null) }
    }

    // Android's web renderer can be killed when memory runs low. Without this the whole app closes and restarts.
    private fun rendererGone() {
        runOnUiThread {
            if (recovering) return@runOnUiThread
            recovering = true
            Toast.makeText(this, "A page ran out of memory, so the app was refreshed", Toast.LENGTH_LONG).show()
            recreate()
        }
    }

    // ---------- finding the console ----------
    // The PS5 answers a discovery message on UDP port 9302 (the PS4 uses 987, which is why that alone found nothing).

    private val discoveryMsg = "SRCH * HTTP/1.1\ndevice-discovery-protocol-version:00030010\n".toByteArray(Charsets.UTF_8)

    // The Wi-Fi network, even when mobile data is also on. Sockets are bound to it so the search goes over Wi-Fi.
    private fun wifiNetwork(): Network? {
        return try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            @Suppress("DEPRECATION")
            val all = cm.allNetworks
            all.firstOrNull { n -> cm.getNetworkCapabilities(n)?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true }
        } catch (e: Exception) {
            null
        }
    }

    private fun discoverySocket(net: Network?): DatagramSocket {
        val s = DatagramSocket()
        s.broadcast = true
        if (net != null) {
            try { net.bindSocket(s) } catch (e: Exception) { }
        }
        return s
    }

    private fun parseDiscovery(data: String, ip: String): JSONObject? {
        val lines = data.split("\n").map { it.trim() }
        val first = lines.firstOrNull() ?: return null
        if (!first.startsWith("HTTP/1.1")) return null
        val code = first.split(Regex("\\s+")).getOrNull(1) ?: return null   // "HTTP/1.1 200 Ok" -> "200"
        val standby = code == "620"
        if (code != "200" && !standby) return null
        val fields = HashMap<String, String>()
        for (l in lines.drop(1)) {
            val i = l.indexOf(':')
            if (i > 0) fields[l.substring(0, i).trim().lowercase()] = l.substring(i + 1).trim()
        }
        val o = JSONObject()
        o.put("ip", ip)
        o.put("name", fields["host-name"] ?: "")
        o.put("type", fields["host-type"] ?: "")
        // The console's own hardware ID: it stays the same when the router gives the console a new address.
        o.put("hid", (fields["host-id"] ?: "").filter { it.isLetterOrDigit() || it == ':' || it == '-' }.take(40))
        o.put("standby", standby)
        return o
    }

    private fun longToIp(a: Long): String = "${(a shr 24) and 255}.${(a shr 16) and 255}.${(a shr 8) and 255}.${a and 255}"

    // Sends a direct probe to every address on the Wi-Fi network (so it works even if the router blocks broadcasts)
    // plus the broadcast addresses, then collects the answers.
    private fun runDiscovery(): String {
        val result = JSONObject()
        try {
            val net = wifiNetwork()
            var local: String? = null
            var prefix = 24
            if (net != null) {
                val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
                cm.getLinkProperties(net)?.linkAddresses?.forEach { la ->
                    val a = la.address
                    if (a is Inet4Address && local == null) {
                        local = a.hostAddress
                        prefix = la.prefixLength
                    }
                }
            }
            val me = local
            if (me == null || !isPrivate(me)) {
                result.put("ok", false)
                result.put("error", "Connect to your home Wi-Fi first, then try again.")
                return result.toString()
            }
            val p = me.split(".").map { it.toLong() }
            val base = (p[0] shl 24) or (p[1] shl 16) or (p[2] shl 8) or p[3]
            val pre = if (prefix in 22..30) prefix else 24
            val mask = (0xFFFFFFFFL shl (32 - pre)) and 0xFFFFFFFFL
            val network = base and mask
            val bcast = network or (mask.inv() and 0xFFFFFFFFL)
            val targets = ArrayList<String>()
            var a = network + 1
            while (a < bcast) {
                if (a != base) targets.add(longToIp(a))
                a++
            }
            targets.add(longToIp(bcast))
            targets.add("255.255.255.255")

            val found = JSONArray()
            discoverySocket(net).use { s ->
                for (t in targets) {
                    try {
                        s.send(DatagramPacket(discoveryMsg, discoveryMsg.size, InetAddress.getByName(t), 9302))
                    } catch (e: Exception) { }
                }
                val seen = HashSet<String>()
                val buf = ByteArray(2048)
                val end = System.currentTimeMillis() + 3500
                while (true) {
                    val left = end - System.currentTimeMillis()
                    if (left <= 0) break
                    s.soTimeout = left.toInt().coerceAtLeast(50)
                    val pkt = DatagramPacket(buf, buf.size)
                    try { s.receive(pkt) } catch (e: Exception) { break }
                    val ip = pkt.address.hostAddress ?: continue
                    if (!isPrivate(ip) || !seen.add(ip)) continue
                    val o = parseDiscovery(String(pkt.data, 0, pkt.length, Charsets.UTF_8), ip) ?: continue
                    found.put(o)
                }
            }
            result.put("ok", true)
            result.put("found", found)
        } catch (e: Exception) {
            result.put("ok", false)
            result.put("error", "The search didn't work: " + (e.message ?: e.javaClass.simpleName))
        }
        return result.toString()
    }

    // Is this console answering right now? "online", "standby" (rest mode) or "offline".
    // An answering console gives its hardware ID too, as "online:ID" or "standby:ID".
    private fun pingOne(ip: String): String {
        if (!isPrivate(ip)) return "offline"
        return try {
            // a Tailscale-style address is reached through the VPN, so that socket is not tied to Wi-Fi
            discoverySocket(if (ip.startsWith("100.")) null else wifiNetwork()).use { s ->
                val addr = InetAddress.getByName(ip)
                val buf = ByteArray(2048)
                for (attempt in 0 until 2) {
                    s.send(DatagramPacket(discoveryMsg, discoveryMsg.size, addr, 9302))
                    s.soTimeout = 700
                    try {
                        val pkt = DatagramPacket(buf, buf.size)
                        s.receive(pkt)
                        val o = parseDiscovery(String(pkt.data, 0, pkt.length, Charsets.UTF_8), ip)
                        if (o != null) {
                            val st = if (o.optBoolean("standby")) "standby" else "online"
                            val hid = o.optString("hid")
                            return if (hid.isEmpty()) st else "$st:$hid"
                        }
                    } catch (e: Exception) { }
                }
                "offline"
            }
        } catch (e: Exception) {
            "offline"
        }
    }

    // ---------- helpers ----------

    private fun openExternal(url: String) {
        val uri = Uri.parse(url)
        if (uri.scheme != "http" && uri.scheme != "https") return
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) {
            // no browser available
        }
    }

    private fun isPrivate(ip: String): Boolean {
        val p = ip.split(".").mapNotNull { it.toIntOrNull() }
        if (p.size != 4 || p.any { it !in 0..255 }) return false
        return p[0] == 10 || (p[0] == 172 && p[1] in 16..31) || (p[0] == 192 && p[1] == 168) ||
            (p[0] == 100 && p[1] in 64..127) || (p[0] == 169 && p[1] == 254)   // Tailscale-style VPN and link-local
    }

    private fun reply(id: String, state: String, ms: Int) {
        val safe = id.replace(Regex("[^A-Za-z0-9:._-]"), "")
        runOnUiThread { web.evaluateJavascript("window.__probeDone('$safe','$state',$ms)", null) }
    }

    // Answer for sweep(): the open ports as JSON [[port, ms], ...] through window.__sweepDone(id, json).
    private fun replySweep(id: String, json: String) {
        runOnUiThread {
            web.evaluateJavascript("window.__sweepDone&&window.__sweepDone(" + JSONObject.quote(id) + "," + JSONObject.quote(json) + ")", null)
        }
    }

    // Starts a connection to every port in the list at once with non-blocking sockets and waits up to timeoutMs
    // for the answers. A console that ignores some closed ports (many routers and consoles limit how fast they
    // refuse connections) then costs one wait for the whole batch instead of one per port.
    private fun sweepPorts(ip: String, ports: List<Int>, timeoutMs: Int): String {
        val hits = JSONArray()
        val selector = Selector.open()
        var pending = 0
        try {
            val addr = InetAddress.getByName(ip)
            for (port in ports) {
                var ch: SocketChannel? = null
                try {
                    ch = SocketChannel.open()
                    ch.configureBlocking(false)
                    val t0 = System.currentTimeMillis()
                    if (ch.connect(InetSocketAddress(addr, port))) {
                        hits.put(JSONArray().put(port).put(System.currentTimeMillis() - t0))
                        ch.close()
                    } else {
                        ch.register(selector, SelectionKey.OP_CONNECT, longArrayOf(port.toLong(), t0))
                        pending++
                    }
                } catch (e: Exception) {
                    try { ch?.close() } catch (e2: Exception) { }
                }
            }
            val deadline = System.currentTimeMillis() + timeoutMs
            while (pending > 0) {
                val left = deadline - System.currentTimeMillis()
                if (left <= 0) break
                selector.select(minOf(left, 100L))
                val it = selector.selectedKeys().iterator()
                while (it.hasNext()) {
                    val key = it.next()
                    it.remove()
                    val info = key.attachment() as LongArray
                    val c = key.channel() as SocketChannel
                    try {
                        if (c.finishConnect()) hits.put(JSONArray().put(info[0].toInt()).put(System.currentTimeMillis() - info[1]))
                    } catch (e: Exception) {
                        // refused
                    }
                    key.cancel()
                    try { c.close() } catch (e: Exception) { }
                    pending--
                }
            }
        } catch (e: Exception) {
            // return what was found so far
        } finally {
            for (key in selector.keys().toList()) {
                try { key.channel().close() } catch (e: Exception) { }
            }
            try { selector.close() } catch (e: Exception) { }
        }
        return hits.toString()
    }

    // Tidies a page title for use as an app name: one line, common HTML entities decoded, at most 40 characters.
    private fun cleanTitle(raw: String): String =
        raw.replace(Regex("\\s+"), " ")
            .replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
            .replace("&quot;", "\"").replace("&#39;", "'")
            .trim().take(40)

    // Answer for peek(): { web, title, https } as JSON through window.__peekDone(id, json).
    private fun replyPeek(id: String, isWeb: Boolean, title: String, https: Boolean) {
        val json = JSONObject().put("web", isWeb).put("title", title).put("https", https).toString()
        runOnUiThread {
            web.evaluateJavascript("window.__peekDone&&window.__peekDone(" + JSONObject.quote(id) + "," + JSONObject.quote(json) + ")", null)
        }
    }

    // What a port said to the home-page request: is it a web page, its title, does it speak/redirect to https, status code.
    private class PeekAnswer(val web: Boolean, val title: String, val https: Boolean, val code: Int)

    private fun parsePeek(text: String): PeekAnswer {
        if (!text.startsWith("HTTP/")) return PeekAnswer(false, "", false, 0)
        val head = text.substringBefore("\r\n\r\n")
        val https = Regex("(?im)^location:\\s*https://").containsMatchIn(head)
        val m = Regex("(?is)<title[^>]*>(.*?)</title>").find(text)
        val code = text.take(32).split(" ").getOrNull(1)?.toIntOrNull() ?: 0
        return PeekAnswer(true, if (m != null) cleanTitle(m.groupValues[1]) else "", https, code)
    }

    // Sends the home-page request over an open socket (plain or TLS) and returns the start of the reply.
    private fun fetchPage(s: Socket, ip: String, port: Int, readMs: Int): String {
        s.soTimeout = readMs
        val out = s.getOutputStream()
        out.write(("GET / HTTP/1.0\r\nHost: " + ip + ":" + port + "\r\nUser-Agent: PS5-Web-UI-Finder\r\nConnection: close\r\n\r\n").toByteArray())
        out.flush()
        val buf = ByteArray(16384)
        var n = 0
        try {
            val input = s.getInputStream()
            while (n < buf.size) {
                val r = input.read(buf, n, buf.size - n)
                if (r <= 0) break
                n += r
                if (String(buf, 0, n, Charsets.UTF_8).contains("</title>", ignoreCase = true)) break
            }
        } catch (e: IOException) {
            // a timeout, or a TLS peer that closes without saying goodbye: use whatever arrived
        }
        return String(buf, 0, n, Charsets.UTF_8)
    }

    // Console apps use self-signed certificates, so the peek accepts any certificate. This factory is used ONLY by
    // peekOverTls(), which only ever runs for home-network addresses and sends nothing but a plain GET for the home page.
    private val peekTlsFactory: SSLSocketFactory by lazy {
        val trustAny = arrayOf<TrustManager>(object : X509TrustManager {
            @SuppressLint("TrustAllX509TrustManager")
            override fun checkClientTrusted(chain: Array<X509Certificate>?, authType: String?) {}
            @SuppressLint("TrustAllX509TrustManager")
            override fun checkServerTrusted(chain: Array<X509Certificate>?, authType: String?) {}
            override fun getAcceptedIssuers(): Array<X509Certificate> = arrayOf()
        })
        val ctx = SSLContext.getInstance("TLS")
        ctx.init(null, trustAny, SecureRandom())
        ctx.socketFactory
    }

    // Asks the port for its home page over TLS. null if it doesn't speak TLS or isn't a web page.
    private fun peekOverTls(ip: String, port: Int, timeoutMs: Int): PeekAnswer? {
        return try {
            Socket().use { raw ->
                raw.connect(InetSocketAddress(ip, port), timeoutMs)
                (peekTlsFactory.createSocket(raw, ip, port, true) as SSLSocket).use { ssl ->
                    ssl.soTimeout = minOf(timeoutMs, 1500) + 1000 // the handshake
                    ssl.startHandshake()
                    val a = parsePeek(fetchPage(ssl, ip, port, minOf(timeoutMs, 1500)))
                    if (a.web) PeekAnswer(true, a.title, true, a.code) else null
                }
            }
        } catch (e: Exception) {
            null
        }
    }

    // Used by pages inside tabs to hand over blob downloads.
    inner class DownloadBridge {
        @JavascriptInterface
        fun chunk(token: String, b64: String) {
            val info = blobDownloads[token] ?: return
            try {
                val out = info.out ?: FileOutputStream(info.file).also { info.out = it }
                val bytes = Base64.decode(b64, Base64.DEFAULT)
                info.written += bytes.size
                if (info.written > 4L * 1024 * 1024 * 1024) { abortBlob(token, "file too large"); return }
                out.write(bytes)
            } catch (e: Exception) {
                abortBlob(token, e.message)
            }
        }

        @JavascriptInterface
        fun done(token: String) {
            val info = blobDownloads[token] ?: return
            try {
                info.out?.close()
                info.out = null
                if (!info.file.exists()) info.file.createNewFile()
            } catch (e: Exception) {
                abortBlob(token, e.message)
                return
            }
            askSave(info.name, info.mime, { cleanupBlob(token) }) { uri ->
                val ok = writeTo(uri) { out -> info.file.inputStream().use { it.copyTo(out) } }
                cleanupBlob(token)
                if (ok) toast("Saved " + displayName(uri, info.name)) else { discard(uri); toast("Couldn't save the file") }
            }
        }

        @JavascriptInterface
        fun fail(token: String) {
            abortBlob(token, null)
        }
    }

    inner class Bridge {
        @JavascriptInterface
        fun setDevMode(on: Boolean) {
            val was = DevTools.on(this@MainActivity)
            DevTools.setOn(this@MainActivity, on)
            if (was && !on) {
                DevTools.setTouches(this@MainActivity, false)
                DevTools.setGesture(this@MainActivity, false)
                setSlowAnimations(false)
                DevTools.clearLog(this@MainActivity)
                runOnUiThread { DevTools.gestureOff() }
            }
        }

        @JavascriptInterface
        fun showTouches(): Boolean = DevTools.touches(this@MainActivity)

        @JavascriptInterface
        fun setShowTouches(on: Boolean) { DevTools.setTouches(this@MainActivity, on) }

        @JavascriptInterface
        fun gestureLog(): Boolean = DevTools.gestureOn(this@MainActivity)

        @JavascriptInterface
        fun setGestureLog(on: Boolean) {
            DevTools.setGesture(this@MainActivity, on)
            if (!on) runOnUiThread { DevTools.gestureOff() }
        }

        @JavascriptInterface
        fun slowAnimations(): Boolean = DevTools.slow(this@MainActivity)

        @JavascriptInterface
        fun setSlowAnimations(on: Boolean) {
            DevTools.setSlow(this@MainActivity, on)
            runOnUiThread { DevTools.applySlow(this@MainActivity, on); web.evaluateJavascript(DevTools.slowJs(on), null) }
        }

        @JavascriptInterface
        fun devLog(): String = DevTools.log(this@MainActivity)

        @JavascriptInterface
        fun clearDevLog() { DevTools.clearLog(this@MainActivity) }

        @JavascriptInterface
        fun deviceDetails(): String = DevTools.device(this@MainActivity)

        @JavascriptInterface
        fun devShare(title: String, text: String) {
            runOnUiThread {
                val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text)
                try { startActivity(Intent.createChooser(send, title)) } catch (e: Exception) { toast("Nothing to share with") }
            }
        }

        @JavascriptInterface
        fun probe(id: String, ip: String, port: Int, timeoutMs: Int) {
            // Only scan private home-network addresses.
            if (!isPrivate(ip) || port !in 1..65535) {
                reply(id, "closed", 0)
                return
            }
            pool.execute {
                val t0 = System.currentTimeMillis()
                val state = try {
                    Socket().use { it.connect(InetSocketAddress(ip, port), timeoutMs) }
                    "open"
                } catch (e: SocketTimeoutException) {
                    "timeout"
                } catch (e: Exception) {
                    "closed"
                }
                reply(id, state, (System.currentTimeMillis() - t0).toInt())
            }
        }

        // Checks up to 600 ports at once (portsJson is [8000, 8001, ...]); the open ones come back through
        // window.__sweepDone(id, json). Only private home-network addresses.
        // The page tells the app when its intro animation starts and ends.
        @JavascriptInterface
        fun introActive(on: Boolean) {
            runOnUiThread {
                introPlaying = on
                updateTabsPill()
            }
        }

        @JavascriptInterface
        fun sweep(id: String, ip: String, portsJson: String, timeoutMs: Int) {
            if (!isPrivate(ip)) {
                replySweep(id, "[]")
                return
            }
            val list = ArrayList<Int>()
            try {
                val a = JSONArray(portsJson)
                for (i in 0 until minOf(a.length(), 600)) {
                    val p = a.getInt(i)
                    if (p in 1..65535) list.add(p)
                }
            } catch (e: Exception) {
                // an unreadable list is treated as empty
            }
            sweepPool.execute { replySweep(id, sweepPorts(ip, list, timeoutMs.coerceIn(100, 5000))) }
        }

        // Asks an open port for its home page, to tell web pages from other services (FTP and the like) and to read
        // the page title. Plain HTTP first; a port that doesn't answer like plain HTTP (or says "use https") gets a
        // second try over TLS, so https-only apps are found too. Only private home-network addresses; the answer
        // arrives through window.__peekDone.
        @JavascriptInterface
        fun peek(id: String, ip: String, port: Int, timeoutMs: Int) {
            if (!isPrivate(ip) || port !in 1..65535) {
                replyPeek(id, false, "", false)
                return
            }
            pool.execute {
                var answer = PeekAnswer(false, "", false, 0)
                var reached = false
                try {
                    Socket().use { s ->
                        s.connect(InetSocketAddress(ip, port), timeoutMs)
                        reached = true
                        answer = parsePeek(fetchPage(s, ip, port, minOf(timeoutMs, 1500)))
                    }
                } catch (e: Exception) {
                    // not reachable or not talking HTTP
                }
                // A real plain-HTTP answer is final, except 400 ("you sent plain HTTP to an https port").
                if (reached && (!answer.web || answer.code == 400)) {
                    val tls = peekOverTls(ip, port, timeoutMs)
                    if (tls != null) answer = tls
                }
                replyPeek(id, answer.web, answer.title, answer.https)
            }
        }

        @JavascriptInterface
        fun openUrl(url: String) {
            runOnUiThread { openExternal(url) }
        }

        // Local network access: has Android allowed it (always true before Android 17), ask for it, or open this app's settings.
        @JavascriptInterface
        fun localNetworkOk(): Boolean = localNetOk()

        @JavascriptInterface
        fun requestLocalNetwork() {
            runOnUiThread { if (!localNetOk()) requestPermissions(arrayOf(localNetPerm), localNetReq) }
        }

        @JavascriptInterface
        fun openAppSettings() {
            runOnUiThread {
                try {
                    startActivity(Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (e: Exception) { }
            }
        }

        // The pinned apps for the launcher's press-and-hold menu: [{"port":8080,"label":"PS5 Save"}, ...].
        @JavascriptInterface
        fun setShortcuts(json: String) {
            pool.execute { updateShortcuts(json) }
        }

        // The port of a tapped launcher shortcut that started the app (0 if none); it is handed over once.
        @JavascriptInterface
        fun pendingOpen(): Int {
            val p = pendingOpenPort
            pendingOpenPort = 0
            return p
        }

        // Finds consoles on the Wi-Fi network; the answer comes back through window.__discoverDone.
        @JavascriptInterface
        fun discover() {
            lanPool.execute {
                val json = runDiscovery()
                runOnUiThread { web.evaluateJavascript("window.__discoverDone&&window.__discoverDone(" + JSONObject.quote(json) + ")", null) }
            }
        }

        // Checks one console; the answer ("online", "standby" or "offline", with ":ID" after the first two) comes back through window.__pingDone(id, state).
        @JavascriptInterface
        fun pingConsole(id: String, ip: String) {
            lanPool.execute {
                val state = pingOne(ip)
                runOnUiThread {
                    web.evaluateJavascript("window.__pingDone&&window.__pingDone(" + JSONObject.quote(id) + "," + JSONObject.quote(state) + ")", null)
                }
            }
        }

        // Exports the app list: asks where to save (editable name), then reports back through window.__saveDone.
        @JavascriptInterface
        fun saveFile(name: String, text: String) {
            askSave(name, "application/json", { saveDone("cancelled") }) { uri ->
                val ok = writeTo(uri) { it.write(text.toByteArray(Charsets.UTF_8)) }
                if (!ok) discard(uri)
                val shown = if (ok) displayName(uri, name) else ""
                saveDone(shown)   // the page shows the (themed) message, so no system toast here
            }
        }

        // json: ["http://192.168.1.50:8080/", ...] - all opened straight away, while this app is still in front.
        @JavascriptInterface
        fun openUrls(json: String) {
            runOnUiThread {
                val arr = try { JSONArray(json) } catch (e: Exception) { return@runOnUiThread }
                for (i in 0 until minOf(arr.length(), 40)) openExternal(arr.optString(i))
            }
        }

        // ---- updates (see "app updates" above) ----
        @JavascriptInterface
        fun updateStart(url: String, sumsUrl: String) {
            if (!updateHostOk(url) || (sumsUrl.isNotEmpty() && !updateHostOk(sumsUrl))) {
                updError = "The download address isn\u2019t allowed."
                updPhase = "error"
                return
            }
            val name = (Uri.parse(url).lastPathSegment ?: "").filter { it.isLetterOrDigit() || it == '.' || it == '-' || it == '_' }
            if (name.isEmpty()) {
                updError = "The download address has no file name."
                updPhase = "error"
                return
            }
            // Android 13 and later: ask now for the right to post "tap to open it again", so it is allowed when the update finishes
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                runOnUiThread { requestPermissions(arrayOf("android.permission.POST_NOTIFICATIONS"), 4345) }
            }
            synchronized(this@MainActivity) {
                if (updPhase == "downloading" || updPhase == "installing") return
                updPhase = "downloading"
                updError = ""
                updReceived = 0L
                updTotal = 0L
                updCancel = false
                updFile = null
            }
            updPool.execute { updateRun(url, sumsUrl, name) }
        }

        @JavascriptInterface
        fun updateStatus(): String {
            return JSONObject().put("phase", updPhase).put("received", updReceived).put("total", updTotal).put("error", updError).toString()
        }

        @JavascriptInterface
        fun updateCancel() {
            updCancel = true
        }

        // "started", "permission" (Android first needs "install unknown apps" switched on for this app) or "none".
        @JavascriptInterface
        fun updateInstall(): String {
            val file = updFile
            if (file == null || !file.exists() || updPhase == "installing" || updPhase == "prompt") return "none"
            if (Build.VERSION.SDK_INT >= 26 && !packageManager.canRequestPackageInstalls()) {
                runOnUiThread {
                    try {
                        startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    } catch (e: Exception) {
                        // no such settings screen
                    }
                }
                return "permission"
            }
            updPool.execute { updateInstallNow(file) }
            return "started"
        }

        // The version the build put in the app (the release tag), for the Settings screen and the update check.
        @JavascriptInterface
        fun appVersion(): String {
            return try {
                packageManager.getPackageInfo(packageName, 0).versionName ?: ""
            } catch (e: Exception) {
                ""
            }
        }

        @JavascriptInterface
        fun setTheme(theme: String) {
            runOnUiThread { applyTheme(theme == "light") }
        }

        @JavascriptInterface
        fun setInfoBar(show: Boolean) {
            runOnUiThread {
                showInfoBar = show
                if (::infoRow.isInitialized) infoRow.visibility = if (show) View.VISIBLE else View.GONE
            }
        }

        // json: [{"url":"http://192.168.1.50:8080/","label":"WebSrv"}, ...]
        @JavascriptInterface
        fun openTabs(json: String) {
            runOnUiThread { showTabs(json) }
        }
    }
}

// No console window in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::net::{Ipv4Addr, SocketAddr};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::path::PathBuf;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::webview::DownloadEvent;
use tauri::{Emitter, Manager}; // Manager gives Webview::app_handle(); Emitter tells the page when a tab finished loading
use tauri_plugin_dialog::DialogExt;
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};
use tokio::net::{TcpSocket, UdpSocket};
use tokio::time::timeout;
use tokio_rustls::rustls::client::danger::{HandshakeSignatureValid, ServerCertVerified, ServerCertVerifier};
use tokio_rustls::rustls::pki_types::{CertificateDer, ServerName, UnixTime};
use tokio_rustls::rustls::{self, DigitallySignedStruct, SignatureScheme};
use tokio_rustls::TlsConnector;

#[derive(Serialize)]
struct ProbeResult {
    state: &'static str, // "open" | "closed" | "timeout"
    ms: u64,
}

/// Only home-network addresses may be scanned or opened.
fn is_private(ip: &str) -> bool {
    match ip.parse::<Ipv4Addr>() {
        Ok(a) => {
            let o = a.octets();
            o[0] == 10
                || (o[0] == 172 && (16..=31).contains(&o[1]))
                || (o[0] == 192 && o[1] == 168)
                || (o[0] == 100 && (64..=127).contains(&o[1])) // Tailscale-style VPN
                || (o[0] == 169 && o[1] == 254) // link-local
        }
        Err(_) => false,
    }
}

/// Windows keeps retrying a connection that the other side refused (up to two more SYNs, half a second
/// apart), so a closed port takes about two seconds to answer instead of a few milliseconds. This asks
/// Windows not to retry (SIO_TCP_INITIAL_RTO, Windows 10 version 1703 and newer). On older versions the
/// request is simply refused and everything works as before, only slower.
#[cfg(windows)]
fn refuse_fast(sock: &TcpSocket) {
    use std::ffi::c_void;
    use std::os::windows::io::AsRawSocket;

    #[repr(C)]
    struct InitialRto {
        rtt: u16,
        max_syn_retransmissions: u8,
    }
    #[link(name = "ws2_32")]
    extern "system" {
        fn WSAIoctl(
            s: usize,
            code: u32,
            input: *mut c_void,
            input_len: u32,
            output: *mut c_void,
            output_len: u32,
            returned: *mut u32,
            overlapped: *mut c_void,
            completion: *mut c_void,
        ) -> i32;
    }
    const SIO_TCP_INITIAL_RTO: u32 = 0x9800_0011;
    let mut params = InitialRto { rtt: 0xFFFF, max_syn_retransmissions: 0 }; // 0xFFFF = keep the default timing
    let mut returned: u32 = 0;
    unsafe {
        WSAIoctl(
            sock.as_raw_socket() as usize,
            SIO_TCP_INITIAL_RTO,
            &mut params as *mut InitialRto as *mut c_void,
            std::mem::size_of::<InitialRto>() as u32,
            std::ptr::null_mut(),
            0,
            &mut returned,
            std::ptr::null_mut(),
            std::ptr::null_mut(),
        );
    }
}

/// Try a TCP connection to ip:port. Used by the page to find running web interfaces.
#[tauri::command]
async fn probe(ip: String, port: u16, timeout_ms: u64) -> ProbeResult {
    let addr = match ip.parse::<Ipv4Addr>() {
        Ok(a) if is_private(&ip) && port != 0 => SocketAddr::from((a, port)),
        _ => return ProbeResult { state: "closed", ms: 0 },
    };
    let started = Instant::now();
    let limit = Duration::from_millis(timeout_ms.clamp(100, 20_000));
    let attempt = async {
        let sock = TcpSocket::new_v4()?;
        #[cfg(windows)]
        refuse_fast(&sock);
        sock.connect(addr).await
    };
    let state = match timeout(limit, attempt).await {
        Ok(Ok(_)) => "open",
        Ok(Err(_)) => "closed",
        Err(_) => "timeout",
    };
    ProbeResult {
        state,
        ms: started.elapsed().as_millis() as u64,
    }
}

/// Checks a batch of ports at once and returns the open ones as (port, milliseconds). Many consoles and routers
/// limit how fast they refuse connections and ignore the rest, so checking one port after another would wait out
/// the timeout for each of them; a whole batch costs a single wait.
#[tauri::command]
async fn sweep(ip: String, ports: Vec<u16>, timeout_ms: u64) -> Vec<(u16, u64)> {
    let host = match ip.parse::<Ipv4Addr>() {
        Ok(a) if is_private(&ip) => a,
        _ => return Vec::new(),
    };
    let limit = Duration::from_millis(timeout_ms.clamp(100, 5_000));
    let mut set = tokio::task::JoinSet::new();
    for port in ports.into_iter().filter(|p| *p != 0).take(1000) {
        set.spawn(async move {
            let started = Instant::now();
            let attempt = async {
                // No refuse_fast here: a console that drops one of many simultaneous SYNs must get the normal retry,
                // otherwise a port that is really open can be missed on Windows while Android finds it.
                let sock = TcpSocket::new_v4().ok()?;
                sock.connect(SocketAddr::from((host, port))).await.ok()
            };
            match timeout(limit, attempt).await {
                Ok(Some(_)) => Some((port, started.elapsed().as_millis() as u64)),
                _ => None,
            }
        });
    }
    let mut open: Vec<(u16, u64)> = Vec::new();
    while let Some(done) = set.join_next().await {
        if let Ok(Some(hit)) = done {
            open.push(hit);
        }
    }
    open.sort();
    open
}

#[derive(Serialize)]
struct PeekResult {
    web: bool,
    title: String,
    https: bool,
    noframe: bool, // the page forbids being shown inside another page (X-Frame-Options / CSP frame-ancestors)
}

/// Turns the start of an HTTP reply into: is it a web page, what is its title, does it send you to https.
fn parse_peek(bytes: &[u8]) -> PeekResult {
    let text = String::from_utf8_lossy(bytes).to_string();
    if !text.starts_with("HTTP/") {
        return PeekResult { web: false, title: String::new(), https: false, noframe: false };
    }
    let lower = text.to_ascii_lowercase(); // same byte positions as `text`
    let head = lower.split("\r\n\r\n").next().unwrap_or("");
    let https = head.contains("location: https://") || head.contains("location:https://");
    let noframe = head.lines().any(|l| {
        let l = l.trim();
        l.starts_with("x-frame-options:")
            || (l.starts_with("content-security-policy:") && l.contains("frame-ancestors") && !l.contains("frame-ancestors *"))
    });
    let mut title = String::new();
    if let Some(a) = lower.find("<title") {
        if let Some(gt) = lower[a..].find('>') {
            let from = a + gt + 1;
            if let Some(len) = lower[from..].find("</title>") {
                let raw = text[from..from + len].split_whitespace().collect::<Vec<_>>().join(" ");
                title = raw
                    .replace("&amp;", "&")
                    .replace("&lt;", "<")
                    .replace("&gt;", ">")
                    .replace("&quot;", "\"")
                    .replace("&#39;", "'")
                    .trim()
                    .chars()
                    .take(40)
                    .collect();
            }
        }
    }
    PeekResult { web: true, title, https, noframe }
}

/// The status code of an HTTP reply ("HTTP/1.1 400 Bad Request" gives 400), or 0 if it isn't one.
fn status_code(bytes: &[u8]) -> u16 {
    let text = String::from_utf8_lossy(&bytes[..bytes.len().min(32)]).to_string();
    if !text.starts_with("HTTP/") {
        return 0;
    }
    text.split_whitespace().nth(1).and_then(|c| c.parse().ok()).unwrap_or(0)
}

/// Sends a plain GET for the home page over any stream (plain TCP or TLS) and returns the start of the reply.
async fn fetch_page<S>(mut stream: S, ip: &str, port: u16) -> Vec<u8>
where
    S: AsyncRead + AsyncWrite + Unpin,
{
    let req = format!(
        "GET / HTTP/1.0\r\nHost: {}:{}\r\nUser-Agent: PS5-Web-UI-Finder\r\nConnection: close\r\n\r\n",
        ip, port
    );
    if stream.write_all(req.as_bytes()).await.is_err() || stream.flush().await.is_err() {
        return Vec::new();
    }
    let mut buf = vec![0u8; 16384];
    let mut n = 0usize;
    let _ = timeout(Duration::from_millis(1500), async {
        while n < buf.len() {
            match stream.read(&mut buf[n..]).await {
                Ok(0) | Err(_) => break, // closed (a TLS peer that skips close_notify counts too); keep what arrived
                Ok(k) => {
                    n += k;
                    if String::from_utf8_lossy(&buf[..n]).to_ascii_lowercase().contains("</title>") {
                        break;
                    }
                }
            }
        }
    })
    .await;
    buf.truncate(n);
    buf
}

/// Console apps use self-signed certificates, so for a home-network address the certificate is not checked.
/// Nothing secret is sent: the request is a plain GET for the home page.
#[derive(Debug)]
struct AcceptAnyCert(Arc<rustls::crypto::CryptoProvider>);

impl ServerCertVerifier for AcceptAnyCert {
    fn verify_server_cert(
        &self,
        _end_entity: &CertificateDer<'_>,
        _intermediates: &[CertificateDer<'_>],
        _server_name: &ServerName<'_>,
        _ocsp: &[u8],
        _now: UnixTime,
    ) -> Result<ServerCertVerified, rustls::Error> {
        Ok(ServerCertVerified::assertion())
    }

    fn verify_tls12_signature(
        &self,
        message: &[u8],
        cert: &CertificateDer<'_>,
        dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        rustls::crypto::verify_tls12_signature(message, cert, dss, &self.0.signature_verification_algorithms)
    }

    fn verify_tls13_signature(
        &self,
        message: &[u8],
        cert: &CertificateDer<'_>,
        dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        rustls::crypto::verify_tls13_signature(message, cert, dss, &self.0.signature_verification_algorithms)
    }

    fn supported_verify_schemes(&self) -> Vec<SignatureScheme> {
        self.0.signature_verification_algorithms.supported_schemes()
    }
}

/// Asks the port for its home page over TLS. None if it doesn't speak TLS or the handshake fails.
#[allow(deprecated)] // rustls marks the ring provider helper deprecated (post-quantum notice); it still works
async fn peek_tls(addr: SocketAddr, ip: &str, port: u16, connect_ms: u64) -> Option<PeekResult> {
    let provider = Arc::new(rustls::crypto::ring::default_provider());
    let config = rustls::ClientConfig::builder_with_provider(provider.clone())
        .with_safe_default_protocol_versions()
        .ok()?
        .dangerous()
        .with_custom_certificate_verifier(Arc::new(AcceptAnyCert(provider)))
        .with_no_client_auth();
    let connector = TlsConnector::from(Arc::new(config));
    let work = async {
        let sock = TcpSocket::new_v4().ok()?;
        let tcp = sock.connect(addr).await.ok()?;
        let name = ServerName::try_from(ip.to_string()).ok()?;
        let tls = connector.connect(name, tcp).await.ok()?;
        Some(fetch_page(tls, ip, port).await)
    };
    let bytes = timeout(Duration::from_millis(connect_ms + 1_500), work).await.ok()??;
    let mut r = parse_peek(&bytes);
    if r.web {
        r.https = true; // it answered over TLS, so the page is an https page
    }
    Some(r)
}

/// Asks an open port for its home page, to tell web pages from other services (FTP and the like) and to read
/// the page title. Plain HTTP first; a port that doesn't answer like plain HTTP (or says "use https") gets a second
/// try over TLS, so https-only apps are found too. Only home-network addresses.
#[tauri::command]
async fn peek(ip: String, port: u16, timeout_ms: u64) -> PeekResult {
    let none = || PeekResult { web: false, title: String::new(), https: false, noframe: false };
    let addr = match ip.parse::<Ipv4Addr>() {
        Ok(a) if is_private(&ip) && port != 0 => SocketAddr::from((a, port)),
        _ => return none(),
    };
    let connect_ms = timeout_ms.clamp(100, 20_000);
    let plain_work = async {
        let sock = TcpSocket::new_v4().ok()?;
        let stream = sock.connect(addr).await.ok()?;
        Some(fetch_page(stream, &ip, port).await)
    };
    let bytes = match timeout(Duration::from_millis(connect_ms + 1_500), plain_work).await {
        Ok(Some(b)) => b,
        _ => return none(), // not reachable
    };
    let plain = parse_peek(&bytes);
    // A real plain-HTTP answer is final, except 400 ("you sent plain HTTP to an https port").
    if plain.web && status_code(&bytes) != 400 {
        return plain;
    }
    match peek_tls(addr, &ip, port, connect_ms).await {
        Some(r) if r.web => r,
        _ => plain,
    }
}

// ---- finding the console ----
// The PS5 answers a discovery message on UDP port 9302 (the PS4 uses 987).
const DISCOVERY_MSG: &[u8] = b"SRCH * HTTP/1.1\ndevice-discovery-protocol-version:00030010\n";
const DISCOVERY_PORT: u16 = 9302;

#[derive(Serialize)]
struct Found {
    ip: String,
    name: String,
    #[serde(rename = "type")]
    kind: String,
    /// The console's hardware ID: it stays the same when the router gives the console a new address.
    hid: String,
    standby: bool,
}

#[derive(Serialize)]
struct DiscoverResult {
    ok: bool,
    error: Option<String>,
    found: Vec<Found>,
}

fn parse_reply(text: &str, ip: &str) -> Option<Found> {
    let mut lines = text.lines();
    let first = lines.next()?.trim().to_string();
    if !first.starts_with("HTTP/1.1") {
        return None;
    }
    let code = first.split_whitespace().nth(1).unwrap_or(""); // "HTTP/1.1 200 Ok" -> "200"
    let standby = code == "620";
    if code != "200" && !standby {
        return None;
    }
    let mut name = String::new();
    let mut kind = String::new();
    let mut hid = String::new();
    for l in lines {
        if let Some((k, v)) = l.split_once(':') {
            match k.trim().to_lowercase().as_str() {
                "host-name" => name = v.trim().to_string(),
                "host-type" => kind = v.trim().to_string(),
                "host-id" => hid = v.trim().chars().filter(|c| c.is_ascii_alphanumeric() || *c == ':' || *c == '-').take(40).collect(),
                _ => {}
            }
        }
    }
    Some(Found { ip: ip.to_string(), name, kind, hid, standby })
}

/// Every home-network (private IPv4) adapter with its real subnet. This finds the console whichever
/// adapter it is reachable on (Wi-Fi, Ethernet, a mesh router's second network) and ignores VPN or
/// virtual adapters, which have public or non-home addresses.
struct Lan {
    me: u32,
    net: u32,
    mask: u32,
}

fn lans() -> Vec<Lan> {
    let mut out: Vec<Lan> = Vec::new();
    if let Ok(list) = if_addrs::get_if_addrs() {
        for i in list {
            if i.is_loopback() {
                continue;
            }
            if let if_addrs::IfAddr::V4(v4) = i.addr {
                // Only real home-network ranges are swept (not VPN or link-local ones).
                let o = v4.ip.octets();
                if !(o[0] == 10 || (o[0] == 172 && (16..=31).contains(&o[1])) || (o[0] == 192 && o[1] == 168)) {
                    continue;
                }
                let mut mask = u32::from(v4.netmask);
                if mask == 0 || mask == u32::MAX {
                    continue;
                }
                // Never sweep more than a /22 (about 1000 addresses) around our own address.
                if mask < 0xFFFF_FC00 {
                    mask = 0xFFFF_FC00;
                }
                let me = u32::from(v4.ip);
                let net = me & mask;
                if out.iter().any(|l| l.net == net && l.mask == mask) {
                    continue;
                }
                out.push(Lan { me, net, mask });
            }
        }
    }
    out
}

/// Sends a direct probe to every address on the local network (so it works even if the router blocks
/// broadcasts) plus the broadcast addresses, then collects the answers.
#[tauri::command]
async fn discover() -> DiscoverResult {
    let fail = |msg: &str| DiscoverResult { ok: false, error: Some(msg.to_string()), found: vec![] };
    let nets = lans();
    if nets.is_empty() {
        return fail("Connect to your home network first, then try again.");
    }
    let sock = match UdpSocket::bind("0.0.0.0:0").await {
        Ok(s) => s,
        Err(e) => return fail(&format!("The search didn't work: {}", e)),
    };
    let _ = sock.set_broadcast(true);
    for lan in &nets {
        let last = lan.net | !lan.mask; // the subnet's broadcast address
        for a in (lan.net + 1)..last {
            if a == lan.me {
                continue;
            }
            let _ = sock.send_to(DISCOVERY_MSG, (Ipv4Addr::from(a), DISCOVERY_PORT)).await;
        }
        let _ = sock.send_to(DISCOVERY_MSG, (Ipv4Addr::from(last), DISCOVERY_PORT)).await;
    }
    let _ = sock.send_to(DISCOVERY_MSG, (Ipv4Addr::new(255, 255, 255, 255), DISCOVERY_PORT)).await;

    let mut found: Vec<Found> = Vec::new();
    let mut buf = [0u8; 2048];
    let deadline = Instant::now() + Duration::from_millis(3500);
    loop {
        let now = Instant::now();
        if now >= deadline {
            break;
        }
        match timeout(deadline - now, sock.recv_from(&mut buf)).await {
            Ok(Ok((n, from))) => {
                let ip = from.ip().to_string();
                if !is_private(&ip) || found.iter().any(|f| f.ip == ip) {
                    continue;
                }
                let text = String::from_utf8_lossy(&buf[..n]).to_string();
                if let Some(f) = parse_reply(&text, &ip) {
                    found.push(f);
                }
            }
            _ => break,
        }
    }
    DiscoverResult { ok: true, error: None, found }
}

/// Is this console answering right now? "online", "standby" (rest mode) or "offline".
/// An answering console gives its hardware ID too, as "online:ID" or "standby:ID".
#[tauri::command]
async fn ping_console(ip: String) -> String {
    let addr = match ip.parse::<Ipv4Addr>() {
        Ok(a) if is_private(&ip) => a,
        _ => return "offline".to_string(),
    };
    let sock = match UdpSocket::bind("0.0.0.0:0").await {
        Ok(s) => s,
        Err(_) => return "offline".to_string(),
    };
    let mut buf = [0u8; 2048];
    for _ in 0..2 {
        let _ = sock.send_to(DISCOVERY_MSG, (addr, DISCOVERY_PORT)).await;
        if let Ok(Ok((n, _))) = timeout(Duration::from_millis(700), sock.recv_from(&mut buf)).await {
            let text = String::from_utf8_lossy(&buf[..n]).to_string();
            if let Some(f) = parse_reply(&text, &ip) {
                let state = if f.standby { "standby" } else { "online" };
                return if f.hid.is_empty() { state.to_string() } else { format!("{}:{}", state, f.hid) };
            }
        }
    }
    "offline".to_string()
}

/// Opens a home-network page in a window of its own. Some apps (login pages, mostly) refuse to be shown inside
/// another page; a window of its own has no such limit.
#[tauri::command]
async fn open_window(app: tauri::AppHandle, url: String, title: String) -> Result<(), String> {
    let parsed = tauri::Url::parse(&url).map_err(|e| e.to_string())?;
    let host_ok = parsed.host_str().map_or(false, is_private);
    if !(parsed.scheme() == "http" || parsed.scheme() == "https") || !host_ok {
        return Err("Only pages on your home network can be opened here.".to_string());
    }
    static COUNT: AtomicU64 = AtomicU64::new(0);
    let label = format!("site-{}", COUNT.fetch_add(1, Ordering::Relaxed));
    let name: String = title.chars().take(40).collect();
    tauri::WebviewWindowBuilder::new(&app, label, tauri::WebviewUrl::External(parsed))
        .title(if name.is_empty() { "PS5 Web UI".to_string() } else { name })
        .inner_size(1100.0, 760.0)
        .build()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

// ---- tabs as real web views (Windows) ----
// A tab shown as a page inside the tab viewer can't go back or forward, and any app that forbids being shown
// inside another page (login pages mostly) shows an error. So on Windows every tab is a real web view laid over the
// tab viewer's page area; the page tells us where that area is and which tab is on show.

/// True where tabs are real web views. Other systems keep showing them inside the page.
#[tauri::command]
fn native_tabs() -> bool {
    cfg!(any(windows, target_os = "linux"))
}

fn tab_label(id: &str) -> String {
    format!("tab-{}", id.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-').collect::<String>())
}

/// Tabs stay on the home network. Anything else opens in the normal browser instead.
fn tab_may_go(url: &tauri::Url) -> bool {
    if url.scheme() != "http" && url.scheme() != "https" {
        return true; // about:blank, data: pages and the like
    }
    let host = url.host_str().unwrap_or("").to_lowercase();
    is_private(&host) || host == "localhost" || host.ends_with(".local") || host.ends_with(".lan") || !host.contains('.')
}

#[tauri::command]
async fn tab_open(app: tauri::AppHandle, id: String, url: String, x: f64, y: f64, w: f64, h: f64) -> Result<(), String> {
    let parsed = tauri::Url::parse(&url).map_err(|e| e.to_string())?;
    let home = parsed.host_str().map_or(false, is_private);
    if !(parsed.scheme() == "http" || parsed.scheme() == "https") || !home {
        return Err("Only pages on your home network can be opened here.".to_string());
    }
    let label = tab_label(&id);
    if app.get_webview(&label).is_some() {
        return Ok(());
    }
    let main_label = app.config().app.windows.first().map(|c| c.label.clone()).unwrap_or_else(|| "main".to_string());
    let window = app.get_window(&main_label).ok_or_else(|| "The window isn\u{2019}t ready.".to_string())?;
    let loaded_id = id.clone();
    let builder = tauri::webview::WebviewBuilder::new(label, tauri::WebviewUrl::External(parsed))
        .on_page_load(move |webview, payload| {
            if let tauri::webview::PageLoadEvent::Finished = payload.event() {
                let _ = webview.app_handle().emit("tab-loaded", loaded_id.clone());
            }
        })
        .on_navigation(|u| {
            let ok = tab_may_go(u);
            if !ok {
                let _ = open::that(u.as_str());
            }
            ok
        })
        .on_download(|webview, event| match event {
            DownloadEvent::Requested { destination, .. } => choose_destination(webview.app_handle(), destination),
            DownloadEvent::Finished { path, success, .. } => {
                download_finished(webview.app_handle(), path, success);
                true
            }
            _ => true,
        });
    window
        .add_child(builder, tauri::LogicalPosition::new(x, y), tauri::LogicalSize::new(w.max(1.0), h.max(1.0)))
        .map(|_| ())
        .map_err(|e| e.to_string())
}

/// Shows the tab with this id and hides every other tab's web view (None hides them all).
#[tauri::command]
fn tab_show(app: tauri::AppHandle, id: Option<String>) {
    let want = id.map(|i| tab_label(&i));
    for (label, view) in app.webviews() {
        if !label.starts_with("tab-") {
            continue;
        }
        if want.as_deref() == Some(label.as_str()) {
            let _ = view.show();
        } else {
            let _ = view.hide();
        }
    }
}

/// Moves and resizes every tab's web view to the tab viewer's page area (in page pixels).
#[tauri::command]
fn tab_bounds(app: tauri::AppHandle, x: f64, y: f64, w: f64, h: f64) {
    for (label, view) in app.webviews() {
        if label.starts_with("tab-") {
            let _ = view.set_position(tauri::LogicalPosition::new(x, y));
            let _ = view.set_size(tauri::LogicalSize::new(w.max(1.0), h.max(1.0)));
        }
    }
}

#[tauri::command]
fn tab_close(app: tauri::AppHandle, id: String) {
    if let Some(view) = app.get_webview(&tab_label(&id)) {
        let _ = view.close();
    }
}

/// "back", "forward" or "reload" for one tab.
#[tauri::command]
fn tab_nav(app: tauri::AppHandle, id: String, action: String) {
    let js = match action.as_str() {
        "back" => "history.back()",
        "forward" => "history.forward()",
        "reload" => "location.reload()",
        _ => return,
    };
    if let Some(view) = app.get_webview(&tab_label(&id)) {
        let _ = view.eval(js);
    }
}

/// Open a web address in the default browser (http / https only).
#[tauri::command]
fn open_external(url: String) {
    if url.starts_with("http://") || url.starts_with("https://") {
        let _ = open::that(url);
    }
}

// ---- where "save as" dialogs open ----
// The first time: the Downloads folder. After that: the folder you last saved into (kept in a small file
// in the app's settings folder, so it is remembered after a restart too).

fn last_folder_file(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("last-save-folder.txt"))
}

fn start_folder(app: &tauri::AppHandle) -> Option<PathBuf> {
    if let Some(file) = last_folder_file(app) {
        if let Ok(text) = std::fs::read_to_string(&file) {
            let dir = PathBuf::from(text.trim());
            if dir.is_dir() {
                return Some(dir);
            }
        }
    }
    app.path().download_dir().ok()
}

fn remember_folder(app: &tauri::AppHandle, saved: &std::path::Path) {
    if let (Some(dir), Some(file)) = (saved.parent(), last_folder_file(app)) {
        if let Some(parent) = file.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let _ = std::fs::write(file, dir.to_string_lossy().as_bytes());
    }
}

/// Export: show a "save as" dialog (folder + editable name), then write the text there.
/// Returns the saved file's name, or "cancelled".
#[tauri::command]
async fn save_text(app: tauri::AppHandle, name: String, contents: String) -> Result<String, String> {
    let mut dialog = app.dialog().file().set_file_name(name).add_filter("JSON", &["json"]);
    if let Some(dir) = start_folder(&app) {
        dialog = dialog.set_directory(dir);
    }
    let picked = dialog.blocking_save_file();
    match picked {
        None => Ok("cancelled".to_string()),
        Some(file) => {
            let path = file.into_path().map_err(|e| e.to_string())?;
            std::fs::write(&path, contents).map_err(|e| e.to_string())?;
            remember_folder(&app, &path);
            Ok(path
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_default())
        }
    }
}

// ---- downloads from pages opened in tabs ----

/// Windows: ask where to save before the download starts.
#[cfg(windows)]
fn choose_destination(app: &tauri::AppHandle, dest: &mut PathBuf) -> bool {
    let name = dest
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "download".to_string());
    let mut dialog = rfd::FileDialog::new().set_file_name(name);
    if let Some(dir) = start_folder(app).or_else(|| dest.parent().map(|p| p.to_path_buf())) {
        dialog = dialog.set_directory(dir);
    }
    match dialog.save_file() {
        Some(path) => {
            *dest = path;
            true
        }
        None => false,
    }
}

/// Other systems: download to a private temp folder first, then offer "save as" when it has finished.
#[cfg(not(windows))]
fn choose_destination(_app: &tauri::AppHandle, dest: &mut PathBuf) -> bool {
    let name = dest
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "download".to_string());
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let dir = std::env::temp_dir().join(format!("ps5webui-dl-{}", stamp));
    if std::fs::create_dir_all(&dir).is_err() {
        return true; // fall back to the default location
    }
    *dest = dir.join(name);
    true
}

#[cfg(windows)]
fn download_finished(app: &tauri::AppHandle, path: Option<PathBuf>, success: bool) {
    if let (true, Some(p)) = (success, path) {
        remember_folder(app, &p);
    }
}

#[cfg(not(windows))]
fn download_finished(app: &tauri::AppHandle, path: Option<PathBuf>, success: bool) {
    let Some(tmp) = path else { return };
    let in_temp = tmp
        .parent()
        .and_then(|p| p.file_name())
        .map(|n| n.to_string_lossy().starts_with("ps5webui-dl-"))
        .unwrap_or(false);
    if !in_temp {
        return; // it went to the default location, nothing to move
    }
    if !success {
        let _ = std::fs::remove_file(&tmp);
        if let Some(dir) = tmp.parent() {
            let _ = std::fs::remove_dir(dir);
        }
        return;
    }
    let name = tmp
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "download".to_string());
    let mut dialog = app.dialog().file().set_file_name(name);
    if let Some(dir) = start_folder(app) {
        dialog = dialog.set_directory(dir);
    }
    let app_for_memory = app.clone();
    dialog.save_file(move |picked| {
        if let Some(file) = picked {
            if let Ok(dest) = file.into_path() {
                if std::fs::rename(&tmp, &dest).is_err() {
                    let _ = std::fs::copy(&tmp, &dest);
                }
                remember_folder(&app_for_memory, &dest);
            }
        }
        let _ = std::fs::remove_file(&tmp);
        if let Some(dir) = tmp.parent() {
            let _ = std::fs::remove_dir(dir);
        }
    });
}

// ---- updating the app from inside the app ----
// The page asks for the new version's file (installer / AppImage) to be downloaded from this project's GitHub
// release, shows a progress bar by polling `update_status`, and then asks for it to be installed.

struct UpdateState {
    phase: &'static str, // "idle", "downloading", "done" or "error"
    error: String,
    path: Option<PathBuf>,
}

static UPD: Mutex<UpdateState> = Mutex::new(UpdateState { phase: "idle", error: String::new(), path: None });
static UPD_RECEIVED: AtomicU64 = AtomicU64::new(0);
static UPD_TOTAL: AtomicU64 = AtomicU64::new(0);
static UPD_CANCEL: AtomicBool = AtomicBool::new(false);

#[derive(Serialize)]
struct UpdateStatus {
    phase: String,
    received: u64,
    total: u64,
    error: String,
}

/// Only https addresses on GitHub (and the servers GitHub hands release files out from) are allowed.
fn update_host_ok(url: &str) -> bool {
    let rest = match url.strip_prefix("https://") {
        Some(r) => r,
        None => return false,
    };
    let host = rest.split(|c| c == '/' || c == ':' || c == '?' || c == '#').next().unwrap_or("");
    if host.is_empty() || host.contains('@') {
        return false;
    }
    host == "github.com" || host.ends_with(".github.com") || host.ends_with(".githubusercontent.com")
}

/// GET with redirects followed by hand, so every hop is checked against `update_host_ok`.
fn update_fetch(agent: &ureq::Agent, url: &str) -> Result<ureq::Response, String> {
    let mut current = url.to_string();
    for _ in 0..6 {
        if !update_host_ok(&current) {
            return Err("The download address isn\u{2019}t allowed.".to_string());
        }
        let resp = agent.get(&current).call().map_err(|e| match e {
            ureq::Error::Status(code, _) => format!("The server answered {}.", code),
            other => format!("The download didn\u{2019}t work: {}", other),
        })?;
        if (300..400).contains(&resp.status()) {
            match resp.header("Location") {
                Some(next) => {
                    current = next.to_string();
                    continue;
                }
                None => return Err("The download address sent us in a circle.".to_string()),
            }
        }
        return Ok(resp);
    }
    Err("The download address sent us in a circle.".to_string())
}

fn update_agent() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .redirects(0)
        .https_only(true)
        .timeout_connect(Duration::from_secs(15))
        .timeout_read(Duration::from_secs(30))
        .user_agent("PS5-Web-UI-Finder")
        .build()
}

fn sha256_of(path: &std::path::Path) -> Result<String, String> {
    use sha2::{Digest, Sha256};
    use std::io::Read;
    let mut f = std::fs::File::open(path).map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    let mut buf = vec![0u8; 65536];
    loop {
        let n = f.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hasher.finalize().iter().map(|b| format!("{:02x}", b)).collect())
}

/// Finds this file's fingerprint in a SHA256SUMS list ("<hash>  <file name>" per line).
fn expected_sha(list: &str, name: &str) -> Option<String> {
    for line in list.lines() {
        let mut parts = line.split_whitespace();
        if let (Some(hash), Some(file)) = (parts.next(), parts.next()) {
            if file.trim_start_matches('*') == name && hash.len() == 64 {
                return Some(hash.to_ascii_lowercase());
            }
        }
    }
    None
}

fn update_download(url: &str, sums_url: Option<&str>, name: &str) -> Result<PathBuf, String> {
    use std::io::{Read, Write};
    let dir = std::env::temp_dir().join("PS5WebUI-update");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let dest = dir.join(name);
    let _ = std::fs::remove_file(&dest);
    let agent = update_agent();
    let resp = update_fetch(&agent, url)?;
    UPD_TOTAL.store(resp.header("Content-Length").and_then(|v| v.parse().ok()).unwrap_or(0), Ordering::Relaxed);
    let mut reader = resp.into_reader();
    let mut out = std::fs::File::create(&dest).map_err(|e| e.to_string())?;
    let mut buf = vec![0u8; 65536];
    loop {
        if UPD_CANCEL.load(Ordering::Relaxed) {
            drop(out);
            let _ = std::fs::remove_file(&dest);
            return Err("cancelled".to_string());
        }
        let n = reader.read(&mut buf).map_err(|e| format!("The download stopped: {}", e))?;
        if n == 0 {
            break;
        }
        out.write_all(&buf[..n]).map_err(|e| e.to_string())?;
        UPD_RECEIVED.fetch_add(n as u64, Ordering::Relaxed);
    }
    out.flush().map_err(|e| e.to_string())?;
    drop(out);
    // The release lists each file's fingerprint; make sure the file arrived whole.
    if let Some(sums) = sums_url {
        let resp = update_fetch(&agent, sums)?;
        let mut text = String::new();
        resp.into_reader().take(65536).read_to_string(&mut text).map_err(|e| e.to_string())?;
        let want = expected_sha(&text, name).ok_or_else(|| "The release doesn\u{2019}t list a fingerprint for this file.".to_string())?;
        if sha256_of(&dest)? != want {
            let _ = std::fs::remove_file(&dest);
            return Err("The downloaded file didn\u{2019}t match its fingerprint, so it was thrown away.".to_string());
        }
    }
    Ok(dest)
}

#[tauri::command]
fn update_start(url: String, sums_url: Option<String>) -> Result<(), String> {
    if !update_host_ok(&url) || sums_url.as_deref().map_or(false, |s| !update_host_ok(s)) {
        return Err("The download address isn\u{2019}t allowed.".to_string());
    }
    let name: String = url
        .split(|c| c == '?' || c == '#')
        .next()
        .and_then(|u| u.rsplit('/').next())
        .unwrap_or("")
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '.' || *c == '-' || *c == '_')
        .collect();
    if name.is_empty() {
        return Err("The download address has no file name.".to_string());
    }
    {
        let mut s = UPD.lock().map_err(|_| "busy".to_string())?;
        if s.phase == "downloading" {
            return Err("A download is already running.".to_string());
        }
        s.phase = "downloading";
        s.error.clear();
        s.path = None;
    }
    UPD_RECEIVED.store(0, Ordering::Relaxed);
    UPD_TOTAL.store(0, Ordering::Relaxed);
    UPD_CANCEL.store(false, Ordering::Relaxed);
    std::thread::spawn(move || {
        let result = update_download(&url, sums_url.as_deref(), &name);
        if let Ok(mut s) = UPD.lock() {
            match result {
                Ok(p) => {
                    s.phase = "done";
                    s.path = Some(p);
                }
                Err(e) if e == "cancelled" => s.phase = "idle",
                Err(e) => {
                    s.phase = "error";
                    s.error = e;
                }
            }
        }
    });
    Ok(())
}

#[tauri::command]
fn update_status() -> UpdateStatus {
    let (phase, error) = match UPD.lock() {
        Ok(s) => (s.phase.to_string(), s.error.clone()),
        Err(_) => ("error".to_string(), "busy".to_string()),
    };
    UpdateStatus { phase, received: UPD_RECEIVED.load(Ordering::Relaxed), total: UPD_TOTAL.load(Ordering::Relaxed), error }
}

#[tauri::command]
fn update_cancel() {
    UPD_CANCEL.store(true, Ordering::Relaxed);
}

/// Windows: is this copy installed under Program Files (by the installer)? Those updates go through the installer.
#[cfg(windows)]
fn is_system_install() -> bool {
    let Ok(exe) = std::env::current_exe() else { return false };
    let here = exe.to_string_lossy().to_lowercase().replace('/', "\\");
    ["ProgramFiles", "ProgramFiles(x86)", "ProgramW6432"].iter().any(|k| {
        std::env::var(k).map_or(false, |v| {
            let v = v.to_lowercase().replace('/', "\\");
            !v.is_empty() && here.starts_with(&v)
        })
    })
}

/// Which file this copy updates with: "setup" (the installer, run silently) for a Program Files install, "exe" (the
/// portable PS5WebUI.exe, swapped in for the running one) for every other Windows copy. Other systems: "default".
#[tauri::command]
fn update_kind() -> &'static str {
    #[cfg(windows)]
    {
        if is_system_install() { "setup" } else { "exe" }
    }
    #[cfg(not(windows))]
    {
        "default"
    }
}

/// Windows. The installer file is run silently (/S, no windows; /UPDATE updates the existing install; /R starts the
/// new version when done). The portable exe is swapped in for the running one: a running exe can be renamed but not
/// overwritten, so the old one is renamed to "<name>.exe.old" (deleted the next time the app starts), the new file
/// is copied into its place, and the new copy is launched. If the folder can't be written to nothing is changed and
/// the page falls back to the release page ("manual").
#[cfg(windows)]
fn apply_update(path: &std::path::Path) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let is_setup = path
        .file_name()
        .map_or(false, |n| n.to_string_lossy().to_lowercase().ends_with("-setup.exe"));
    if is_setup {
        return std::process::Command::new(path)
            .args(["/S", "/UPDATE", "/R"])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string());
    }
    let target = std::env::current_exe().map_err(|_| "manual".to_string())?;
    let old = target.with_extension("exe.old");
    let _ = std::fs::remove_file(&old);
    std::fs::rename(&target, &old).map_err(|_| "manual".to_string())?;
    if let Err(e) = std::fs::copy(path, &target) {
        let _ = std::fs::remove_file(&target);
        let _ = std::fs::rename(&old, &target); // put the working copy back
        return Err(e.to_string());
    }
    if let Err(e) = std::process::Command::new(&target).spawn() {
        let _ = std::fs::remove_file(&target);
        let _ = std::fs::rename(&old, &target);
        return Err(e.to_string());
    }
    Ok(())
}

/// Linux AppImage: swap the new file in for the running one and start it. (Flatpak can't update itself: "manual".)
#[cfg(target_os = "linux")]
fn apply_update(path: &std::path::Path) -> Result<(), String> {
    use std::os::unix::fs::PermissionsExt;
    let target = match std::env::var_os("APPIMAGE") {
        Some(p) => PathBuf::from(p),
        None => return Err("manual".to_string()),
    };
    let mut staged = target.clone().into_os_string();
    staged.push(".update-new");
    let staged = PathBuf::from(staged);
    std::fs::copy(path, &staged).map_err(|e| e.to_string())?;
    std::fs::set_permissions(&staged, std::fs::Permissions::from_mode(0o755)).map_err(|e| e.to_string())?;
    std::fs::rename(&staged, &target).map_err(|e| e.to_string())?;
    std::process::Command::new(&target).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(not(any(windows, target_os = "linux")))]
fn apply_update(_path: &std::path::Path) -> Result<(), String> {
    Err("manual".to_string())
}

#[tauri::command]
fn update_install(app: tauri::AppHandle) -> Result<(), String> {
    let path = {
        let s = UPD.lock().map_err(|_| "busy".to_string())?;
        match (&s.phase[..], &s.path) {
            ("done", Some(p)) => p.clone(),
            _ => return Err("Nothing has been downloaded yet.".to_string()),
        }
    };
    apply_update(&path)?;
    // Give the installer (or the new copy) a moment to start, then close this one.
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(700));
        app.exit(0);
    });
    Ok(())
}

/// The app's version (the release tag, put into Cargo.toml by the build).
#[tauri::command]
fn app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

/// Windows 11 lets an app colour its title bar. The colours here are the same ones the Android app gives its status
/// bar: the page background, with the page's text colour. Windows 10 ignores these and just gets the dark or light bar.
#[cfg(windows)]
fn colour_title_bar(window: &tauri::WebviewWindow, dark: bool) {
    use std::ffi::c_void;
    #[link(name = "dwmapi")]
    extern "system" {
        fn DwmSetWindowAttribute(hwnd: isize, attribute: u32, value: *const c_void, size: u32) -> i32;
    }
    const DWMWA_BORDER_COLOR: u32 = 34;
    const DWMWA_CAPTION_COLOR: u32 = 35;
    const DWMWA_TEXT_COLOR: u32 = 36;
    let Ok(hwnd) = window.hwnd() else { return };
    let rgb = |r: u32, g: u32, b: u32| (b << 16) | (g << 8) | r; // a COLORREF is 0x00BBGGRR
    let (bg, ink) = if dark { (rgb(0x05, 0x0b, 0x1f), rgb(0xf4, 0xf7, 0xff)) } else { (rgb(0xee, 0xf1, 0xf7), rgb(0x0b, 0x15, 0x33)) };
    for (attribute, value) in [(DWMWA_CAPTION_COLOR, bg), (DWMWA_BORDER_COLOR, bg), (DWMWA_TEXT_COLOR, ink)] {
        unsafe {
            DwmSetWindowAttribute(hwnd.0 as isize, attribute, &value as *const u32 as *const c_void, 4);
        }
    }
}

/// Keep the window's title bar light or dark to match the page's theme.
#[tauri::command]
fn set_window_theme(window: tauri::WebviewWindow, dark: bool) {
    let _ = window.set_theme(Some(if dark { tauri::Theme::Dark } else { tauri::Theme::Light }));
    #[cfg(windows)]
    colour_title_bar(&window, dark);
}

fn main() {
    // On some Linux graphics setups (NVIDIA cards, some Wayland systems) WebKitGTK's newer renderer shows an
    // empty window. Turning that one feature off fixes it and makes no difference elsewhere.
    #[cfg(target_os = "linux")]
    if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
        std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
    }
    // Windows: remove the previous copy left behind by an update.
    #[cfg(windows)]
    if let Ok(exe) = std::env::current_exe() {
        let _ = std::fs::remove_file(exe.with_extension("exe.old"));
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![probe, sweep, peek, open_external, open_window, native_tabs, tab_open, tab_show, tab_bounds, tab_close, tab_nav, save_text, discover, ping_console, set_window_theme, app_version, update_start, update_status, update_cancel, update_install, update_kind])
        .setup(|app| {
            // The window is created here (not from the config alone) so downloads can be intercepted.
            let cfg = app.config().app.windows[0].clone();
            let window = tauri::WebviewWindowBuilder::from_config(app.handle(), &cfg)?
                .on_download(|webview, event| match event {
                    DownloadEvent::Requested { destination, .. } => choose_destination(webview.app_handle(), destination),
                    DownloadEvent::Finished { path, success, .. } => {
                        download_finished(webview.app_handle(), path, success);
                        true
                    }
                    _ => true,
                })
                .build()?;
            #[cfg(windows)]
            colour_title_bar(&window, true); // the page switches it to light right away if that is the saved theme
            #[cfg(not(windows))]
            let _ = &window;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running PS5 Web UI Finder");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn private_addresses() {
        for ok in ["192.168.0.5", "10.1.2.3", "172.16.0.1", "172.31.255.1", "100.64.1.1", "100.127.0.1", "169.254.1.1"] {
            assert!(is_private(ok), "{} should be allowed", ok);
        }
        for bad in ["8.8.8.8", "172.32.0.1", "172.15.0.1", "100.128.0.1", "192.169.0.1", "abc", "", "192.168.0"] {
            assert!(!is_private(bad), "{} should be refused", bad);
        }
    }

    #[test]
    fn peek_replies() {
        let ok = parse_peek(b"HTTP/1.0 200 OK\r\nContent-Type: text/html\r\n\r\n<html><head><TITLE>\n  My  App &amp; Tools\n</TITLE></head>");
        assert!(ok.web);
        assert_eq!(ok.title, "My App & Tools");
        assert!(!ok.https);
        let redirect = parse_peek(b"HTTP/1.1 301 Moved\r\nLocation: https://192.168.0.5:8443/\r\n\r\n");
        assert!(redirect.web && redirect.https && redirect.title.is_empty());
        assert!(!parse_peek(b"220 FTP server ready\r\n").web);
        assert_eq!(status_code(b"HTTP/1.1 400 Bad Request\r\n"), 400);
        assert_eq!(status_code(b"HTTP/1.0 200 OK\r\n"), 200);
        assert_eq!(status_code(b"220 FTP server ready\r\n"), 0);
        assert_eq!(status_code(b""), 0);
        assert!(!parse_peek(b"").web);
    }

    #[test]
    fn discovery_replies() {
        let ok = parse_reply("HTTP/1.1 200 Ok\nhost-id:A1B2C3D4E5F6\nhost-name:My PS5\nhost-type:PS5\n", "192.168.0.5").unwrap();
        assert!(!ok.standby);
        assert_eq!(ok.name, "My PS5");
        assert_eq!(ok.hid, "A1B2C3D4E5F6");
        assert_eq!(parse_reply("HTTP/1.1 200 Ok\nhost-name:X\n", "192.168.0.5").unwrap().hid, "");
        let sb = parse_reply("HTTP/1.1 620 Server Standby\nhost-name:X\n", "192.168.0.5").unwrap();
        assert!(sb.standby);
        assert!(parse_reply("HTTP/1.1 404 Not Found 200\n", "192.168.0.5").is_none());
        assert!(parse_reply("garbage", "192.168.0.5").is_none());
    }
}

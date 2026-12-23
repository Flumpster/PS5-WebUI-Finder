<div align="center">

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/banner-light.png">
  <img src="docs/banner.png" alt="PS5 Web UI Finder: find the web interfaces running on your PS5 and jump straight into them" width="100%">
</picture>

<br>

Android · Windows · Linux &nbsp;|&nbsp; Dark and light themes &nbsp;|&nbsp; Phone and tablet layouts

</div>

---

## What is it?

Apps running on your PS5 can serve their own web pages on a port of your home network. **PS5 Web UI Finder** checks a list of known ports on your console, shows you which ones are answering right now, and opens them for you, either in the app's own tabbed browser or in your normal browser. No more typing `192.168.x.x:port` by hand.

You add your console once, tap **Scan apps**, and tap the app you want.

## Screenshots

<p align="center">
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-home-light.png"><img src="docs/screenshots/screenshot-home.png" alt="Ready to scan" width="420"></picture>
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-results-light.png"><img src="docs/screenshots/screenshot-results.png" alt="Scan results" width="420"></picture>
</p>

<p align="center">
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-consoles-light.png"><img src="docs/screenshots/screenshot-consoles.png" alt="Console manager" width="420"></picture>
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-apps-light.png"><img src="docs/screenshots/screenshot-apps.png" alt="App manager" width="420"></picture>
</p>

<p align="center">
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-unknown-light.png"><img src="docs/screenshots/screenshot-unknown.png" alt="Apps found on your console that are not on your list" width="640"></picture>
</p>

<p align="center">
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-tablet-tiles-light.png"><img src="docs/screenshots/screenshot-tablet-tiles.png" alt="Tablet: tile view" width="420"></picture>
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-tablet-rows-light.png"><img src="docs/screenshots/screenshot-tablet-rows.png" alt="Tablet: row view" width="420"></picture>
</p>

<p align="center">
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-phone-light.png"><img src="docs/screenshots/screenshot-phone.png" alt="Phone: scan results" width="260"></picture>
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-phone-all-light.png"><img src="docs/screenshots/screenshot-phone-all.png" alt="Phone: app manager" width="260"></picture>
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-phone-details-light.png"><img src="docs/screenshots/screenshot-phone-details.png" alt="Phone: scan details" width="260"></picture>
</p>

## Features

### Finding your apps
- **Scan apps** checks every app on your list and shows only the ones that are running.
- **Show all apps** lists every app without checking first, with a live status dot on each tile (green means active). The dots refresh by themselves every 45 seconds while the list is on screen.
- Each result shows how fast the app answered, in milliseconds, or flags an odd reply.
- **Discover unknown apps** (Settings: Off, Common or All ports) looks, after a scan, for open ports on your console that aren't on your list. Anything it finds appears under **New apps found**, where you can **Preview** it to see what it is, **Add** it with a name of your own, or hide it. *Common* checks ports 1024 to 10999 in a few seconds. *All ports* checks up to 65535 and can take a minute or more.
- Apps that only answer over **https** are found too, and open with the right address.
- **Scan details** lists every port that was checked and how fast it answered. On tablets and desktops it sits under **Last scan** in the left panel. On phones, tap the **Scan details** button next to the status line.
- **Find my PS5** discovers consoles on your network for you, so you don't have to look up the IP address.
- **Scan speed** (Fast, Normal, Slow network) gives weak Wi-Fi more time to answer.

### Your consoles
- Save as many consoles as you like, each with a name and IP address.
- A status dot shows whether each console is online, in rest mode or offline, and you switch between them with one tap.
- If your console wakes up (or comes back online) after a scan that found nothing, or that ran while it was asleep, a small bar offers **Scan again**.
- If your router gives your console a new address, the app finds it again by its own ID and updates the saved address for you.
- A built-in console manager lets you add, edit, use and delete consoles.

### Your apps
- Comes with a ready-made list of known apps and their ports.
- **Manage apps** lets you add, rename and remove apps, filter and sort the list (in tiles or rows), and import or export it.
- **Pin your favourites.** Pinned apps get their own section at the top of the results and in the sidebar. Reorder them any time, and each one shows whether it is running right now.
- **Sort** results by A to Z, Z to A, port number, most used, recently opened or active first.
- **Filter** by name or port as you type.
- **Tile or row view:** the button next to Sort switches the results between tiles and a compact list of rows. It remembers your choice.
- **Copy link** on any tile.
- **Tell me when it starts.** In **Show all apps**, tap the bell on an app that isn't running. When it comes up, a bar offers **Open**. Keep the finder screen open while you wait; it stops after 30 minutes.
- **Custom address per app:** when you edit an app you can set a page path (such as `/web/`) and tick **https**, for apps that need them.

### Opening apps
- **Open in app** opens apps in a built-in tabbed browser: several tabs at once, a Finder button to go back, reload, and a menu to close one tab or all of them.
- An optional slim info bar shows the app name and address, with copy-link and open-in-browser buttons, plus back and forward buttons. It can be switched off in Settings.
- On wide screens a button in the tab bar moves the tabs between the top and the side. On Windows and Linux every tab is a real browser view.
- **Open in browser** sends the selected apps to your normal browser instead.
- **Android shortcuts:** press and hold the app icon to open your first four pinned apps straight into a tab on your selected console.
- Open tabs are remembered, so they are still listed after you restart the app. They load again when you open them.
- On Windows and Linux: **Ctrl+W** closes the current tab, **Ctrl+Tab** switches tabs, **F5** reloads, and **/** jumps to the filter box in the finder.
- If an app can't be reached, you get a clear "Can't reach" page with a **Try again** button.

<p align="center">
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-tabs-light.png"><img src="docs/screenshots/screenshot-tabs.png" alt="The tabbed browser on Android: Finder button, tabs, reload and menu, plus the info bar" width="860"></picture>
</p>

<p align="center">
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-tabs-side-light.png"><img src="docs/screenshots/screenshot-tabs-side.png" alt="The tabbed browser with the tabs down the side, showing the Can't reach page" width="860"></picture>
</p>

### Look and feel
- A two-pane layout on tablets and desktops: your consoles and pinned apps on the left, results on the right.
- The start page shows how many apps are on your list and how many you have pinned, your most used app, and **Pick up where you left off** shortcuts to the apps you opened last.
- On very wide windows a third column appears on the right with an **overview**: your console's status and how many apps are responding right now (with a **Check now** button), your open tabs, and your recently opened and most used apps. Hide it with the panel button in the top bar and the results use the space.

<p align="center">
<picture><source media="(prefers-color-scheme: light)" srcset="docs/screenshots/screenshot-overview-light.png"><img src="docs/screenshots/screenshot-overview.png" alt="A wide window with the overview panel on the right" width="860"></picture>
</p>

- Wide windows also get a slow drift of PlayStation symbols in the empty space either side. It switches itself off if your system asks for reduced motion.
- A single-column layout on phones.
- Collapsible sections in the sidebar that remember how you left them.
- Dark and light themes, optional sound, and a startup animation.
- **Settings** (the gear icon, which opens out with a short animation): play the intro once a day, scan when the app opens, pinned apps first, show or hide the info bar, and scan speed.
- **Updates:** Settings shows the app's version and has a **Check for update** button that looks for a newer release on GitHub. The app also checks when it starts, and again when you come back to it after an hour or more. If there is one, a small pop-up offers it: tap **Download** to see a progress bar, then **Install now**. The download is checked against the fingerprint in the release before it is installed. On Windows, the portable exe replaces itself, and an installed copy runs the Setup installer quietly. The Linux AppImage swaps itself for the new file. The Flatpak can't update itself, so download the new one from the Releases page.
- **Back up everything** (in Settings) saves your consoles, pins, apps and settings in one file, and **Restore** loads it back.

## Download

Grab the latest build from the **[Releases page](../../releases/latest)**.

| Platform | Download |
|---|---|
| Android | [PS5WebUI.apk](../../releases/latest/download/PS5WebUI.apk) |
| Windows | [PS5WebUI-Setup.exe](../../releases/latest/download/PS5WebUI-Setup.exe) (installer) or [PS5WebUI.exe](../../releases/latest/download/PS5WebUI.exe) (portable) |
| Linux | [PS5WebUI.AppImage](../../releases/latest/download/PS5WebUI.AppImage) or [PS5WebUI.flatpak](../../releases/latest/download/PS5WebUI.flatpak) |

**Installing on Android:** copy the APK to your device, open it and allow installs from this source when asked.

**Windows:** run the installer, or just double-click the portable exe. If Windows SmartScreen warns about an unknown publisher, choose **More info → Run anyway**.

**Linux:** make the AppImage executable (`chmod +x PS5WebUI.AppImage`) and run it, or install the Flatpak with `flatpak install --user PS5WebUI.flatpak`.

**Check your download (optional).** Each release also has `SHA256SUMS-android.txt`, `SHA256SUMS-windows.txt` and `SHA256SUMS-linux.txt`. They list the expected fingerprint of every file. On Linux or Mac, put the file and its list in one folder and run `sha256sum -c SHA256SUMS-linux.txt`. On Windows, run `certutil -hashfile PS5WebUI-Setup.exe SHA256` and compare the result with the list.

## Using it

1. Make sure your console is on and on the same network as your device. If it is in rest mode, tap **Scan when it wakes** and the app scans for you as soon as it is online.
2. Open the app and add your console, or tap **Find my PS5**.
3. Tap **Scan apps**. Apps that are running appear as tiles.
4. Tap **Open** on a tile, or tick several and tap **Open in app**.

## Troubleshooting

| Problem | Try this |
|---|---|
| "No apps found" | Check that the app you want is actually running on the console, and that the IP is right. |
| Console shows "Status unknown" or offline | Confirm your device and console are on the same Wi-Fi or network. |
| Nothing is found on a guest or public network | Many routers block devices from talking to each other on guest Wi-Fi ("client isolation"). Use your main network. |
| The Linux AppImage opens an empty window | The app already switches off WebKit's newer renderer, which fixes this on most systems. If it still happens, start it from a terminal with `WEBKIT_DISABLE_COMPOSITING_MODE=1 ./PS5WebUI.AppImage` and tell us what the terminal prints. |
| Scan is slow or misses apps | Set **Scan speed** to *Slow network* in Settings. |

## How it works

- The scan makes short connection attempts to each listed port on your console's IP address. Anything that answers is shown.
- **Find my PS5** sends the console discovery message over UDP port 9302 on your local network and lists the consoles that reply.
- The app is built for home networks and only works with local network addresses.
- Your consoles, app list, pins, and settings are stored on your own device.

## Building it yourself

Everything builds on GitHub with no tools needed on your own machine. Builds run when you publish a release (a new `v*` tag) or when you start a workflow by hand from the **Actions** tab, and the files are kept as workflow artifacts. Publishing a release attaches the finished builds to it. The project is laid out like this:

| Folder or file | What it is |
|---|---|
| `web/` | The app interface, shared by every platform: `index.html` (the page), `style.css` and the `js/` folder (the page script, in numbered files that load in order) |
| `android/` | The Android app: a native shell around a WebView, with the tabbed browser. The code is `android/app/src/main/java/.../MainActivity.kt`; the icon files are under `android/app/src/main/res/` |
| `desktop/src-tauri/` | The Windows and Linux app ([Tauri 2](https://tauri.app/)). `src/main.rs` is the code, and `Cargo.lock` pins the exact versions of the libraries so every build is the same |
| `packaging/flatpak/` | Flatpak packaging files for Linux |
| `docs/screenshots/` | The pictures used in this README |
| `.github/workflows/` | The three build workflows (Android, Windows, Linux) and a check that runs on every push to `main` |
| `LICENSE` | The licence (MIT) |

Both the Android and desktop builds read the `web/` folder directly, so a change to the interface only has to be made once.

**Test builds.** Pushing a branch called `test-android`, `test-windows`, `test-linux` or `test-all` builds that platform and keeps the files as downloadable workflow artifacts, without making a release.

**Making a release.** Open **Releases → Draft a new release**, type a new tag such as `v0.1.0` under **Choose a tag**, add a title, and tap **Publish release**. The three workflows start by themselves and attach the Android, Windows and Linux files to that release when they finish, which takes a few minutes. Use a new tag, like `v0.2.0`, for every later release. The tag becomes the app's version (`v0.2.0` shows as 0.2.0 in Settings), so always count upwards.

**Signing the Android app.** Release APKs are signed with a private key that is never stored in the repository. Add these four values under **Settings → Secrets and variables → Actions**:

`KEYSTORE_BASE64` · `KEYSTORE_PASSWORD` · `KEY_ALIAS` · `KEY_PASSWORD`

If they're missing (for example in a fork), the build still works but uses a standard Android debug key.

## Built with

- A single HTML, CSS and JavaScript interface, with no frameworks and nothing to download at run time
- **Android:** Kotlin, using a WebView and a native tabbed browser
- **Windows and Linux:** Rust with [Tauri 2](https://tauri.app/)
- **Builds:** GitHub Actions

## Licence

Released under the [MIT licence](LICENSE). You are free to use, copy, change and share it, as long as the licence notice stays with it.

## Disclaimer

This is an independent, unofficial project. It isn't made by, affiliated with, or endorsed by Sony Interactive Entertainment. "PlayStation", "PS5" and the PlayStation symbols are trademarks of their respective owners. Screenshots may show third-party apps running on a console. Those apps and their artwork belong to their respective authors. Use it only with your own console and with apps you trust. The software is provided as is, without warranty.

---

<div align="center">

❤️ Made for the love of gaming by **Flump**

</div>

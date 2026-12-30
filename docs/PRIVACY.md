# Privacy Policy for Lembo

**Last Updated:** December 30, 2026  
**Application:** Lembo (formerly *Win Dynamic Island*) for Windows 10/11  
**Developer / Data Controller:** Domenico Placella  
**Distribution:** Microsoft Store (Windows 10/11)  
**Contact / Support Email:** domenico.placella@outlook.com

## 1. Overview

Lembo is a local-first desktop productivity bar for Windows 10 and Windows 11. **The developer does not operate backend servers, does not require a Lembo account, does not collect analytics or telemetry, does not serve advertisements, and does not sell or rent personal data.**

All personal information, preferences, and cached content are processed and stored locally on your Windows device. Data leaves your device only when you actively enable or use an optional online feature, in which case requests go directly from your device to the relevant third-party service.

---

## 2. Information Processed Locally on Your Device

To provide its integrated widgets, Lembo accesses the following data strictly on your device. None of this data is transmitted to the developer:

- **Application Preferences & Notes:** UI preferences, quick notes/to-dos, Pomodoro statistics, saved weather cities, and recent translation history (up to 10 entries) are stored in the app's local WebView2 `localStorage` (`wdi_*` keys).
- **Clipboard History (Optional Widget):** When enabled, a local Windows clipboard listener (`AddClipboardFormatListener`) captures copied text and, if enabled, images (`CF_DIB`) to disk (`clipboard_history.json` and `clipboard_images/`). Lembo includes automatic local masking for common sensitive patterns (such as OTP codes, API keys, JWT/Bearer tokens, passwords, and Luhn-valid payment card numbers) and optional automatic expiration (`2`, `5`, or `15` minutes).
- **Screenshots & Offline OCR:** Lembo monitors your chosen screenshot folder locally (`ReadDirectoryChangesW`) to display thumbnails. Text recognition (OCR) runs offline on your device via `Windows.Media.Ocr`.
- **Color Picker (On-Demand):** The screen eyedropper integrated in the *Screenshot* panel captures the screen pixel under your cursor strictly locally via Win32 GDI/User32 only when you activate it; nothing is saved to disk or transmitted except up to 12 recent color codes stored in local `localStorage`.
- **Microphone, Camera & Meetings:** Lembo checks Windows hardware status to display microphone/camera in-use indicators and offers a universal microphone mute button. The optional on-demand pre-call webcam mirror renders locally inside the app window and does not record, store, or upload video or audio.
- **System Telemetry, Media & Notifications:** CPU, RAM, disk, network speed/latency, battery status, Bluetooth peripheral battery levels (via Windows PnP), active media playback metadata/artwork (via Windows SMTC), on-demand audio spectrum data (via WASAPI loopback), recent local files, and local Windows notification previews (e.g., WhatsApp Desktop/Web) are read locally for display only.
- **Global Hotkeys, Window Focus & Cursor Position:** Used locally to detect fullscreen applications, bar hover interactions, and user-configured global keyboard shortcuts.
- **File Tools & Local Drag-and-Drop Shelf:** Image conversion, resizing, PDF operations, ZIP archiving, and temporary file staging run locally on your PC.
- **Local Audio Player & Playlist:** When you add local audio files or folders (`.mp3`, `.wav`, `.m4a`, `.aac`, `.ogg`, `.opus`, `.flac`, `.webm`), Lembo stores playlist metadata locally in `local_media_playlist.json` and serves selected files and embedded cover art strictly over an authenticated loopback server (`127.0.0.1` with a random per-session token). No local audio files are uploaded anywhere.
- **Local Wi-Fi / QR File Share (On-Demand):** When you explicitly start a LAN share session, Lembo opens a temporary HTTP server on your local network protected by a random URL token, with a 250 MB per-file upload limit and automatic expiration (`5`, `10`, or `30` minutes). Transferred files are saved locally in `%USERPROFILE%\Downloads\DynamicIsland\` (or the app data fallback folder). Because LAN share uses plain HTTP on your local network, use it only on trusted networks.
- **Bluetooth Device Manager (On-Demand):** When you open the Bluetooth secondary panel inside Quick Actions, Lembo runs local device discovery (`Windows.Devices.Enumeration`), supports inline custom pairing (`ConfirmOnly`, `ConfirmPinMatch`, `DisplayPin`, `ProvidePin`), toggles Classic audio profile connections (`bthprops.cpl` `BluetoothSetServiceState`), and removes paired devices on explicit user confirmation. Discovery stops automatically when you close the panel, turn Bluetooth off, or after 25 seconds. No device addresses or pairing codes are stored or sent off your PC.
- **Wi-Fi Network Manager (On-Demand):** When you open the Wi-Fi secondary panel inside Quick Actions, Lembo uses Windows' native `wlanapi.dll` on demand to list nearby Wi-Fi networks and saved profiles, trigger manual scans, connect/disconnect networks, and forget profiles on explicit user confirmation. When connecting to a new protected network, the entered security key is passed directly to Windows (`WlanSetProfile`) in memory and is never logged, stored, or transmitted by Lembo. On Windows 11 (24H2+), the OS may require Location access enabled for desktop apps to return nearby Wi-Fi scan results.
- **Downloads Monitor & Optional Chromium Progress (`total_bytes`):** Lembo locally watches your Windows `Downloads` folder (`ReadDirectoryChangesW`) for temporary browser files (`.crdownload`, `.part`, `.opdownload`, `.download`) to display downloaded size, estimated speed, and completion alerts. If you explicitly enable the optional *Exact download percentage (Chromium browsers)* setting (disabled by default), Lembo uses Windows' built-in `winsqlite3.dll` to open a temporary local copy of the Chromium `History` SQLite database (Google Chrome, Microsoft Edge, Brave, Opera, Opera GX, or Vivaldi) strictly to read `current_path`, `target_path`, `received_bytes`, `total_bytes`, and `state` for active downloads (`state NOT IN (1, 2)`). The temporary copy is deleted immediately after each read. No URLs, browsing history, cookies, or download records are stored or transmitted off your device.
- **Optional Backup Exports:** If you export settings, a local JSON file (`lembo-backup-YYYY-MM-DD.json`) is saved to your `Downloads` folder. It includes `wdi_*` preferences and selected system flags, and excludes your DeepL API key (`translator_config.json`) and Google OAuth tokens.

Local configuration and cache files are stored inside `%APPDATA%\com.architect.dynamicisland\` (including `settings.json`, `translator_config.json`, `google_client_config.json`, `google_oauth.json`, `google_contacts_cache.json`, `google_drive_filter.json`, `google_calendar_filter.json`, `clipboard_history.json`, `clipboard_images/`, `tvitalia_icons_cache.json`, `radiobrowser_catalog_cache.json`, `local_media_playlist.json`, and `store_reviews_cache.json`).

---

## 3. Optional Google Workspace Integration & Limited Use Disclosure

If you choose to connect your Google account via OAuth 2.0, Lembo communicates directly with Google APIs over HTTPS and requests the following scopes:

- `https://www.googleapis.com/auth/calendar.events` — read, create, edit, and delete Google Calendar events.
- `https://www.googleapis.com/auth/calendar.calendarlist.readonly` — read your calendar list and colors.
- `https://www.googleapis.com/auth/tasks` — read, create, update (including marking items completed/uncompleted), and delete your Google Tasks and view your task lists (up to 6 lists).
- `https://www.googleapis.com/auth/drive.readonly` — list recent Google Drive files and shared drives metadata for quick access.
- `https://www.googleapis.com/auth/contacts.readonly` — read Google Contacts to display favorites and quick-contact actions (cached locally in `google_contacts_cache.json`).
- `https://www.googleapis.com/auth/gmail.readonly` — retrieve your unread Gmail count.
- `https://www.googleapis.com/auth/userinfo.email` and `https://www.googleapis.com/auth/userinfo.profile` — display your connected account email and profile picture.

OAuth tokens (and any custom OAuth Client ID/Secret you enter) are stored locally on your device in `google_oauth.json` and `google_client_config.json` inside `%APPDATA%\com.architect.dynamicisland\`, encrypted at rest using **Windows DPAPI** (`CryptProtectData` / `CryptUnprotectData`, envelope `__wdiDpapiV1`) bound to your Windows user account. They are never sent to the developer.

**Google API Services User Data Policy — Limited Use:**  
Lembo's use and transfer to any other app of information received from Google APIs will adhere to the **Google API Services User Data Policy**, including the **Limited Use** requirements. Specifically:
- Google user data is used exclusively to display and operate the user-facing Google Workspace features you enable inside Lembo.
- Google user data is never sold, shared with data brokers, or used for advertising (including targeted or interest-based ads).
- Google user data is never used to train generalized artificial intelligence or machine learning models.
- No human (including the developer) reads your Google user data.

You can disconnect your account at any time in **Lembo Settings** (which removes local tokens) and revoke Lembo's access directly in your Google Account permissions settings (`myaccount.google.com/permissions`).

Existing connected accounts must select **Reconnect Google** (*Ricollega Google*) in **Lembo Settings** to grant the optional `tasks` permission; Calendar, Drive, Contacts, and Gmail continue working without re-authorization.

---

## 4. Third-Party Online Services Contacted by Optional Features

When you use online widgets, your device sends requests directly to the respective third-party providers (which may receive your IP address, standard HTTP headers such as the `Lembo` User-Agent, and the feature-specific input below):

- **Weather Forecasts:**
  - *Windows Location Services (`Geolocator`)* is checked first if permitted in Windows Settings to determine your coordinates locally.
  - If Windows Location is unavailable and no custom city is set, Lembo falls back (with user consent) to IP geolocation providers (`get.geojs.io`, `ipwho.is`, `ipapi.co`).
  - Coordinates or manually entered city names are sent to **Open-Meteo** (`api.open-meteo.com`, `geocoding-api.open-meteo.com`) to fetch forecasts.
- **Translator:**
  - Text you choose to translate is sent to **MyMemory** (default, no API key required; optional user-provided email) or **DeepL API** (only if you enter your own API key, stored locally in `translator_config.json` and encrypted at rest with Windows DPAPI).
  - Voice dictation invokes the built-in Windows dictation feature (`Win + H`), which is processed by Microsoft Windows according to Microsoft's privacy terms.
- **Media Lyrics, Web Radio & Station Logos:**
  - Track titles and artists (plus optional album and duration metadata) are sent to **LRCLIB** (`lrclib.net`) to look up synchronized lyrics.
  - Station discovery and fallback URL lookup contact **Radio-Browser** (`de1/nl1/at1.api.radio-browser.info`, cached locally for 48 hours).
  - Station icon synchronization downloads icons from the public **TVITALIA** GitHub repository (`maginetweb-arch/TVITALIA`, cached locally in `tvitalia_icons_cache.json`).
  - Audio streams connect directly (or via Lembo's local loopback proxy with no `Referer` header) to the third-party broadcaster URLs you play. Note that some radio stations offer unencrypted `http://` streams.
- **News & Radio Bulletins (RSS):**
  - When enabled, Lembo fetches RSS/podcast feeds and artwork/audio from **ANSA**, **Sky TG24**, and **Rai News** (cached locally for 10 minutes).
- **Feedback, Support & Microsoft Store Reviews (Optional Widget):**
  - When you open the **Reviews** (*Recensioni*) tab in the optional *Feedback & Support* (*Feedback e Supporto*) widget (disabled by default), Lembo fetches the public Microsoft Store product page (`https://apps.microsoft.com/detail/9PGLG0VFZ2R1`) to display publicly available ratings/reviews and caches the result locally for 24 hours in `store_reviews_cache.json`.
  - Submitting feedback, feature requests, or bug reports opens your own email client (`mailto:domenico.placella@outlook.com`) or a prefilled GitHub issue page (`github.com/doplacella/lembo/issues/new`); optional system diagnostics on bug reports contain only app version, OS build, architecture, monitor count, theme, and DPI/canvas dimensions, and are included only when you tick the checkbox.
- **Software Updates:**
  - Lembo is distributed exclusively through the **Microsoft Store**. Application updates are delivered and verified directly by the Microsoft Store under Microsoft's privacy terms; the app does not contact external update servers.

Each third-party service processes data under its own privacy policy.

---

## 5. Data Security

- **Encryption in transit:** Connections to Google APIs, Open-Meteo, LRCLIB, Radio-Browser, and HTTPS translation/news services use **HTTPS/TLS**.
- **Encryption at rest (Windows DPAPI):** Optional local credential files — `google_oauth.json` (OAuth tokens), `google_client_config.json` (optional custom OAuth Client ID/Secret), and `translator_config.json` (optional DeepL API key and MyMemory email) — are encrypted on disk using **Windows DPAPI** (`CryptProtectData` / `CryptUnprotectData` with `CRYPTPROTECT_UI_FORBIDDEN`, envelope `__wdiDpapiV1`), scoped to your current Windows user account inside `%APPDATA%\com.architect.dynamicisland\` (virtualized under the MSIX package folder). Any legacy plaintext JSON files are automatically migrated to DPAPI on read.
- **Other local files:** Configuration and cache files (such as `settings.json`, `google_contacts_cache.json`, `clipboard_history.json` with automatic sensitive-pattern masking, and WebView2 `localStorage`) likewise rely on your Windows user account permissions and OS-level disk encryption (such as BitLocker, if enabled).
- Keep your Windows user account password-protected and avoid running the temporary local Wi-Fi Share feature on untrusted public networks.

---

## 6. Data Retention, Deletion & Your Privacy Rights

Because Lembo stores data on your PC rather than developer servers, you have full, immediate control over retention and deletion:

- **Clear individual data:** Use in-app controls to clear clipboard history, notes, translation history, staged files, or disconnect your Google account.
- **Delete all local data:** Close Lembo and delete `%APPDATA%\com.architect.dynamicisland\` (and any exported backups or files in `%USERPROFILE%\Downloads\DynamicIsland\`).
- **Uninstall:** Remove Lembo via Windows *Installed apps* / *Apps & features* (and optionally delete the AppData folder above).
- **Revoke permissions:** Turn off microphone, camera, or location permissions at any time in Windows *Privacy & security* settings, or revoke Google access in your Google Account settings.

Depending on your jurisdiction (including the EU/EEA under the GDPR), you may have rights of access, rectification, erasure, restriction, portability, and objection. Because the developer does not hold or store your personal data on external servers, you can exercise most of these rights directly on your device; for any privacy questions or requests, contact **domenico.placella@outlook.com**. You also have the right to lodge a complaint with your local data protection authority (in Italy, the *Garante per la protezione dei dati personali*).

---

## 7. Children's Privacy

Lembo is a general-purpose desktop productivity utility and is not directed to children under 13 (or the applicable age of digital consent in your country). The developer does not knowingly collect personal information from children.

---

## 8. Changes to This Policy

This Privacy Policy will be updated as Lembo adds features or changes how data is handled. Any revisions will be posted at this URL with an updated **Last Updated** date.

---

## 9. Contact

If you have questions about this Privacy Policy or Lembo's data practices, please contact:

**Domenico Placella**  
Email: domenico.placella@outlook.com

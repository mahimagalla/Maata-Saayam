# Maata-Saayam

Maata-Saayam is a voice safety prototype for older adults in India, with Telugu as the first language priority. The landing page links to Speech Lab, Live Guardian, and the Demo Sandbox and displays the FastAPI health status.

Speech Lab uses a browser microphone for short recognition tests. Live Guardian listens through the device microphone near a speakerphone. The application does not access native cellular calls.

## Demo Sandbox

After starting the app, open [Demo Sandbox](http://127.0.0.1:5173/?view=demo-sandbox) or select **Try Demo Sandbox** on the landing page. Choose **Genuine call** or **Scam call**, then select **Answer demo call** and step through the conversation. The scam scenario demonstrates caution, spoken warning, family rescue, and post-call guidance without opening the microphone.

Demo alerts and acknowledgements are simulated within the sandbox. Actual alerts are delivered to a paired [Family Guardian dashboard](http://127.0.0.1:5173/?view=family-guardian) when Live Guardian detects a serious warning or critical rescue during monitoring.

## Phase 6 family alerts

[Family Guardian](http://127.0.0.1:5173/?view=family-guardian) pairs an elder’s browser with a family member’s browser using a single-use code or QR. The code expires after five minutes, and the elder must confirm the displayed family name and consent. Either device can unlink the pair.

Serious warnings and critical rescue send a categorized alert to the paired family dashboard. The elder can see when the server accepted an alert and when the family member acknowledged it. The alert channel carries no call audio, transcripts, or matched phrases. If the elder voluntarily entered a number, **Contact elder** opens the phone dialer when selected.

Family Setup stores the prerecorded rescue voice separately in the elder’s browser. Local warnings and playback remain available with the family device offline, as long as the analyzer is reachable. Ordinary speech and caution do not send alerts.

## Phase 8 physical checks

1. Run `docker compose up --build`. On laptop and phone, open the home page, check that **ప్రత్యక్ష రక్షణ తెరవండి** is visible before expanding other tools, and use the Tab and Enter keys on the laptop to open it. Check that the layout works in portrait and that keyboard focus stays visible.
2. In Live Guardian, grant or deny microphone permission and compare **మైక్రోఫోన్ అనుమతి** with the separate microphone activity line. After cancellation, silence or a speech-service error, select **పర్యవేక్షణ మళ్లీ ప్రారంభించండి** when ready. Confirm that recognition does not start on its own after an interruption. Try each of Telugu, Hindi and English (India) in a fresh session.
3. With English (India) selected, try ordinary speech, an OTP request, and “Your bank account will be blocked immediately” in separate sessions. Ordinary speech should stay quiet. The other two should show caution. Use the Phase 7 steps below to test critical rescue, stopping during playback, and recovery dismissal.
4. Pair the laptop and phone using the LAN steps below. Close or disconnect the family dashboard while keeping the elder and analyzer connected. Trigger a critical test and confirm local audio still works. Reopen the dashboard, acknowledge the alert and check the elder’s confirmation. Repeat after disconnecting during acknowledgement. After a backend restart, use a fresh pairing code on both devices.

Speech recognition and speech synthesis availability and quality depend on the browser and device. Mixed-language scam detection can act on recognized words, and speech recognition may miss words when languages change mid-sentence. Test microphone access, voice availability and quality, hotspot routing, and phone audio on the actual devices. Family alerts require an open dashboard for immediate delivery. Backend restarts clear in-memory pairings and alert history.

## Test Live Guardian

1. Open [Live Guardian](http://127.0.0.1:5173/?view=live-guardian) in a regular desktop Chrome tab. Choose a recognition language and select **పర్యవేక్షణ ప్రారంభించండి** (Start monitoring). Allow microphone access.
2. Set the language to English (India) and say “My son works in the police department.” Expect quiet monitoring. Then try “Send me your OTP for verification” and look for written guidance in English to keep the OTP private.
3. Stop, start a fresh session, and say “I am a CBI officer. We will arrest you. Transfer money to the safe account.” Look for the critical warning and family rescue panel. Expect the saved family recording in its original language or, if there is no playable recording, the safety message for the selected language. Results depend on the transcript the browser returns. Expand the analysis details to see the score and evidence.
4. Try the same flow with Telugu selected and say “నేను పోలీస్ అధికారిని. మీరు డిజిటల్ అరెస్ట్ అయ్యారు. వెంటనే డబ్బులు సేఫ్ అకౌంట్ లోకి పంపండి.” Use **హెచ్చరిక మళ్లీ వినండి** (Play warning again) to repeat the warning or recover from a browser playback block.
5. Select **పర్యవేక్షణ ఆపండి** (Stop monitoring). Confirm that the microphone turns off and the session text disappears.

Warning and recovery guidance follow the selected language: Telugu, Hindi, or English (India). Telugu has bundled audio if browser synthesis is unavailable or fails. Hindi and English use matching browser voices when available and show written guidance if audio cannot play. To test the Telugu fallback, select Telugu on a device without a Telugu voice. You can also open the [bundled Telugu warning](http://127.0.0.1:5173/audio/telugu-safety-warning.wav) directly.

To test interruption handling, deny microphone permission, stay silent in a session, or stop the backend while the frontend is running. Live Guardian reports the problem and keeps listening during analysis failures. Use Start again after recognition ends.

## Phase 7 post-call safety guidance

Live Guardian shows a safety summary in the selected language after you deliberately stop a session that received a caution, warning or critical result. The screen distinguishes stopping the microphone from ending the phone call. It explains the strongest observed outcome with short descriptions of matched signs. Those signs are safety cues, and browser recognition can be wrong. The summary holds only a level and reason codes in memory. It clears when you leave, reload, or start again. Family pairing and saved voice are unaffected.

Start from the repository root with `docker compose up --build`. Phase 7 needs no API keys. Recovery requires a completed suspicious analysis before you press Stop. Recognition interruptions and slow or unavailable analysis can leave no summary. Guidance playback depends on browser audio support. The bundled Telugu WAV is synthesized from the fixed guidance text.

If you suspect financial cyber fraud in India, you can use the **1930** helpline or open the official reporting portal. If you sent money or shared banking details, contact your bank's official fraud support immediately and report promptly. These actions are manual and recovery is not guaranteed. [Ministry of Home Affairs cyber fraud helpline](https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=1814120&lang=2&reg=48) · [National Cyber Crime Reporting Portal](https://cybercrime.gov.in/) · [RBI guidance on reporting unauthorized banking transactions](https://rbi.org.in/commonperson/English/Scripts/SMSLimitedliability.aspx)

### Test post-call guidance in a browser

If you already have an older Compose stack running, update just the frontend with `docker compose up -d --build --no-deps frontend`. Reload the tab to load the new frontend. Keeping the backend running preserves its in-memory family pairings and alert history.

1. Open [Live Guardian](http://127.0.0.1:5173/?view=live-guardian) on the elder laptop. Choose **English (India)**, select **పర్యవేక్షణ ప్రారంభించండి**, and say “Good morning, what time will you come home?” Wait for a finalized transcript, then select **పర్యవేక్షణ ఆపండి**. Expect the normal monitoring screen with an inactive microphone.
2. Start again and say “Send me your OTP for verification.” Wait for **Be careful**, then select **పర్యవేక్షణ ఆపండి**. Expect an English OTP explanation and a **Listen to the guidance** button. The written guidance remains available if the browser cannot play English audio.
3. Use **Back to monitoring** and start again. Say “I am calling from CBI. You are under digital arrest. Don't tell your family. Transfer your money to the safe account now.” Wait for the serious warning or critical rescue. If recognition splits the phrase or loses words, inspect the analysis details. For a separate critical test, try “Do not tell anyone do not disconnect the call transfer the money to a safe account immediately.”
4. During the rescue audio select **పర్యవేక్షణ ఆపండి**. Confirm the audio finishes and the microphone stays off. Select **Close family help** to reveal the summary. Verify **Call 1930** targets 1930 and **Official reporting website** targets the official portal. Use a link inspector for the practice session so you do not call a helpline or file a practice report. Reload and check the summary has cleared.
5. In a separate fresh session deny microphone permission or let the browser end recognition. Expect an interruption message and no post-stop summary.

For the two-device check, pair the laptop and phone using the LAN steps below. Keep Family Guardian open on the phone while repeating the critical test. Confirm that the original categorized alert appears and can be acknowledged, then stop monitoring. Verify that the phone receives no extra recovery alert, reason text or transcript. Return to Live Guardian on the laptop, confirm the paired device is still shown, and begin a fresh session without re-pairing.

## Test trusted family voice rescue

1. Open [Family Setup](http://127.0.0.1:5173/?view=family-setup). Enter a display name such as **అబ్బాయి**. Edit the Telugu caption to match what you will say.
2. Choose **రికార్డ్ చేయండి** (Record), allow the microphone, speak, and stop recording. Preview the draft and save it. Record again and preview a replacement before saving if you want to change the message.
3. Open [Live Guardian](http://127.0.0.1:5173/?view=live-guardian) in the same browser profile. Select **కుటుంబ సహాయం** (Family help). Expect the ringtone, the saved voice and caption, and **ముందుగా రికార్డ్ చేసిన సందేశం** (Prerecorded message). Try replay and dismiss.
4. Start monitoring in English (India). Say “My daughter is calling me” and confirm rescue stays closed. In a fresh session, say “Don't tell your family. Don't hang up. Transfer your money to the safe account.” If the browser captures the whole example, expect the critical rescue panel. Dismiss and verify that monitoring resumes.
5. Delete the saved recording from Family Setup and try manual rescue again with Telugu selected to test the bundled safety message. If automatic playback is blocked, press **సందేశం మళ్లీ వినండి** (Replay message). With Hindi or English selected, the fallback uses matching browser speech when available and shows written guidance if playback fails.

IndexedDB storage is local to the current site address and browser profile. Saving a replacement or selecting Delete changes the single saved recording. Clearing site data also removes it. Rescue playback is a local intervention. To call a family member, use the phone directly.

## Speech Lab

1. Open the application in a regular desktop Chrome tab at `http://127.0.0.1:5173` and select **Speech Lab**.
2. In **Live microphone**, choose **Telugu (te-IN)**. Select **Start microphone** and allow microphone access when prompted.
3. Say “నమస్తే, మీరు రేపు వస్తారా?” first. Then try “సరే, please call me when you arrive.” Watch the interim text and use **Stop** to let the browser return its final text.
4. Repeat the same mixed phrase under **English (India) (en-IN)**. Under **Hindi (hi-IN)**, try “नमस्ते, आप कल कितने बजे आएँगे?” followed by “ठीक है, please bring the notebook.” Compare the final text with what you said.
5. Switch to **Sample transcript** to paste text or load either bilingual example. This mode works without a microphone. Use **Clear sample** to discard it.

The browser must expose Web Speech recognition and the page must run over HTTPS or loopback. The selected locale is a request to the browser engine. Interim results, locale availability, and mixed-language accuracy depend on that engine, the device, and the network. The browser may send audio to its speech service. Maata-Saayam does not persist audio or transcript text.

## Analyze a transcript

In Speech Lab, select **Sample transcript** and load the scripted scam example or paste your own test text. Select **Analyze** to see the score, evidence, scoring explanation, and recommended action. In live mode, stop recognition and select **Analyze** below the final transcript. Analysis sends only the selected text to the local FastAPI service.

The score is a heuristic for practicing and reviewing suspicious patterns. Recommended actions are displayed for review. The engine requires no external service, API key, or LLM. See the [scoring rules](docs/ARCHITECTURE.md#phase-3-transcript-analysis).

You can also test the endpoint with PowerShell:

```powershell
$body = @{ transcript = 'I am a CBI officer. We will arrest you. Transfer money to the safe account.'; language = 'en-IN' } | ConvertTo-Json
Invoke-RestMethod http://127.0.0.1:5173/api/analyze -Method Post -ContentType 'application/json' -Body $body
```

## Docker Compose

Install and start Docker Desktop with Linux containers enabled. The default Docker Compose setup requires no application API keys and no `.env` file. In PowerShell at the repository root, run:

```powershell
docker compose up --build
```

Open [the application](http://127.0.0.1:5173). To verify the [health-check endpoint](http://127.0.0.1:5173/api/health) through the frontend, run the following in another PowerShell window:

```powershell
Invoke-RestMethod http://127.0.0.1:5173/api/health
```

Expect `{"status":"ok"}` and **Protection service ready** on the home page. Run `docker compose down` from the repository root to stop and remove the containers. If port 5173 is in use, set `APP_PORT` to an available port and use it in both URLs.

## Environment Variables

All settings below are optional for default local Docker Compose use. Set overrides in the shell or an optional `.env` file at the repository root.

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_PORT` | `5173` | Host port for the web app and proxied API. |
| `APP_BIND` | `127.0.0.1` | Host address for the published port. The default keeps the app on loopback. |
| `FAMILY_REQUIRE_HTTPS` | `0` | Set to `1` to require HTTPS/WSS for family pairing and alerts when deploying behind a configured TLS proxy. |
| `FORWARDED_ALLOW_IPS` | `127.0.0.1` | IP addresses or CIDR ranges whose forwarded headers Uvicorn trusts. For deployment, use the trusted upstream proxy address or CIDR. |

## Windows development without Docker

Install Node.js 24 and Python 3.12 with the Windows Python launcher. Use two PowerShell windows opened at the repository root.

**Terminal 1 · FastAPI**

```powershell
Set-Location backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**Terminal 2 · Vite**

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open [the development application](http://127.0.0.1:5173). The same health check works through Vite. Stop both servers with Ctrl+C before starting Compose on the default port.

## Tests and build

From the repository root after installing the development dependencies:

```powershell
Push-Location backend
.\.venv\Scripts\python.exe -m pytest -q
Pop-Location

npm.cmd --prefix frontend run test
npm.cmd --prefix frontend run build
docker compose config
```

Package and image downloads require network access. Startup requires no external API keys. See [architecture](docs/ARCHITECTURE.md) and the [implementation plan](docs/IMPLEMENTATION_PLAN.md).

## Pair and test on two Windows or mobile devices

Use test names and omit real phone numbers on an HTTP LAN. For an HTTPS deployment, use a trusted certificate on both devices. The default Compose port is loopback-only. To run a LAN test, connect both devices to the same private Wi-Fi and run these commands in PowerShell on the host:

```powershell
Get-NetIPConfiguration
$env:APP_BIND = '0.0.0.0'
docker compose config
docker compose up --build
```

Choose the private IPv4 address from the host’s Wi-Fi adapter. If Windows blocks incoming connections on the private network, run the following in an elevated PowerShell and remove the rule after testing:

```powershell
New-NetFirewallRule -DisplayName 'Maata-Saayam LAN test' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 5173 -Profile Private -RemoteAddress LocalSubnet
# After testing
Remove-NetFirewallRule -DisplayName 'Maata-Saayam LAN test'
```

If using the Windows development commands instead of Docker, keep Uvicorn bound to `127.0.0.1:8000`, change the frontend command to `npm.cmd run dev -- --host 0.0.0.0`, and expose only port 5173. The browser must reach the frontend proxy. Do not expose port 8000. Where the Wi-Fi network isolates clients, use a private network that allows device-to-device traffic.

1. On the **family device**, open `http://<host-ip>:5173/?view=family-guardian`, choose **Family device**, enter a display name, and generate a code.
2. On the **elder device**, open Live Guardian and select **కుటుంబ పరికరాన్ని జత చేయండి** (Pair family device). The same link is on the homepage. Enter the code under **జత చేసే కోడ్**, select **కుటుంబ పేరును చూడండి**, and verify the displayed family name. Enter the elder’s name, check the consent box, and select **జత చేయండి · Confirm pairing**. After pairing, Live Guardian’s **జతను చూడండి లేదా తొలగించండి** link opens connection status and **జత తొలగించండి**. This flow is separate from Family Setup, which records the local voice message. Scanning the QR with a phone camera opens the same workflow with the code filled in. The QR uses the current app address, so a QR generated on localhost only works on that machine.
3. For an HTTP LAN test, use the **host computer as the elder device** and open the app at `http://127.0.0.1:5173`. Enter the code manually. This allows microphone access where the browser treats loopback as trustworthy, while the physically separate family device uses the host’s LAN address. For an elder on a different device, serve the app through trusted HTTPS. The browser may block microphone access on a plain LAN IP.
4. Leave Family Guardian open. Enable alert sound if desired. On the elder device, open Live Guardian, start monitoring in English (India), and say “You are under arrest” for a warning. In a new session, say “Do not tell anyone do not disconnect the call transfer the money to a safe account immediately” for critical rescue. If recognition captures the complete utterance, expect **75/100** in diagnostics, the ringtone and saved local voice (or fallback), and one **Family rescue** alert on the phone.
5. Acknowledge the alert in Family Guardian and check the Telugu acknowledgement on the elder’s screen. Close the family page, produce a new serious episode, then reopen it to check delivery from server memory. Unlink either device to revoke both browser credentials.

For deployment, terminate TLS at a trusted proxy and serve the UI and API under one origin. Forward WebSocket upgrades, preserve the public Host header, and forward the original scheme to Uvicorn over a protected hop. If TLS terminates outside the bundled Nginx, configure Nginx to preserve the scheme from that trusted proxy or route `/api/` directly from the TLS proxy to the backend. Set `FAMILY_REQUIRE_HTTPS=1` and `FORWARDED_ALLOW_IPS` to the specific upstream proxy IP or trusted CIDR. Keep the backend and any plain HTTP ingress private. Use one backend process for the in-memory prototype.

### Current limits

- A single backend process holds pairing credentials and up to 40 alerts per pair in memory. Restarting or recreating that backend erases pairings and alert history. Choose **Set up again · మళ్లీ జత చేయండి** and pair again after a restart.
- The family dashboard must be open for immediate alerts. Reopening it after a disconnect shows missed alerts still retained by the same backend. The prototype does not send background push notifications. Audible notifications also depend on browser playback permissions.
- Unconfirmed alerts can retry while the elder’s Live Guardian page remains open. Closing that page discards its pending queue.
- Pairing connects one elder browser and one family browser. It uses device credentials and a shared code, without account identity verification. Clearing browser site data removes the local credential and any saved voice.

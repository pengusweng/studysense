# StudySense synthetic demonstration

The EMPATHY demonstration runs on localhost. It serves four fictional daily feature rows through the original fitted classifier and decision policy. Examples 901–903 produce uncertain estimates, and example 904 has insufficient evidence. StudySense defers all four. The examples are designed for a product walkthrough and are independent of the held-out research evaluation.

## Set up

Use Python 3.12 and Node.js 24. From the repository root, create and activate a virtual environment. On Windows PowerShell:

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r api/requirements.txt
npm ci --prefix web
npm ci --prefix demo
npm exec --prefix demo -- playwright install chromium
```

Place the approved team copy of `studysense_profile_classifier.joblib` in `models/`. The launcher checks SHA-256 `86045b9fdbd5f9f2b0ab0ecd6816c430d10245d1665ad095844282d2d40f08c5` before deserializing it. The repository keeps the fitted binary in the team's artifact channel. Setup uses no historical CSV exports, database credentials, or training run. The Next.js production build needs access to the project's Google Fonts on a fresh installation.

## Verify and present

```powershell
.venv\Scripts\python.exe demo/run_demo.py
```

The command builds the synthetic frontend in `web/.next-synthetic` and starts the web app on port `3105` and FastAPI on `8105`, both on `127.0.0.1`. It tests the actual model and API through the same-origin proxy, runs Chromium, saves evidence in a new `demo/evidence/verification-*` directory, and stops both processes.

For a presentation after verification, run:

```powershell
.venv\Scripts\python.exe demo/run_demo.py --serve --skip-browser
```

Open `http://127.0.0.1:3105` in a fresh browser tab. Select **Open the demo**, choose whether to allow optional check-ins, and open **Study Session**. Use **View research details** to show what deferral means. Switch to **Synthetic Student 4** via **Change demo record** to show missing evidence. Use **Ask for support** to choose **Remembering information** and try **Recall practice**. Start, pause, resume and end the session. If check-ins are enabled, the first pause offers an optional question by default. **Focused. Leave me be.** keeps the remainder of that session quiet. The question can also be skipped or timed for the end in **Preferences**. Press Ctrl+C in the terminal to stop both services.

The demo uses simulated feature inputs. It has no live wearable connection. The response service runs locally and handles answers to make immediate decisions. Research event collection is disabled, and the API rejects event submissions with HTTP 403. Session preferences are held in the current browser visit. Use the synthetic configuration for public presentation.

## Individual checks

```powershell
.venv\Scripts\python.exe -m pytest -q api/tests
npm test --prefix web
```

While the launcher is running with `--serve --skip-browser`, repeat the live checks in another terminal:

```powershell
.venv\Scripts\python.exe -m pytest -q demo/test_synthetic_demo.py
npm test --prefix demo
```

The Playwright report and screenshots are local evidence. The browser suite checks five viewport sizes, keyboard focus and dialog dismissal, reduced motion, and native Chromium page zoom at 200% and 400%. A deliberate connection failure exercises the unavailable state. Normal browser checks and the API suite send requests to the live demo services.

Set `DEMO_CHROMIUM_EXECUTABLE` to the executable path of an existing Chromium installation if installing Playwright's Chromium build is impractical. Native zoom requires Chromium that supports unpacked extensions in headless mode.

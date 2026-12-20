# CrickCut AI — Cricket Auto-Edit Studio, Bat-Crack Sync & Colab Render Planner

Mobile-first PWA for cricket creators to detect sharp bat-on-ball crack transients, align music bass drops, direct comeback edits with FreeLLMAPI vision models (`/v1/chat/completions`, `model: "auto"`), preview 9:16 FX live with Shorts/Reels safe zones, and export a versioned `edit_plan.json` + companion Google Colab 1080p60 Python renderer.

## Local Development

```bash
npm install
npm run dev
npm run build
```

## Termux + FreeLLMAPI Setup

1. Start FreeLLMAPI in Termux (for example on `http://localhost:3001/v1` or `http://127.0.0.1:31415/v1`).
2. Open CrickCut AI → **Settings** icon → choose **Local / Custom**.
3. Enter your Base URL and API key (stored only in `localStorage` on your device — excluded from Vault backup exports).
4. Tap **Test Connection (GET /models)**.
5. If opened from `https://*.vercel.app` trying to reach a non-localhost LAN IP (`http://192.168.x.x:3001`), browsers block mixed content. Use `localhost` on the same phone, an HTTPS tunnel, enable CORS on FreeLLMAPI, or use **Manual Copy-Paste / Smart Rule Director**.

## GitHub + Vercel Deploy (Optional Server Proxy)

1. Push this repo to GitHub and import into Vercel.
2. `vercel.json` routes `/api/*` to serverless functions and rewrites frontend paths to `/index.html`.
3. Optionally configure Vercel environment variables (see `.env.example`):
   - `FREELLMAPI_BASE_URL`
   - `FREELLMAPI_API_KEY`
   - `APP_PASSCODE` (optional)

## Google Colab 1080p60 Rendering

1. Export `edit_plan.json` and `render_cricket_edit.py` from the **Export** tab.
2. Place your video, music, `edit_plan.json`, and `render_cricket_edit.py` inside `/content/drive/MyDrive/CrickCut/`.
3. In Google Colab:

```python
from google.colab import drive
drive.mount('/content/drive')
!pip install -q opencv-python-headless pillow librosa soundfile
!python /content/drive/MyDrive/CrickCut/render_cricket_edit.py
```

The companion renderer uses OpenCV float-precision `cv2.warpAffine` transforms (avoiding integer `zoompan` jitter), RGB channel splits, dark-to-gold grading, anti-aliased Pillow captions, and FFmpeg audio mastering with explicit `alimiter=...:level=disabled`.

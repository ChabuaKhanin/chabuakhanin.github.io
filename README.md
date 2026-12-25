# Chao Khanin Tipomia

All-in-one, 100% offline-first browser studio featuring **46 Audio, PDF, Image & Smart Utility tools** — zero server uploads.

## Live Site
- **GitHub Pages:** https://chabuakhanin.github.io/
- **Custom Domain:** https://chao-khanin-tipomia.in/

## Features
- **Audio (6):** Cutter, Merger, Compressor, Converter, Video to MP3, Voice Recorder
- **PDF Suite (22):** Merge, Split, Remove/Extract/Organize Pages, Scan to PDF, Compress, Repair, OCR, JPG/Word/PPT/Excel/HTML ↔ PDF, Sign PDF, Watermark PDF, Page Numbers, Protect/Unlock PDF (AES-256)
- **Image Suite (14):** Compress, Upscale, Remove BG, Meme Generator, Photo Editor, Resize, Crop, Rotate, Convert to/from JPG, HTML to Image, Watermark, Blur Face, Before/After Slider
- **Utilities (4):** Exam Photo & Signature Maker (Exact KB target), UPI QR Code Generator, QR Scanner, ZIP Creator & Extractor
- **Extras:** English / हिंदी toggle, ★ Pinned Favorites, Smart Tool Chaining ("Next Step"), PWA Install button, Clean SEO URLs (`vercel.json` + `404.html`) + `sitemap.xml` + `robots.txt`, Privacy / Terms / Contact modals, and "Buy Me a Chai" UPI QR modal.

## Customize Your Details
Edit `window.SITE_CONFIG` at the top of `extra-tools.js` to set your own:
- `domain`
- `upiId` (for "Buy Me a Chai")
- `contactEmail`
- `adsenseClient` (optional)

## Connecting `chao-khanin-tipomia.in`
### Option A — Via Vercel (Zero DNS Changes Required)
`chao-khanin-tipomia.in` already points to Vercel (`216.198.79.1` & `www` → `vercel-dns-017.com`). Simply import `ChabuaKhanin/chabuakhanin.github.io` in Vercel and attach `chao-khanin-tipomia.in` (or a subdomain like `tools.chao-khanin-tipomia.in`). `vercel.json` is pre-configured for HTTP 200 clean SEO routes.

### Option B — Via GitHub Pages (GoDaddy DNS)
1. In GitHub repo **Settings → Pages → Custom domain**, enter `chao-khanin-tipomia.in` and check **Enforce HTTPS**.
2. At GoDaddy DNS settings, replace Vercel records with:
   - 4 `A` records pointing `@` to:
     - `185.199.108.153`
     - `185.199.109.153`
     - `185.199.110.153`
     - `185.199.111.153`
   - 1 `CNAME` record pointing `www` to `chabuakhanin.github.io` (or `tools` → `chabuakhanin.github.io` for a subdomain)

## Adding More Tools Later
Because the site is pure HTML/CSS/JS connected to GitHub Pages, simply push any updates to the `main` branch and GitHub Pages automatically redeploys live in ~30 seconds!

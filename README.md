# Chao Khanin Tipomia

All-in-one, 100% offline-first browser studio featuring **46 Audio, PDF, Image & Smart Utility tools** — zero server uploads.

## Live Site
Hosted on **GitHub Pages**: https://chabuakhanin.github.io/

## Features
- **Audio (6):** Cutter, Merger, Compressor, Converter, Video to MP3, Voice Recorder
- **PDF Suite (22):** Merge, Split, Remove/Extract/Organize Pages, Scan to PDF, Compress, Repair, OCR, JPG/Word/PPT/Excel/HTML ↔ PDF, Sign PDF, Watermark PDF, Page Numbers, Protect/Unlock PDF (AES-256)
- **Image Suite (14):** Compress, Upscale, Remove BG, Meme Generator, Photo Editor, Resize, Crop, Rotate, Convert to/from JPG, HTML to Image, Watermark, Blur Face, Before/After Slider
- **Utilities (4):** Exam Photo & Signature Maker (Exact KB target), UPI QR Code Generator, QR Scanner, ZIP Creator & Extractor
- **Extras:** English / हिंदी toggle, ★ Pinned Favorites, Smart Tool Chaining ("Next Step"), PWA Install button, Clean SEO URLs + `sitemap.xml` + `robots.txt`, Privacy / Terms / Contact modals, and "Buy Me a Chai" UPI QR modal.

## Customize Your Details
Edit `window.SITE_CONFIG` at the top of `extra-tools.js` to set your own:
- `domain`
- `upiId` (for "Buy Me a Chai")
- `contactEmail`
- `adsenseClient` (optional)

## Connect Your Own Custom Domain (Free on GitHub Pages)
1. In GitHub repo **Settings → Pages → Custom domain**, enter your domain (e.g., `yourdomain.com`) and check **Enforce HTTPS**.
2. At your domain registrar DNS settings, add:
   - 4 `A` records pointing `@` to:
     - `185.199.108.153`
     - `185.199.109.153`
     - `185.199.110.153`
     - `185.199.111.153`
   - 1 `CNAME` record pointing `www` to `chabuakhanin.github.io`
3. Update `SITE_CONFIG.domain`, `sitemap.xml`, `robots.txt`, and `<link rel="canonical">` in `index.html` / `404.html`.

## Adding More Tools Later
Because the site is pure HTML/CSS/JS connected to GitHub Pages, simply push any updates to the `main` branch and GitHub Pages automatically redeploys live in ~30 seconds!

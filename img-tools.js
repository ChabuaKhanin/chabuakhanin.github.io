(() => {
  'use strict';

  const fmtBytes = (b) => {
    if (!Number.isFinite(b) || b < 0) return '0 B';
    if (b < 1024) return `${b} B`;
    if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1048576).toFixed(2)} MB`;
  };
  const safeName = (n) => (n || 'image').replace(/\.[^/.]+$/, '').replace(/[^\w\- ]+/g, '_').trim().slice(0, 54) || 'image';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const toast = (m, t = 'info', ms = 2500) => {
    const w = document.getElementById('toastContainer');
    if (!w) return;
    w.innerHTML = '';
    const el = document.createElement('div');
    el.className = `toast ${t}`;
    el.textContent = m;
    w.appendChild(el);
    setTimeout(() => {
      if (!el.parentNode) return;
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 0.18s ease, transform 0.18s ease';
      setTimeout(() => el.remove(), 200);
    }, ms);
  };

  /* ---------- Crisp SVG Icons ---------- */
  const I = {
    compress: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 9 6-6M15 9h5M15 9V4M9 15l-6 6M9 15H4M9 15v5"/></svg>',
    upscale: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>',
    bgremove: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18M12 3v18"/><circle cx="8" cy="8" r="2"/></svg>',
    meme: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>',
    editor: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    resize: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 15h6V9"/></svg>',
    crop: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/></svg>',
    rotate: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>',
    convert: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>',
    html: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
    watermark: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
    blur: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/><path d="M2 8h2M20 8h2"/></svg>',
  };

  /* ---------- Complete 13 Image Tools Registry ---------- */
  const IMG_TOOL_LIST = [
    // OPTIMIZE
    { id: 'compress-img', cat: 'img-optimize', title: 'Compress IMAGE', accent: '#16a34a', soft: 'var(--green-soft)', badge: 'Batch ZIP', desc: 'Compress JPG, PNG, and WebP images while preserving visual sharpness — supports multiple images.', icon: I.compress },
    { id: 'upscale-img', cat: 'img-optimize', title: 'Upscale', accent: '#22c55e', soft: 'rgba(34,197,94,0.13)', badge: '2× / 4×', desc: 'Enlarge low-res images up to 4× with smooth resampling and unsharp-mask edge enhancement.', icon: I.upscale },
    { id: 'remove-bg', cat: 'img-optimize', title: 'Remove background', accent: '#15803d', soft: 'rgba(21,128,61,0.13)', badge: 'Transparent', desc: 'Click any background color to remove it cleanly with tolerance & edge-feather controls → PNG.', icon: I.bgremove },

    // CREATE
    { id: 'meme-gen', cat: 'img-create', title: 'Meme generator', accent: '#9333ea', soft: 'rgba(147,51,234,0.13)', badge: 'Viral', desc: 'Create classic or modern memes with bold outlined top & bottom captions, custom colors, and fonts.', icon: I.meme },
    { id: 'photo-editor', cat: 'img-create', title: 'Photo editor', accent: '#a855f7', soft: 'var(--purple-soft)', badge: 'Studio', desc: 'Tune brightness, contrast, saturation, blur, grayscale, sepia, vignette, and draw freehand.', icon: I.editor },

    // MODIFY
    { id: 'resize-img', cat: 'img-modify', title: 'Resize IMAGE', accent: '#0284c7', soft: 'rgba(2,132,199,0.13)', badge: 'Pixels / %', desc: 'Resize photos by exact pixel width/height, percentage scale, or Instagram/YouTube presets.', icon: I.resize },
    { id: 'crop-img', cat: 'img-modify', title: 'Crop IMAGE', accent: '#0ea5e9', soft: 'rgba(14,165,233,0.13)', badge: 'Interactive', desc: 'Drag directly on the image to crop freely or lock 1:1, 16:9, 4:3, and 9:16 aspect ratios.', icon: I.crop },
    { id: 'rotate-img', cat: 'img-modify', title: 'Rotate IMAGE', accent: '#06b6d4', soft: 'rgba(6,182,212,0.13)', badge: 'Flip & Angle', desc: 'Rotate 90° left/right, 180°, flip horizontally or vertically, or straighten with a fine angle slider.', icon: I.rotate },

    // CONVERT
    { id: 'convert-to-jpg', cat: 'img-convert', title: 'Convert to JPG', accent: '#eab308', soft: 'rgba(234,179,8,0.14)', badge: 'Batch ZIP', desc: 'Convert PNG, WebP, GIF, BMP, or SVG images into crisp JPG files with custom quality & background.', icon: I.convert },
    { id: 'convert-from-jpg', cat: 'img-convert', title: 'Convert from JPG', accent: '#ca8a04', soft: 'rgba(202,138,4,0.14)', badge: 'PNG / WebP', desc: 'Convert JPG photos into lossless PNG or modern WebP format — single file or batch ZIP download.', icon: I.convert },
    { id: 'html-to-img', cat: 'img-convert', title: 'HTML to IMAGE', accent: '#d97706', soft: 'rgba(217,119,6,0.14)', badge: 'Web → PNG', desc: 'Paste HTML code or upload an .html file, preview it live, and capture a crisp PNG or JPG snapshot.', icon: I.html },

    // SECURITY
    { id: 'watermark-img', cat: 'img-security', title: 'Watermark IMAGE', accent: '#2563eb', soft: 'var(--blue-soft)', badge: 'Text / Logo', desc: 'Stamp custom text or logo watermarks with 9-grid position, tiled repeat, opacity, and rotation.', icon: I.watermark },
    { id: 'blur-face', cat: 'img-security', title: 'Blur face', accent: '#1d4ed8', soft: 'rgba(29,78,216,0.13)', badge: 'Privacy', desc: 'Protect privacy by dragging blur, pixelate, or blackout boxes over faces — plus auto-detect where supported.', icon: I.blur },
  ];

  const IMG_TOOL_MAP = Object.fromEntries(IMG_TOOL_LIST.map((t) => [t.id, t]));

  /* ---------- Image Load & Sample Generators ---------- */
  const loadImageEl = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image.'));
    img.src = src;
  });

  const fileToDataUrl = (file) => new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });

  const canvasToBlob = (canvas, type = 'image/png', quality = 0.9) =>
    new Promise((resolve) => canvas.toBlob(resolve, type, quality));

  /* Crisp unsharp-mask convolution for Upscale */
  function sharpenCanvas(ctx, w, h, amount = 0.45) {
    if (amount <= 0 || w * h > 4000000) return; // guard extreme memory
    const src = ctx.getImageData(0, 0, w, h);
    const dst = ctx.createImageData(w, h);
    const d = src.data;
    const o = dst.data;
    const k = amount;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
          o[i] = d[i]; o[i + 1] = d[i + 1]; o[i + 2] = d[i + 2]; o[i + 3] = d[i + 3];
          continue;
        }
        const up = ((y - 1) * w + x) * 4;
        const dn = ((y + 1) * w + x) * 4;
        const lf = (y * w + (x - 1)) * 4;
        const rt = (y * w + (x + 1)) * 4;
        for (let c = 0; c < 3; c++) {
          const val = d[i + c] * (1 + 4 * k) - k * (d[up + c] + d[dn + c] + d[lf + c] + d[rt + c]);
          o[i + c] = clamp(Math.round(val), 0, 255);
        }
        o[i + 3] = d[i + 3];
      }
    }
    ctx.putImageData(dst, 0, 0);
  }

  /* Built-in vibrant sample photo (clean portrait/subject on solid studio backdrop!) */
  async function createSamplePhoto(mode = 'portrait', fileName = 'chao_sample_photo.png') {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 675;
    const ctx = c.getContext('2d');

    if (mode === 'subject') {
      // Flat bright backdrop ideal for testing Remove background!
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(0, 0, c.width, c.height);
      // Subject card/circle
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(450, 320, 175, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e5322d';
      ctx.beginPath(); ctx.arc(450, 320, 140, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(365, 290, 22, 60);
      ctx.fillRect(403, 255, 22, 130);
      ctx.fillRect(441, 225, 22, 190);
      ctx.fillRect(479, 260, 22, 120);
      ctx.fillRect(517, 290, 22, 60);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CHAO STUDIO', 450, 560);
    } else {
      // Scenic sunset gradient + stylized person for Blur Face / Photo Editor / Meme / Crop
      const sky = ctx.createLinearGradient(0, 0, 0, 480);
      sky.addColorStop(0, '#1e3a8a');
      sky.addColorStop(0.5, '#7c3aed');
      sky.addColorStop(1, '#f97316');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 900, 675);

      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(690, 190, 68, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#312e81';
      ctx.beginPath();
      ctx.moveTo(0, 480); ctx.lineTo(220, 310); ctx.lineTo(440, 450);
      ctx.lineTo(650, 330); ctx.lineTo(900, 470); ctx.lineTo(900, 675); ctx.lineTo(0, 675);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 515, 900, 160);

      // Stylized smiling avatar/face (so Blur Face has a clear target!)
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.arc(320, 475, 118, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#f1c27d';
      ctx.beginPath(); ctx.arc(320, 320, 86, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(320, 290, 88, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(290, 322, 9, 0, Math.PI * 2); ctx.arc(350, 322, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(320, 342, 28, 0.2, Math.PI - 0.2); ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('Chao Khanin Tipomia', 52, 62);
      ctx.font = '18px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText('Offline Image Studio • Sample Photo', 52, 92);
    }

    const blob = await canvasToBlob(c, 'image/png', 0.92);
    return new File([blob], fileName, { type: 'image/png' });
  }

  /* ---------- Main Image Tools Controller ---------- */
  const ImgTools = {
    list: IMG_TOOL_LIST,
    map: IMG_TOOL_MAP,
    activeId: null,
    state: {},
    resultUrl: null,

    open(toolId) {
      const tool = this.map[toolId];
      if (!tool) return;
      if (this.resultUrl) { window.AudioEngine.revokeUrl(this.resultUrl); this.resultUrl = null; }
      this.activeId = toolId;
      this.state = {
        files: [],
        img: null,
        srcUrl: '',
        fileName: 'image.png',
        origSize: 0,
        // Tool specific
        quality: 75,
        bgColor: '#ffffff',
        targetFmt: 'image/png',
        scale: 2,
        sharpen: 0.45,
        removeColor: null, // [r,g,b]
        tolerance: 38,
        feather: 14,
        memeTop: 'WHEN YOUR TOOLS WORK',
        memeBottom: '100% OFFLINE',
        memeSize: 54,
        memeColor: '#ffffff',
        memeStroke: '#000000',
        edits: { brightness: 100, contrast: 100, saturate: 100, hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0, vignette: 0 },
        brushOn: false,
        brushColor: '#e5322d',
        brushSize: 8,
        strokes: [], // array of { color, size, pts: [{x,y}] }
        rotDeg: 0,
        fineAngle: 0,
        flipH: false,
        flipV: false,
        crop: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 },
        cropAspect: 'free',
        wmMode: 'text',
        wmText: '© Chao Khanin Tipomia',
        wmColor: '#ffffff',
        wmSize: 38,
        wmOpacity: 0.72,
        wmPos: 'br', // tl,tc,tr,ml,mc,mr,bl,bc,br,tile
        wmRot: -20,
        wmLogoImg: null,
        blurBoxes: [], // { x, y, w, h } normalized 0..1
        blurMode: 'blur', // blur | pixelate | black
        blurStrength: 18,
      };

      const section = document.getElementById('view-img-tool');
      section.style.setProperty('--tool-accent', tool.accent);
      section.style.setProperty('--tool-soft', tool.soft);
      this.renderShell(tool);
      window.App.go('img-tool');
      if (window.SeoRouter && window.SeoRouter.pushByTool) window.SeoRouter.pushByTool('img', toolId);
    },

    renderShell(tool) {
      const host = document.getElementById('img-tool-host');
      const isBatch = ['compress-img', 'convert-to-jpg', 'convert-from-jpg'].includes(tool.id);
      const isHtml = tool.id === 'html-to-img';
      const accept = isHtml ? '.html,.htm,text/html' : tool.id === 'convert-from-jpg' ? 'image/jpeg,.jpg,.jpeg' : 'image/*';

      host.innerHTML = `
        <div class="tool-header">
          <div class="tool-header-icon">${tool.icon}</div>
          <h1>${esc(tool.title)}</h1>
          <p>${esc(tool.desc)}</p>
        </div>

        <div id="img-dropzone" class="dropzone-card">
          <input id="img-file-input" type="file" accept="${accept}" ${isBatch ? 'multiple' : ''} class="hidden" />
          <div class="drop-icon-circle">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          </div>
          <div><button type="button" class="dropzone-btn" id="img-select-btn">${isBatch ? 'Select Images' : isHtml ? 'Select HTML File' : 'Select Image'}</button></div>
          <div class="dropzone-hint">or drag and drop ${isBatch ? 'one or more images' : 'your file'} here</div>
          <div class="dropzone-formats">${isHtml ? 'HTML • HTM — or paste markup directly' : 'JPG • PNG • WEBP • GIF • BMP • 100% Local Processing'}</div>
          ${isHtml ? `<div style="margin-top:16px;" onclick="event.stopPropagation()"><button type="button" class="btn-ghost" id="img-html-paste">Paste HTML directly →</button></div>` : ''}
          <div class="sample-row" onclick="event.stopPropagation()">
            <span style="font-size:13px;color:var(--text-muted);">No image handy?</span>
            <button type="button" class="btn-ghost" id="img-demo-btn">${isHtml ? 'Load sample card HTML' : isBatch ? 'Load 2 sample images' : 'Try with sample photo'}</button>
          </div>
        </div>

        <div id="img-workspace" class="workspace hidden"></div>
        <div id="img-result" class="result-card hidden"></div>
      `;

      const dz = document.getElementById('img-dropzone');
      const inp = document.getElementById('img-file-input');
      document.getElementById('img-select-btn').onclick = (e) => { e.stopPropagation(); inp.click(); };
      dz.onclick = () => inp.click();
      inp.onchange = () => { if (inp.files && inp.files.length) this.handleFiles(Array.from(inp.files)); inp.value = ''; };
      ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('dragover'); }));
      ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('dragover'); }));
      dz.addEventListener('drop', (e) => { const fs = Array.from(e.dataTransfer.files || []); if (fs.length) this.handleFiles(fs); });
      document.getElementById('img-demo-btn').onclick = () => this.loadDemo();
      const hp = document.getElementById('img-html-paste');
      if (hp) hp.onclick = () => this.openHtmlToImg('<div style="padding:28px;background:#0f172a;color:#fff;border-radius:16px;font-family:sans-serif;"><h1>Chao Khanin Tipomia</h1><p style="opacity:.85;">Edit this HTML and export a sharp PNG or JPG.</p></div>', 'snippet.html');
    },

    resetWorkspace() { this.open(this.activeId); },

    showWorkspace(html) {
      document.getElementById('img-dropzone').classList.add('hidden');
      document.getElementById('img-result').classList.add('hidden');
      const ws = document.getElementById('img-workspace');
      ws.innerHTML = html;
      ws.classList.remove('hidden');
    },

    showResult({ title, filename, blob, ext, info, origSize = 0, showSavings = false, previewImg = true }) {
      if (this.resultUrl) window.AudioEngine.revokeUrl(this.resultUrl);
      this.resultUrl = window.AudioEngine.trackUrl(URL.createObjectURL(blob));
      if (window.Chain) {
        window.Chain.lastBlob = blob;
        window.Chain.lastName = filename;
      }
      let chainHtml = '';
      if (window.Chain && blob.type.startsWith('image/')) {
        const items = [];
        items.push({ lbl: '🪪 Exam Photo KB', run: "Chain.toPro('exam-photo')" });
        if (this.activeId !== 'watermark-img') items.push({ lbl: '💧 Watermark Image', run: "Chain.toImg('watermark-img')" });
        if (this.activeId !== 'blur-face') items.push({ lbl: '🫣 Blur Face', run: "Chain.toImg('blur-face')" });
        if (this.activeId !== 'crop-img') items.push({ lbl: '✂ Crop Image', run: "Chain.toImg('crop-img')" });
        items.push({ lbl: '📄 JPG to PDF', run: "Chain.toPdf('jpg-to-pdf')" });
        chainHtml = window.Chain.bar(items.slice(0, 4));
      }

      const savedBytes = origSize ? origSize - blob.size : 0;
      const savedPct = origSize ? Math.round((savedBytes / origSize) * 100) : 0;
      let stats = '';
      if (showSavings && origSize > 0) {
        const ratio = clamp((blob.size / origSize) * 100, 3, 100);
        stats = `
          <div class="result-stats">
            <span>${fmtBytes(origSize)}</span><span>→</span><span>${fmtBytes(blob.size)}</span>
            <span class="stat-save">${savedPct > 0 ? `${savedPct}% smaller` : `${Math.abs(savedPct)}% ${savedPct === 0 ? 'same' : 'larger'}`}</span>
          </div>
          <div class="size-bar-wrap">
            <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);font-weight:600;"><span>Output vs Original</span><span>${Math.round(ratio)}%</span></div>
            <div class="size-bar-track"><div class="size-bar-fill" style="width:${ratio}%;"></div></div>
          </div>
        `;
      } else {
        stats = `<div class="result-stats"><span>${esc(info || 'Ready')}</span><span>•</span><span>${fmtBytes(blob.size)}</span></div>`;
      }

      const prevHtml = previewImg && blob.type.startsWith('image/')
        ? `<div class="img-stage-wrap ${blob.type === 'image/png' ? 'img-checkerboard' : ''}" style="max-width:520px;margin:0 auto 18px;"><img src="${this.resultUrl}" alt="${esc(filename)}" style="max-width:100%;max-height:300px;border-radius:8px;display:block;" /></div>`
        : '';

      document.getElementById('img-workspace').classList.add('hidden');
      const res = document.getElementById('img-result');
      res.innerHTML = `
        <div class="result-check">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
        </div>
        <h2>${esc(title)}</h2>
        <p style="font-size:14px;color:var(--text-muted);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${esc(filename)}</p>
        ${stats}
        ${prevHtml}
        <div class="result-actions">
          <a class="btn-download" href="${this.resultUrl}" download="${esc(filename)}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download ${esc((ext || 'img').toUpperCase())}
          </a>
          <button class="btn-ghost" onclick="ImgTools.resetWorkspace()">Process Another</button>
        </div>
        ${chainHtml}
      `;
      res.classList.remove('hidden');
    },

    async loadDemo() {
      const id = this.activeId;
      try {
        if (id === 'html-to-img') {
          this.openHtmlToImg(
`<div style="background:linear-gradient(135deg,#e5322d,#f97316);color:#fff;padding:34px;border-radius:18px;font-family:sans-serif;max-width:560px;margin:0 auto;">
  <div style="font-size:12px;letter-spacing:2px;font-weight:700;opacity:.85;">CHAO KHANIN TIPOMIA</div>
  <h1 style="margin:8px 0 10px;font-size:30px;">All-in-One Offline Studio</h1>
  <p style="margin:0;font-size:15px;opacity:.92;">35 Audio, PDF &amp; Image tools running privately inside your browser.</p>
</div>`, 'promo_card.html');
          return;
        }
        if (['compress-img', 'convert-to-jpg', 'convert-from-jpg'].includes(id)) {
          const f1 = await createSamplePhoto('portrait', 'sunset_portrait.png');
          const f2 = await createSamplePhoto('subject', 'studio_logo.png');
          await this.handleFiles([f1, f2]);
          return;
        }
        const mode = id === 'remove-bg' ? 'subject' : 'portrait';
        const f = await createSamplePhoto(mode, mode === 'subject' ? 'logo_blue_bg.png' : 'sample_photo.png');
        await this.handleFiles([f]);
      } catch (_) {
        toast('Could not load sample image.', 'error');
      }
    },

    async handleFiles(files) {
      const id = this.activeId;
      try {
        if (id === 'html-to-img') {
          const txt = await files[0].text();
          this.openHtmlToImg(txt, files[0].name);
          return;
        }
        if (['compress-img', 'convert-to-jpg', 'convert-from-jpg'].includes(id)) {
          for (const f of files) {
            if (!f.type.startsWith('image/')) continue;
            const url = await fileToDataUrl(f);
            this.state.files.push({ file: f, name: f.name, size: f.size, url });
          }
          if (!this.state.files.length) return toast('Please choose valid image files.', 'error');
          this.renderBatchWorkspace();
          return;
        }
        const file = files[0];
        if (!file.type.startsWith('image/')) return toast('Please choose a valid image file.', 'error');
        const url = await fileToDataUrl(file);
        const img = await loadImageEl(url);
        this.state.img = img;
        this.state.srcUrl = url;
        this.state.fileName = file.name;
        this.state.origSize = file.size;
        this.state.blurBoxes = [];
        this.state.strokes = [];
        this.state.crop = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
        this.state.removeColor = null;

        if (id === 'upscale-img') this.renderUpscale();
        else if (id === 'remove-bg') this.renderRemoveBg();
        else if (id === 'meme-gen') this.renderMeme();
        else if (id === 'photo-editor') this.renderEditor();
        else if (id === 'resize-img') this.renderResize();
        else if (id === 'crop-img') this.renderCrop();
        else if (id === 'rotate-img') this.renderRotate();
        else if (id === 'watermark-img') this.renderWatermark();
        else if (id === 'blur-face') this.renderBlurFace();
      } catch (err) {
        toast(err.message || 'Image load failed.', 'error');
      }
    },

    /* ---------- 1, 9, 10. BATCH: COMPRESS / CONVERT TO JPG / CONVERT FROM JPG ---------- */
    renderBatchWorkspace() {
      const id = this.activeId;
      const items = this.state.files;
      const totalSize = items.reduce((a, b) => a + b.size, 0);
      let optsHtml = '';
      let btn = 'Process →';
      if (id === 'compress-img') {
        optsHtml = `
          <div class="preset-pill-row">
            <button class="btn-ghost" onclick="ImgTools.setBatchQ(45)">Extreme (45%)</button>
            <button class="btn-ghost" onclick="ImgTools.setBatchQ(72)">Recommended (72%)</button>
            <button class="btn-ghost" onclick="ImgTools.setBatchQ(88)">Less (88%)</button>
          </div>
          <div class="controls-grid">
            <div class="field"><label>Quality <span id="batch-q-val" class="val">${this.state.quality}%</span></label><input id="batch-q" type="range" min="15" max="95" value="${this.state.quality}" /></div>
            <div class="field"><label>Output Format</label><select id="batch-fmt" class="select"><option value="image/jpeg">JPG (Smallest)</option><option value="image/webp" selected>WebP (Modern Best)</option></select></div>
          </div>
        `;
        btn = `Compress ${items.length} Image${items.length === 1 ? '' : 's'} →`;
      } else if (id === 'convert-to-jpg') {
        optsHtml = `
          <div class="controls-grid">
            <div class="field"><label>JPG Quality <span id="batch-q-val" class="val">${this.state.quality}%</span></label><input id="batch-q" type="range" min="30" max="98" value="${this.state.quality}" /></div>
            <div class="field"><label>Background (for transparent PNGs)</label><div class="color-swatch-row"><input id="batch-bg" type="color" class="color-picker-input" value="#ffffff" /><span style="font-size:12.5px;color:var(--text-muted);">Fills transparent areas</span></div></div>
          </div>
        `;
        btn = `Convert ${items.length} to JPG →`;
      } else if (id === 'convert-from-jpg') {
        optsHtml = `
          <div class="controls-grid">
            <div class="field"><label>Target Format</label><select id="batch-fmt" class="select"><option value="image/png" selected>PNG (Lossless)</option><option value="image/webp">WebP (Compact)</option></select></div>
            <div class="field"><label>WebP Quality <span id="batch-q-val" class="val">90%</span></label><input id="batch-q" type="range" min="40" max="100" value="90" /></div>
          </div>
        `;
        btn = `Convert ${items.length} Image${items.length === 1 ? '' : 's'} →`;
      }

      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${this.map[id].icon}</div>
            <div><div class="file-meta-name">${items.length} image${items.length === 1 ? '' : 's'} loaded</div><div class="file-meta-sub">Total input: ${fmtBytes(totalSize)}</div></div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn-ghost" id="batch-add">+ Add More</button>
            <button class="btn-ghost" onclick="ImgTools.resetWorkspace()">Clear</button>
          </div>
        </div>
        <div class="workspace-body">
          <div class="img-batch-grid">
            ${items.map((it) => `
              <div class="img-batch-card">
                <img src="${it.url}" alt="${esc(it.name)}" />
                <div class="img-batch-name">${esc(it.name)}</div>
                <div class="img-batch-size">${fmtBytes(it.size)}</div>
              </div>
            `).join('')}
          </div>
          ${optsHtml}
        </div>
        <div class="action-bar">
          <div class="action-note">${items.length > 1 ? 'Multiple outputs are bundled into a single .ZIP download.' : 'Instant client-side processing.'}</div>
          <button class="btn-primary" onclick="ImgTools.runBatch()">${btn}</button>
        </div>
      `);
      document.getElementById('batch-add').onclick = () => {
        const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = true;
        i.onchange = () => this.handleFiles(Array.from(i.files || [])); i.click();
      };
      const qEl = document.getElementById('batch-q');
      if (qEl) qEl.addEventListener('input', () => {
        this.state.quality = parseInt(qEl.value, 10);
        document.getElementById('batch-q-val').textContent = `${this.state.quality}%`;
      });
    },
    setBatchQ(q) {
      this.state.quality = q;
      const el = document.getElementById('batch-q');
      if (el) { el.value = q; document.getElementById('batch-q-val').textContent = `${q}%`; }
    },
    async runBatch() {
      const id = this.activeId;
      const items = this.state.files;
      const q = (parseInt(document.getElementById('batch-q')?.value || this.state.quality, 10)) / 100;
      const fmt = id === 'convert-to-jpg' ? 'image/jpeg' : (document.getElementById('batch-fmt')?.value || 'image/webp');
      const ext = fmt === 'image/png' ? 'png' : fmt === 'image/webp' ? 'webp' : 'jpg';
      const bg = document.getElementById('batch-bg')?.value || '#ffffff';
      const totalOrig = items.reduce((a, b) => a + b.size, 0);

      const jobId = window.AudioEngine.showProgress('Processing Images…', `Converting ${items.length} file(s)`);
      try {
        const outputs = [];
        for (let i = 0; i < items.length; i++) {
          window.AudioEngine.checkJob(jobId);
          const img = await loadImageEl(items[i].url);
          const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
          const ctx = c.getContext('2d');
          if (fmt === 'image/jpeg') { ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height); }
          ctx.drawImage(img, 0, 0);
          const blob = await canvasToBlob(c, fmt, q);
          outputs.push({ name: `${safeName(items[i].name)}.${ext}`, blob });
          window.AudioEngine.setProgress(((i + 1) / items.length) * 90);
        }
        window.AudioEngine.hideProgress();

        if (outputs.length === 1) {
          return this.showResult({
            title: id === 'compress-img' ? 'Image compressed!' : `Converted to ${ext.toUpperCase()}!`,
            filename: outputs[0].name,
            blob: outputs[0].blob,
            ext,
            origSize: totalOrig,
            showSavings: id === 'compress-img',
            info: `${ext.toUpperCase()}`,
          });
        }
        const zip = new window.JSZip();
        outputs.forEach((o) => zip.file(o.name, o.blob));
        const zblob = await zip.generateAsync({ type: 'blob' });
        this.showResult({
          title: `Processed ${outputs.length} images!`,
          filename: `chao_images_${ext}.zip`,
          blob: zblob,
          ext: 'zip',
          origSize: totalOrig,
          showSavings: id === 'compress-img',
          info: `${outputs.length} ${ext.toUpperCase()}s in ZIP`,
          previewImg: false,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Batch processing failed', 'error');
      }
    },

    /* ---------- 2. UPSCALE ---------- */
    renderUpscale() {
      const img = this.state.img;
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${I.upscale}</div>
            <div><div class="file-meta-name">${esc(this.state.fileName)}</div><div class="file-meta-sub">${img.width} × ${img.height} px • ${fmtBytes(this.state.origSize)}</div></div>
          </div>
          <button class="btn-ghost" onclick="ImgTools.resetWorkspace()">Change image</button>
        </div>
        <div class="workspace-body">
          <div class="info-note-banner">Uses high-quality bicubic resampling + optional unsharp-mask edge sharpening offline (max 4096 px edge for smooth browser memory).</div>
          <div class="img-stage-wrap"><img src="${this.state.srcUrl}" alt="preview" style="max-width:100%;max-height:300px;border-radius:8px;" /></div>
          <div class="controls-grid">
            <div class="field"><label>Upscale Factor</label><div class="segmented">
              <button class="seg-btn active" data-sc="2" onclick="ImgTools.setScale(2)">2× HD</button>
              <button class="seg-btn" data-sc="3" onclick="ImgTools.setScale(3)">3×</button>
              <button class="seg-btn" data-sc="4" onclick="ImgTools.setScale(4)">4× Ultra</button>
            </div></div>
            <div class="field"><label>Sharpen Strength <span id="up-sharp-val" class="val">45%</span></label><input id="up-sharp" type="range" min="0" max="100" value="45" oninput="document.getElementById('up-sharp-val').textContent=this.value+'%';ImgTools.state.sharpen=this.value/100;" /></div>
            <div class="field"><label>Target Dimensions</label><div id="up-dims" class="selection-pill">${img.width * 2} × ${img.height * 2} px</div></div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Outputs crisp PNG preserving all detail.</div>
          <button class="btn-primary" onclick="ImgTools.runUpscale()">Upscale Image →</button>
        </div>
      `);
    },
    setScale(s) {
      this.state.scale = s;
      document.querySelectorAll('[data-sc]').forEach((b) => b.classList.toggle('active', parseInt(b.dataset.sc, 10) === s));
      const img = this.state.img;
      const f = Math.min(s, 4096 / Math.max(img.width, img.height));
      document.getElementById('up-dims').textContent = `${Math.round(img.width * f)} × ${Math.round(img.height * f)} px`;
    },
    async runUpscale() {
      const img = this.state.img;
      const f = Math.min(this.state.scale, 4096 / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * f));
      const h = Math.max(1, Math.round(img.height * f));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      if (this.state.sharpen > 0) sharpenCanvas(ctx, w, h, this.state.sharpen * 0.65);
      const blob = await canvasToBlob(c, 'image/png');
      this.showResult({ title: 'Image upscaled!', filename: `${safeName(this.state.fileName)}_${this.state.scale}x.png`, blob, ext: 'png', info: `${w} × ${h} px` });
    },

    /* ---------- 3. REMOVE BACKGROUND ---------- */
    renderRemoveBg() {
      const img = this.state.img;
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${I.bgremove}</div>
            <div><div class="file-meta-name">${esc(this.state.fileName)}</div><div class="file-meta-sub">${img.width} × ${img.height} px • Click background to erase</div></div>
          </div>
          <button class="btn-ghost" onclick="ImgTools.resetWorkspace()">Change image</button>
        </div>
        <div class="workspace-body">
          <div class="info-note-banner"><strong>Click anywhere on the background</strong> in the image below to sample &amp; remove that color cleanly. Best for product shots, logos &amp; solid backgrounds (complex hair photos work best with AI/server rembg).</div>
          <div class="img-stage-wrap img-checkerboard"><canvas id="bg-canvas" class="img-stage-canvas crosshair"></canvas></div>
          <div class="controls-grid">
            <div class="field"><label>Tolerance <span id="bg-tol-val" class="val">${this.state.tolerance}</span></label><input id="bg-tol" type="range" min="5" max="120" value="${this.state.tolerance}" /></div>
            <div class="field"><label>Edge Softness <span id="bg-fth-val" class="val">${this.state.feather}</span></label><input id="bg-fth" type="range" min="0" max="45" value="${this.state.feather}" /></div>
            <div class="field"><label>Sampled Color</label><div class="color-swatch-row"><span id="bg-swatch" style="width:36px;height:36px;border-radius:9px;border:1px solid var(--border-strong);display:inline-block;background:transparent;"></span><button class="btn-ghost" onclick="ImgTools.autoPickBgCorner()">Auto-pick Corner</button></div></div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Outputs transparent PNG.</div>
          <button class="btn-primary" onclick="ImgTools.downloadCanvas('bg-canvas','_nobg.png','image/png')">Download Transparent PNG →</button>
        </div>
      `);
      const c = document.getElementById('bg-canvas');
      c.width = img.width; c.height = img.height;
      c.addEventListener('click', (e) => {
        const rect = c.getBoundingClientRect();
        const x = clamp(Math.floor(((e.clientX - rect.left) / rect.width) * img.width), 0, img.width - 1);
        const y = clamp(Math.floor(((e.clientY - rect.top) / rect.height) * img.height), 0, img.height - 1);
        const tmp = document.createElement('canvas'); tmp.width = img.width; tmp.height = img.height;
        const tctx = tmp.getContext('2d'); tctx.drawImage(img, 0, 0);
        const p = tctx.getImageData(x, y, 1, 1).data;
        this.state.removeColor = [p[0], p[1], p[2]];
        document.getElementById('bg-swatch').style.background = `rgb(${p[0]},${p[1]},${p[2]})`;
        this.drawRemoveBg();
      });
      document.getElementById('bg-tol').oninput = (e) => {
        this.state.tolerance = parseInt(e.target.value, 10);
        document.getElementById('bg-tol-val').textContent = this.state.tolerance;
        this.drawRemoveBg();
      };
      document.getElementById('bg-fth').oninput = (e) => {
        this.state.feather = parseInt(e.target.value, 10);
        document.getElementById('bg-fth-val').textContent = this.state.feather;
        this.drawRemoveBg();
      };
      this.autoPickBgCorner();
    },
    autoPickBgCorner() {
      const img = this.state.img;
      const tmp = document.createElement('canvas'); tmp.width = img.width; tmp.height = img.height;
      const tctx = tmp.getContext('2d'); tctx.drawImage(img, 0, 0);
      const p = tctx.getImageData(2, 2, 1, 1).data;
      this.state.removeColor = [p[0], p[1], p[2]];
      const sw = document.getElementById('bg-swatch');
      if (sw) sw.style.background = `rgb(${p[0]},${p[1]},${p[2]})`;
      this.drawRemoveBg();
    },
    drawRemoveBg() {
      const c = document.getElementById('bg-canvas');
      if (!c) return;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(this.state.img, 0, 0);
      if (!this.state.removeColor) return;
      const [tr, tg, tb] = this.state.removeColor;
      const tol = this.state.tolerance;
      const fth = Math.max(1, this.state.feather);
      const imgData = ctx.getImageData(0, 0, c.width, c.height);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const dist = Math.hypot(d[i] - tr, d[i + 1] - tg, d[i + 2] - tb);
        if (dist <= tol) d[i + 3] = 0;
        else if (dist <= tol + fth) d[i + 3] = Math.round(((dist - tol) / fth) * d[i + 3]);
      }
      ctx.putImageData(imgData, 0, 0);
    },

    /* ---------- 4. MEME GENERATOR ---------- */
    renderMeme() {
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.meme}</div><div><div class="file-meta-name">${esc(this.state.fileName)}</div><div class="file-meta-sub">Live Meme Canvas</div></div></div>
          <button class="btn-ghost" onclick="ImgTools.resetWorkspace()">Change image</button>
        </div>
        <div class="workspace-body">
          <div class="img-stage-wrap"><canvas id="meme-canvas" class="img-stage-canvas"></canvas></div>
          <div class="controls-grid">
            <div class="field"><label>Top Caption</label><input id="meme-top" class="input" value="${esc(this.state.memeTop)}" /></div>
            <div class="field"><label>Bottom Caption</label><input id="meme-bot" class="input" value="${esc(this.state.memeBottom)}" /></div>
            <div class="field"><label>Font Size <span id="meme-sz-val" class="val">${this.state.memeSize}px</span></label><input id="meme-sz" type="range" min="20" max="110" value="${this.state.memeSize}" /></div>
            <div class="field"><label>Text &amp; Outline</label><div class="color-swatch-row"><input id="meme-col" type="color" class="color-picker-input" value="#ffffff" /><input id="meme-str" type="color" class="color-picker-input" value="#000000" /></div></div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Classic Impact-style uppercase meme captioning.</div>
          <button class="btn-primary" onclick="ImgTools.downloadCanvas('meme-canvas','_meme.png','image/png')">Download Meme →</button>
        </div>
      `);
      ['meme-top', 'meme-bot', 'meme-sz', 'meme-col', 'meme-str'].forEach((id) => {
        document.getElementById(id).addEventListener('input', () => {
          this.state.memeTop = document.getElementById('meme-top').value;
          this.state.memeBottom = document.getElementById('meme-bot').value;
          this.state.memeSize = parseInt(document.getElementById('meme-sz').value, 10);
          this.state.memeColor = document.getElementById('meme-col').value;
          this.state.memeStroke = document.getElementById('meme-str').value;
          document.getElementById('meme-sz-val').textContent = `${this.state.memeSize}px`;
          this.drawMeme();
        });
      });
      this.drawMeme();
    },
    drawMeme() {
      const c = document.getElementById('meme-canvas');
      const img = this.state.img;
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const sz = Math.round(this.state.memeSize * (img.width / 820));
      ctx.font = `900 ${sz}px Impact, "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = this.state.memeColor;
      ctx.strokeStyle = this.state.memeStroke;
      ctx.lineWidth = Math.max(3, Math.round(sz / 9));
      ctx.lineJoin = 'round';
      const drawText = (txt, y, base) => {
        if (!txt.trim()) return;
        ctx.textBaseline = base;
        const up = txt.toUpperCase();
        ctx.strokeText(up, c.width / 2, y, c.width * 0.94);
        ctx.fillText(up, c.width / 2, y, c.width * 0.94);
      };
      drawText(this.state.memeTop, 26, 'top');
      drawText(this.state.memeBottom, c.height - 26, 'bottom');
    },

    /* ---------- 5. PHOTO EDITOR ---------- */
    renderEditor() {
      const e = this.state.edits;
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.editor}</div><div><div class="file-meta-name">${esc(this.state.fileName)}</div><div class="file-meta-sub">${this.state.img.width} × ${this.state.img.height} px</div></div></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn-ghost" onclick="ImgTools.resetEdits()">Reset Filters</button>
            <button class="btn-ghost" onclick="ImgTools.resetWorkspace()">Change photo</button>
          </div>
        </div>
        <div class="workspace-body">
          <div class="preset-pill-row">
            <button class="btn-ghost" onclick="ImgTools.applyFilterPreset('vivid')">Vivid</button>
            <button class="btn-ghost" onclick="ImgTools.applyFilterPreset('bw')">B&amp;W</button>
            <button class="btn-ghost" onclick="ImgTools.applyFilterPreset('warm')">Vintage</button>
            <button class="btn-ghost" onclick="ImgTools.applyFilterPreset('cool')">Cool</button>
            <button class="btn-ghost" id="ed-brush-btn" onclick="ImgTools.toggleBrush()">✎ Brush: OFF</button>
            <input id="ed-brush-col" type="color" class="color-picker-input" value="#e5322d" style="height:34px;width:38px;" title="Brush color" />
          </div>
          <div class="img-stage-wrap"><canvas id="ed-canvas" class="img-stage-canvas"></canvas></div>
          <div class="controls-grid">
            ${[
              ['brightness', 'Brightness', 20, 200, '%'],
              ['contrast', 'Contrast', 20, 200, '%'],
              ['saturate', 'Saturation', 0, 220, '%'],
              ['hue', 'Hue Shift', -180, 180, '°'],
              ['blur', 'Blur', 0, 16, 'px'],
              ['grayscale', 'Grayscale', 0, 100, '%'],
              ['sepia', 'Sepia', 0, 100, '%'],
              ['vignette', 'Vignette', 0, 100, '%'],
            ].map(([k, lbl, mn, mx, u]) => `
              <div class="field"><label>${lbl} <span id="ed-${k}-v" class="val">${e[k]}${u}</span></label><input id="ed-${k}" type="range" min="${mn}" max="${mx}" value="${e[k]}" data-k="${k}" data-u="${u}" /></div>
            `).join('')}
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Click Brush to draw freehand directly on your photo.</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn-ghost" onclick="ImgTools.downloadCanvas('ed-canvas','_edited.jpg','image/jpeg',0.92)">Save JPG</button>
            <button class="btn-primary" onclick="ImgTools.downloadCanvas('ed-canvas','_edited.png','image/png')">Save PNG →</button>
          </div>
        </div>
      `);
      document.querySelectorAll('[id^="ed-"][data-k]').forEach((inp) => {
        inp.addEventListener('input', () => {
          const k = inp.dataset.k;
          this.state.edits[k] = parseFloat(inp.value);
          document.getElementById(`ed-${k}-v`).textContent = `${inp.value}${inp.dataset.u}`;
          this.drawEditor();
        });
      });

      const c = document.getElementById('ed-canvas');
      let drawing = false;
      const toPt = (ev) => {
        const r = c.getBoundingClientRect();
        return { x: ((ev.clientX - r.left) / r.width) * c.width, y: ((ev.clientY - r.top) / r.height) * c.height };
      };
      c.addEventListener('pointerdown', (ev) => {
        if (!this.state.brushOn) return;
        drawing = true;
        this.state.strokes.push({ color: document.getElementById('ed-brush-col').value, size: Math.max(4, Math.round(c.width / 110)), pts: [toPt(ev)] });
        this.drawEditor();
      });
      c.addEventListener('pointermove', (ev) => {
        if (!drawing || !this.state.brushOn) return;
        this.state.strokes[this.state.strokes.length - 1].pts.push(toPt(ev));
        this.drawEditor();
      });
      window.addEventListener('pointerup', () => { drawing = false; });
      this.drawEditor();
    },
    toggleBrush() {
      this.state.brushOn = !this.state.brushOn;
      document.getElementById('ed-brush-btn').textContent = this.state.brushOn ? '✎ Brush: ON' : '✎ Brush: OFF';
      document.getElementById('ed-canvas').classList.toggle('crosshair', this.state.brushOn);
    },
    applyFilterPreset(p) {
      const base = { brightness: 100, contrast: 100, saturate: 100, hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0, vignette: 0 };
      if (p === 'vivid') { base.contrast = 118; base.saturate = 142; base.brightness = 104; }
      if (p === 'bw') { base.grayscale = 100; base.contrast = 122; }
      if (p === 'warm') { base.sepia = 45; base.contrast = 108; base.vignette = 40; }
      if (p === 'cool') { base.hue = -18; base.saturate = 115; base.brightness = 105; }
      this.state.edits = base;
      this.renderEditor();
    },
    resetEdits() {
      this.state.edits = { brightness: 100, contrast: 100, saturate: 100, hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0, vignette: 0 };
      this.state.strokes = [];
      this.renderEditor();
    },
    drawEditor() {
      const c = document.getElementById('ed-canvas');
      if (!c) return;
      const img = this.state.img;
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d');
      const e = this.state.edits;
      ctx.filter = `brightness(${e.brightness}%) contrast(${e.contrast}%) saturate(${e.saturate}%) hue-rotate(${e.hue}deg) blur(${e.blur}px) grayscale(${e.grayscale}%) sepia(${e.sepia}%) invert(${e.invert}%)`;
      ctx.drawImage(img, 0, 0);
      ctx.filter = 'none';
      if (e.vignette > 0) {
        const g = ctx.createRadialGradient(c.width / 2, c.height / 2, c.width * 0.25, c.width / 2, c.height / 2, c.width * 0.72);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, `rgba(0,0,0,${(e.vignette / 100) * 0.78})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, c.width, c.height);
      }
      this.state.strokes.forEach((st) => {
        if (st.pts.length < 2) return;
        ctx.strokeStyle = st.color; ctx.lineWidth = st.size; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(st.pts[0].x, st.pts[0].y);
        for (let i = 1; i < st.pts.length; i++) ctx.lineTo(st.pts[i].x, st.pts[i].y);
        ctx.stroke();
      });
    },

    /* ---------- 6. RESIZE IMAGE ---------- */
    renderResize() {
      const img = this.state.img;
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.resize}</div><div><div class="file-meta-name">${esc(this.state.fileName)}</div><div class="file-meta-sub">Original: ${img.width} × ${img.height} px</div></div></div>
          <button class="btn-ghost" onclick="ImgTools.resetWorkspace()">Change image</button>
        </div>
        <div class="workspace-body">
          <div class="preset-pill-row">
            <button class="btn-ghost" onclick="ImgTools.setResizePreset(1080,1080)">Instagram 1080×1080</button>
            <button class="btn-ghost" onclick="ImgTools.setResizePreset(1280,720)">YouTube 1280×720</button>
            <button class="btn-ghost" onclick="ImgTools.setResizePreset(1920,1080)">Full HD 1920×1080</button>
            <button class="btn-ghost" onclick="ImgTools.setResizePct(50)">50% Smaller</button>
          </div>
          <div class="controls-grid">
            <div class="field"><label>Width (px)</label><input id="rs-w" class="input" type="number" min="16" max="5000" value="${img.width}" /></div>
            <div class="field"><label>Height (px)</label><input id="rs-h" class="input" type="number" min="16" max="5000" value="${img.height}" /></div>
            <div class="field"><label>Format</label><select id="rs-fmt" class="select"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></div>
          </div>
          <label style="display:inline-flex;align-items:center;gap:8px;font-size:13.5px;font-weight:700;cursor:pointer;margin-bottom:14px;">
            <input id="rs-lock" type="checkbox" checked style="width:16px;height:16px;accent-color:var(--tool-accent);" /> Lock aspect ratio
          </label>
          <div class="img-stage-wrap"><img src="${this.state.srcUrl}" style="max-width:100%;max-height:280px;border-radius:8px;" alt="preview" /></div>
        </div>
        <div class="action-bar">
          <div class="action-note">High-quality smoothing enabled.</div>
          <button class="btn-primary" onclick="ImgTools.runResize()">Resize Image →</button>
        </div>
      `);
      const ratio = img.width / img.height;
      document.getElementById('rs-w').oninput = (e) => {
        if (document.getElementById('rs-lock').checked) {
          document.getElementById('rs-h').value = Math.max(1, Math.round(e.target.value / ratio));
        }
      };
      document.getElementById('rs-h').oninput = (e) => {
        if (document.getElementById('rs-lock').checked) {
          document.getElementById('rs-w').value = Math.max(1, Math.round(e.target.value * ratio));
        }
      };
    },
    setResizePreset(w, h) { document.getElementById('rs-lock').checked = false; document.getElementById('rs-w').value = w; document.getElementById('rs-h').value = h; },
    setResizePct(p) { document.getElementById('rs-w').value = Math.round(this.state.img.width * p / 100); document.getElementById('rs-h').value = Math.round(this.state.img.height * p / 100); },
    async runResize() {
      const w = clamp(parseInt(document.getElementById('rs-w').value, 10) || 100, 16, 5000);
      const h = clamp(parseInt(document.getElementById('rs-h').value, 10) || 100, 16, 5000);
      const fmt = document.getElementById('rs-fmt').value;
      const ext = fmt === 'image/png' ? 'png' : fmt === 'image/webp' ? 'webp' : 'jpg';
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      if (fmt === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.state.img, 0, 0, w, h);
      const blob = await canvasToBlob(c, fmt, 0.92);
      this.showResult({ title: 'Image resized!', filename: `${safeName(this.state.fileName)}_${w}x${h}.${ext}`, blob, ext, info: `${w} × ${h} px` });
    },

    /* ---------- 7. CROP IMAGE ---------- */
    renderCrop() {
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.crop}</div><div><div class="file-meta-name">${esc(this.state.fileName)}</div><div id="crop-dims" class="file-meta-sub">Drag on image to select crop area</div></div></div>
          <button class="btn-ghost" onclick="ImgTools.resetWorkspace()">Change image</button>
        </div>
        <div class="workspace-body">
          <div class="preset-pill-row">
            <button class="btn-ghost" onclick="ImgTools.setCropRatio(null)">Free</button>
            <button class="btn-ghost" onclick="ImgTools.setCropRatio(1)">1:1 Square</button>
            <button class="btn-ghost" onclick="ImgTools.setCropRatio(16/9)">16:9</button>
            <button class="btn-ghost" onclick="ImgTools.setCropRatio(4/3)">4:3</button>
            <button class="btn-ghost" onclick="ImgTools.setCropRatio(9/16)">9:16 Story</button>
          </div>
          <div class="img-stage-wrap"><canvas id="crop-canvas" class="img-stage-canvas crosshair"></canvas></div>
        </div>
        <div class="action-bar">
          <div class="action-note">Click &amp; drag directly on the photo to redefine the crop region.</div>
          <button class="btn-primary" onclick="ImgTools.runCrop()">Crop Image →</button>
        </div>
      `);
      const c = document.getElementById('crop-canvas');
      let startPt = null;
      const toNorm = (ev) => {
        const r = c.getBoundingClientRect();
        return { x: clamp((ev.clientX - r.left) / r.width, 0, 1), y: clamp((ev.clientY - r.top) / r.height, 0, 1) };
      };
      c.addEventListener('pointerdown', (ev) => { startPt = toNorm(ev); });
      c.addEventListener('pointermove', (ev) => {
        if (!startPt) return;
        const p = toNorm(ev);
        this.state.crop = { x: Math.min(startPt.x, p.x), y: Math.min(startPt.y, p.y), w: Math.max(0.04, Math.abs(p.x - startPt.x)), h: Math.max(0.04, Math.abs(p.y - startPt.y)) };
        this.drawCrop();
      });
      window.addEventListener('pointerup', () => { startPt = null; });
      this.drawCrop();
    },
    setCropRatio(r) {
      const img = this.state.img;
      if (!r) { this.state.crop = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 }; return this.drawCrop(); }
      const imgR = img.width / img.height;
      let w = 0.8, h = (w * imgR) / r;
      if (h > 0.9) { h = 0.9; w = (h * r) / imgR; }
      this.state.crop = { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
      this.drawCrop();
    },
    drawCrop() {
      const c = document.getElementById('crop-canvas');
      if (!c) return;
      const img = this.state.img;
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const { x, y, w, h } = this.state.crop;
      const cx = x * c.width, cy = y * c.height, cw = w * c.width, ch = h * c.height;
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.fillRect(0, 0, c.width, cy);
      ctx.fillRect(0, cy + ch, c.width, c.height - (cy + ch));
      ctx.fillRect(0, cy, cx, ch);
      ctx.fillRect(cx + cw, cy, c.width - (cx + cw), ch);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = Math.max(3, Math.round(c.width / 220));
      ctx.strokeRect(cx, cy, cw, ch);
      const dims = document.getElementById('crop-dims');
      if (dims) dims.textContent = `Crop selection: ${Math.round(cw)} × ${Math.round(ch)} px`;
    },
    async runCrop() {
      const img = this.state.img;
      const { x, y, w, h } = this.state.crop;
      const sx = Math.round(x * img.width), sy = Math.round(y * img.height);
      const sw = Math.max(10, Math.round(w * img.width)), sh = Math.max(10, Math.round(h * img.height));
      const c = document.createElement('canvas'); c.width = sw; c.height = sh;
      c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      const blob = await canvasToBlob(c, 'image/png');
      this.showResult({ title: 'Image cropped!', filename: `${safeName(this.state.fileName)}_cropped.png`, blob, ext: 'png', info: `${sw} × ${sh} px` });
    },

    /* ---------- 8. ROTATE & FLIP IMAGE ---------- */
    renderRotate() {
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.rotate}</div><div><div class="file-meta-name">${esc(this.state.fileName)}</div><div class="file-meta-sub">Rotate &amp; Flip Studio</div></div></div>
          <button class="btn-ghost" onclick="ImgTools.resetWorkspace()">Change image</button>
        </div>
        <div class="workspace-body">
          <div class="preset-pill-row">
            <button class="btn-ghost" onclick="ImgTools.state.rotDeg=(ImgTools.state.rotDeg-90+360)%360;ImgTools.drawRotate();">↺ Rotate Left 90°</button>
            <button class="btn-ghost" onclick="ImgTools.state.rotDeg=(ImgTools.state.rotDeg+90)%360;ImgTools.drawRotate();">↻ Rotate Right 90°</button>
            <button class="btn-ghost" onclick="ImgTools.state.rotDeg=(ImgTools.state.rotDeg+180)%360;ImgTools.drawRotate();">180°</button>
            <button class="btn-ghost" onclick="ImgTools.state.flipH=!ImgTools.state.flipH;ImgTools.drawRotate();">⇄ Flip H</button>
            <button class="btn-ghost" onclick="ImgTools.state.flipV=!ImgTools.state.flipV;ImgTools.drawRotate();">⇅ Flip V</button>
          </div>
          <div class="field" style="max-width:340px;margin-bottom:14px;">
            <label>Fine Straighten Angle <span id="rot-ang-v" class="val">0°</span></label>
            <input id="rot-ang" type="range" min="-45" max="45" value="0" />
          </div>
          <div class="img-stage-wrap"><canvas id="rot-canvas" class="img-stage-canvas"></canvas></div>
        </div>
        <div class="action-bar">
          <div class="action-note">Lossless rotation exported as PNG.</div>
          <button class="btn-primary" onclick="ImgTools.downloadCanvas('rot-canvas','_rotated.png','image/png')">Download Image →</button>
        </div>
      `);
      document.getElementById('rot-ang').oninput = (e) => {
        this.state.fineAngle = parseFloat(e.target.value);
        document.getElementById('rot-ang-v').textContent = `${this.state.fineAngle}°`;
        this.drawRotate();
      };
      this.drawRotate();
    },
    drawRotate() {
      const c = document.getElementById('rot-canvas');
      if (!c) return;
      const img = this.state.img;
      const total = ((this.state.rotDeg + this.state.fineAngle) * Math.PI) / 180;
      const cos = Math.abs(Math.cos(total)), sin = Math.abs(Math.sin(total));
      c.width = Math.round(img.width * cos + img.height * sin);
      c.height = Math.round(img.width * sin + img.height * cos);
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.translate(c.width / 2, c.height / 2);
      ctx.rotate(total);
      ctx.scale(this.state.flipH ? -1 : 1, this.state.flipV ? -1 : 1);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
    },

    /* ---------- 11. HTML TO IMAGE ---------- */
    openHtmlToImg(html = '', name = 'capture.html') {
      this.state.fileName = name;
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.html}</div><div><div class="file-meta-name">${esc(name)}</div><div class="file-meta-sub">Live HTML → Image Capture</div></div></div>
          <button class="btn-ghost" onclick="ImgTools.resetWorkspace()">Reset</button>
        </div>
        <div class="workspace-body">
          <div class="field" style="margin-bottom:14px;"><label>HTML Markup</label><textarea id="h2i-src" class="code-textarea">${esc(html)}</textarea></div>
          <div class="field" style="margin-bottom:14px;"><label>Live Preview</label><div id="h2i-box" class="doc-preview-frame">${html}</div></div>
          <div class="controls-grid">
            <div class="field"><label>Output Format</label><select id="h2i-fmt" class="select"><option value="image/png" selected>PNG (Sharp)</option><option value="image/jpeg">JPG</option></select></div>
            <div class="field"><label>Resolution Scale</label><select id="h2i-scale" class="select"><option value="1">1× Standard</option><option value="2" selected>2× Retina HD</option><option value="3">3× Ultra</option></select></div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Rendered locally via html2canvas.</div>
          <button class="btn-primary" onclick="ImgTools.runHtmlToImg()">Capture Image →</button>
        </div>
      `);
      document.getElementById('h2i-src').addEventListener('input', (e) => { document.getElementById('h2i-box').innerHTML = e.target.value; });
    },
    async runHtmlToImg() {
      const box = document.getElementById('h2i-box');
      const fmt = document.getElementById('h2i-fmt').value;
      const scale = parseInt(document.getElementById('h2i-scale').value, 10) || 2;
      const ext = fmt === 'image/png' ? 'png' : 'jpg';
      const oldMax = box.style.maxHeight, oldOv = box.style.overflow;
      box.style.maxHeight = 'none'; box.style.overflow = 'visible';
      const canvas = await window.html2canvas(box, { scale, backgroundColor: '#ffffff', useCORS: true, logging: false });
      box.style.maxHeight = oldMax; box.style.overflow = oldOv;
      const blob = await canvasToBlob(canvas, fmt, 0.92);
      this.showResult({ title: 'HTML captured as image!', filename: `${safeName(this.state.fileName)}.${ext}`, blob, ext, info: `${canvas.width} × ${canvas.height} px` });
    },

    /* ---------- 12. WATERMARK IMAGE ---------- */
    renderWatermark() {
      const positions = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.watermark}</div><div><div class="file-meta-name">${esc(this.state.fileName)}</div><div class="file-meta-sub">Text &amp; Logo Watermark</div></div></div>
          <button class="btn-ghost" onclick="ImgTools.resetWorkspace()">Change image</button>
        </div>
        <div class="workspace-body">
          <div class="img-stage-wrap"><canvas id="wm-canvas" class="img-stage-canvas"></canvas></div>
          <div class="controls-grid">
            <div class="field"><label>Watermark Text</label><input id="wm-text" class="input" value="${esc(this.state.wmText)}" /></div>
            <div class="field"><label>Size <span id="wm-sz-v" class="val">${this.state.wmSize}px</span></label><input id="wm-sz" type="range" min="14" max="110" value="${this.state.wmSize}" /></div>
            <div class="field"><label>Opacity <span id="wm-op-v" class="val">${Math.round(this.state.wmOpacity * 100)}%</span></label><input id="wm-op" type="range" min="10" max="100" value="${Math.round(this.state.wmOpacity * 100)}" /></div>
            <div class="field"><label>Color &amp; Tilt</label><div class="color-swatch-row"><input id="wm-col" type="color" class="color-picker-input" value="#ffffff" /><input id="wm-rot" type="range" min="-45" max="45" value="${this.state.wmRot}" /></div></div>
            <div class="field"><label>Position (or Tile)</label>
              <div style="display:flex;gap:10px;align-items:center;">
                <div class="pos-grid-9">${positions.map((p) => `<button type="button" class="pos-cell ${p === this.state.wmPos ? 'active' : ''}" data-pos="${p}" onclick="ImgTools.setWmPos('${p}')">•</button>`).join('')}</div>
                <button type="button" class="btn-ghost" onclick="ImgTools.setWmPos('tile')">Tile All</button>
              </div>
            </div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Click any corner dot or "Tile All" to repeat across the whole image.</div>
          <button class="btn-primary" onclick="ImgTools.downloadCanvas('wm-canvas','_watermarked.png','image/png')">Download Watermarked →</button>
        </div>
      `);
      ['wm-text', 'wm-sz', 'wm-op', 'wm-col', 'wm-rot'].forEach((id) => {
        document.getElementById(id).addEventListener('input', () => {
          this.state.wmText = document.getElementById('wm-text').value;
          this.state.wmSize = parseInt(document.getElementById('wm-sz').value, 10);
          this.state.wmOpacity = parseInt(document.getElementById('wm-op').value, 10) / 100;
          this.state.wmColor = document.getElementById('wm-col').value;
          this.state.wmRot = parseInt(document.getElementById('wm-rot').value, 10);
          document.getElementById('wm-sz-v').textContent = `${this.state.wmSize}px`;
          document.getElementById('wm-op-v').textContent = `${Math.round(this.state.wmOpacity * 100)}%`;
          this.drawWatermark();
        });
      });
      this.drawWatermark();
    },
    setWmPos(p) {
      this.state.wmPos = p;
      document.querySelectorAll('.pos-cell').forEach((b) => b.classList.toggle('active', b.dataset.pos === p));
      this.drawWatermark();
    },
    drawWatermark() {
      const c = document.getElementById('wm-canvas');
      if (!c) return;
      const img = this.state.img;
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      if (!this.state.wmText.trim()) return;
      const sz = Math.round(this.state.wmSize * (img.width / 820));
      ctx.save();
      ctx.globalAlpha = this.state.wmOpacity;
      ctx.fillStyle = this.state.wmColor;
      ctx.font = `800 ${sz}px sans-serif`;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 6;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (this.state.wmPos === 'tile') {
        ctx.rotate((this.state.wmRot * Math.PI) / 180);
        const textW = ctx.measureText(this.state.wmText).width;
        const stepX = Math.max(textW + sz * 2.4, 260);
        const stepY = Math.max(sz * 4.2, 150);
        for (let y = -c.height; y < c.height * 2; y += stepY) {
          const offset = (Math.round(y / stepY) % 2) * (stepX * 0.45);
          for (let x = -c.width - stepX; x < c.width * 2; x += stepX) {
            ctx.fillText(this.state.wmText, x + offset, y);
          }
        }
      } else {
        const pad = Math.max(24, sz * 1.4);
        const map = {
          tl: [pad * 2.4, pad], tc: [c.width / 2, pad], tr: [c.width - pad * 2.4, pad],
          ml: [pad * 2.4, c.height / 2], mc: [c.width / 2, c.height / 2], mr: [c.width - pad * 2.4, c.height / 2],
          bl: [pad * 2.4, c.height - pad], bc: [c.width / 2, c.height - pad], br: [c.width - pad * 2.4, c.height - pad],
        };
        const [x, y] = map[this.state.wmPos] || map.br;
        ctx.translate(x, y);
        ctx.rotate((this.state.wmRot * Math.PI) / 180);
        ctx.fillText(this.state.wmText, 0, 0);
      }
      ctx.restore();
    },

    /* ---------- 13. BLUR FACE ---------- */
    renderBlurFace() {
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.blur}</div><div><div class="file-meta-name">${esc(this.state.fileName)}</div><div class="file-meta-sub">Drag boxes over faces or sensitive info</div></div></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn-ghost" onclick="ImgTools.autoDetectFaces()">Auto-Detect Faces</button>
            <button class="btn-ghost" onclick="ImgTools.resetWorkspace()">Change photo</button>
          </div>
        </div>
        <div class="workspace-body">
          <div class="info-note-banner"><strong>Click &amp; drag</strong> anywhere on the photo to blur, pixelate, or blackout a face/region. Native auto-detection runs automatically on browsers supporting FaceDetector API.</div>
          <div class="img-stage-wrap"><canvas id="blur-canvas" class="img-stage-canvas crosshair"></canvas></div>
          <div class="controls-grid">
            <div class="field"><label>Privacy Effect</label><div class="segmented">
              <button class="seg-btn active" data-bm="blur" onclick="ImgTools.setBlurMode('blur')">Blur</button>
              <button class="seg-btn" data-bm="pixelate" onclick="ImgTools.setBlurMode('pixelate')">Pixelate</button>
              <button class="seg-btn" data-bm="black" onclick="ImgTools.setBlurMode('black')">Blackout</button>
            </div></div>
            <div class="field"><label>Strength <span id="bl-str-v" class="val">${this.state.blurStrength}</span></label><input id="bl-str" type="range" min="6" max="40" value="${this.state.blurStrength}" /></div>
          </div>
          <div id="blur-box-list" class="blur-box-list"></div>
        </div>
        <div class="action-bar">
          <button class="btn-ghost" onclick="ImgTools.state.blurBoxes=[];ImgTools.drawBlurFace();">Clear All Boxes</button>
          <button class="btn-primary" onclick="ImgTools.downloadCanvas('blur-canvas','_blurred.png','image/png')">Download Protected Photo →</button>
        </div>
      `);
      const c = document.getElementById('blur-canvas');
      let start = null, previewBox = null;
      const toNorm = (ev) => {
        const r = c.getBoundingClientRect();
        return { x: clamp((ev.clientX - r.left) / r.width, 0, 1), y: clamp((ev.clientY - r.top) / r.height, 0, 1) };
      };
      c.addEventListener('pointerdown', (ev) => { start = toNorm(ev); });
      c.addEventListener('pointermove', (ev) => {
        if (!start) return;
        const p = toNorm(ev);
        previewBox = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
        this.drawBlurFace(previewBox);
      });
      window.addEventListener('pointerup', () => {
        if (previewBox && previewBox.w > 0.02 && previewBox.h > 0.02) this.state.blurBoxes.push(previewBox);
        start = null; previewBox = null;
        this.drawBlurFace();
      });
      document.getElementById('bl-str').oninput = (e) => {
        this.state.blurStrength = parseInt(e.target.value, 10);
        document.getElementById('bl-str-v').textContent = this.state.blurStrength;
        this.drawBlurFace();
      };
      this.drawBlurFace();
    },
    setBlurMode(m) {
      this.state.blurMode = m;
      document.querySelectorAll('[data-bm]').forEach((b) => b.classList.toggle('active', b.dataset.bm === m));
      this.drawBlurFace();
    },
    async autoDetectFaces() {
      if (!('FaceDetector' in window)) {
        toast('Auto FaceDetector is not built into this browser — simply drag a box over any face!', 'info', 3400);
        return;
      }
      try {
        const fd = new window.FaceDetector({ fastMode: true });
        const faces = await fd.detect(this.state.img);
        if (!faces.length) return toast('No faces detected automatically. Drag boxes manually.', 'info');
        faces.forEach((f) => {
          const b = f.boundingBox;
          this.state.blurBoxes.push({ x: b.x / this.state.img.width, y: b.y / this.state.img.height, w: b.width / this.state.img.width, h: b.height / this.state.img.height });
        });
        this.drawBlurFace();
        toast(`Detected & blurred ${faces.length} face(s)!`, 'success');
      } catch (_) {
        toast('Could not auto-detect faces — drag boxes manually.', 'info');
      }
    },
    drawBlurFace(previewBox = null) {
      const c = document.getElementById('blur-canvas');
      if (!c) return;
      const img = this.state.img;
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);

      const all = previewBox ? [...this.state.blurBoxes, previewBox] : this.state.blurBoxes;
      all.forEach((b) => {
        const x = Math.round(b.x * c.width), y = Math.round(b.y * c.height);
        const w = Math.max(4, Math.round(b.w * c.width)), h = Math.max(4, Math.round(b.h * c.height));
        if (this.state.blurMode === 'black') {
          ctx.fillStyle = '#0f172a'; ctx.fillRect(x, y, w, h);
        } else if (this.state.blurMode === 'pixelate') {
          const px = Math.max(6, Math.round(this.state.blurStrength * 0.9));
          const sw = Math.max(2, Math.round(w / px)), sh = Math.max(2, Math.round(h / px));
          const tmp = document.createElement('canvas'); tmp.width = sw; tmp.height = sh;
          tmp.getContext('2d').drawImage(img, x, y, w, h, 0, 0, sw, sh);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(tmp, 0, 0, sw, sh, x, y, w, h);
          ctx.imageSmoothingEnabled = true;
        } else {
          ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
          ctx.filter = `blur(${this.state.blurStrength}px)`;
          ctx.drawImage(img, 0, 0);
          ctx.restore();
        }
        if (b === previewBox) {
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
        }
      });

      const list = document.getElementById('blur-box-list');
      if (list) {
        list.innerHTML = this.state.blurBoxes.map((_, i) =>
          `<span class="blur-chip">Region ${i + 1} <button onclick="ImgTools.state.blurBoxes.splice(${i},1);ImgTools.drawBlurFace();">✕</button></span>`
        ).join('');
      }
    },

    /* ---------- Shared Canvas Downloader ---------- */
    async downloadCanvas(canvasId, suffix, mime = 'image/png', q = 0.92) {
      const c = document.getElementById(canvasId);
      if (!c) return;
      const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
      const blob = await canvasToBlob(c, mime, q);
      this.showResult({
        title: 'Image ready to download!',
        filename: `${safeName(this.state.fileName)}${suffix}`,
        blob,
        ext,
        info: `${c.width} × ${c.height} px`,
      });
    },
  };

  window.ImgTools = ImgTools;
})();

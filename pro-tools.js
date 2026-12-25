(() => {
  'use strict';

  const fmtBytes = (b) => {
    if (!Number.isFinite(b) || b < 0) return '0 B';
    if (b < 1024) return `${b} B`;
    if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1048576).toFixed(2)} MB`;
  };
  const safeName = (n) => (n || 'file').replace(/\.[^/.]+$/, '').replace(/[^\w\- ]+/g, '_').trim().slice(0, 52) || 'file';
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

  const hexToRgbPdf = (hex) => {
    const h = (hex || '#000000').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16) || 0;
    return window.PDFLib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  };

  /* ---------- Crisp SVG Icons ---------- */
  const I = {
    exam: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5 18c.7-2.2 2.2-3.5 4-3.5s3.3 1.3 4 3.5M14 9h4M14 13h4"/></svg>',
    sign: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17c3.5-3.5 6-1 8-5 1.5-3 3.5-3 4 0 .5 2.5 2.5 2.5 6-2"/><path d="M3 21h18"/></svg>',
    wm: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    pgnum: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M10 15h4M12 11v4M9 7h6"/></svg>',
    qr: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h3M20 17v4"/></svg>',
    qrscan: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/></svg>',
    zip: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4"/></svg>',
  };

  /* ---------- Complete 7 New Pro Tools Registry ---------- */
  const PRO_TOOL_LIST = [
    // Exam Photo (under image-pro / india tools)
    { id: 'exam-photo', cat: 'pro-utils', title: 'Exam Photo & Sign', accent: '#e11d48', soft: 'rgba(225,29,72,0.13)', badge: 'Exact KB', desc: 'SSC, UPSC, NEET, PAN & Passport photo/signature maker with exact target KB compression and Name/Date strip.', icon: I.exam },
    { id: 'sign-pdf', cat: 'pdf-pro', title: 'Sign PDF', accent: '#be123c', soft: 'rgba(190,18,60,0.13)', badge: 'Signature', desc: 'Draw with finger/mouse, type cursive text, or upload a signature image and stamp it cleanly onto any PDF page.', icon: I.sign },
    { id: 'watermark-pdf', cat: 'pdf-pro', title: 'PDF Watermark', accent: '#7c3aed', soft: 'var(--purple-soft)', badge: 'Protect', desc: 'Add diagonal text or tiled watermarks to every page (or first page only) with custom opacity, size & color.', icon: I.wm },
    { id: 'page-numbers-pdf', cat: 'pdf-pro', title: 'Page Numbers', accent: '#0d9488', soft: 'rgba(13,148,136,0.13)', badge: 'Numbering', desc: 'Add clean page numbers (1, 1/N, Page 1 of N) at any corner or center of your PDF document.', icon: I.pgnum },
    { id: 'qr-generator', cat: 'pro-utils', title: 'QR Generator', accent: '#2563eb', soft: 'var(--blue-soft)', badge: 'UPI / Wi-Fi', desc: 'Generate offline QR codes for UPI payments, Wi-Fi, WhatsApp, URLs & text — export HD PNG or PDF card.', icon: I.qr },
    { id: 'qr-scanner', cat: 'pro-utils', title: 'QR Scanner', accent: '#0284c7', soft: 'rgba(2,132,199,0.13)', badge: 'Camera / Img', desc: 'Decode any QR code offline by uploading an image or using your live camera (works in all browsers).', icon: I.qrscan },
    { id: 'zip-tool', cat: 'pro-utils', title: 'ZIP Creator & Extractor', accent: '#d97706', soft: 'rgba(217,119,6,0.13)', badge: 'Archive', desc: 'Bundle multiple files into a compressed .ZIP archive or open any .ZIP to extract individual files offline.', icon: I.zip },
  ];

  const PRO_TOOL_MAP = Object.fromEntries(PRO_TOOL_LIST.map((t) => [t.id, t]));

  /* ---------- Helpers ---------- */
  async function createSamplePdf(pages = 3) {
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const doc = await PDFDocument.create();
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < pages; i++) {
      const p = doc.addPage([595.28, 841.89]);
      p.drawRectangle({ x: 0, y: 762, width: 595.28, height: 80, color: rgb(0.11, 0.16, 0.34) });
      p.drawText(`Sample Agreement — Page ${i + 1}`, { x: 46, y: 794, size: 20, font: bold, color: rgb(1, 1, 1) });
      p.drawText('Chao Khanin Tipomia • Offline PDF Pro Tools', { x: 46, y: 774, size: 11, font, color: rgb(0.82, 0.86, 0.96) });
      p.drawText(`Paragraph ${i + 1}.1: Ready for Digital Signature, Watermark & Page Numbers.`, { x: 46, y: 690, size: 12, font, color: rgb(0.15, 0.18, 0.25) });
      for (let l = 0; l < 7; l++) {
        p.drawRectangle({ x: 46, y: 640 - l * 32, width: 490 - (l % 3) * 75, height: 10, color: rgb(0.9, 0.92, 0.96) });
      }
      p.drawLine({ start: { x: 350, y: 120 }, end: { x: 540, y: 120 }, thickness: 1, color: rgb(0.55, 0.6, 0.68) });
      p.drawText('Authorized Signature', { x: 382, y: 104, size: 10, font, color: rgb(0.45, 0.5, 0.58) });
    }
    const bytes = await doc.save();
    return new File([bytes], `sample_contract_${pages}p.pdf`, { type: 'application/pdf' });
  }

  async function createSamplePortraitFile() {
    const c = document.createElement('canvas'); c.width = 600; c.height = 750;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e0f2fe'; ctx.fillRect(0, 0, 600, 750);
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath(); ctx.arc(300, 640, 210, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath(); ctx.arc(300, 310, 118, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(300, 270, 120, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(258, 310, 11, 0, Math.PI * 2); ctx.arc(342, 310, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(300, 345, 36, 0.2, Math.PI - 0.2); ctx.stroke();
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95));
    return new File([blob], 'passport_sample.jpg', { type: 'image/jpeg' });
  }

  /* Binary-search JPEG compression to hit EXACT target KB range! */
  async function compressCanvasToTargetKB(canvas, targetKB, minKB = 5) {
    const targetBytes = targetKB * 1024;
    const minBytes = minKB * 1024;
    let lo = 0.08, hi = 0.96, bestBlob = null;
    for (let iter = 0; iter < 9; iter++) {
      const mid = (lo + hi) / 2;
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', mid));
      if (!blob) break;
      bestBlob = blob;
      if (blob.size <= targetBytes && blob.size >= minBytes) return blob;
      if (blob.size > targetBytes) hi = mid;
      else lo = mid;
    }
    // Final guarantee under max target if possible
    if (bestBlob && bestBlob.size > targetBytes) {
      bestBlob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.07));
    }
    return bestBlob;
  }

  /* ---------- Controller ---------- */
  const ProTools = {
    list: PRO_TOOL_LIST,
    map: PRO_TOOL_MAP,
    activeId: null,
    state: {},
    resultUrl: null,
    camStream: null,
    scanRaf: 0,

    stopCamera() {
      cancelAnimationFrame(this.scanRaf);
      if (this.camStream) {
        this.camStream.getTracks().forEach((t) => t.stop());
        this.camStream = null;
      }
    },

    open(toolId) {
      const tool = this.map[toolId];
      if (!tool) return;
      this.stopCamera();
      if (this.resultUrl) { window.AudioEngine.revokeUrl(this.resultUrl); this.resultUrl = null; }
      this.activeId = toolId;
      this.state = {
        file: null,
        rawBytes: null,
        pageCount: 0,
        img: null,
        srcUrl: '',
        examPreset: 'ssc-photo',
        sigMode: 'draw', // draw | type | upload
        sigColor: '#0f172a',
        sigTyped: 'Chao Khanin',
        sigUploadUrl: null,
        sigDataUrl: null,
        qrTab: 'upi', // url | upi | wifi | wa
        zipFiles: [],
        zipMode: 'create', // create | extract
        extractedEntries: [],
        zipObj: null,
      };

      const sec = document.getElementById('view-pro-tool');
      sec.style.setProperty('--tool-accent', tool.accent);
      sec.style.setProperty('--tool-soft', tool.soft);

      const host = document.getElementById('pro-tool-host');
      host.innerHTML = `
        <div class="tool-header">
          <div class="tool-header-icon">${tool.icon}</div>
          <h1>${esc(tool.title)}</h1>
          <p>${esc(tool.desc)}</p>
        </div>
        <div id="pro-body"></div>
        <div id="pro-result" class="result-card hidden"></div>
      `;

      window.App.go('pro-tool');
      if (window.SeoRouter && window.SeoRouter.pushByTool) window.SeoRouter.pushByTool('pro', toolId);
      if (toolId === 'exam-photo') this.renderExamPhoto();
      else if (toolId === 'sign-pdf') this.renderPdfEntry('sign');
      else if (toolId === 'watermark-pdf') this.renderPdfEntry('watermark');
      else if (toolId === 'page-numbers-pdf') this.renderPdfEntry('pagenum');
      else if (toolId === 'qr-generator') this.renderQrGenerator();
      else if (toolId === 'qr-scanner') this.renderQrScanner();
      else if (toolId === 'zip-tool') this.renderZipTool();
    },

    showResult({ title, filename, blob, ext, info, extraHtml = '' }) {
      this.stopCamera();
      if (this.resultUrl) window.AudioEngine.revokeUrl(this.resultUrl);
      this.resultUrl = window.AudioEngine.trackUrl(URL.createObjectURL(blob));
      if (window.Chain) {
        window.Chain.lastBlob = blob;
        window.Chain.lastName = filename;
      }
      const lowExt = String(ext || '').toLowerCase();
      let chainHtml = '';
      if (window.Chain) {
        const items = [];
        if (lowExt === 'pdf') {
          if (this.activeId !== 'compress-pdf') items.push({ lbl: '↘ Compress PDF', run: "Chain.toPdf('compress-pdf')" });
          if (this.activeId !== 'sign-pdf') items.push({ lbl: '✍ Sign PDF', run: "Chain.toPro('sign-pdf')" });
          if (this.activeId !== 'watermark-pdf') items.push({ lbl: '💧 Watermark PDF', run: "Chain.toPro('watermark-pdf')" });
          items.push({ lbl: '🔒 Protect PDF', run: "Chain.toExtra('protect-pdf')" });
          items.push({ lbl: '🖼 PDF to JPG', run: "Chain.toPdf('pdf-to-jpg')" });
        } else if (lowExt === 'jpg' || lowExt === 'jpeg' || lowExt === 'png' || lowExt === 'webp') {
          items.push({ lbl: '📄 JPG to PDF', run: "Chain.toPdf('jpg-to-pdf')" });
          items.push({ lbl: '💧 Watermark Image', run: "Chain.toImg('watermark-img')" });
          items.push({ lbl: '✂ Crop Image', run: "Chain.toImg('crop-img')" });
          if (this.activeId !== 'exam-photo') items.push({ lbl: '🪪 Exam Photo KB', run: "Chain.toPro('exam-photo')" });
        }
        if (items.length) chainHtml = window.Chain.bar(items.slice(0, 4));
      }
      document.getElementById('pro-body').classList.add('hidden');
      const res = document.getElementById('pro-result');
      res.innerHTML = `
        <div class="result-check"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>
        <h2>${esc(title)}</h2>
        <p style="font-size:14px;color:var(--text-muted);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${esc(filename)}</p>
        <div class="result-stats"><span>${esc(info || 'Ready')}</span><span>•</span><span>${fmtBytes(blob.size)}</span></div>
        ${extraHtml}
        <div class="result-actions">
          <a class="btn-download" href="${this.resultUrl}" download="${esc(filename)}">Download ${esc((ext || 'file').toUpperCase())}</a>
          <button class="btn-ghost" onclick="ProTools.open('${this.activeId}')">Process Another</button>
        </div>
        ${chainHtml}
      `;
      res.classList.remove('hidden');
    },

    /* ============================================================
       1. EXAM PHOTO & SIGNATURE MAKER (EXACT KB TARGET!)
       ============================================================ */
    renderExamPhoto() {
      const presets = [
        { k: 'ssc-photo', lbl: 'SSC Photo', w: 200, h: 230, min: 20, max: 50 },
        { k: 'ssc-sign', lbl: 'SSC Signature', w: 140, h: 60, min: 10, max: 20 },
        { k: 'upsc-photo', lbl: 'UPSC Photo', w: 350, h: 350, min: 20, max: 300 },
        { k: 'passport', lbl: 'Passport (3.5×4.5)', w: 413, h: 531, min: 20, max: 100 },
        { k: 'neet', lbl: 'NEET Photo', w: 413, h: 531, min: 10, max: 200 },
        { k: 'pan', lbl: 'PAN Card Photo', w: 213, h: 213, min: 10, max: 30 },
      ];
      document.getElementById('pro-body').innerHTML = `
        <div id="ex-drop" class="dropzone-card">
          <input id="ex-inp" type="file" accept="image/*" class="hidden" />
          <div class="drop-icon-circle">${I.exam}</div>
          <div><button type="button" class="dropzone-btn" onclick="event.stopPropagation();document.getElementById('ex-inp').click()">Select Photo or Signature</button></div>
          <div class="dropzone-hint">Auto-resizes &amp; compresses to exact Indian govt exam KB limits</div>
          <div class="sample-row" onclick="event.stopPropagation()"><button type="button" class="btn-ghost" id="ex-demo">Try with sample passport photo</button></div>
        </div>
        <div id="ex-ws" class="workspace hidden">
          <div class="workspace-topbar">
            <div class="file-summary"><div class="file-badge">${I.exam}</div><div><div id="ex-name" class="file-meta-name">—</div><div id="ex-meta" class="file-meta-sub">—</div></div></div>
            <button class="btn-ghost" onclick="ProTools.open('exam-photo')">Change photo</button>
          </div>
          <div class="workspace-body">
            <div class="preset-pill-row">
              ${presets.map((p) => `<button class="btn-ghost" data-ep="${p.k}" onclick="ProTools.setExamPreset('${p.k}',${p.w},${p.h},${p.min},${p.max})">${p.lbl} (${p.min}–${p.max} KB)</button>`).join('')}
            </div>
            <div class="controls-grid">
              <div class="field"><label>Width (px)</label><input id="ex-w" class="input" type="number" value="200" min="40" max="2000" /></div>
              <div class="field"><label>Height (px)</label><input id="ex-h" class="input" type="number" value="230" min="30" max="2000" /></div>
              <div class="field"><label>Min KB</label><input id="ex-min" class="input" type="number" value="20" min="2" max="500" /></div>
              <div class="field"><label>Max Target KB</label><input id="ex-max" class="input" type="number" value="50" min="5" max="1000" /></div>
            </div>
            <div class="controls-grid">
              <div class="field"><label>Name on Photo (Optional)</label><input id="ex-label-name" class="input" placeholder="e.g. CHAO KHANIN" /></div>
              <div class="field"><label>Date on Photo (Optional)</label><input id="ex-label-date" class="input" placeholder="e.g. DOP: 25-12-2026" /></div>
              <div class="field"><label>Fit Mode</label><select id="ex-fit" class="select"><option value="cover" selected>Crop to Fill (Best for Photo)</option><option value="contain">Fit Inside White (Best for Sign)</option></select></div>
            </div>
            <div class="img-stage-wrap"><canvas id="ex-canvas" class="img-stage-canvas" style="max-height:290px;"></canvas></div>
          </div>
          <div class="action-bar">
            <div class="action-note">Binary-search JPEG engine hits your exact target KB limit offline.</div>
            <button class="btn-primary" onclick="ProTools.runExamPhoto()">Generate Exam JPG →</button>
          </div>
        </div>
      `;
      const dz = document.getElementById('ex-drop');
      const inp = document.getElementById('ex-inp');
      dz.onclick = () => inp.click();
      inp.onchange = () => inp.files[0] && this.loadExamFile(inp.files[0]);
      document.getElementById('ex-demo').onclick = async () => this.loadExamFile(await createSamplePortraitFile());
      ['ex-w', 'ex-h', 'ex-label-name', 'ex-label-date', 'ex-fit'].forEach((id) => {
        document.getElementById(id).addEventListener('input', () => this.drawExamCanvas());
      });
    },
    setExamPreset(k, w, h, mn, mx) {
      document.getElementById('ex-w').value = w;
      document.getElementById('ex-h').value = h;
      document.getElementById('ex-min').value = mn;
      document.getElementById('ex-max').value = mx;
      document.getElementById('ex-fit').value = k === 'ssc-sign' ? 'contain' : 'cover';
      this.drawExamCanvas();
    },
    async loadExamFile(file) {
      const url = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
      const img = await new Promise((r, j) => { const el = new Image(); el.onload = () => r(el); el.onerror = j; el.src = url; });
      this.state.file = file; this.state.img = img;
      document.getElementById('ex-name').textContent = file.name;
      document.getElementById('ex-meta').textContent = `${img.width} × ${img.height} px • ${fmtBytes(file.size)}`;
      document.getElementById('ex-drop').classList.add('hidden');
      document.getElementById('ex-ws').classList.remove('hidden');
      this.drawExamCanvas();
    },
    drawExamCanvas() {
      const img = this.state.img;
      const c = document.getElementById('ex-canvas');
      if (!img || !c) return;
      const w = clamp(parseInt(document.getElementById('ex-w').value, 10) || 200, 40, 2000);
      const h = clamp(parseInt(document.getElementById('ex-h').value, 10) || 230, 30, 2000);
      const name = document.getElementById('ex-label-name').value.trim();
      const date = document.getElementById('ex-label-date').value.trim();
      const fit = document.getElementById('ex-fit').value;

      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
      const stripH = (name || date) ? Math.max(28, Math.round(h * (name && date ? 0.2 : 0.12))) : 0;
      const ph = h - stripH;
      if (fit === 'cover') {
        const s = Math.max(w / img.width, ph / img.height);
        const dw = img.width * s, dh = img.height * s;
        ctx.drawImage(img, (w - dw) / 2, (ph - dh) / 2, dw, dh);
      } else {
        const s = Math.min(w / img.width, ph / img.height);
        const dw = img.width * s, dh = img.height * s;
        ctx.drawImage(img, (w - dw) / 2, (ph - dh) / 2, dw, dh);
      }
      if (stripH > 0) {
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, ph, w, stripH);
        ctx.strokeStyle = '#cbd5e1'; ctx.beginPath(); ctx.moveTo(0, ph); ctx.lineTo(w, ph); ctx.stroke();
        ctx.fillStyle = '#0f172a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const fs = Math.max(9, Math.round(w * 0.068));
        ctx.font = `bold ${fs}px sans-serif`;
        if (name && date) {
          ctx.fillText(name.toUpperCase(), w / 2, ph + stripH * 0.34, w - 8);
          ctx.font = `600 ${Math.max(8, Math.round(fs * 0.85))}px sans-serif`;
          ctx.fillText(date, w / 2, ph + stripH * 0.72, w - 8);
        } else {
          ctx.fillText((name || date).toUpperCase(), w / 2, ph + stripH / 2, w - 8);
        }
      }
    },
    async runExamPhoto() {
      this.drawExamCanvas();
      const c = document.getElementById('ex-canvas');
      const minKB = clamp(parseInt(document.getElementById('ex-min').value, 10) || 5, 2, 500);
      const maxKB = clamp(parseInt(document.getElementById('ex-max').value, 10) || 50, minKB + 1, 1000);
      const blob = await compressCanvasToTargetKB(c, maxKB, minKB);
      const kb = (blob.size / 1024).toFixed(1);
      const prevUrl = URL.createObjectURL(blob);
      this.showResult({
        title: `Exam JPG Ready (${kb} KB)!`,
        filename: `${safeName(this.state.file.name)}_exam_${c.width}x${c.height}.jpg`,
        blob, ext: 'jpg',
        info: `${c.width}×${c.height} px • Target ${minKB}–${maxKB} KB`,
        extraHtml: `<div class="img-stage-wrap" style="max-width:340px;margin:0 auto 16px;"><img src="${prevUrl}" style="max-width:100%;max-height:240px;border-radius:8px;border:1px solid var(--border);" /></div>`,
      });
    },

    /* ============================================================
       2, 3, 4. SIGN PDF / PDF WATERMARK / PAGE NUMBERS
       ============================================================ */
    renderPdfEntry(kind) {
      document.getElementById('pro-body').innerHTML = `
        <div id="ppdf-drop" class="dropzone-card">
          <input id="ppdf-inp" type="file" accept="application/pdf,.pdf" class="hidden" />
          <div class="drop-icon-circle">${kind === 'sign' ? I.sign : kind === 'watermark' ? I.wm : I.pgnum}</div>
          <div><button type="button" class="dropzone-btn" onclick="event.stopPropagation();document.getElementById('ppdf-inp').click()">Select PDF File</button></div>
          <div class="dropzone-hint">or drop your PDF document here (100% local processing)</div>
          <div class="sample-row" onclick="event.stopPropagation()"><button type="button" class="btn-ghost" id="ppdf-demo">Try with 3-page sample PDF</button></div>
        </div>
        <div id="ppdf-ws" class="workspace hidden"></div>
      `;
      const dz = document.getElementById('ppdf-drop');
      const inp = document.getElementById('ppdf-inp');
      dz.onclick = () => inp.click();
      inp.onchange = () => inp.files[0] && this.loadPdfForPro(inp.files[0], kind);
      document.getElementById('ppdf-demo').onclick = async () => this.loadPdfForPro(await createSamplePdf(3), kind);
    },
    async loadPdfForPro(file, kind) {
      try {
        const ab = await file.arrayBuffer();
        const doc = await window.PDFLib.PDFDocument.load(ab, { ignoreEncryption: true });
        this.state.file = file;
        this.state.rawBytes = ab;
        this.state.pageCount = doc.getPageCount();
        document.getElementById('ppdf-drop').classList.add('hidden');
        const ws = document.getElementById('ppdf-ws');
        ws.classList.remove('hidden');

        if (kind === 'sign') this.renderSignPdfWs(ws);
        else if (kind === 'watermark') this.renderWatermarkPdfWs(ws);
        else this.renderPageNumbersWs(ws);
      } catch (_) {
        toast('Could not read PDF file.', 'error');
      }
    },

    renderSignPdfWs(ws) {
      ws.innerHTML = `
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.sign}</div><div><div class="file-meta-name">${esc(this.state.file.name)}</div><div class="file-meta-sub">${this.state.pageCount} pages • ${fmtBytes(this.state.file.size)}</div></div></div>
          <button class="btn-ghost" onclick="ProTools.open('sign-pdf')">Change PDF</button>
        </div>
        <div class="workspace-body">
          <div class="segmented" style="max-width:420px;margin-bottom:16px;">
            <button class="seg-btn active" data-sm="draw" onclick="ProTools.setSigMode('draw')">Draw Sign</button>
            <button class="seg-btn" data-sm="type" onclick="ProTools.setSigMode('type')">Type Sign</button>
            <button class="seg-btn" data-sm="upload" onclick="ProTools.setSigMode('upload')">Upload PNG</button>
          </div>
          <div id="sig-panel-draw">
            <div style="background:#fff;border:2px dashed var(--border-strong);border-radius:14px;overflow:hidden;margin-bottom:10px;touch-action:none;">
              <canvas id="sig-pad" width="600" height="190" style="width:100%;height:170px;display:block;cursor:crosshair;"></canvas>
            </div>
            <div style="display:flex;gap:8px;align-items:center;margin-bottom:16px;flex-wrap:wrap;">
              <button class="btn-ghost" onclick="ProTools.clearSigPad()">Clear Pad</button>
              <button class="btn-ghost" onclick="ProTools.state.sigColor='#0f172a'">Black Ink</button>
              <button class="btn-ghost" onclick="ProTools.state.sigColor='#1d4ed8'">Blue Ink</button>
              <button class="btn-ghost" onclick="ProTools.state.sigColor='#dc2626'">Red Ink</button>
            </div>
          </div>
          <div id="sig-panel-type" class="hidden" style="margin-bottom:16px;">
            <input id="sig-type-inp" class="input" style="width:100%;max-width:420px;font-family:Georgia,serif;font-style:italic;font-size:22px;height:52px;" value="${esc(this.state.sigTyped)}" />
          </div>
          <div id="sig-panel-upload" class="hidden" style="margin-bottom:16px;">
            <input id="sig-file-inp" type="file" accept="image/*" class="input" style="padding-top:9px;width:100%;max-width:420px;" />
          </div>
          <div class="controls-grid">
            <div class="field"><label>Apply to Page</label><select id="sig-page" class="select"><option value="last" selected>Last Page (Page ${this.state.pageCount})</option><option value="first">First Page</option><option value="all">All Pages</option></select></div>
            <div class="field"><label>Position</label><select id="sig-pos" class="select"><option value="br" selected>Bottom Right</option><option value="bc">Bottom Center</option><option value="bl">Bottom Left</option><option value="tr">Top Right</option></select></div>
            <div class="field"><label>Signature Width (pt)</label><input id="sig-size" class="input" type="number" value="150" min="60" max="320" /></div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Draw your signature above, then stamp onto the PDF.</div>
          <button class="btn-primary" onclick="ProTools.runSignPdf()">Sign &amp; Download PDF →</button>
        </div>
      `;
      const pad = document.getElementById('sig-pad');
      const ctx = pad.getContext('2d');
      let drawing = false;
      const pt = (e) => {
        const r = pad.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * pad.width, y: ((e.clientY - r.top) / r.height) * pad.height };
      };
      pad.addEventListener('pointerdown', (e) => { drawing = true; const p = pt(e); ctx.strokeStyle = this.state.sigColor; ctx.lineWidth = 3.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(p.x, p.y); });
      pad.addEventListener('pointermove', (e) => { if (!drawing) return; const p = pt(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
      window.addEventListener('pointerup', () => { drawing = false; });
      document.getElementById('sig-file-inp').onchange = async (e) => {
        if (!e.target.files[0]) return;
        this.state.sigUploadUrl = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(e.target.files[0]); });
        toast('Signature image loaded!', 'success');
      };
    },
    setSigMode(m) {
      this.state.sigMode = m;
      document.querySelectorAll('[data-sm]').forEach((b) => b.classList.toggle('active', b.dataset.sm === m));
      ['draw', 'type', 'upload'].forEach((k) => document.getElementById(`sig-panel-${k}`).classList.toggle('hidden', k !== m));
    },
    clearSigPad() {
      const p = document.getElementById('sig-pad');
      if (p) p.getContext('2d').clearRect(0, 0, p.width, p.height);
    },
    async runSignPdf() {
      try {
        let sigUrl;
        if (this.state.sigMode === 'draw') {
          sigUrl = document.getElementById('sig-pad').toDataURL('image/png');
        } else if (this.state.sigMode === 'type') {
          const txt = document.getElementById('sig-type-inp').value.trim() || 'Signature';
          const c = document.createElement('canvas'); c.width = 520; c.height = 140;
          const ctx = c.getContext('2d');
          ctx.fillStyle = this.state.sigColor;
          ctx.font = 'italic bold 66px Georgia, "Times New Roman", serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(txt, 260, 72, 490);
          sigUrl = c.toDataURL('image/png');
        } else {
          if (!this.state.sigUploadUrl) return toast('Please upload a signature image first.', 'error');
          sigUrl = this.state.sigUploadUrl;
        }
        const { PDFDocument } = window.PDFLib;
        const doc = await PDFDocument.load(this.state.rawBytes, { ignoreEncryption: true });
        const img = sigUrl.startsWith('data:image/jpeg') ? await doc.embedJpg(sigUrl) : await doc.embedPng(sigUrl);
        const targetW = clamp(parseInt(document.getElementById('sig-size').value, 10) || 150, 50, 340);
        const targetH = (img.height / img.width) * targetW;
        const mode = document.getElementById('sig-page').value;
        const pos = document.getElementById('sig-pos').value;
        const pages = doc.getPages();
        const indices = mode === 'all' ? pages.map((_, i) => i) : mode === 'first' ? [0] : [pages.length - 1];
        indices.forEach((idx) => {
          const p = pages[idx];
          const { width, height } = p.getSize();
          let x = width - targetW - 42, y = 48;
          if (pos === 'bc') x = (width - targetW) / 2;
          if (pos === 'bl') x = 42;
          if (pos === 'tr') y = height - targetH - 42;
          p.drawImage(img, { x, y, width: targetW, height: targetH });
        });
        const bytes = await doc.save();
        this.showResult({ title: 'PDF Signed!', filename: `${safeName(this.state.file.name)}_signed.pdf`, blob: new Blob([bytes], { type: 'application/pdf' }), ext: 'pdf', info: `Signed ${indices.length} page(s)` });
      } catch (err) {
        toast(err.message || 'Could not sign PDF.', 'error');
      }
    },

    renderWatermarkPdfWs(ws) {
      ws.innerHTML = `
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.wm}</div><div><div class="file-meta-name">${esc(this.state.file.name)}</div><div class="file-meta-sub">${this.state.pageCount} pages</div></div></div>
          <button class="btn-ghost" onclick="ProTools.open('watermark-pdf')">Change PDF</button>
        </div>
        <div class="workspace-body">
          <div class="controls-grid">
            <div class="field"><label>Watermark Text</label><input id="pwm-txt" class="input" value="CONFIDENTIAL" /></div>
            <div class="field"><label>Font Size</label><input id="pwm-sz" class="input" type="number" value="44" min="14" max="110" /></div>
            <div class="field"><label>Opacity <span id="pwm-op-v" class="val">28%</span></label><input id="pwm-op" type="range" min="8" max="90" value="28" oninput="document.getElementById('pwm-op-v').textContent=this.value+'%'" /></div>
            <div class="field"><label>Color</label><input id="pwm-col" type="color" class="color-picker-input" value="#e5322d" /></div>
            <div class="field"><label>Pages</label><select id="pwm-pg" class="select"><option value="all" selected>All Pages</option><option value="first">First Page Only</option></select></div>
            <div class="field"><label>Angle</label><select id="pwm-ang" class="select"><option value="45" selected>Diagonal (45°)</option><option value="-45">Reverse (-45°)</option><option value="0">Horizontal (0°)</option></select></div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Crisp vector watermark stamped locally without losing PDF quality.</div>
          <button class="btn-primary" onclick="ProTools.runWatermarkPdf()">Add Watermark →</button>
        </div>
      `;
    },
    async runWatermarkPdf() {
      try {
        const { PDFDocument, StandardFonts, degrees } = window.PDFLib;
        const doc = await PDFDocument.load(this.state.rawBytes, { ignoreEncryption: true });
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        const text = (document.getElementById('pwm-txt').value || 'WATERMARK').replace(/[^\x20-\x7E]/g, ' ');
        const size = clamp(parseInt(document.getElementById('pwm-sz').value, 10) || 44, 12, 120);
        const opacity = (parseInt(document.getElementById('pwm-op').value, 10) || 28) / 100;
        const color = hexToRgbPdf(document.getElementById('pwm-col').value);
        const ang = parseInt(document.getElementById('pwm-ang').value, 10) || 0;
        const pages = doc.getPages();
        const targets = document.getElementById('pwm-pg').value === 'first' ? [pages[0]] : pages;
        const tw = font.widthOfTextAtSize(text, size);
        targets.forEach((p) => {
          const { width, height } = p.getSize();
          const rad = (ang * Math.PI) / 180;
          const x = width / 2 - (tw / 2) * Math.cos(rad);
          const y = height / 2 - (tw / 2) * Math.sin(rad);
          p.drawText(text, { x, y, size, font, color, opacity, rotate: degrees(ang) });
        });
        const bytes = await doc.save();
        this.showResult({ title: 'Watermark added!', filename: `${safeName(this.state.file.name)}_watermarked.pdf`, blob: new Blob([bytes], { type: 'application/pdf' }), ext: 'pdf', info: `Stamped ${targets.length} page(s)` });
      } catch (err) {
        toast(err.message || 'Watermark failed', 'error');
      }
    },

    renderPageNumbersWs(ws) {
      ws.innerHTML = `
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.pgnum}</div><div><div class="file-meta-name">${esc(this.state.file.name)}</div><div class="file-meta-sub">${this.state.pageCount} pages</div></div></div>
          <button class="btn-ghost" onclick="ProTools.open('page-numbers-pdf')">Change PDF</button>
        </div>
        <div class="workspace-body">
          <div class="controls-grid">
            <div class="field"><label>Position</label><select id="pn-pos" class="select">
              <option value="bc" selected>Bottom Center</option><option value="br">Bottom Right</option><option value="bl">Bottom Left</option>
              <option value="tc">Top Center</option><option value="tr">Top Right</option><option value="tl">Top Left</option>
            </select></div>
            <div class="field"><label>Format</label><select id="pn-fmt" class="select">
              <option value="of" selected>Page 1 of ${this.state.pageCount}</option><option value="slash">1 / ${this.state.pageCount}</option><option value="num">1</option>
            </select></div>
            <div class="field"><label>Start From Page</label><input id="pn-start" class="input" type="number" value="1" min="1" max="${this.state.pageCount}" /></div>
            <div class="field"><label>Font Size</label><input id="pn-sz" class="input" type="number" value="11" min="8" max="24" /></div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Clean vector page numbering across your document.</div>
          <button class="btn-primary" onclick="ProTools.runPageNumbers()">Add Page Numbers →</button>
        </div>
      `;
    },
    async runPageNumbers() {
      try {
        const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
        const doc = await PDFDocument.load(this.state.rawBytes, { ignoreEncryption: true });
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const pos = document.getElementById('pn-pos').value;
        const fmt = document.getElementById('pn-fmt').value;
        const startPg = clamp(parseInt(document.getElementById('pn-start').value, 10) || 1, 1, doc.getPageCount());
        const sz = clamp(parseInt(document.getElementById('pn-sz').value, 10) || 11, 8, 28);
        const pages = doc.getPages();
        const total = pages.length;
        for (let i = startPg - 1; i < total; i++) {
          const p = pages[i];
          const { width, height } = p.getSize();
          const n = i + 1;
          const label = fmt === 'of' ? `Page ${n} of ${total}` : fmt === 'slash' ? `${n} / ${total}` : `${n}`;
          const tw = font.widthOfTextAtSize(label, sz);
          let x = (width - tw) / 2, y = 24;
          if (pos.endsWith('l')) x = 36;
          if (pos.endsWith('r')) x = width - tw - 36;
          if (pos.startsWith('t')) y = height - 28;
          p.drawText(label, { x, y, size: sz, font, color: rgb(0.2, 0.24, 0.32) });
        }
        const bytes = await doc.save();
        this.showResult({ title: 'Page numbers added!', filename: `${safeName(this.state.file.name)}_numbered.pdf`, blob: new Blob([bytes], { type: 'application/pdf' }), ext: 'pdf', info: `${total} pages numbered` });
      } catch (err) {
        toast(err.message || 'Numbering failed', 'error');
      }
    },

    /* ============================================================
       5. QR CODE GENERATOR (UPI / LINK / WI-FI / WHATSAPP)
       ============================================================ */
    renderQrGenerator() {
      document.getElementById('pro-body').innerHTML = `
        <div class="workspace">
          <div class="workspace-body">
            <div class="segmented" style="margin-bottom:18px;max-width:520px;">
              <button class="seg-btn active" data-qt="upi" onclick="ProTools.setQrTab('upi')">UPI Payment</button>
              <button class="seg-btn" data-qt="url" onclick="ProTools.setQrTab('url')">Link / Text</button>
              <button class="seg-btn" data-qt="wifi" onclick="ProTools.setQrTab('wifi')">Wi-Fi</button>
              <button class="seg-btn" data-qt="wa" onclick="ProTools.setQrTab('wa')">WhatsApp</button>
            </div>
            <div id="qr-fields"></div>
            <div class="controls-grid" style="margin-top:14px;">
              <div class="field"><label>QR Color</label><input id="qr-fg" type="color" class="color-picker-input" value="#0f172a" /></div>
              <div class="field"><label>Background</label><input id="qr-bg" type="color" class="color-picker-input" value="#ffffff" /></div>
              <div class="field"><label>Card Caption (optional)</label><input id="qr-cap" class="input" value="Scan to Pay — Chao Khanin Tipomia" /></div>
            </div>
            <div class="img-stage-wrap" style="margin-top:16px;"><canvas id="qr-canvas" width="420" height="470" class="img-stage-canvas" style="max-width:290px;background:#fff;"></canvas></div>
          </div>
          <div class="action-bar">
            <div class="action-note">Standards-compliant QR generated 100% offline.</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn-ghost" onclick="ProTools.downloadQrPdf()">Download PDF Card</button>
              <button class="btn-primary" onclick="ProTools.downloadQrPng()">Download HD PNG →</button>
            </div>
          </div>
        </div>
      `;
      ['qr-fg', 'qr-bg', 'qr-cap'].forEach((id) => document.getElementById(id).addEventListener('input', () => this.drawQr()));
      this.setQrTab('upi');
    },
    setQrTab(tab) {
      this.state.qrTab = tab;
      document.querySelectorAll('[data-qt]').forEach((b) => b.classList.toggle('active', b.dataset.qt === tab));
      const f = document.getElementById('qr-fields');
      if (tab === 'upi') {
        f.innerHTML = `<div class="controls-grid">
          <div class="field"><label>UPI ID</label><input id="q-upi-id" class="input" value="chaokhanin@upi" /></div>
          <div class="field"><label>Payee Name</label><input id="q-upi-nm" class="input" value="Chao Khanin Tipomia" /></div>
          <div class="field"><label>Amount ₹ (Optional)</label><input id="q-upi-am" class="input" type="number" placeholder="e.g. 500" /></div>
        </div>`;
      } else if (tab === 'url') {
        f.innerHTML = `<div class="field"><label>Website URL or Text</label><input id="q-url" class="input" value="https://chaokhanintipomia.com" /></div>`;
      } else if (tab === 'wifi') {
        f.innerHTML = `<div class="controls-grid">
          <div class="field"><label>Wi-Fi Name (SSID)</label><input id="q-wf-s" class="input" value="Chao_Studio_5G" /></div>
          <div class="field"><label>Password</label><input id="q-wf-p" class="input" value="welcome123" /></div>
          <div class="field"><label>Security</label><select id="q-wf-t" class="select"><option value="WPA" selected>WPA / WPA2</option><option value="WEP">WEP</option><option value="nopass">Open</option></select></div>
        </div>`;
      } else {
        f.innerHTML = `<div class="controls-grid">
          <div class="field"><label>WhatsApp Number (with 91)</label><input id="q-wa-n" class="input" value="919876543210" /></div>
          <div class="field"><label>Prefilled Message</label><input id="q-wa-m" class="input" value="Hello Chao Khanin Tipomia!" /></div>
        </div>`;
      }
      f.querySelectorAll('input,select').forEach((el) => el.addEventListener('input', () => this.drawQr()));
      this.drawQr();
    },
    getQrPayload() {
      const t = this.state.qrTab;
      if (t === 'upi') {
        const pa = document.getElementById('q-upi-id')?.value.trim() || 'demo@upi';
        const pn = encodeURIComponent(document.getElementById('q-upi-nm')?.value.trim() || 'Payee');
        const am = document.getElementById('q-upi-am')?.value.trim();
        return `upi://pay?pa=${pa}&pn=${pn}${am ? `&am=${am}` : ''}&cu=INR`;
      }
      if (t === 'wifi') {
        const s = document.getElementById('q-wf-s')?.value || 'WiFi';
        const p = document.getElementById('q-wf-p')?.value || '';
        const sec = document.getElementById('q-wf-t')?.value || 'WPA';
        return `WIFI:T:${sec};S:${s};P:${p};;`;
      }
      if (t === 'wa') {
        const n = (document.getElementById('q-wa-n')?.value || '').replace(/\D/g, '');
        const m = encodeURIComponent(document.getElementById('q-wa-m')?.value || '');
        return `https://wa.me/${n}?text=${m}`;
      }
      return document.getElementById('q-url')?.value.trim() || 'Chao Khanin Tipomia';
    },
    drawQr() {
      const c = document.getElementById('qr-canvas');
      if (!c || !window.qrcode) return;
      const fg = document.getElementById('qr-fg').value;
      const bg = document.getElementById('qr-bg').value;
      const cap = document.getElementById('qr-cap').value.trim();
      const qr = window.qrcode(0, 'M');
      qr.addData(this.getQrPayload());
      qr.make();
      const cnt = qr.getModuleCount();
      const size = 420;
      const pad = 28;
      const cell = (size - pad * 2) / cnt;
      c.width = size; c.height = cap ? 470 : 420;
      const ctx = c.getContext('2d');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = fg;
      for (let r = 0; r < cnt; r++) {
        for (let col = 0; col < cnt; col++) {
          if (qr.isDark(r, col)) ctx.fillRect(Math.floor(pad + col * cell), Math.floor(pad + r * cell), Math.ceil(cell), Math.ceil(cell));
        }
      }
      if (cap) {
        ctx.fillStyle = fg; ctx.font = 'bold 17px sans-serif';
        ctx.textAlign = 'center'; ctx.fillText(cap, size / 2, 444, size - 32);
      }
    },
    async downloadQrPng() {
      const blob = await new Promise((r) => document.getElementById('qr-canvas').toBlob(r, 'image/png'));
      this.showResult({ title: 'QR Code ready!', filename: `chao_qr_${this.state.qrTab}.png`, blob, ext: 'png', info: `HD PNG • ${this.state.qrTab.toUpperCase()}` });
    },
    async downloadQrPdf() {
      const url = document.getElementById('qr-canvas').toDataURL('image/png');
      const { PDFDocument } = window.PDFLib;
      const doc = await PDFDocument.create();
      const img = await doc.embedPng(url);
      const p = doc.addPage([400, 460]);
      p.drawImage(img, { x: 25, y: 25, width: 350, height: (img.height / img.width) * 350 });
      const bytes = await doc.save();
      this.showResult({ title: 'QR PDF Card ready!', filename: `chao_qr_${this.state.qrTab}.pdf`, blob: new Blob([bytes], { type: 'application/pdf' }), ext: 'pdf', info: 'Printable PDF Card' });
    },

    /* ============================================================
       6. QR CODE SCANNER (Offline jsQR + Camera!)
       ============================================================ */
    renderQrScanner() {
      document.getElementById('pro-body').innerHTML = `
        <div class="dropzone-card" id="qrs-drop">
          <input id="qrs-inp" type="file" accept="image/*" class="hidden" />
          <div class="drop-icon-circle">${I.qrscan}</div>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="dropzone-btn" onclick="event.stopPropagation();document.getElementById('qrs-inp').click()">Upload QR Image</button>
            <button type="button" class="btn-ghost" style="padding:14px 20px;border-radius:13px;" onclick="event.stopPropagation();ProTools.startQrCam()">📷 Scan with Camera</button>
          </div>
          <div class="dropzone-hint">Decodes UPI, Wi-Fi, WhatsApp &amp; website QR codes offline</div>
          <div class="sample-row" onclick="event.stopPropagation()"><button type="button" class="btn-ghost" id="qrs-demo">Test with sample UPI QR</button></div>
        </div>
        <div id="qrs-out" class="workspace hidden" style="margin-top:18px;"></div>
      `;
      const inp = document.getElementById('qrs-inp');
      document.getElementById('qrs-drop').onclick = () => inp.click();
      inp.onchange = () => inp.files[0] && this.decodeQrFile(inp.files[0]);
      document.getElementById('qrs-demo').onclick = async () => {
        const qr = window.qrcode(0, 'M');
        qr.addData('upi://pay?pa=chaokhanin@upi&pn=Chao%20Khanin%20Tipomia&am=100&cu=INR');
        qr.make();
        const cnt = qr.getModuleCount(); const c = document.createElement('canvas'); c.width = 360; c.height = 360;
        const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 360, 360); ctx.fillStyle = '#000';
        const cell = 300 / cnt;
        for (let r = 0; r < cnt; r++) for (let col = 0; col < cnt; col++) if (qr.isDark(r, col)) ctx.fillRect(30 + col * cell, 30 + r * cell, Math.ceil(cell), Math.ceil(cell));
        const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
        this.decodeQrFile(new File([blob], 'sample_upi_qr.png', { type: 'image/png' }));
      };
    },
    async decodeQrFile(file) {
      const url = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
      const img = await new Promise((r, j) => { const e = new Image(); e.onload = () => r(e); e.onerror = j; e.src = url; });
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
      const code = window.jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      if (!code) return toast('No QR code detected in this image.', 'error');
      this.showQrDecoded(code.data);
    },
    async startQrCam() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        this.camStream = stream;
        const out = document.getElementById('qrs-out');
        out.classList.remove('hidden');
        out.innerHTML = `<div class="workspace-body"><div class="camera-box"><video id="qrs-vid" autoplay playsinline muted></video><button class="btn-ghost" onclick="ProTools.stopCamera();document.getElementById('qrs-out').classList.add('hidden');">Stop Camera</button></div></div>`;
        const vid = document.getElementById('qrs-vid'); vid.srcObject = stream; await vid.play();
        const c = document.createElement('canvas'); const ctx = c.getContext('2d');
        const tick = () => {
          if (!this.camStream) return;
          if (vid.readyState >= 2) {
            c.width = vid.videoWidth; c.height = vid.videoHeight;
            ctx.drawImage(vid, 0, 0);
            const code = window.jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
            if (code) { this.stopCamera(); this.showQrDecoded(code.data); return; }
          }
          this.scanRaf = requestAnimationFrame(tick);
        };
        tick();
      } catch (_) {
        toast('Camera unavailable or denied. Please upload a QR image.', 'error');
      }
    },
    showQrDecoded(data) {
      const safeLink = /^(https?:|upi:)/i.test(data.trim());
      const out = document.getElementById('qrs-out');
      out.classList.remove('hidden');
      out.innerHTML = `
        <div class="workspace-body">
          <div class="info-note-banner"><strong>QR Code Decoded!</strong></div>
          <textarea class="code-textarea" style="min-height:110px;" readonly id="qrs-res-txt">${esc(data)}</textarea>
          <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap;">
            <button class="btn-primary" onclick="ProTools.copyQrText()">Copy Text</button>
            ${safeLink ? `<a class="btn-ghost" href="${esc(data)}" target="_blank" rel="noopener">Open Link →</a>` : ''}
          </div>
        </div>
      `;
      toast('QR code decoded!', 'success');
    },
    copyQrText() {
      const val = document.getElementById('qrs-res-txt')?.value || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(() => toast('Copied!', 'success')).catch(() => toast('Press Ctrl+C to copy', 'info'));
      } else {
        document.getElementById('qrs-res-txt')?.select();
        toast('Selected! Press Ctrl+C to copy', 'info');
      }
    },

    /* ============================================================
       7. ZIP CREATOR & EXTRACTOR (Uses Already-Bundled JSZip!)
       ============================================================ */
    renderZipTool() {
      document.getElementById('pro-body').innerHTML = `
        <div style="max-width:820px;margin:0 auto;">
          <div class="segmented" style="max-width:360px;margin:0 auto 20px;">
            <button class="seg-btn active" data-zm="create" onclick="ProTools.setZipMode('create')">Create ZIP</button>
            <button class="seg-btn" data-zm="extract" onclick="ProTools.setZipMode('extract')">Extract ZIP</button>
          </div>
          <div id="zip-stage"></div>
        </div>
      `;
      this.setZipMode('create');
    },
    setZipMode(m) {
      this.state.zipMode = m;
      document.querySelectorAll('[data-zm]').forEach((b) => b.classList.toggle('active', b.dataset.zm === m));
      const stage = document.getElementById('zip-stage');
      if (m === 'create') {
        stage.innerHTML = `
          <div class="dropzone-card" id="zc-drop">
            <input id="zc-inp" type="file" multiple class="hidden" />
            <div class="drop-icon-circle">${I.zip}</div>
            <div><button type="button" class="dropzone-btn" onclick="event.stopPropagation();document.getElementById('zc-inp').click()">Select Files to ZIP</button></div>
            <div class="dropzone-hint">Add any PDFs, photos, audio, or documents</div>
            <div class="sample-row" onclick="event.stopPropagation()"><button type="button" class="btn-ghost" id="zc-demo">Load 2 sample files</button></div>
          </div>
          <div id="zc-ws" class="workspace hidden" style="margin-top:16px;"></div>
        `;
        const inp = document.getElementById('zc-inp');
        document.getElementById('zc-drop').onclick = () => inp.click();
        inp.onchange = () => { this.state.zipFiles.push(...Array.from(inp.files || [])); this.renderZipCreateList(); };
        document.getElementById('zc-demo').onclick = () => {
          this.state.zipFiles = [
            new File(['Hello from Chao Khanin Tipomia offline ZIP tool!'], 'readme.txt', { type: 'text/plain' }),
            new File(['name,role\nChao Khanin,Creator'], 'team.csv', { type: 'text/csv' }),
          ];
          this.renderZipCreateList();
        };
      } else {
        stage.innerHTML = `
          <div class="dropzone-card" id="zx-drop">
            <input id="zx-inp" type="file" accept=".zip,application/zip" class="hidden" />
            <div class="drop-icon-circle">${I.zip}</div>
            <div><button type="button" class="dropzone-btn" onclick="event.stopPropagation();document.getElementById('zx-inp').click()">Open .ZIP File</button></div>
            <div class="dropzone-hint">Inspect contents and download any file individually offline</div>
            <div class="sample-row" onclick="event.stopPropagation()"><button type="button" class="btn-ghost" id="zx-demo">Try with sample ZIP</button></div>
          </div>
          <div id="zx-ws" class="workspace hidden" style="margin-top:16px;"></div>
        `;
        const inp = document.getElementById('zx-inp');
        document.getElementById('zx-drop').onclick = () => inp.click();
        inp.onchange = () => inp.files[0] && this.openZipForExtract(inp.files[0]);
        document.getElementById('zx-demo').onclick = async () => {
          const z = new window.JSZip();
          z.file('notes.txt', 'Welcome to Chao Khanin Tipomia ZIP Extractor!');
          z.file('info.json', JSON.stringify({ studio: 'Chao Khanin Tipomia', tools: 42, offline: true }, null, 2));
          const blob = await z.generateAsync({ type: 'blob' });
          this.openZipForExtract(new File([blob], 'sample_bundle.zip', { type: 'application/zip' }));
        };
      }
    },
    renderZipCreateList() {
      const files = this.state.zipFiles;
      if (!files.length) return this.setZipMode('create');
      document.getElementById('zc-drop').classList.add('hidden');
      const ws = document.getElementById('zc-ws'); ws.classList.remove('hidden');
      const total = files.reduce((a, b) => a + b.size, 0);
      ws.innerHTML = `
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.zip}</div><div><div class="file-meta-name">${files.length} file(s) queued</div><div class="file-meta-sub">${fmtBytes(total)} uncompressed</div></div></div>
          <button class="btn-ghost" onclick="ProTools.state.zipFiles=[];ProTools.setZipMode('create');">Clear</button>
        </div>
        <div class="workspace-body">
          <div class="track-list">
            ${files.map((f, i) => `<div class="track-item"><div class="track-index" style="background:var(--tool-accent);">${i + 1}</div><div class="track-info"><div class="track-name">${esc(f.name)}</div><div class="track-sub">${fmtBytes(f.size)}</div></div><button class="icon-btn danger" onclick="ProTools.state.zipFiles.splice(${i},1);ProTools.renderZipCreateList();">✕</button></div>`).join('')}
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">DEFLATE compressed archive.</div>
          <button class="btn-primary" onclick="ProTools.runCreateZip()">Create .ZIP →</button>
        </div>
      `;
    },
    async runCreateZip() {
      const z = new window.JSZip();
      for (const f of this.state.zipFiles) z.file(f.name, await f.arrayBuffer());
      const blob = await z.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
      this.showResult({ title: 'ZIP archive created!', filename: 'chao_archive.zip', blob, ext: 'zip', info: `${this.state.zipFiles.length} files packed` });
    },
    async openZipForExtract(file) {
      try {
        const z = await window.JSZip.loadAsync(await file.arrayBuffer());
        this.state.zipObj = z;
        const entries = Object.values(z.files).filter((e) => !e.dir);
        document.getElementById('zx-drop').classList.add('hidden');
        const ws = document.getElementById('zx-ws'); ws.classList.remove('hidden');
        ws.innerHTML = `
          <div class="workspace-topbar">
            <div class="file-summary"><div class="file-badge">${I.zip}</div><div><div class="file-meta-name">${esc(file.name)}</div><div class="file-meta-sub">${entries.length} files inside</div></div></div>
            <button class="btn-ghost" onclick="ProTools.setZipMode('extract')">Change ZIP</button>
          </div>
          <div class="workspace-body">
            <div class="track-list">
              ${entries.map((e, i) => `<div class="track-item"><div class="track-index" style="background:var(--tool-accent);">${i + 1}</div><div class="track-info"><div class="track-name">${esc(e.name)}</div></div><button class="btn-ghost" onclick="ProTools.extractSingle(${JSON.stringify(e.name).replace(/"/g,'&quot;')})">Download</button></div>`).join('')}
            </div>
          </div>
        `;
        toast(`Opened ZIP with ${entries.length} file(s)`, 'success');
      } catch (_) {
        toast('Could not read ZIP file.', 'error');
      }
    },
    async extractSingle(name) {
      const f = this.state.zipObj.files[name];
      if (!f) return;
      const blob = await f.async('blob');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = name.split('/').pop(); a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(`Downloaded ${name.split('/').pop()}`, 'success');
    },
  };

  window.ProTools = ProTools;
})();

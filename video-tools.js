(() => {
  'use strict';

  const fmtBytes = (b) => {
    if (!Number.isFinite(b) || b < 0) return '0 B';
    if (b < 1024) return `${b} B`;
    if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1048576).toFixed(2)} MB`;
  };
  const fmtTime = (s) => {
    if (!Number.isFinite(s) || s < 0) s = 0;
    const m = Math.floor(s / 60);
    const sec = (s % 60).toFixed(1).padStart(4, '0');
    return `${m}:${sec}`;
  };
  const safeName = (n) => (n || 'video').replace(/\.[^/.]+$/, '').replace(/[^\w\- ]+/g, '_').trim().slice(0, 52) || 'video';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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

  /* ---------- Icons ---------- */
  const I = {
    trim: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/></svg>',
    comp: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 9 6-6M15 9h5M15 9V4M9 15l-6 6M9 15H4M9 15v5"/></svg>',
    mute: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    edit: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
    gif: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 15 5-5 4 4 3-3 6 6"/><circle cx="8" cy="9" r="1.5"/></svg>',
  };

  /* ---------- 5 Video Editing Tools ---------- */
  const VIDEO_TOOL_LIST = [
    { id: 'video-cutter', cat: 'video', title: 'Video Trimmer / Cutter', accent: '#ea580c', soft: 'rgba(234,88,12,0.13)', badge: 'Clip Trim', desc: 'Cut start–end segments of MP4/WebM videos offline with live preview.', icon: I.trim },
    { id: 'video-compressor', cat: 'video', title: 'Video Compressor', accent: '#16a34a', soft: 'var(--green-soft)', badge: 'Size Saver', desc: 'Shrink video MBs for WhatsApp & Reels (360p, 480p, 720p, bitrate control).', icon: I.comp },
    { id: 'video-audio', cat: 'video', title: 'Mute / Replace Audio', accent: '#9333ea', soft: 'rgba(147,51,234,0.13)', badge: 'Audio Swap', desc: 'Mute noisy video, replace with your own song, or mix background music.', icon: I.mute },
    { id: 'video-edit', cat: 'video', title: 'Video Rotate & Filters', accent: '#0284c7', soft: 'rgba(2,132,199,0.13)', badge: 'Rotate • Vivid', desc: 'Rotate 90°/180°, flip horizontal/vertical, and apply color presets offline.', icon: I.edit },
    { id: 'video-gif', cat: 'video', title: 'Video to GIF & Snapshot', accent: '#db2777', soft: 'rgba(219,39,119,0.13)', badge: 'GIF • PNG', desc: 'Convert video clips to looping animated GIFs or capture HD photo frames.', icon: I.gif },
  ];
  const VIDEO_TOOL_MAP = Object.fromEntries(VIDEO_TOOL_LIST.map((t) => [t.id, t]));

  /* ---------- Recorder Mime Picker ---------- */
  function pickVideoMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    const prefs = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4',
    ];
    for (const m of prefs) {
      if (MediaRecorder.isTypeSupported(m)) return m;
    }
    return '';
  }

  /* ---------- Built-in Offline Demo Video Generator (3.2s animated clip + chime) ---------- */
  async function createSampleVideoFile() {
    const mime = pickVideoMime();
    if (!mime) throw new Error('MediaRecorder not supported in this browser.');
    const ext = mime.includes('mp4') ? 'mp4' : 'webm';
    const c = document.createElement('canvas');
    c.width = 640; c.height = 360;
    const ctx = c.getContext('2d');
    const stream = c.captureStream(30);

    // Add gentle chord track via Web Audio
    let ac = null;
    let oscs = [];
    try {
      ac = window.AudioEngine.getCtx();
      const dest = ac.createMediaStreamDestination();
      const gain = ac.createGain();
      gain.gain.value = 0.08;
      gain.connect(dest);
      [261.63, 329.63, 392.0].forEach((freq) => {
        const o = ac.createOscillator();
        o.type = 'sine';
        o.frequency.value = freq;
        o.connect(gain);
        o.start();
        oscs.push(o);
      });
      dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
    } catch (_) {}

    const mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1400000 });
    const chunks = [];
    mr.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };

    const durMs = 3200;
    const t0 = performance.now();
    mr.start(100);

    await new Promise((resolve) => {
      const draw = () => {
        const elapsed = performance.now() - t0;
        const p = clamp(elapsed / durMs, 0, 1);
        const g = ctx.createLinearGradient(0, 0, 640, 360);
        g.addColorStop(0, `hsl(${Math.round(p * 120 + 210)}, 75%, 38%)`);
        g.addColorStop(1, `hsl(${Math.round(p * 120 + 320)}, 82%, 48%)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 640, 360);

        // Animated circles + time counter
        for (let k = 0; k < 4; k++) {
          const x = 110 + k * 140 + Math.sin(p * Math.PI * 4 + k) * 28;
          const y = 185 + Math.cos(p * Math.PI * 3 + k) * 42;
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.beginPath(); ctx.arc(x, y, 42, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('Chao Khanin Tipomia', 40, 68);
        ctx.font = '600 18px monospace';
        ctx.fillText(`Demo Clip • ${(elapsed / 1000).toFixed(1)}s / 3.2s`, 40, 102);

        // Progress bar at bottom
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(40, 314, 560, 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(40, 314, 560 * p, 10);

        if (elapsed < durMs) requestAnimationFrame(draw);
        else resolve();
      };
      draw();
    });

    const blob = await new Promise((resolve) => {
      mr.onstop = () => resolve(new Blob(chunks, { type: mime }));
      mr.stop();
    });
    oscs.forEach((o) => { try { o.stop(); } catch (_) {} });
    stream.getTracks().forEach((tr) => tr.stop());
    return new File([blob], `khanin_demo_clip.${ext}`, { type: mime });
  }

  /* ---------- Pure-JS Binary GIF89a + LZW Encoder ---------- */
  function encodeGif(framesRgba, width, height, delayCs = 10) {
    const out = [];
    const pushBytes = (...arr) => arr.forEach((b) => out.push(b & 0xff));
    const pushStr = (s) => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };
    const push16 = (v) => { out.push(v & 0xff, (v >> 8) & 0xff); };

    // Header
    pushStr('GIF89a');
    push16(width);
    push16(height);
    pushBytes(0xf7, 0x00, 0x00); // Global Color Table flag (256 colors)

    // 6x6x6 = 216 web-safe palette + 40 padding entries = 256 RGB triplets
    for (let r = 0; r < 6; r++) {
      for (let g = 0; g < 6; g++) {
        for (let b = 0; b < 6; b++) {
          pushBytes(r * 51, g * 51, b * 51);
        }
      }
    }
    for (let i = 216; i < 256; i++) pushBytes(0, 0, 0);

    // NETSCAPE2.0 Infinite Loop Extension
    pushBytes(0x21, 0xff, 0x0b);
    pushStr('NETSCAPE2.0');
    pushBytes(0x03, 0x01, 0x00, 0x00, 0x00);

    for (const rgba of framesRgba) {
      // Graphic Control Extension
      pushBytes(0x21, 0xf9, 0x04, 0x00);
      push16(delayCs);
      pushBytes(0x00, 0x00);

      // Image Descriptor
      pushBytes(0x2c);
      push16(0); push16(0); push16(width); push16(height);
      pushBytes(0x00);

      // Quantize RGBA -> 6x6x6 index
      const nPix = width * height;
      const idxArr = new Uint8Array(nPix);
      for (let p = 0, q = 0; p < nPix; p++, q += 4) {
        const r = Math.min(5, (rgba[q] + 25) / 51 | 0);
        const g = Math.min(5, (rgba[q + 1] + 25) / 51 | 0);
        const b = Math.min(5, (rgba[q + 2] + 25) / 51 | 0);
        idxArr[p] = r * 36 + g * 6 + b;
      }

      // LZW compress (minCodeSize = 8)
      pushBytes(8);
      const lzwBytes = [];
      let bitBuf = 0;
      let bitCount = 0;
      const writeBits = (code, len) => {
        bitBuf |= code << bitCount;
        bitCount += len;
        while (bitCount >= 8) {
          lzwBytes.push(bitBuf & 0xff);
          bitBuf >>= 8;
          bitCount -= 8;
        }
      };

      const clearCode = 256;
      const eoiCode = 257;
      let codeSize = 9;
      let nextCode = 258;
      let dict = new Map();

      writeBits(clearCode, codeSize);
      let prefix = idxArr[0];
      for (let i = 1; i < nPix; i++) {
        const c = idxArr[i];
        const key = (prefix << 8) | c;
        const hit = dict.get(key);
        if (hit !== undefined) {
          prefix = hit;
        } else {
          writeBits(prefix, codeSize);
          if (nextCode < 4096) {
            dict.set(key, nextCode);
            if (nextCode === (1 << codeSize) && codeSize < 12) codeSize += 1;
            nextCode += 1;
          } else {
            writeBits(clearCode, codeSize);
            dict = new Map();
            codeSize = 9;
            nextCode = 258;
          }
          prefix = c;
        }
      }
      writeBits(prefix, codeSize);
      writeBits(eoiCode, codeSize);
      if (bitCount > 0) lzwBytes.push(bitBuf & 0xff);

      // Write LZW sub-blocks (<= 255 bytes each)
      for (let off = 0; off < lzwBytes.length; off += 255) {
        const chunk = lzwBytes.slice(off, off + 255);
        pushBytes(chunk.length, ...chunk);
      }
      pushBytes(0x00);
    }

    pushBytes(0x3b);
    return new Blob([new Uint8Array(out)], { type: 'image/gif' });
  }

  /* ---------- Video Tools Controller ---------- */
  const VideoTools = {
    list: VIDEO_TOOL_LIST,
    map: VIDEO_TOOL_MAP,
    activeId: null,
    state: {},
    resultUrl: null,
    previewUrl: null,

    cleanupPreview() {
      if (this.previewUrl) {
        window.AudioEngine.revokeUrl(this.previewUrl);
        this.previewUrl = null;
      }
      cancelAnimationFrame(this.state?.raf || 0);
    },

    open(toolId) {
      const tool = this.map[toolId];
      if (!tool) return;
      this.cleanupPreview();
      if (this.resultUrl) {
        window.AudioEngine.revokeUrl(this.resultUrl);
        this.resultUrl = null;
      }
      this.activeId = toolId;
      this.state = {
        file: null,
        duration: 0,
        vw: 0,
        vh: 0,
        start: 0,
        end: 0,
        // Compressor
        resPreset: '480',
        bitrate: 1000000,
        // Mute / Replace Audio
        audioMode: 'mute', // mute | replace | mix
        audioFile: null,
        audioLabel: '',
        origVol: 0.7,
        songVol: 0.8,
        // Rotate & Filters
        rot: 0,
        flipH: false,
        flipV: false,
        bright: 100,
        contrast: 100,
        sat: 100,
        gray: 0,
        sepia: 0,
        raf: 0,
        // GIF & Snapshot
        gifTab: 'gif',
        gifFps: 10,
        gifWidth: 400,
        snapFmt: 'image/png',
      };

      const sec = document.getElementById('view-video-tool');
      sec.style.setProperty('--tool-accent', tool.accent);
      sec.style.setProperty('--tool-soft', tool.soft);

      document.getElementById('video-tool-host').innerHTML = `
        <div class="tool-header">
          <div class="tool-header-icon">${tool.icon}</div>
          <h1>${esc(tool.title)}</h1>
          <p>${esc(tool.desc)}</p>
        </div>
        <div id="vid-dropzone" class="dropzone-card">
          <input id="vid-inp" type="file" accept="video/*" class="hidden" />
          <div class="drop-icon-circle">${tool.icon}</div>
          <div><button type="button" class="dropzone-btn" onclick="event.stopPropagation();document.getElementById('vid-inp').click()">Select Video File</button></div>
          <div class="dropzone-hint">MP4 • WebM • MOV • M4V — 100% offline processing in your browser</div>
          <div class="sample-row" onclick="event.stopPropagation()">
            <span style="font-size:13px;color:var(--text-muted);">No video handy?</span>
            <button type="button" class="btn-ghost" id="vid-demo">Try with sample video clip</button>
          </div>
        </div>
        <div id="vid-ws" class="workspace hidden"></div>
        <div id="vid-result" class="result-card hidden"></div>
      `;

      const dz = document.getElementById('vid-dropzone');
      const inp = document.getElementById('vid-inp');
      dz.onclick = () => inp.click();
      inp.onchange = () => { if (inp.files[0]) this.loadFile(inp.files[0]); inp.value = ''; };
      ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('dragover'); }));
      ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('dragover'); }));
      dz.addEventListener('drop', (e) => { const f = e.dataTransfer.files?.[0]; if (f) this.loadFile(f); });
      document.getElementById('vid-demo').onclick = async () => {
        try {
          toast('Generating sample video clip…', 'info', 2200);
          const f = await createSampleVideoFile();
          await this.loadFile(f);
        } catch (err) {
          toast(err.message || 'Could not generate sample video.', 'error');
        }
      };

      window.App.go('video-tool');
      if (window.SeoRouter && window.SeoRouter.pushByTool) window.SeoRouter.pushByTool('video', toolId);
    },

    async loadFile(file) {
      this.cleanupPreview();
      this.state.file = file;
      this.previewUrl = window.AudioEngine.trackUrl(URL.createObjectURL(file));

      // Probe metadata
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.muted = true;
      probe.src = this.previewUrl;
      await new Promise((resolve, reject) => {
        probe.onloadedmetadata = () => resolve();
        probe.onerror = () => reject(new Error('Unsupported video format in this browser.'));
      }).catch((e) => {
        toast(e.message, 'error');
      });

      this.state.duration = Number.isFinite(probe.duration) && probe.duration > 0 ? probe.duration : 3.2;
      this.state.vw = probe.videoWidth || 640;
      this.state.vh = probe.videoHeight || 360;
      this.state.start = 0;
      this.state.end = Number(this.state.duration.toFixed(1));

      document.getElementById('vid-dropzone').classList.add('hidden');
      document.getElementById('vid-result').classList.add('hidden');
      const ws = document.getElementById('vid-ws');
      ws.classList.remove('hidden');

      if (this.activeId === 'video-cutter') this.renderCutter();
      else if (this.activeId === 'video-compressor') this.renderCompressor();
      else if (this.activeId === 'video-audio') this.renderAudioTool();
      else if (this.activeId === 'video-edit') this.renderRotateFilter();
      else if (this.activeId === 'video-gif') this.renderGifSnap();
    },

    showResult({ title, filename, blob, ext, info, origSize = 0, showSavings = false }) {
      this.cleanupPreview();
      if (this.resultUrl) window.AudioEngine.revokeUrl(this.resultUrl);
      this.resultUrl = window.AudioEngine.trackUrl(URL.createObjectURL(blob));
      if (window.Chain) {
        window.Chain.lastBlob = blob;
        window.Chain.lastName = filename;
      }

      const isImg = blob.type.startsWith('image/');
      const isVid = blob.type.startsWith('video/');
      let stats = `<div class="result-stats"><span>${esc(info || 'Ready')}</span><span>•</span><span>${fmtBytes(blob.size)}</span></div>`;
      if (showSavings && origSize > 0) {
        const savedPct = Math.round(((origSize - blob.size) / origSize) * 100);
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
      }

      let previewHtml = '';
      if (isVid) {
        previewHtml = `<div style="max-width:520px;margin:0 auto 18px;"><video class="video-preview-el" src="${this.resultUrl}" controls playsinline></video></div>`;
      } else if (isImg) {
        previewHtml = `<div class="img-stage-wrap" style="max-width:480px;margin:0 auto 18px;"><img src="${this.resultUrl}" alt="${esc(filename)}" style="max-width:100%;max-height:300px;border-radius:8px;display:block;" /></div>`;
      }

      let chainHtml = '';
      if (window.Chain) {
        const items = [];
        if (isVid) {
          if (this.activeId !== 'video-compressor') items.push({ lbl: '↘ Compress Video', run: "Chain.toVideo('video-compressor')" });
          if (this.activeId !== 'video-audio') items.push({ lbl: '🔇 Mute / Replace Audio', run: "Chain.toVideo('video-audio')" });
          if (this.activeId !== 'video-gif') items.push({ lbl: '🎞 Video to GIF', run: "Chain.toVideo('video-gif')" });
          items.push({ lbl: '🎵 Extract MP3', run: "Chain.toExtra('video-to-mp3')" });
        } else if (isImg && blob.type !== 'image/gif') {
          items.push({ lbl: '🪪 Exam Photo KB', run: "Chain.toPro('exam-photo')" });
          items.push({ lbl: '✂ Crop Image', run: "Chain.toImg('crop-img')" });
          items.push({ lbl: '🎨 Photo Editor', run: "Chain.toImg('photo-editor')" });
          items.push({ lbl: '📄 JPG to PDF', run: "Chain.toPdf('jpg-to-pdf')" });
        }
        if (items.length) chainHtml = window.Chain.bar(items.slice(0, 4));
      }

      document.getElementById('vid-ws').classList.add('hidden');
      const res = document.getElementById('vid-result');
      res.innerHTML = `
        <div class="result-check"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>
        <h2>${esc(title)}</h2>
        <p style="font-size:14px;color:var(--text-muted);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${esc(filename)}</p>
        ${stats}
        ${previewHtml}
        <div class="result-actions">
          <a class="btn-download" href="${this.resultUrl}" download="${esc(filename)}">Download ${esc((ext || 'file').toUpperCase())}</a>
          <button class="btn-ghost" onclick="VideoTools.open('${this.activeId}')">Process Another</button>
        </div>
        ${chainHtml}
      `;
      res.classList.remove('hidden');
    },

    /* ---------- Shared Offscreen Canvas+Audio Video Re-encoder ---------- */
    async exportVideoPipeline({ start = 0, end = null, outW = null, outH = null, bps = 1500000, rot = 0, flipH = false, flipV = false, filterCss = 'none', audioMode = 'keep', customAudioFile = null, origVol = 0.7, songVol = 0.8, title = 'Processing Video…' }) {
      const mime = pickVideoMime();
      if (!mime) throw new Error('Video recording API not supported in this browser.');
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';

      const dur = this.state.duration || 3.2;
      const tStart = clamp(start, 0, Math.max(0, dur - 0.1));
      const tEnd = end ? clamp(end, tStart + 0.1, dur) : dur;
      const clipLen = Math.max(0.2, tEnd - tStart);

      const jobId = window.AudioEngine.showProgress(title, 'Rendering frames & audio 100% locally');

      const exportUrl = URL.createObjectURL(this.state.file);
      const vid = document.createElement('video');
      vid.src = exportUrl;
      vid.playsInline = true;
      vid.preload = 'auto';

      let ac = null;
      let mr = null;
      let srcNode = null;
      let customSrc = null;
      let stream = null;

      try {
        await new Promise((resolve, reject) => {
          vid.onloadedmetadata = () => resolve();
          vid.onerror = () => reject(new Error('Could not decode video file.'));
        });
        window.AudioEngine.checkJob(jobId);

        const baseW = outW || vid.videoWidth || 640;
        const baseH = outH || vid.videoHeight || 360;
        const swap = rot === 90 || rot === 270;
        const c = document.createElement('canvas');
        c.width = swap ? baseH : baseW;
        c.height = swap ? baseW : baseH;
        const ctx = c.getContext('2d');

        stream = c.captureStream(30);

        // Prepare audio routing
        if (audioMode !== 'mute') {
          try {
            ac = window.AudioEngine.getCtx();
            if (ac.state === 'suspended') await ac.resume();
            const dest = ac.createMediaStreamDestination();

            if (audioMode === 'keep' || audioMode === 'mix') {
              srcNode = ac.createMediaElementSource(vid);
              const gOrig = ac.createGain();
              gOrig.gain.value = audioMode === 'mix' ? origVol : 1.0;
              srcNode.connect(gOrig).connect(dest);
            } else {
              vid.muted = true;
            }

            if ((audioMode === 'replace' || audioMode === 'mix') && customAudioFile) {
              const ab = await customAudioFile.arrayBuffer();
              const audioBuf = await ac.decodeAudioData(ab);
              customSrc = ac.createBufferSource();
              customSrc.buffer = audioBuf;
              customSrc.loop = true;
              const gSong = ac.createGain();
              gSong.gain.value = audioMode === 'mix' ? songVol : 1.0;
              customSrc.connect(gSong).connect(dest);
            }

            dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
          } catch (_) {
            vid.muted = true;
          }
        } else {
          vid.muted = true;
        }

        // Seek to start
        vid.currentTime = tStart;
        await new Promise((r) => {
          const onSeek = () => { vid.removeEventListener('seeked', onSeek); r(); };
          vid.addEventListener('seeked', onSeek);
          setTimeout(r, 400);
        });
        window.AudioEngine.checkJob(jobId);

        mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bps });
        const chunks = [];
        mr.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };

        const stopPromise = new Promise((resolve) => {
          mr.onstop = () => resolve(new Blob(chunks, { type: mime }));
        });

        mr.start(120);
        if (customSrc) customSrc.start(0);
        await vid.play();

        await new Promise((resolve, reject) => {
          const step = () => {
            try {
              window.AudioEngine.checkJob(jobId);
            } catch (err) {
              reject(err);
              return;
            }
            ctx.save();
            ctx.clearRect(0, 0, c.width, c.height);
            ctx.filter = filterCss;
            ctx.translate(c.width / 2, c.height / 2);
            if (rot) ctx.rotate((rot * Math.PI) / 180);
            ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
            ctx.drawImage(vid, -baseW / 2, -baseH / 2, baseW, baseH);
            ctx.restore();

            const pct = ((vid.currentTime - tStart) / clipLen) * 100;
            window.AudioEngine.setProgress(pct);

            if (vid.ended || vid.currentTime >= tEnd - 0.03) {
              resolve();
            } else {
              requestAnimationFrame(step);
            }
          };
          requestAnimationFrame(step);
        });

        vid.pause();
        if (customSrc) { try { customSrc.stop(); } catch (_) {} }
        if (mr.state !== 'inactive') mr.stop();
        const blob = await stopPromise;
        window.AudioEngine.hideProgress();
        return { blob, ext, clipLen, width: c.width, height: c.height };
      } finally {
        try { vid.pause(); } catch (_) {}
        try { if (mr && mr.state !== 'inactive') mr.stop(); } catch (_) {}
        try { if (customSrc) customSrc.stop(); } catch (_) {}
        if (stream) stream.getTracks().forEach((tr) => tr.stop());
        URL.revokeObjectURL(exportUrl);
      }
    },

    topbarHtml(sub) {
      return `
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${this.map[this.activeId].icon}</div>
            <div>
              <div class="file-meta-name">${esc(this.state.file.name)}</div>
              <div class="file-meta-sub">${fmtBytes(this.state.file.size)} • ${this.state.vw}×${this.state.vh} • ${fmtTime(this.state.duration)} ${sub ? '• ' + esc(sub) : ''}</div>
            </div>
          </div>
          <button class="btn-ghost" onclick="VideoTools.open('${this.activeId}')">Change video</button>
        </div>
      `;
    },

    /* ---------- 1. VIDEO TRIMMER / CUTTER ---------- */
    renderCutter() {
      const ws = document.getElementById('vid-ws');
      const d = this.state.duration;
      ws.innerHTML = `
        ${this.topbarHtml('Trim Clip')}
        <div class="workspace-body">
          <div style="margin-bottom:16px;"><video id="vc-vid" class="video-preview-el" src="${this.previewUrl}" controls playsinline></video></div>
          <div class="controls-grid">
            <div class="field">
              <label>Start Time (sec) <button type="button" class="btn-ghost" style="padding:2px 8px;font-size:11px;margin-left:6px;" onclick="VideoTools.markCut('start')">Use Current</button></label>
              <input id="vc-start" class="input" type="number" step="0.1" min="0" max="${d.toFixed(1)}" value="0" />
            </div>
            <div class="field">
              <label>End Time (sec) <button type="button" class="btn-ghost" style="padding:2px 8px;font-size:11px;margin-left:6px;" onclick="VideoTools.markCut('end')">Use Current</button></label>
              <input id="vc-end" class="input" type="number" step="0.1" min="0.1" max="${d.toFixed(1)}" value="${d.toFixed(1)}" />
            </div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note" id="vc-note">Selected clip: ${fmtTime(d)}</div>
          <button class="btn-primary" onclick="VideoTools.runCutter()">✂ Trim &amp; Export Video →</button>
        </div>
      `;
      const updateNote = () => {
        const s = parseFloat(document.getElementById('vc-start').value) || 0;
        const e = parseFloat(document.getElementById('vc-end').value) || d;
        document.getElementById('vc-note').textContent = `Selected clip: ${fmtTime(Math.max(0, e - s))}`;
      };
      document.getElementById('vc-start').oninput = updateNote;
      document.getElementById('vc-end').oninput = updateNote;
    },
    markCut(which) {
      const v = document.getElementById('vc-vid');
      if (!v) return;
      const val = Number(v.currentTime.toFixed(1));
      if (which === 'start') document.getElementById('vc-start').value = val;
      else document.getElementById('vc-end').value = val;
      document.getElementById(which === 'start' ? 'vc-start' : 'vc-end').dispatchEvent(new Event('input'));
    },
    async runCutter() {
      const s = parseFloat(document.getElementById('vc-start').value) || 0;
      const e = parseFloat(document.getElementById('vc-end').value) || this.state.duration;
      if (e <= s + 0.15) return toast('End time must be at least 0.2s after Start time.', 'error');
      try {
        const { blob, ext, clipLen } = await this.exportVideoPipeline({ start: s, end: e, title: 'Trimming Video…' });
        this.showResult({
          title: 'Video Trimmed!',
          filename: `${safeName(this.state.file.name)}_trimmed.${ext}`,
          blob, ext, info: `${clipLen.toFixed(1)}s clip`,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Trim failed.', 'error');
      }
    },

    /* ---------- 2. VIDEO COMPRESSOR ---------- */
    renderCompressor() {
      const ws = document.getElementById('vid-ws');
      ws.innerHTML = `
        ${this.topbarHtml('Compress')}
        <div class="workspace-body">
          <div style="margin-bottom:16px;"><video class="video-preview-el" src="${this.previewUrl}" controls playsinline></video></div>
          <div class="controls-grid">
            <div class="field"><label>Resolution Preset</label><select id="vcp-res" class="select">
              <option value="360">360p Compact (WhatsApp Status)</option>
              <option value="480" selected>480p Balanced (Reels / Social)</option>
              <option value="720">720p HD Crisp</option>
              <option value="orig">Keep Original (${this.state.vw}×${this.state.vh})</option>
            </select></div>
            <div class="field"><label>Video Bitrate</label><select id="vcp-bps" class="select">
              <option value="350000">Ultra Small (350 kbps)</option>
              <option value="650000">Small (650 kbps)</option>
              <option value="1100000" selected>Balanced (1.1 Mbps)</option>
              <option value="2200000">High Quality (2.2 Mbps)</option>
            </select></div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Compresses resolution &amp; bitrate 100% locally.</div>
          <button class="btn-primary" onclick="VideoTools.runCompressor()">↘ Compress Video →</button>
        </div>
      `;
    },
    async runCompressor() {
      const res = document.getElementById('vcp-res').value;
      const bps = parseInt(document.getElementById('vcp-bps').value, 10) || 1000000;
      let outW = this.state.vw;
      let outH = this.state.vh;
      if (res !== 'orig') {
        const targetH = parseInt(res, 10);
        if (this.state.vh > targetH) {
          outH = targetH;
          outW = Math.round((this.state.vw / this.state.vh) * targetH / 2) * 2;
        }
      }
      try {
        const { blob, ext, width, height } = await this.exportVideoPipeline({ outW, outH, bps, title: 'Compressing Video…' });
        this.showResult({
          title: 'Video Compressed!',
          filename: `${safeName(this.state.file.name)}_compressed.${ext}`,
          blob, ext, info: `${width}×${height}`, origSize: this.state.file.size, showSavings: true,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Compression failed.', 'error');
      }
    },

    /* ---------- 3. MUTE / REPLACE VIDEO AUDIO ---------- */
    renderAudioTool() {
      const ws = document.getElementById('vid-ws');
      ws.innerHTML = `
        ${this.topbarHtml('Audio Control')}
        <div class="workspace-body">
          <div style="margin-bottom:16px;"><video class="video-preview-el" src="${this.previewUrl}" controls playsinline></video></div>
          <div class="segmented" style="max-width:460px;margin:0 auto 16px;">
            <button class="seg-btn active" data-am="mute" onclick="VideoTools.setAudioMode('mute')">🔇 Mute</button>
            <button class="seg-btn" data-am="replace" onclick="VideoTools.setAudioMode('replace')">🎵 Replace Audio</button>
            <button class="seg-btn" data-am="mix" onclick="VideoTools.setAudioMode('mix')">🎚 Mix Song</button>
          </div>
          <div id="va-opts" class="hidden">
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
              <input id="va-song-inp" type="file" accept="audio/*" class="hidden" />
              <button type="button" class="btn-ghost" onclick="document.getElementById('va-song-inp').click()">Select MP3 / WAV Song</button>
              <button type="button" class="btn-ghost" onclick="VideoTools.useSiteSong()">🎵 Use Song: Aai Jong Lao</button>
              <span id="va-song-name" style="font-size:13px;color:var(--text-muted);font-weight:600;">No song selected</span>
            </div>
            <div id="va-mix-sliders" class="controls-grid hidden">
              <div class="field"><label>Original Video Audio: <span id="va-ov">70%</span></label><input id="va-orig-vol" type="range" min="0" max="100" value="70" oninput="document.getElementById('va-ov').textContent=this.value+'%'" /></div>
              <div class="field"><label>Background Song: <span id="va-sv">80%</span></label><input id="va-song-vol" type="range" min="0" max="100" value="80" oninput="document.getElementById('va-sv').textContent=this.value+'%'" /></div>
            </div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Mute noisy clips or dub with any MP3 track offline.</div>
          <button class="btn-primary" onclick="VideoTools.runAudioTool()">Export Video →</button>
        </div>
      `;
      document.getElementById('va-song-inp').onchange = (e) => {
        if (e.target.files[0]) {
          this.state.audioFile = e.target.files[0];
          this.state.audioLabel = e.target.files[0].name;
          document.getElementById('va-song-name').textContent = `Selected: ${e.target.files[0].name}`;
        }
      };
    },
    setAudioMode(m) {
      this.state.audioMode = m;
      document.querySelectorAll('[data-am]').forEach((b) => b.classList.toggle('active', b.dataset.am === m));
      document.getElementById('va-opts').classList.toggle('hidden', m === 'mute');
      document.getElementById('va-mix-sliders').classList.toggle('hidden', m !== 'mix');
    },
    async useSiteSong() {
      try {
        toast('Loading Aai Jong Lao song…', 'info', 1400);
        const r = await fetch('/media/aai-jong-lao.mp3');
        if (!r.ok) throw new Error('Song file unavailable');
        const b = await r.blob();
        this.state.audioFile = new File([b], 'aai-jong-lao.mp3', { type: 'audio/mpeg' });
        this.state.audioLabel = 'Aai Jong Lao.mp3';
        document.getElementById('va-song-name').textContent = 'Selected: Aai Jong Lao.mp3';
        toast('Song loaded!', 'success', 1500);
      } catch (e) {
        toast(e.message || 'Could not load song.', 'error');
      }
    },
    async runAudioTool() {
      const m = this.state.audioMode;
      if ((m === 'replace' || m === 'mix') && !this.state.audioFile) {
        return toast('Please select an MP3/WAV song first (or click Use Song).', 'error');
      }
      const origVol = (parseInt(document.getElementById('va-orig-vol')?.value || '70', 10)) / 100;
      const songVol = (parseInt(document.getElementById('va-song-vol')?.value || '80', 10)) / 100;
      try {
        const { blob, ext, clipLen } = await this.exportVideoPipeline({
          audioMode: m,
          customAudioFile: this.state.audioFile,
          origVol, songVol,
          title: m === 'mute' ? 'Muting Video…' : 'Applying Audio Track…',
        });
        this.showResult({
          title: m === 'mute' ? 'Video Muted!' : 'Video Audio Updated!',
          filename: `${safeName(this.state.file.name)}_${m}.${ext}`,
          blob, ext, info: `${m === 'mute' ? 'Silent track' : this.state.audioLabel} • ${clipLen.toFixed(1)}s`,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Audio export failed.', 'error');
      }
    },

    /* ---------- 4. VIDEO ROTATE, FLIP & FILTERS ---------- */
    renderRotateFilter() {
      const ws = document.getElementById('vid-ws');
      ws.innerHTML = `
        ${this.topbarHtml('Rotate & Filters')}
        <div class="workspace-body">
          <div class="img-stage-wrap" style="margin-bottom:14px;">
            <canvas id="ve-canvas" style="max-width:100%;max-height:320px;border-radius:10px;display:block;background:#0b1120;"></canvas>
          </div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-bottom:16px;">
            <button type="button" class="btn-ghost" onclick="VideoTools.togglePreviewPlay()">⏯ Play / Pause Preview</button>
            <button type="button" class="btn-ghost" onclick="VideoTools.rotate90()">↻ Rotate 90°</button>
            <button type="button" class="btn-ghost" onclick="VideoTools.flip('H')">↔ Flip H</button>
            <button type="button" class="btn-ghost" onclick="VideoTools.flip('V')">↕ Flip V</button>
            <button type="button" class="btn-ghost" onclick="VideoTools.applyFilterPreset('vivid')">✨ Vivid</button>
            <button type="button" class="btn-ghost" onclick="VideoTools.applyFilterPreset('bw')">◐ B&amp;W</button>
            <button type="button" class="btn-ghost" onclick="VideoTools.applyFilterPreset('reset')">Reset</button>
          </div>
          <div class="controls-grid">
            <div class="field"><label>Brightness: <span id="ve-bl">100%</span></label><input id="ve-b" type="range" min="50" max="160" value="100" oninput="VideoTools.updateFilter('bright',this.value,'ve-bl','%')" /></div>
            <div class="field"><label>Contrast: <span id="ve-cl">100%</span></label><input id="ve-c" type="range" min="50" max="160" value="100" oninput="VideoTools.updateFilter('contrast',this.value,'ve-cl','%')" /></div>
            <div class="field"><label>Saturation: <span id="ve-sl">100%</span></label><input id="ve-s" type="range" min="0" max="200" value="100" oninput="VideoTools.updateFilter('sat',this.value,'ve-sl','%')" /></div>
          </div>
          <video id="ve-hidden-vid" src="${this.previewUrl}" loop muted playsinline class="hidden"></video>
        </div>
        <div class="action-bar">
          <div class="action-note" id="ve-info">Rotation: 0°</div>
          <button class="btn-primary" onclick="VideoTools.runRotateFilter()">Export Edited Video →</button>
        </div>
      `;
      const v = document.getElementById('ve-hidden-vid');
      v.onloadeddata = () => { v.currentTime = 0.2; this.drawFilterFrame(); };
      v.onseeked = () => this.drawFilterFrame();
      const loop = () => {
        if (!document.getElementById('ve-canvas')) return;
        if (!v.paused) this.drawFilterFrame();
        this.state.raf = requestAnimationFrame(loop);
      };
      this.state.raf = requestAnimationFrame(loop);
    },
    togglePreviewPlay() {
      const v = document.getElementById('ve-hidden-vid');
      if (!v) return;
      if (v.paused) v.play().catch(() => {});
      else v.pause();
    },
    rotate90() {
      this.state.rot = (this.state.rot + 90) % 360;
      document.getElementById('ve-info').textContent = `Rotation: ${this.state.rot}°`;
      this.drawFilterFrame();
    },
    flip(axis) {
      if (axis === 'H') this.state.flipH = !this.state.flipH;
      else this.state.flipV = !this.state.flipV;
      this.drawFilterFrame();
    },
    applyFilterPreset(p) {
      if (p === 'vivid') { this.state.bright = 108; this.state.contrast = 118; this.state.sat = 142; this.state.gray = 0; }
      else if (p === 'bw') { this.state.bright = 104; this.state.contrast = 118; this.state.sat = 0; this.state.gray = 100; }
      else { this.state.rot = 0; this.state.flipH = false; this.state.flipV = false; this.state.bright = 100; this.state.contrast = 100; this.state.sat = 100; this.state.gray = 0; }
      document.getElementById('ve-b').value = this.state.bright; document.getElementById('ve-bl').textContent = `${this.state.bright}%`;
      document.getElementById('ve-c').value = this.state.contrast; document.getElementById('ve-cl').textContent = `${this.state.contrast}%`;
      document.getElementById('ve-s').value = this.state.sat; document.getElementById('ve-sl').textContent = `${this.state.sat}%`;
      document.getElementById('ve-info').textContent = `Rotation: ${this.state.rot}°`;
      this.drawFilterFrame();
    },
    updateFilter(k, val, lblId, suf) {
      this.state[k] = Number(val);
      document.getElementById(lblId).textContent = `${val}${suf}`;
      this.drawFilterFrame();
    },
    filterCss() {
      return `brightness(${this.state.bright}%) contrast(${this.state.contrast}%) saturate(${this.state.sat}%) grayscale(${this.state.gray}%)`;
    },
    drawFilterFrame() {
      const c = document.getElementById('ve-canvas');
      const v = document.getElementById('ve-hidden-vid');
      if (!c || !v || v.readyState < 2) return;
      const bw = this.state.vw || 640;
      const bh = this.state.vh || 360;
      const swap = this.state.rot === 90 || this.state.rot === 270;
      c.width = swap ? bh : bw;
      c.height = swap ? bw : bh;
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.filter = this.filterCss();
      ctx.translate(c.width / 2, c.height / 2);
      if (this.state.rot) ctx.rotate((this.state.rot * Math.PI) / 180);
      ctx.scale(this.state.flipH ? -1 : 1, this.state.flipV ? -1 : 1);
      ctx.drawImage(v, -bw / 2, -bh / 2, bw, bh);
      ctx.restore();
    },
    async runRotateFilter() {
      const v = document.getElementById('ve-hidden-vid');
      if (v) v.pause();
      try {
        const { blob, ext, width, height } = await this.exportVideoPipeline({
          rot: this.state.rot,
          flipH: this.state.flipH,
          flipV: this.state.flipV,
          filterCss: this.filterCss(),
          title: 'Rendering Edited Video…',
        });
        this.showResult({
          title: 'Edited Video Ready!',
          filename: `${safeName(this.state.file.name)}_edited.${ext}`,
          blob, ext, info: `${width}×${height} • ${this.state.rot}°`,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Video export failed.', 'error');
      }
    },

    /* ---------- 5. VIDEO TO GIF & HD SNAPSHOT ---------- */
    renderGifSnap() {
      const ws = document.getElementById('vid-ws');
      const d = this.state.duration;
      ws.innerHTML = `
        ${this.topbarHtml('GIF / Snapshot')}
        <div class="workspace-body">
          <div class="segmented" style="max-width:380px;margin:0 auto 16px;">
            <button class="seg-btn active" data-gt="gif" onclick="VideoTools.setGifTab('gif')">🎞 Animated GIF</button>
            <button class="seg-btn" data-gt="snap" onclick="VideoTools.setGifTab('snap')">📸 Photo Snapshot</button>
          </div>
          <div style="margin-bottom:16px;"><video id="vg-vid" class="video-preview-el" src="${this.previewUrl}" controls playsinline></video></div>
          <div id="vg-gif-opts" class="controls-grid">
            <div class="field"><label>Start (sec)</label><input id="vg-start" class="input" type="number" step="0.1" min="0" max="${Math.max(0, d - 0.5).toFixed(1)}" value="0" /></div>
            <div class="field"><label>Duration (max 10s)</label><input id="vg-len" class="input" type="number" step="0.5" min="0.5" max="10" value="${Math.min(3, d).toFixed(1)}" /></div>
            <div class="field"><label>FPS</label><select id="vg-fps" class="select"><option value="8">8 FPS (Light)</option><option value="10" selected>10 FPS (Smooth)</option><option value="12">12 FPS (Fast)</option></select></div>
            <div class="field"><label>GIF Width</label><select id="vg-w" class="select"><option value="320">320 px (WhatsApp)</option><option value="420" selected>420 px (Balanced)</option><option value="540">540 px (HD)</option></select></div>
          </div>
          <div id="vg-snap-opts" class="controls-grid hidden">
            <div class="field"><label>Photo Format</label><select id="vg-sfmt" class="select"><option value="image/png" selected>PNG (Lossless HD)</option><option value="image/jpeg">JPG (High Quality)</option></select></div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note" id="vg-note">Creates a looping offline GIF89a animation.</div>
          <button class="btn-primary" id="vg-go" onclick="VideoTools.runGifOrSnap()">Create Animated GIF →</button>
        </div>
      `;
    },
    setGifTab(tab) {
      this.state.gifTab = tab;
      document.querySelectorAll('[data-gt]').forEach((b) => b.classList.toggle('active', b.dataset.gt === tab));
      document.getElementById('vg-gif-opts').classList.toggle('hidden', tab !== 'gif');
      document.getElementById('vg-snap-opts').classList.toggle('hidden', tab !== 'snap');
      document.getElementById('vg-note').textContent = tab === 'gif'
        ? 'Creates a looping offline GIF89a animation.'
        : 'Seek the video above to your favorite frame and capture!';
      document.getElementById('vg-go').textContent = tab === 'gif' ? 'Create Animated GIF →' : 'Capture Frame Now →';
    },
    async runGifOrSnap() {
      if (this.state.gifTab === 'snap') {
        const v = document.getElementById('vg-vid');
        const fmt = document.getElementById('vg-sfmt').value;
        const ext = fmt === 'image/png' ? 'png' : 'jpg';
        const c = document.createElement('canvas');
        c.width = v.videoWidth || this.state.vw;
        c.height = v.videoHeight || this.state.vh;
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        const blob = await new Promise((r) => c.toBlob(r, fmt, 0.94));
        return this.showResult({
          title: 'Frame Captured!',
          filename: `${safeName(this.state.file.name)}_frame.${ext}`,
          blob, ext, info: `${c.width}×${c.height} px`,
        });
      }

      // Animated GIF export via deterministic seeking
      const dur = this.state.duration || 3.2;
      const start = clamp(parseFloat(document.getElementById('vg-start').value) || 0, 0, Math.max(0, dur - 0.3));
      const len = clamp(parseFloat(document.getElementById('vg-len').value) || 2.5, 0.5, Math.min(10, dur - start));
      const fps = parseInt(document.getElementById('vg-fps').value, 10) || 10;
      const outW = parseInt(document.getElementById('vg-w').value, 10) || 420;
      const outH = Math.max(120, Math.round((this.state.vh / this.state.vw) * outW));

      const totalFrames = Math.max(3, Math.min(100, Math.round(len * fps)));
      const delayCs = Math.max(4, Math.round(100 / fps));
      const jobId = window.AudioEngine.showProgress('Encoding GIF…', `Capturing ${totalFrames} frames locally`);

      const gifUrl = URL.createObjectURL(this.state.file);
      const vid = document.createElement('video');
      vid.src = gifUrl;
      vid.muted = true;
      vid.playsInline = true;

      try {
        await new Promise((resolve, reject) => {
          vid.onloadedmetadata = () => resolve();
          vid.onerror = () => reject(new Error('Could not decode video.'));
        });
        const c = document.createElement('canvas');
        c.width = outW; c.height = outH;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        const frames = [];

        for (let i = 0; i < totalFrames; i++) {
          window.AudioEngine.checkJob(jobId);
          const t = start + (i / fps);
          vid.currentTime = Math.min(dur - 0.02, t);
          await new Promise((r) => {
            const onS = () => { vid.removeEventListener('seeked', onS); r(); };
            vid.addEventListener('seeked', onS);
            setTimeout(r, 400);
          });
          ctx.drawImage(vid, 0, 0, outW, outH);
          frames.push(ctx.getImageData(0, 0, outW, outH).data);
          window.AudioEngine.setProgress(((i + 1) / totalFrames) * 85);
        }

        window.AudioEngine.checkJob(jobId);
        const blob = encodeGif(frames, outW, outH, delayCs);
        window.AudioEngine.setProgress(100);
        window.AudioEngine.hideProgress();
        this.showResult({
          title: 'Animated GIF Ready!',
          filename: `${safeName(this.state.file.name)}.gif`,
          blob, ext: 'gif', info: `${outW}×${outH} • ${totalFrames} frames @ ${fps} FPS`,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'GIF encoding failed.', 'error');
      } finally {
        URL.revokeObjectURL(gifUrl);
      }
    },
  };

  window.VideoTools = VideoTools;
})();

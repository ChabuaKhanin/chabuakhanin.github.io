(() => {
  'use strict';

  /* ---------- Editable Site Config (Update Your UPI / Domain / AdSense Here!) ---------- */
  window.SITE_CONFIG = {
    siteName: 'Chao Khanin Tipomia',
    domain: 'https://chao-khanin-tipomia.in',
    upiId: '9678997998-2@ybl',                 // Real UPI ID for "Buy Me a Chai"
    upiName: 'Khanin Tipomia',
    contactEmail: 'khanintipomia50@gmail.com',
    adsenseClient: '',                       // Optional: paste "ca-pub-XXXXXXXXXXXXXXXX" to enable ads
  };

  const fmtBytes = (b) => {
    if (!Number.isFinite(b) || b < 0) return '0 B';
    if (b < 1024) return `${b} B`;
    if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1048576).toFixed(2)} MB`;
  };
  const safeName = (n) => (n || 'file').replace(/\.[^/.]+$/, '').replace(/[^\w\- ]+/g, '_').trim().slice(0, 52) || 'file';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
    lock: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    video: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>',
    mic: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/></svg>',
    compare: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="3" x2="12" y2="21"/><path d="m8 12-2 2 2 2M16 12l2 2-2 2"/></svg>',
  };

  /* ---------- 4 New High-Demand Tools ---------- */
  const EXTRA_TOOL_LIST = [
    { id: 'protect-pdf', cat: 'pdf-pro', title: 'Protect / Unlock PDF', accent: '#0f766e', soft: 'rgba(15,118,110,0.13)', badge: 'AES-256', desc: 'Lock PDFs with real AES-256 password encryption or unlock password-protected PDFs locally.', icon: I.lock },
    { id: 'video-to-mp3', cat: 'audio-extra', title: 'Video to MP3', accent: '#db2777', soft: 'rgba(219,39,119,0.13)', badge: 'Extract Audio', desc: 'Extract audio tracks from MP4, WebM, MOV, or MKV videos into crisp MP3 or WAV offline.', icon: I.video },
    { id: 'voice-recorder', cat: 'audio-extra', title: 'Voice Recorder', accent: '#dc2626', soft: 'var(--brand-soft)', badge: 'Live Mic', desc: 'Record voice notes with live waveform meter, download MP3/WAV, or send straight to Audio Cutter.', icon: I.mic },
    { id: 'compare-img', cat: 'img-create', title: 'Before / After Slider', accent: '#4f46e5', soft: 'rgba(79,70,229,0.13)', badge: 'Compare', desc: 'Visually compare two photos or see Original vs Enhanced side-by-side with a smooth split slider.', icon: I.compare },
  ];
  const EXTRA_TOOL_MAP = Object.fromEntries(EXTRA_TOOL_LIST.map((t) => [t.id, t]));

  /* ---------- Extra Tools Engine ---------- */
  const ExtraTools = {
    list: EXTRA_TOOL_LIST,
    map: EXTRA_TOOL_MAP,
    activeId: null,
    state: {},
    resultUrl: null,
    mediaRecorder: null,
    recChunks: [],
    recStream: null,
    recTimer: 0,
    recSeconds: 0,
    recRaf: 0,

    stopRecordingResources() {
      clearInterval(this.recTimer);
      cancelAnimationFrame(this.recRaf);
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        try { this.mediaRecorder.stop(); } catch (_) {}
      }
      if (this.recStream) {
        this.recStream.getTracks().forEach((t) => t.stop());
        this.recStream = null;
      }
    },

    open(toolId) {
      const tool = this.map[toolId];
      if (!tool) return;
      this.stopRecordingResources();
      if (this.resultUrl) { window.AudioEngine.revokeUrl(this.resultUrl); this.resultUrl = null; }
      this.activeId = toolId;
      this.state = { mode: 'protect', file: null, rawBytes: null, recBlob: null, leftUrl: '', rightUrl: '' };

      const sec = document.getElementById('view-extra-tool');
      sec.style.setProperty('--tool-accent', tool.accent);
      sec.style.setProperty('--tool-soft', tool.soft);

      document.getElementById('extra-tool-host').innerHTML = `
        <div class="tool-header">
          <div class="tool-header-icon">${tool.icon}</div>
          <h1>${esc(tool.title)}</h1>
          <p>${esc(tool.desc)}</p>
        </div>
        <div id="ext-body"></div>
        <div id="ext-result" class="result-card hidden"></div>
      `;

      window.App.go('extra-tool');
      if (window.SeoRouter && window.SeoRouter.pushByTool) window.SeoRouter.pushByTool('extra', toolId);
      if (toolId === 'protect-pdf') this.renderProtectPdf();
      else if (toolId === 'video-to-mp3') this.renderVideoToMp3();
      else if (toolId === 'voice-recorder') this.renderVoiceRecorder();
      else if (toolId === 'compare-img') this.renderCompareImg();
    },

    showResult({ title, filename, blob, ext, info, chainHtml = '' }) {
      this.stopRecordingResources();
      if (this.resultUrl) window.AudioEngine.revokeUrl(this.resultUrl);
      this.resultUrl = window.AudioEngine.trackUrl(URL.createObjectURL(blob));
      window.Chain.lastBlob = blob;
      window.Chain.lastName = filename;
      document.getElementById('ext-body').classList.add('hidden');
      const res = document.getElementById('ext-result');
      res.innerHTML = `
        <div class="result-check"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>
        <h2>${esc(title)}</h2>
        <p style="font-size:14px;color:var(--text-muted);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${esc(filename)}</p>
        <div class="result-stats"><span>${esc(info || 'Ready')}</span><span>•</span><span>${fmtBytes(blob.size)}</span></div>
        ${blob.type.startsWith('audio/') ? `<div style="max-width:460px;margin:0 auto 14px;"><audio class="preview-audio" src="${this.resultUrl}" controls></audio></div>` : ''}
        <div class="result-actions">
          <a class="btn-download" href="${this.resultUrl}" download="${esc(filename)}">Download ${esc((ext || 'file').toUpperCase())}</a>
          <button class="btn-ghost" onclick="ExtraTools.open('${this.activeId}')">Process Another</button>
        </div>
        ${chainHtml}
      `;
      res.classList.remove('hidden');
    },

    /* ---------- 1. PROTECT / UNLOCK PDF (Real AES-256!) ---------- */
    renderProtectPdf() {
      document.getElementById('ext-body').innerHTML = `
        <div style="max-width:800px;margin:0 auto;">
          <div class="segmented" style="max-width:360px;margin:0 auto 18px;">
            <button class="seg-btn active" data-pm="protect" onclick="ExtraTools.setPdfMode('protect')">🔒 Protect PDF</button>
            <button class="seg-btn" data-pm="unlock" onclick="ExtraTools.setPdfMode('unlock')">🔓 Unlock PDF</button>
          </div>
          <div id="pp-drop" class="dropzone-card">
            <input id="pp-inp" type="file" accept="application/pdf,.pdf" class="hidden" />
            <div class="drop-icon-circle">${I.lock}</div>
            <div><button type="button" class="dropzone-btn" onclick="event.stopPropagation();document.getElementById('pp-inp').click()">Select PDF File</button></div>
            <div class="dropzone-hint">Encrypted &amp; decrypted 100% locally using real AES-256</div>
            <div class="sample-row" onclick="event.stopPropagation()"><button type="button" class="btn-ghost" id="pp-demo">Try with sample PDF</button></div>
          </div>
          <div id="pp-ws" class="workspace hidden"></div>
        </div>
      `;
      const inp = document.getElementById('pp-inp');
      document.getElementById('pp-drop').onclick = () => inp.click();
      inp.onchange = () => inp.files[0] && this.loadProtectFile(inp.files[0]);
      document.getElementById('pp-demo').onclick = async () => {
        const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
        const d = await PDFDocument.create();
        const f = await d.embedFont(StandardFonts.HelveticaBold);
        const p = d.addPage([595.28, 841.89]);
        p.drawText('Confidential Document — Chao Khanin Tipomia', { x: 56, y: 740, size: 18, font: f, color: rgb(0.06, 0.46, 0.43) });
        p.drawText('Test locking this PDF with AES-256 password protection.', { x: 56, y: 700, size: 13, font: f, color: rgb(0.2, 0.24, 0.3) });
        const bytes = await d.save();
        this.loadProtectFile(new File([bytes], 'secret_sample.pdf', { type: 'application/pdf' }));
      };
    },
    setPdfMode(m) {
      this.state.mode = m;
      document.querySelectorAll('[data-pm]').forEach((b) => b.classList.toggle('active', b.dataset.pm === m));
      if (this.state.file) this.renderProtectWs();
    },
    async loadProtectFile(file) {
      this.state.file = file;
      this.state.rawBytes = await file.arrayBuffer();
      document.getElementById('pp-drop').classList.add('hidden');
      document.getElementById('pp-ws').classList.remove('hidden');
      this.renderProtectWs();
    },
    renderProtectWs() {
      const m = this.state.mode;
      const ws = document.getElementById('pp-ws');
      ws.innerHTML = `
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.lock}</div><div><div class="file-meta-name">${esc(this.state.file.name)}</div><div class="file-meta-sub">${fmtBytes(this.state.file.size)} • ${m === 'protect' ? 'Lock Mode' : 'Unlock Mode'}</div></div></div>
          <button class="btn-ghost" onclick="ExtraTools.open('protect-pdf')">Change PDF</button>
        </div>
        <div class="workspace-body">
          ${m === 'protect' ? `
            <div class="controls-grid">
              <div class="field"><label>Password (Required)</label><input id="pp-pw" class="input" type="password" placeholder="Enter strong password" /></div>
              <div class="field"><label>Confirm Password</label><input id="pp-pw2" class="input" type="password" placeholder="Repeat password" /></div>
              <div class="field"><label>Encryption</label><select id="pp-alg" class="select"><option value="AES-256" selected>AES-256 (Strongest)</option><option value="RC4">RC4 128-bit (Legacy)</option></select></div>
            </div>
            <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:13.5px;font-weight:600;">
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input id="pp-print" type="checkbox" checked /> Allow printing</label>
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input id="pp-copy" type="checkbox" checked /> Allow copying text</label>
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input id="pp-mod" type="checkbox" /> Allow editing</label>
            </div>
          ` : `
            <div class="info-note-banner">Enter the PDF's current password to decrypt and save a password-free copy (works only if you know the password).</div>
            <div class="field" style="max-width:360px;"><label>Current PDF Password</label><input id="pp-upw" class="input" type="password" placeholder="Enter password to unlock" /></div>
          `}
        </div>
        <div class="action-bar">
          <div class="action-note">100% browser-side cryptography — password is never sent anywhere.</div>
          <button class="btn-primary" onclick="ExtraTools.${m === 'protect' ? 'runProtectPdf()' : 'runUnlockPdf()'}">${m === 'protect' ? '🔒 Encrypt & Download →' : '🔓 Unlock PDF →'}</button>
        </div>
      `;
    },
    async runProtectPdf() {
      const pw = document.getElementById('pp-pw').value;
      const pw2 = document.getElementById('pp-pw2').value;
      if (!pw) return toast('Please enter a password.', 'error');
      if (pw !== pw2) return toast('Passwords do not match.', 'error');
      const alg = document.getElementById('pp-alg').value;
      const jobId = window.AudioEngine.showProgress('Encrypting PDF…', `Applying ${alg} protection locally`);
      try {
        if (!window.PDFEncrypt || !window.PDFEncrypt.encryptPDF) throw new Error('PDF encryption library unavailable.');
        const out = await window.PDFEncrypt.encryptPDF(new Uint8Array(this.state.rawBytes), pw, {
          algorithm: alg,
          ownerPassword: pw,
          allowPrinting: document.getElementById('pp-print').checked,
          allowCopying: document.getElementById('pp-copy').checked,
          allowModifying: document.getElementById('pp-mod').checked,
        });
        window.AudioEngine.hideProgress();
        this.showResult({
          title: 'PDF Locked & Protected!',
          filename: `${safeName(this.state.file.name)}_protected.pdf`,
          blob: new Blob([out], { type: 'application/pdf' }),
          ext: 'pdf',
          info: `${alg} encrypted`,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        toast(err.message || 'Encryption failed.', 'error');
      }
    },
    async runUnlockPdf() {
      const pw = document.getElementById('pp-upw').value;
      const jobId = window.AudioEngine.showProgress('Unlocking PDF…', 'Decrypting pages locally');
      try {
        const doc = await window.pdfjsLib.getDocument({ data: this.state.rawBytes.slice(0), password: pw }).promise;
        const { PDFDocument } = window.PDFLib;
        const out = await PDFDocument.create();
        for (let i = 1; i <= doc.numPages; i++) {
          const p = await doc.getPage(i);
          const vp = p.getViewport({ scale: 1.8 });
          const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
          const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
          await p.render({ canvasContext: ctx, viewport: vp }).promise;
          const img = await out.embedJpg(c.toDataURL('image/jpeg', 0.92));
          const vp1 = p.getViewport({ scale: 1 });
          out.addPage([vp1.width, vp1.height]).drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
          window.AudioEngine.setProgress((i / doc.numPages) * 95);
        }
        const bytes = await out.save();
        window.AudioEngine.hideProgress();
        this.showResult({
          title: 'PDF Unlocked!',
          filename: `${safeName(this.state.file.name)}_unlocked.pdf`,
          blob: new Blob([bytes], { type: 'application/pdf' }),
          ext: 'pdf',
          info: `${doc.numPages} unlocked pages`,
          chainHtml: window.Chain.bar([
            { lbl: 'Compress PDF', run: "Chain.toPdf('compress-pdf')" },
            { lbl: 'Sign PDF', run: "Chain.toPro('sign-pdf')" },
          ]),
        });
      } catch (_) {
        window.AudioEngine.hideProgress();
        toast('Wrong password or unable to decrypt this PDF.', 'error');
      }
    },

    /* ---------- 2. VIDEO TO MP3 ---------- */
    renderVideoToMp3() {
      document.getElementById('ext-body').innerHTML = `
        <div id="v2m-drop" class="dropzone-card">
          <input id="v2m-inp" type="file" accept="video/*,audio/*" class="hidden" />
          <div class="drop-icon-circle">${I.video}</div>
          <div><button type="button" class="dropzone-btn" onclick="event.stopPropagation();document.getElementById('v2m-inp').click()">Select Video File</button></div>
          <div class="dropzone-hint">MP4 • WebM • MOV • M4V → MP3 or Lossless WAV</div>
          <div class="sample-row" onclick="event.stopPropagation()"><button type="button" class="btn-ghost" id="v2m-demo">Try with sample audio-video clip</button></div>
        </div>
        <div id="v2m-ws" class="workspace hidden"></div>
      `;
      const inp = document.getElementById('v2m-inp');
      document.getElementById('v2m-drop').onclick = () => inp.click();
      inp.onchange = () => inp.files[0] && this.loadVideoFile(inp.files[0]);
      document.getElementById('v2m-demo').onclick = async () => {
        const f = await window.AudioEngine.createSampleFile('melody', 'sample_video_clip.mp4');
        this.loadVideoFile(f);
      };
    },
    async loadVideoFile(file) {
      this.state.file = file;
      document.getElementById('v2m-drop').classList.add('hidden');
      const ws = document.getElementById('v2m-ws'); ws.classList.remove('hidden');
      ws.innerHTML = `
        <div class="workspace-topbar">
          <div class="file-summary"><div class="file-badge">${I.video}</div><div><div class="file-meta-name">${esc(file.name)}</div><div class="file-meta-sub">${fmtBytes(file.size)}</div></div></div>
          <button class="btn-ghost" onclick="ExtraTools.open('video-to-mp3')">Change video</button>
        </div>
        <div class="workspace-body">
          <div class="controls-grid">
            <div class="field"><label>Output Quality</label><select id="v2m-fmt" class="select">
              <option value="mp3-192" selected>MP3 (192 kbps High)</option>
              <option value="mp3-128">MP3 (128 kbps Standard)</option>
              <option value="wav">WAV (Lossless 16-bit)</option>
            </select></div>
          </div>
          <div class="info-note-banner">Audio track is decoded &amp; encoded straight inside your browser — zero server upload!</div>
        </div>
        <div class="action-bar">
          <div class="action-note">Large videos (300MB+) may take a moment depending on device RAM.</div>
          <button class="btn-primary" onclick="ExtraTools.runVideoToMp3()">Extract Audio →</button>
        </div>
      `;
    },
    async runVideoToMp3() {
      const f = this.state.file;
      const fmt = document.getElementById('v2m-fmt').value;
      const jobId = window.AudioEngine.showProgress('Extracting Audio…', 'Decoding video track & encoding MP3');
      try {
        const buf = await window.AudioEngine.decodeFile(f);
        const { blob, ext, label } = await window.AudioEngine.encodeByChoice(buf, fmt, jobId);
        window.AudioEngine.hideProgress();
        this.showResult({
          title: 'Audio Extracted!',
          filename: `${safeName(f.name)}.${ext}`,
          blob, ext, info: `${label} • ${buf.duration.toFixed(1)}s`,
          chainHtml: window.Chain.bar([
            { lbl: '✂ Cut in Audio Cutter', run: "Chain.toAudio('cutter')" },
            { lbl: '↘ Compress Audio', run: "Chain.toAudio('compressor')" },
          ]),
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        if (!err.isCancel) toast('Could not decode audio track from this video format.', 'error');
      }
    },

    /* ---------- 3. VOICE RECORDER + TRIM ---------- */
    renderVoiceRecorder() {
      document.getElementById('ext-body').innerHTML = `
        <div class="workspace" style="max-width:740px;">
          <div class="workspace-body" style="text-align:center;">
            <div class="rec-stage">
              <div id="rec-timer" class="rec-timer">00:00</div>
              <canvas id="rec-canvas" width="640" height="120" class="rec-canvas"></canvas>
              <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px;">
                <button id="rec-start-btn" class="btn-primary" onclick="ExtraTools.startMic()">● Start Recording</button>
                <button id="rec-stop-btn" class="btn-ghost hidden" onclick="ExtraTools.stopMic()">■ Stop Recording</button>
                <button class="btn-ghost" onclick="ExtraTools.loadDemoVoice()">Use Demo Voice</button>
              </div>
              <p id="rec-hint" style="font-size:13px;color:var(--text-muted);margin-top:12px;">Click Start Recording and allow microphone access. Everything stays 100% on your device.</p>
            </div>
          </div>
        </div>
      `;
      const c = document.getElementById('rec-canvas');
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0d1322'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#334155'; ctx.fillRect(0, c.height / 2 - 1, c.width, 2);
    },
    async startMic() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return toast('Microphone API unavailable — try "Use Demo Voice"!', 'error');
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.recStream = stream;
        this.recChunks = [];
        this.recSeconds = 0;
        const mr = new MediaRecorder(stream);
        this.mediaRecorder = mr;
        mr.ondataavailable = (e) => { if (e.data && e.data.size > 0) this.recChunks.push(e.data); };
        mr.onstop = async () => {
          const rawBlob = new Blob(this.recChunks, { type: mr.mimeType || 'audio/webm' });
          const rawFile = new File([rawBlob], 'voice_recording.webm', { type: rawBlob.type });
          await this.finalizeVoice(rawFile);
        };
        mr.start();

        document.getElementById('rec-start-btn').classList.add('hidden');
        document.getElementById('rec-stop-btn').classList.remove('hidden');
        document.getElementById('rec-hint').textContent = 'Recording live… click Stop when done.';

        this.recTimer = setInterval(() => {
          this.recSeconds += 1;
          const m = String(Math.floor(this.recSeconds / 60)).padStart(2, '0');
          const s = String(this.recSeconds % 60).padStart(2, '0');
          const el = document.getElementById('rec-timer');
          if (el) el.textContent = `${m}:${s}`;
        }, 1000);

        // Live visualizer
        const ac = window.AudioEngine.getCtx();
        const analyser = ac.createAnalyser(); analyser.fftSize = 128;
        ac.createMediaStreamSource(stream).connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const c = document.getElementById('rec-canvas');
        const ctx = c.getContext('2d');
        const draw = () => {
          if (!this.recStream) return;
          analyser.getByteFrequencyData(data);
          ctx.fillStyle = '#0d1322'; ctx.fillRect(0, 0, c.width, c.height);
          const barW = c.width / data.length;
          for (let i = 0; i < data.length; i++) {
            const h = (data[i] / 255) * c.height * 0.85;
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(i * barW + 1, (c.height - h) / 2, Math.max(2, barW - 2), Math.max(3, h));
          }
          this.recRaf = requestAnimationFrame(draw);
        };
        draw();
      } catch (_) {
        toast('Microphone permission denied — try "Use Demo Voice"!', 'error');
      }
    },
    stopMic() {
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
      }
      if (this.recStream) {
        this.recStream.getTracks().forEach((t) => t.stop());
        this.recStream = null;
      }
      clearInterval(this.recTimer);
      cancelAnimationFrame(this.recRaf);
    },
    async loadDemoVoice() {
      const f = await window.AudioEngine.createSampleFile('melody', 'demo_voice_note.wav');
      await this.finalizeVoice(f);
    },
    async finalizeVoice(file) {
      const jobId = window.AudioEngine.showProgress('Encoding Recording…', 'Saving crisp MP3 offline');
      try {
        const buf = await window.AudioEngine.decodeFile(file);
        const mp3 = await window.AudioEngine.encodeMP3(buf, { kbps: 128 }, jobId);
        window.AudioEngine.hideProgress();
        this.showResult({
          title: 'Recording Saved!',
          filename: 'chao_voice_recording.mp3',
          blob: mp3, ext: 'mp3', info: `MP3 128 kbps • ${buf.duration.toFixed(1)}s`,
          chainHtml: window.Chain.bar([
            { lbl: '✂ Trim in Audio Cutter', run: "Chain.toAudio('cutter')" },
            { lbl: '↘ Compress Audio', run: "Chain.toAudio('compressor')" },
          ]),
        });
      } catch (_) {
        window.AudioEngine.hideProgress();
        this.showResult({
          title: 'Recording Saved!',
          filename: file.name,
          blob: file, ext: 'webm', info: 'Raw Recording',
        });
      }
    },

    /* ---------- 4. BEFORE / AFTER IMAGE SLIDER ---------- */
    renderCompareImg() {
      document.getElementById('ext-body').innerHTML = `
        <div class="workspace">
          <div class="workspace-body">
            <div class="controls-grid" style="margin-bottom:16px;">
              <div class="field"><label>Before Image (Left)</label><input id="cmp-left" type="file" accept="image/*" class="input" style="padding-top:9px;" /></div>
              <div class="field"><label>After Image (Right)</label><input id="cmp-right" type="file" accept="image/*" class="input" style="padding-top:9px;" /></div>
            </div>
            <div style="margin-bottom:16px;display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn-ghost" onclick="ExtraTools.loadDemoCompare()">Try Demo (Original vs Vivid)</button>
            </div>
            <div id="cmp-stage" class="cmp-slider-wrap hidden">
              <img id="cmp-img-after" class="cmp-img" alt="After" />
              <div id="cmp-before-clip" class="cmp-before-clip"><img id="cmp-img-before" class="cmp-img" alt="Before" /></div>
              <div id="cmp-handle" class="cmp-handle"><span>⇄</span></div>
              <span class="cmp-label left">BEFORE</span>
              <span class="cmp-label right">AFTER</span>
            </div>
          </div>
        </div>
      `;
      const loadSide = (inputId, side) => {
        document.getElementById(inputId).onchange = async (e) => {
          if (!e.target.files[0]) return;
          const url = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(e.target.files[0]); });
          this.state[side] = url;
          if (this.state.leftUrl && this.state.rightUrl) this.mountCompareStage();
        };
      };
      loadSide('cmp-left', 'leftUrl');
      loadSide('cmp-right', 'rightUrl');
    },
    async loadDemoCompare() {
      const c = document.createElement('canvas'); c.width = 900; c.height = 560;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 900, 560);
      g.addColorStop(0, '#64748b'); g.addColorStop(1, '#334155');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 900, 560);
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(280, 210, 88, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.moveTo(0, 460); ctx.lineTo(260, 290); ctx.lineTo(520, 430); ctx.lineTo(740, 260); ctx.lineTo(900, 420); ctx.lineTo(900, 560); ctx.lineTo(0, 560); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 34px sans-serif'; ctx.fillText('Chao Khanin Tipomia', 48, 70);
      this.state.leftUrl = c.toDataURL('image/png');

      // Vivid after version
      const c2 = document.createElement('canvas'); c2.width = 900; c2.height = 560;
      const x2 = c2.getContext('2d');
      const g2 = x2.createLinearGradient(0, 0, 900, 560);
      g2.addColorStop(0, '#1e3a8a'); g2.addColorStop(0.55, '#7c3aed'); g2.addColorStop(1, '#f97316');
      x2.fillStyle = g2; x2.fillRect(0, 0, 900, 560);
      x2.fillStyle = '#fde047'; x2.beginPath(); x2.arc(280, 210, 88, 0, Math.PI * 2); x2.fill();
      x2.fillStyle = '#1e1b4b'; x2.beginPath(); x2.moveTo(0, 460); x2.lineTo(260, 290); x2.lineTo(520, 430); x2.lineTo(740, 260); x2.lineTo(900, 420); x2.lineTo(900, 560); x2.lineTo(0, 560); x2.fill();
      x2.fillStyle = '#fff'; x2.font = 'bold 34px sans-serif'; x2.fillText('Chao Khanin Tipomia', 48, 70);
      this.state.rightUrl = c2.toDataURL('image/png');
      this.mountCompareStage();
    },
    mountCompareStage() {
      const stage = document.getElementById('cmp-stage');
      stage.classList.remove('hidden');
      document.getElementById('cmp-img-before').src = this.state.leftUrl;
      document.getElementById('cmp-img-after').src = this.state.rightUrl;
      const clip = document.getElementById('cmp-before-clip');
      const handle = document.getElementById('cmp-handle');
      let dragging = false;
      const setPos = (clientX) => {
        const r = stage.getBoundingClientRect();
        const pct = Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100));
        clip.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
        handle.style.left = `${pct}%`;
      };
      stage.onpointerdown = (e) => { dragging = true; setPos(e.clientX); };
      window.addEventListener('pointermove', (e) => { if (dragging) setPos(e.clientX); });
      window.addEventListener('pointerup', () => { dragging = false; });
      clip.style.clipPath = 'inset(0 50% 0 0)';
      handle.style.left = '50%';
    },
  };

  /* ---------- Smart Tool Chaining ("Next Step") ---------- */
  const Chain = {
    lastBlob: null,
    lastName: 'output',
    bar(items) {
      return `
        <div class="chain-bar">
          <span class="chain-label">Next step:</span>
          ${items.map((it) => `<button type="button" class="chain-btn" onclick="${it.run}">${esc(it.lbl)}</button>`).join('')}
        </div>
      `;
    },
    fileFromLast() {
      if (!this.lastBlob) return null;
      return new File([this.lastBlob], this.lastName || 'output', { type: this.lastBlob.type || 'application/octet-stream' });
    },
    async toAudio(target) {
      const f = this.fileFromLast(); if (!f) return;
      window.App.go(target);
      if (target === 'cutter') await window.Cutter.load(f);
      else if (target === 'compressor') await window.Compressor.load(f);
      else if (target === 'merger') await window.Merger.addFiles([f]);
      else if (target === 'converter') await window.Converter.load(f);
    },
    async toPdf(target) {
      const f = this.fileFromLast(); if (!f) return;
      window.PdfTools.open(target);
      await window.PdfTools.handleFiles([f]);
    },
    async toImg(target) {
      const f = this.fileFromLast(); if (!f) return;
      window.ImgTools.open(target);
      await window.ImgTools.handleFiles([f]);
    },
    async toPro(target) {
      const f = this.fileFromLast(); if (!f) return;
      window.ProTools.open(target);
      if (target === 'exam-photo') await window.ProTools.loadExamFile(f);
      else if (target === 'sign-pdf') await window.ProTools.loadPdfForPro(f, 'sign');
      else if (target === 'watermark-pdf') await window.ProTools.loadPdfForPro(f, 'watermark');
      else if (target === 'page-numbers-pdf') await window.ProTools.loadPdfForPro(f, 'pagenum');
    },
    async toExtra(target) {
      const f = this.fileFromLast(); if (!f) return;
      window.ExtraTools.open(target);
      if (target === 'protect-pdf') await window.ExtraTools.loadProtectFile(f);
      else if (target === 'video-to-mp3') await window.ExtraTools.loadVideoFile(f);
    },
    async toVideo(target) {
      const f = this.fileFromLast(); if (!f) return;
      window.VideoTools.open(target);
      await window.VideoTools.loadFile(f);
    },
  };

  /* ---------- PWA "Install as App" Manager ---------- */
  const PwaInstall = {
    promptEvent: null,
    init() {
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.promptEvent = e;
        document.querySelectorAll('.install-app-btn').forEach((b) => b.classList.remove('hidden'));
      });
      window.addEventListener('appinstalled', () => {
        this.promptEvent = null;
        document.querySelectorAll('.install-app-btn').forEach((b) => b.classList.add('hidden'));
        toast('App installed! Launch anytime offline.', 'success');
      });
    },
    async trigger() {
      if (this.promptEvent) {
        this.promptEvent.prompt();
        await this.promptEvent.userChoice.catch(() => {});
        this.promptEvent = null;
        return;
      }
      window.SiteModals.open('install');
    },
  };

  /* ---------- Legal / Contact / Chai UPI Modals ---------- */
  const SiteModals = {
    open(kind) {
      const cfg = window.SITE_CONFIG;
      const host = document.getElementById('siteModalBody');
      const title = document.getElementById('siteModalTitle');
      if (!host || !title) return;

      if (kind === 'privacy') {
        title.textContent = 'Privacy Policy';
        host.innerHTML = `
          <div class="legal-copy">
            <p><strong>Zero Uploads Guarantee:</strong> All 51 tools on ${esc(cfg.siteName)} process Audio, Video, PDF, Image, Exam Photos, Signatures, and QR codes <strong>100% locally inside your browser</strong>. 0 bytes of your files are uploaded to any server.</p>
            <p><strong>Local Storage:</strong> We only save your theme preference (Light/Dark), language (English/Hindi), and Pinned Favorites (<code>★</code>) inside your own browser's <code>localStorage</code>.</p>
            <p><strong>Advertising &amp; Cookies (Optional):</strong> If Google AdSense is enabled in the future, Google may use cookies to serve relevant ads. You can manage ad preferences anytime in Google Ad Settings.</p>
            <p><strong>Contact:</strong> ${esc(cfg.contactEmail)}</p>
          </div>`;
      } else if (kind === 'terms') {
        title.textContent = 'Terms of Service';
        host.innerHTML = `
          <div class="legal-copy">
            <p>By using ${esc(cfg.siteName)}, you agree to use these free offline tools lawfully and only with files you own or have permission to edit.</p>
            <p>All tools are provided "as is" without warranties. Always keep backups of important original documents and audio/video files.</p>
            <p>You retain 100% ownership and copyright of every file you process or export using our studio.</p>
          </div>`;
      } else if (kind === 'contact') {
        title.textContent = 'Contact & Feedback';
        host.innerHTML = `
          <div class="field" style="margin-bottom:10px;"><label>Your Name</label><input id="ct-name" class="input" placeholder="e.g. Rahul" /></div>
          <div class="field" style="margin-bottom:10px;"><label>Message / Bug / Tool Idea</label><textarea id="ct-msg" class="code-textarea" style="min-height:110px;" placeholder="Tell us what tool to add next…"></textarea></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn-primary" onclick="SiteModals.sendContact()">Open Email Draft →</button>
            <button class="btn-ghost" onclick="SiteModals.copyEmail()">Copy Email</button>
          </div>
          <p style="font-size:12px;color:var(--text-muted);margin-top:10px;">Direct email: ${esc(cfg.contactEmail)}</p>`;
      } else if (kind === 'chai') {
        title.textContent = 'Buy Me a Chai ☕';
        host.innerHTML = `
          <div style="text-align:center;">
            <p style="font-size:14px;color:var(--text-muted);margin-bottom:14px;">Loving these 51 free offline tools? Support ${esc(cfg.siteName)} with a quick UPI chai!</p>
            <div class="img-stage-wrap" style="max-width:260px;margin:0 auto 12px;background:#fff;"><canvas id="chai-qr-canvas" width="220" height="220"></canvas></div>
            <div class="result-stats" style="margin:6px auto 14px;"><span>UPI: ${esc(cfg.upiId)}</span></div>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button class="btn-primary" onclick="navigator.clipboard?.writeText('${esc(cfg.upiId)}');window.App._toast?.('UPI ID copied!','success');">Copy UPI ID</button>
              <a class="btn-ghost" href="upi://pay?pa=${encodeURIComponent(cfg.upiId)}&pn=${encodeURIComponent(cfg.upiName)}&cu=INR">Open UPI App →</a>
            </div>
          </div>`;
        setTimeout(() => {
          const c = document.getElementById('chai-qr-canvas');
          if (!c || !window.qrcode) return;
          const qr = window.qrcode(0, 'M');
          qr.addData(`upi://pay?pa=${cfg.upiId}&pn=${encodeURIComponent(cfg.upiName)}&cu=INR`);
          qr.make();
          const n = qr.getModuleCount(); const ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 220, 220); ctx.fillStyle = '#0f172a';
          const cell = 192 / n;
          for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (qr.isDark(r, col)) ctx.fillRect(14 + col * cell, 14 + r * cell, Math.ceil(cell), Math.ceil(cell));
        }, 20);
      } else if (kind === 'install') {
        title.textContent = 'Install App on Your Device';
        host.innerHTML = `
          <div class="legal-copy">
            <p><strong>Android (Chrome):</strong> Tap the menu (<code>⋮</code>) → <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.</p>
            <p><strong>iPhone / iPad (Safari):</strong> Tap <strong>Share</strong> → <strong>"Add to Home Screen"</strong>.</p>
            <p><strong>Windows / Mac (Chrome / Edge):</strong> Click the <strong>Install icon</strong> on the right side of the address bar.</p>
          </div>`;
      }
      document.getElementById('siteModalBackdrop').classList.add('open');
    },
    close() { document.getElementById('siteModalBackdrop').classList.remove('open'); },
    sendContact() {
      const n = document.getElementById('ct-name')?.value || 'User';
      const m = document.getElementById('ct-msg')?.value || '';
      location.href = `mailto:${window.SITE_CONFIG.contactEmail}?subject=${encodeURIComponent('Feedback from ' + n)}&body=${encodeURIComponent(m)}`;
    },
    copyEmail() {
      navigator.clipboard?.writeText(window.SITE_CONFIG.contactEmail);
      toast('Email copied!', 'success');
    },
  };

  /* ---------- Clean SEO URL Router ---------- */
  const SEO_ROUTES = {
    '/': { type: 'home', title: 'Chao Khanin Tipomia — 46 Free Offline Audio, PDF & Image Tools' },
    '/audio-cutter': { type: 'audio', id: 'cutter', title: 'Audio Cutter Online Offline Free — Chao Khanin Tipomia' },
    '/audio-merger': { type: 'audio', id: 'merger', title: 'Audio Merger — Join MP3/WAV Free Offline' },
    '/audio-compressor': { type: 'audio', id: 'compressor', title: 'Audio Compressor — Reduce MP3 Size Free Offline' },
    '/audio-converter': { type: 'audio', id: 'converter', title: 'Audio Converter — MP3 to WAV & WAV to MP3 Free' },
    '/merge-pdf': { type: 'pdf', id: 'merge-pdf', title: 'Merge PDF Free Offline — Combine PDF Files' },
    '/split-pdf': { type: 'pdf', id: 'split-pdf', title: 'Split PDF Free Offline — Extract Ranges or ZIP' },
    '/remove-pages': { type: 'pdf', id: 'remove-pages', title: 'Remove PDF Pages Visually — Free Offline' },
    '/extract-pages': { type: 'pdf', id: 'extract-pages', title: 'Extract PDF Pages — Free Offline' },
    '/organize-pdf': { type: 'pdf', id: 'organize-pdf', title: 'Organize PDF — Reorder & Rotate Pages' },
    '/scan-to-pdf': { type: 'pdf', id: 'scan-to-pdf', title: 'Scan to PDF — Camera & B&W Filter' },
    '/compress-pdf': { type: 'pdf', id: 'compress-pdf', title: 'Compress PDF Free Offline — Smart Size Saver' },
    '/repair-pdf': { type: 'pdf', id: 'repair-pdf', title: 'Repair PDF Free Offline — Rebuild XRef' },
    '/ocr-pdf': { type: 'pdf', id: 'ocr-pdf', title: 'OCR PDF — Extract & Export Text' },
    '/jpg-to-pdf': { type: 'pdf', id: 'jpg-to-pdf', title: 'JPG to PDF Free Offline — A4, Fit & Margins' },
    '/word-to-pdf': { type: 'pdf', id: 'word-to-pdf', title: 'Word to PDF (.DOCX) Free Offline' },
    '/powerpoint-to-pdf': { type: 'pdf', id: 'powerpoint-to-pdf', title: 'PowerPoint to PDF (.PPTX) Free Offline' },
    '/excel-to-pdf': { type: 'pdf', id: 'excel-to-pdf', title: 'Excel to PDF (.XLSX) Free Offline' },
    '/html-to-pdf': { type: 'pdf', id: 'html-to-pdf', title: 'HTML to PDF Free Offline — Live Editor' },
    '/pdf-to-jpg': { type: 'pdf', id: 'pdf-to-jpg', title: 'PDF to JPG Free Offline — HD ZIP Export' },
    '/pdf-to-word': { type: 'pdf', id: 'pdf-to-word', title: 'PDF to Word (.DOCX) Free Offline' },
    '/pdf-to-powerpoint': { type: 'pdf', id: 'pdf-to-powerpoint', title: 'PDF to PowerPoint (.PPTX) Free Offline' },
    '/pdf-to-excel': { type: 'pdf', id: 'pdf-to-excel', title: 'PDF to Excel (.XLSX) Free Offline' },
    '/ssc-photo-resizer': { type: 'pro', id: 'exam-photo', title: 'SSC / UPSC Exam Photo & Signature Maker (Exact KB Target)' },
    '/sign-pdf': { type: 'pro', id: 'sign-pdf', title: 'Sign PDF Free Offline — Draw, Type or Upload Signature' },
    '/watermark-pdf': { type: 'pro', id: 'watermark-pdf', title: 'Add Watermark to PDF Free Offline' },
    '/page-numbers-pdf': { type: 'pro', id: 'page-numbers-pdf', title: 'Add Page Numbers to PDF Free Offline' },
    '/protect-pdf': { type: 'extra', id: 'protect-pdf', title: 'Protect & Unlock PDF (AES-256 Password) Free Offline' },
    '/upi-qr-generator': { type: 'pro', id: 'qr-generator', title: 'UPI QR Code Generator — Free Offline (Wi-Fi, WhatsApp, Link)' },
    '/qr-scanner': { type: 'pro', id: 'qr-scanner', title: 'QR Code Scanner Free Offline — Camera & Image' },
    '/zip-tool': { type: 'pro', id: 'zip-tool', title: 'ZIP Creator & Extractor Free Offline' },
    '/video-cutter': { type: 'video', id: 'video-cutter', title: 'Video Cutter & Trimmer Free Offline — Chao Khanin Tipomia' },
    '/video-compressor': { type: 'video', id: 'video-compressor', title: 'Video Compressor Free Offline — Shrink MP4/WebM Size' },
    '/mute-video-audio': { type: 'video', id: 'video-audio', title: 'Mute Video or Replace Song Free Offline' },
    '/video-rotate-filters': { type: 'video', id: 'video-edit', title: 'Video Rotate, Flip & Color Filters Free Offline' },
    '/video-to-gif': { type: 'video', id: 'video-gif', title: 'Video to GIF & HD Snapshot Free Offline' },
    '/video-to-mp3': { type: 'extra', id: 'video-to-mp3', title: 'Video to MP3 Extractor Free Offline' },
    '/voice-recorder': { type: 'extra', id: 'voice-recorder', title: 'Voice Recorder Online Free Offline — Record & Trim MP3' },
    '/before-after-compare': { type: 'extra', id: 'compare-img', title: 'Before & After Image Comparison Slider Free Offline' },
    '/photo-editor': { type: 'img', id: 'photo-editor', title: 'Photo Editor Free Offline — Filters, Vignette & Brush' },
    '/compress-image': { type: 'img', id: 'compress-img', title: 'Compress Image Free Offline — Batch JPG/WebP ZIP' },
    '/remove-background': { type: 'img', id: 'remove-bg', title: 'Remove Background Free Offline — Transparent PNG' },
    '/meme-generator': { type: 'img', id: 'meme-gen', title: 'Meme Generator Free Offline' },
    '/resize-image': { type: 'img', id: 'resize-img', title: 'Resize Image Free Offline — Exact Pixels & Social Presets' },
    '/crop-image': { type: 'img', id: 'crop-img', title: 'Crop Image Free Offline — 1:1, 16:9, 9:16' },
    '/rotate-image': { type: 'img', id: 'rotate-img', title: 'Rotate & Flip Image Free Offline' },
    '/upscale-image': { type: 'img', id: 'upscale-img', title: 'Upscale Image Free Offline — 2×/4× Sharpen' },
    '/convert-to-jpg': { type: 'img', id: 'convert-to-jpg', title: 'Convert to JPG Free Offline — PNG/WebP to JPG' },
    '/convert-from-jpg': { type: 'img', id: 'convert-from-jpg', title: 'Convert from JPG Free Offline — JPG to PNG/WebP' },
    '/html-to-image': { type: 'img', id: 'html-to-img', title: 'HTML to Image Free Offline — Capture PNG/JPG' },
    '/watermark-image': { type: 'img', id: 'watermark-img', title: 'Watermark Image Free Offline — Text & Tiled' },
    '/blur-face': { type: 'img', id: 'blur-face', title: 'Blur Face Free Offline — Privacy Redaction' },
    '/privacy': { type: 'modal', id: 'privacy', title: 'Privacy Policy — Chao Khanin Tipomia' },
    '/terms': { type: 'modal', id: 'terms', title: 'Terms of Service — Chao Khanin Tipomia' },
    '/contact': { type: 'modal', id: 'contact', title: 'Contact — Chao Khanin Tipomia' },
  };

  const SeoRouter = {
    routes: SEO_ROUTES,
    applyInitial() {
      const path = location.pathname.replace(/\/+$/, '') || '/';
      const r = this.routes[path];
      if (!r || r.type === 'home') return;
      document.title = r.title;
      setTimeout(() => {
        if (r.type === 'audio') window.App.go(r.id);
        else if (r.type === 'video') window.VideoTools.open(r.id);
        else if (r.type === 'pdf') window.PdfTools.open(r.id);
        else if (r.type === 'img') window.ImgTools.open(r.id);
        else if (r.type === 'pro') window.ProTools.open(r.id);
        else if (r.type === 'extra') window.ExtraTools.open(r.id);
        else if (r.type === 'modal') window.SiteModals.open(r.id);
      }, 40);
    },
    pushByTool(type, id) {
      const entry = Object.entries(this.routes).find(([, r]) => r.type === type && r.id === id);
      if (entry) this.push(entry[0], entry[1].title);
    },
    push(slug, title) {
      if (!/^https?:/.test(location.protocol)) return;
      try {
        if (location.pathname !== slug) history.pushState({ slug }, '', slug);
        if (title) document.title = title;
      } catch (_) {}
    },
    init() {
      window.addEventListener('popstate', () => this.applyInitial());
      this.applyInitial();
    },
  };

  /* ---------- Header Background Song Player (100% Local MP3) ---------- */
  const SiteMusic = {
    audio: null,
    playing: false,
    userPaused: false,
    src: '/media/aai-jong-lao.mp3',
    _unlockBound: null,
    ensure() {
      if (this.audio) return this.audio;
      const a = new Audio(this.src);
      a.loop = true;
      a.preload = 'auto';
      a.volume = 0.6;
      a.addEventListener('play', () => this.sync(true));
      a.addEventListener('pause', () => this.sync(false));
      a.addEventListener('ended', () => this.sync(false));
      this.audio = a;
      return a;
    },
    sync(isPlaying) {
      this.playing = isPlaying;
      const btn = document.getElementById('headerMusicBtn');
      const lbl = document.getElementById('headerMusicLabel');
      if (btn) {
        btn.classList.toggle('playing', isPlaying);
        if (isPlaying) btn.classList.remove('waiting-tap');
        btn.setAttribute('aria-pressed', isPlaying ? 'true' : 'false');
        btn.title = isPlaying
          ? 'Pause: JTF — AAI JONG LAO (The Golden Era)'
          : 'Play: JTF — AAI JONG LAO (The Golden Era)';
      }
      if (lbl) lbl.textContent = isPlaying ? 'Playing…' : 'Aai Jong Lao';
    },
    clearUnlock() {
      if (!this._unlockBound) return;
      ['pointerdown', 'keydown', 'touchstart', 'click'].forEach((ev) => {
        document.removeEventListener(ev, this._unlockBound, true);
      });
      this._unlockBound = null;
      const btn = document.getElementById('headerMusicBtn');
      if (btn) btn.classList.remove('waiting-tap');
    },
    async autoStart() {
      if (this.userPaused) return;
      const a = this.ensure();
      try {
        await a.play();
        this.clearUnlock();
      } catch (_) {
        // Modern browsers block unmuted autoplay before first user gesture;
        // arm a one-time capture listener so any tap/click/key starts it immediately.
        const btn = document.getElementById('headerMusicBtn');
        if (btn) btn.classList.add('waiting-tap');
        if (!this._unlockBound) {
          this._unlockBound = async (e) => {
            if (e && e.target && e.target.closest && e.target.closest('#headerMusicBtn')) {
              this.clearUnlock();
              return;
            }
            this.clearUnlock();
            if (this.userPaused || !a.paused) return;
            try { await a.play(); } catch (_) {}
          };
          ['pointerdown', 'keydown', 'touchstart', 'click'].forEach((ev) => {
            document.addEventListener(ev, this._unlockBound, { capture: true, passive: true });
          });
        }
      }
    },
    async toggle() {
      this.clearUnlock();
      const a = this.ensure();
      if (!a.paused) {
        this.userPaused = true;
        a.pause();
        toast('Music paused', 'info', 1400);
        return;
      }
      this.userPaused = false;
      try {
        await a.play();
        toast('Now playing: Aai Jong Lao 🎵', 'success', 2200);
      } catch (_) {
        toast('Tap again to play music', 'info', 1800);
      }
    },
  };

  window.ExtraTools = ExtraTools;
  window.Chain = Chain;
  window.PwaInstall = PwaInstall;
  window.SiteModals = SiteModals;
  window.SeoRouter = SeoRouter;
  window.SiteMusic = SiteMusic;
})();

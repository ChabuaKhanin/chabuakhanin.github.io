(() => {
  'use strict';

  /* ---------- Formatting Helpers ---------- */
  const fmtBytes = (bytes) => {
    if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const fmtTime = (sec) => {
    if (!Number.isFinite(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const d = Math.floor((sec % 1) * 10);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
  };

  const stripExt = (name) => name.replace(/\.[^/.]+$/, '') || 'audio';

  const safeName = (name) =>
    stripExt(name).replace(/[^\w\- ]+/g, '_').trim().slice(0, 60) || 'audio';

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  const escapeHtml = (str) =>
    String(str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[c]));

  /* ---------- Toast ---------- */
  const toast = (msg, type = 'info', ms = 2400) => {
    const wrap = document.getElementById('toastContainer');
    wrap.innerHTML = '';
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      if (!el.parentNode) return;
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 0.18s ease, transform 0.18s ease';
      setTimeout(() => el.remove(), 200);
    }, ms);
  };

  /* ---------- Audio Engine ---------- */
  const AudioEngine = {
    ctx: null,
    activeJobId: 0,
    cancelled: false,
    objectUrls: new Set(),

    getCtx() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) throw new Error('Web Audio API is not supported in this browser.');
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    trackUrl(url) {
      this.objectUrls.add(url);
      return url;
    },

    revokeUrl(url) {
      if (url && this.objectUrls.has(url)) {
        try { URL.revokeObjectURL(url); } catch (_) {}
        this.objectUrls.delete(url);
      }
    },

    showProgress(title, sub = 'Processing locally on your device…') {
      this.cancelled = false;
      this.activeJobId += 1;
      document.getElementById('progressTitle').textContent = title;
      document.getElementById('progressSub').textContent = sub;
      this.setProgress(0);
      document.getElementById('progressModal').classList.add('open');
      return this.activeJobId;
    },

    setProgress(pct) {
      const p = clamp(Math.round(pct), 0, 100);
      document.getElementById('progressFill').style.width = `${p}%`;
      document.getElementById('progressText').textContent = `${p}%`;
    },

    hideProgress() {
      document.getElementById('progressModal').classList.remove('open');
    },

    cancel() {
      this.cancelled = true;
      this.hideProgress();
      toast('Operation cancelled', 'info');
    },

    checkJob(jobId) {
      if (jobId === null || jobId === undefined) return;
      if (this.cancelled || jobId !== this.activeJobId) {
        const err = new Error('CANCELLED');
        err.isCancel = true;
        throw err;
      }
    },

    async decodeFile(file) {
      const ctx = this.getCtx();
      const buf = await file.arrayBuffer();
      return await ctx.decodeAudioData(buf);
    },

    async resample(buffer, targetRate, targetChannels) {
      const rate = clamp(Math.round(targetRate || buffer.sampleRate), 8000, 96000);
      const ch = clamp(targetChannels || buffer.numberOfChannels, 1, 2);
      if (buffer.sampleRate === rate && buffer.numberOfChannels === ch) {
        return buffer;
      }
      const frames = Math.max(1, Math.ceil(buffer.duration * rate));
      const off = new OfflineAudioContext(ch, frames, rate);
      const src = off.createBufferSource();
      src.buffer = buffer;
      src.connect(off.destination);
      src.start(0);
      return await off.startRendering();
    },

    normalizeMp3Params(sampleRate, kbps) {
      const srAllowed = [22050, 24000, 32000, 44100, 48000];
      const sr = srAllowed.reduce((best, cur) =>
        Math.abs(cur - sampleRate) < Math.abs(best - sampleRate) ? cur : best, 44100);
      const mpeg1 = [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
      const mpeg2 = [32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
      const table = sr >= 32000 ? mpeg1 : mpeg2;
      const br = table.reduce((best, cur) =>
        Math.abs(cur - kbps) < Math.abs(best - kbps) ? cur : best, table[0]);
      return { sampleRate: sr, kbps: br };
    },

    floatToInt16(floatArr) {
      const out = new Int16Array(floatArr.length);
      for (let i = 0; i < floatArr.length; i++) {
        const s = Math.max(-1, Math.min(1, floatArr[i]));
        out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      return out;
    },

    async encodeMP3(buffer, opts = {}, jobId = null) {
      if (typeof window.lamejs === 'undefined' || !window.lamejs.Mp3Encoder) {
        throw new Error('MP3 encoder (lamejs) is unavailable. Try WAV output.');
      }
      const targetCh = opts.channels ? clamp(opts.channels, 1, 2) : Math.min(2, buffer.numberOfChannels);
      const { sampleRate, kbps } = this.normalizeMp3Params(
        opts.sampleRate || buffer.sampleRate,
        opts.kbps || 128
      );
      const workBuf = await this.resample(buffer, sampleRate, targetCh);
      const encoder = new window.lamejs.Mp3Encoder(targetCh, sampleRate, kbps);
      const left = this.floatToInt16(workBuf.getChannelData(0));
      const right = targetCh === 2 ? this.floatToInt16(workBuf.getChannelData(1)) : null;

      const blockSize = 1152;
      const chunks = [];
      const total = left.length;
      const yieldEvery = 18;
      let iter = 0;

      for (let i = 0; i < total; i += blockSize) {
        const lChunk = left.subarray(i, i + blockSize);
        const mp3buf = targetCh === 2
          ? encoder.encodeBuffer(lChunk, right.subarray(i, i + blockSize))
          : encoder.encodeBuffer(lChunk);
        if (mp3buf.length > 0) chunks.push(mp3buf);

        iter += 1;
        if (iter % yieldEvery === 0) {
          this.checkJob(jobId);
          if (jobId !== null) this.setProgress(Math.min(96, (i / total) * 96));
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      const tail = encoder.flush();
      if (tail.length > 0) chunks.push(tail);
      if (jobId !== null) this.setProgress(100);
      return new Blob(chunks, { type: 'audio/mpeg' });
    },

    async encodeWAV(buffer, opts = {}, jobId = null) {
      const targetCh = opts.channels ? clamp(opts.channels, 1, 2) : Math.min(2, buffer.numberOfChannels);
      const targetRate = opts.sampleRate || buffer.sampleRate;
      const workBuf = await this.resample(buffer, targetRate, targetCh);
      this.checkJob(jobId);
      if (jobId !== null) this.setProgress(35);

      const numSamples = workBuf.length;
      const dataBytes = numSamples * targetCh * 2;
      const ab = new ArrayBuffer(44 + dataBytes);
      const view = new DataView(ab);

      const writeStr = (offset, s) => {
        for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
      };

      writeStr(0, 'RIFF');
      view.setUint32(4, 36 + dataBytes, true);
      writeStr(8, 'WAVE');
      writeStr(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, targetCh, true);
      view.setUint32(24, targetRate, true);
      view.setUint32(28, targetRate * targetCh * 2, true);
      view.setUint16(32, targetCh * 2, true);
      view.setUint16(34, 16, true);
      writeStr(36, 'data');
      view.setUint32(40, dataBytes, true);

      const channels = [];
      for (let c = 0; c < targetCh; c++) channels.push(workBuf.getChannelData(c));

      let offset = 44;
      for (let i = 0; i < numSamples; i++) {
        for (let c = 0; c < targetCh; c++) {
          const s = Math.max(-1, Math.min(1, channels[c][i]));
          view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
          offset += 2;
        }
        if (i % 131072 === 0 && i > 0) {
          this.checkJob(jobId);
          if (jobId !== null) this.setProgress(35 + (i / numSamples) * 63);
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      if (jobId !== null) this.setProgress(100);
      return new Blob([ab], { type: 'audio/wav' });
    },

    async encodeByChoice(buffer, choice, jobId) {
      if (choice === 'wav') {
        const blob = await this.encodeWAV(buffer, {}, jobId);
        return { blob, ext: 'wav', label: 'WAV 16-bit' };
      }
      const kbps = choice === 'mp3-128' ? 128 : 192;
      const blob = await this.encodeMP3(buffer, { kbps }, jobId);
      return { blob, ext: 'mp3', label: `MP3 ${kbps} kbps` };
    },

    async createSampleFile(variant = 'melody', fileName = 'sample_melody.wav') {
      const sr = 44100;
      const duration = variant === 'part2' ? 5.5 : 8.0;
      const frames = Math.ceil(sr * duration);
      const off = new OfflineAudioContext(2, frames, sr);

      const notes = variant === 'part2'
        ? [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 587.33, 523.25]
        : [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 293.66, 261.63, 329.63, 392.0, 493.88];

      const step = duration / notes.length;
      notes.forEach((freq, idx) => {
        const t = idx * step;
        const osc = off.createOscillator();
        const osc2 = off.createOscillator();
        const gain = off.createGain();
        osc.type = 'triangle';
        osc2.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc2.frequency.setValueAtTime(freq * 0.5, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.32, t + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, t + step * 0.96);
        osc.connect(gain);
        osc2.connect(gain);
        gain.connect(off.destination);
        osc.start(t);
        osc2.start(t);
        osc.stop(t + step);
        osc2.stop(t + step);
      });

      const rendered = await off.startRendering();
      const wavBlob = await this.encodeWAV(rendered, { sampleRate: sr, channels: 2 }, null);
      return new File([wavBlob], fileName, { type: 'audio/wav' });
    },
  };

  /* ---------- Dropzone Helper ---------- */
  function bindDropzone(zoneId, inputId, onFiles) {
    const zone = document.getElementById(zoneId);
    const input = document.getElementById(inputId);

    input.addEventListener('change', () => {
      if (input.files && input.files.length) {
        onFiles(Array.from(input.files));
      }
      input.value = '';
    });

    ['dragenter', 'dragover'].forEach((ev) => {
      zone.addEventListener(ev, (e) => {
        e.preventDefault();
        zone.classList.add('dragover');
      });
    });

    ['dragleave', 'drop'].forEach((ev) => {
      zone.addEventListener(ev, (e) => {
        e.preventDefault();
        zone.classList.remove('dragover');
      });
    });

    zone.addEventListener('drop', (e) => {
      const files = Array.from(e.dataTransfer.files || []);
      if (files.length) onFiles(files);
    });
  }

  /* ---------- Result Card Renderer ---------- */
  function renderResult(containerId, opts) {
    const el = document.getElementById(containerId);
    if (el.dataset.url) AudioEngine.revokeUrl(el.dataset.url);
    const outUrl = AudioEngine.trackUrl(URL.createObjectURL(opts.blob));
    el.dataset.url = outUrl;

    const savedBytes = opts.origSize ? opts.origSize - opts.blob.size : 0;
    const savedPct = opts.origSize ? Math.round((savedBytes / opts.origSize) * 100) : 0;

    let compareHtml = '';
    if (opts.origUrl && opts.showCompare) {
      compareHtml = `
        <div class="compare-grid">
          <div class="compare-box">
            <h5>Original <span>${fmtBytes(opts.origSize)}</span></h5>
            <audio class="preview-audio" src="${opts.origUrl}" controls></audio>
          </div>
          <div class="compare-box">
            <h5>${escapeHtml(opts.outputLabel || 'Output')} <span>${fmtBytes(opts.blob.size)}</span></h5>
            <audio class="preview-audio" src="${outUrl}" controls></audio>
          </div>
        </div>
      `;
    } else {
      compareHtml = `<div style="max-width:480px;margin:0 auto;"><audio class="preview-audio" src="${outUrl}" controls></audio></div>`;
    }

    let saveBarHtml = '';
    if (opts.showSavings && opts.origSize > 0) {
      const ratio = clamp((opts.blob.size / opts.origSize) * 100, 3, 100);
      const badge = savedPct > 0
        ? `<span class="stat-save">${savedPct}% smaller</span>`
        : `<span class="stat-save" style="background:var(--surface-alt);color:var(--text-muted);">${Math.abs(savedPct)}% ${savedPct === 0 ? 'same' : 'larger'}</span>`;
      saveBarHtml = `
        <div class="result-stats">
          <span>${fmtBytes(opts.origSize)}</span>
          <span>→</span>
          <span>${fmtBytes(opts.blob.size)}</span>
          ${badge}
        </div>
        <div class="size-bar-wrap">
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);font-weight:600;">
            <span>Output vs Original size</span>
            <span>${Math.round(ratio)}%</span>
          </div>
          <div class="size-bar-track"><div class="size-bar-fill" style="width:${ratio}%;"></div></div>
        </div>
      `;
    } else {
      saveBarHtml = `
        <div class="result-stats">
          <span>${escapeHtml(opts.outputLabel || 'Ready')}</span>
          <span>•</span>
          <span>${fmtTime(opts.duration || 0)}</span>
          <span>•</span>
          <span>${fmtBytes(opts.blob.size)}</span>
        </div>
      `;
    }

    if (window.Chain) {
      window.Chain.lastBlob = opts.blob;
      window.Chain.lastName = opts.filename;
    }
    const audioChain = window.Chain ? window.Chain.bar([
      ...(containerId !== 'cutter-result' ? [{ lbl: '✂ Cut Audio', run: "Chain.toAudio('cutter')" }] : []),
      ...(containerId !== 'comp-result' ? [{ lbl: '↘ Compress MP3', run: "Chain.toAudio('compressor')" }] : []),
      ...(containerId !== 'merger-result' ? [{ lbl: '☰ Add to Merger', run: "Chain.toAudio('merger')" }] : []),
      ...(containerId !== 'conv-result' ? [{ lbl: '⇄ Convert Format', run: "Chain.toAudio('converter')" }] : []),
    ]) : '';

    el.innerHTML = `
      <div class="result-check">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 6 9 17l-5-5"/>
        </svg>
      </div>
      <h2>${escapeHtml(opts.title)}</h2>
      <p style="font-size:14px;color:var(--text-muted);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${escapeHtml(opts.filename)}</p>
      ${saveBarHtml}
      ${compareHtml}
      <div class="result-actions">
        <a class="btn-download" href="${outUrl}" download="${escapeHtml(opts.filename)}">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          Download ${escapeHtml((opts.ext || 'audio').toUpperCase())}
        </a>
        <button class="btn-ghost" onclick="${opts.onEditMore}">Edit Again</button>
        <button class="btn-ghost" onclick="${opts.onReset}">Process Another</button>
      </div>
      ${audioChain}
    `;
    el.classList.remove('hidden');
  }

  /* ---------- 1. AUDIO CUTTER ---------- */
  const Cutter = {
    file: null,
    buffer: null,
    peaks: [],
    start: 0,
    end: 0,
    mode: 'keep',
    playSrc: null,
    isPlaying: false,
    playStartCtxTime: 0,
    playOffset: 0,
    playLimit: 0,
    rafId: 0,
    dragging: null,

    init() {
      bindDropzone('cutter-dropzone', 'cutter-input', (files) => this.load(files[0]));

      document.getElementById('cutter-start-input').addEventListener('input', (e) => {
        if (!this.buffer) return;
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v)) {
          this.start = clamp(v, 0, Math.max(0, this.end - 0.1));
          this.syncUI();
        }
      });

      document.getElementById('cutter-end-input').addEventListener('input', (e) => {
        if (!this.buffer) return;
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v)) {
          this.end = clamp(v, Math.min(this.buffer.duration, this.start + 0.1), this.buffer.duration);
          this.syncUI();
        }
      });

      document.getElementById('cutter-fadein').addEventListener('input', (e) => {
        document.getElementById('cutter-fadein-val').textContent = `${parseFloat(e.target.value).toFixed(1)}s`;
      });

      document.getElementById('cutter-fadeout').addEventListener('input', (e) => {
        document.getElementById('cutter-fadeout-val').textContent = `${parseFloat(e.target.value).toFixed(1)}s`;
      });

      const hStart = document.getElementById('cutter-handle-start');
      const hEnd = document.getElementById('cutter-handle-end');
      const box = document.getElementById('cutter-wf-box');

      const startDrag = (which) => (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.dragging = which;
        document.body.style.cursor = 'ew-resize';
      };
      hStart.addEventListener('pointerdown', startDrag('start'));
      hEnd.addEventListener('pointerdown', startDrag('end'));

      window.addEventListener('pointermove', (e) => {
        if (!this.dragging || !this.buffer) return;
        const rect = box.getBoundingClientRect();
        const frac = clamp((e.clientX - rect.left) / rect.width, 0, 1);
        const t = frac * this.buffer.duration;
        if (this.dragging === 'start') {
          this.start = clamp(t, 0, Math.max(0, this.end - 0.1));
        } else {
          this.end = clamp(t, Math.min(this.buffer.duration, this.start + 0.1), this.buffer.duration);
        }
        this.syncUI();
      });

      window.addEventListener('pointerup', () => {
        if (this.dragging) {
          this.dragging = null;
          document.body.style.cursor = '';
        }
      });

      box.addEventListener('click', (e) => {
        if (!this.buffer || e.target.closest('.wf-handle')) return;
        const rect = box.getBoundingClientRect();
        const t = clamp((e.clientX - rect.left) / rect.width, 0, 1) * this.buffer.duration;
        if (Math.abs(t - this.start) < Math.abs(t - this.end)) {
          this.start = clamp(t, 0, Math.max(0, this.end - 0.1));
        } else {
          this.end = clamp(t, Math.min(this.buffer.duration, this.start + 0.1), this.buffer.duration);
        }
        this.syncUI();
      });

      window.addEventListener('resize', () => {
        if (this.buffer) this.drawWaveform();
      });
    },

    async load(file) {
      try {
        this.stopPlay();
        const buf = await AudioEngine.decodeFile(file);
        this.file = file;
        this.buffer = buf;
        this.start = 0;
        this.end = buf.duration;
        this.peaks = this.computePeaks(buf, 220);

        document.getElementById('cutter-file-name').textContent = file.name;
        document.getElementById('cutter-file-meta').textContent =
          `${fmtTime(buf.duration)} • ${buf.sampleRate} Hz • ${buf.numberOfChannels === 1 ? 'Mono' : 'Stereo'} • ${fmtBytes(file.size)}`;
        document.getElementById('cutter-total-time').textContent = fmtTime(buf.duration);
        document.getElementById('cutter-dropzone').classList.add('hidden');
        document.getElementById('cutter-result').classList.add('hidden');
        document.getElementById('cutter-workspace').classList.remove('hidden');

        this.syncUI();
        toast(`Loaded ${file.name}`, 'success');
      } catch (_) {
        toast('Could not read audio file. Try MP3, WAV, M4A, or OGG.', 'error');
      }
    },

    computePeaks(buffer, bins) {
      const len = buffer.length;
      const ch0 = buffer.getChannelData(0);
      const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
      const block = Math.max(1, Math.floor(len / bins));
      const peaks = [];
      let max = 0.001;
      for (let i = 0; i < bins; i++) {
        let sum = 0;
        const start = i * block;
        const end = Math.min(len, start + block);
        const step = Math.max(1, Math.floor((end - start) / 120));
        for (let j = start; j < end; j += step) {
          const v = ch1 ? (Math.abs(ch0[j]) + Math.abs(ch1[j])) * 0.5 : Math.abs(ch0[j]);
          if (v > sum) sum = v;
        }
        peaks.push(sum);
        if (sum > max) max = sum;
      }
      return peaks.map((p) => p / max);
    },

    setMode(mode) {
      this.mode = mode;
      document.getElementById('cutter-mode-keep').classList.toggle('active', mode === 'keep');
      document.getElementById('cutter-mode-remove').classList.toggle('active', mode === 'remove');
      this.syncUI();
    },

    selectAll() {
      if (!this.buffer) return;
      this.start = 0;
      this.end = this.buffer.duration;
      this.syncUI();
    },

    syncUI() {
      if (!this.buffer) return;
      const dur = this.buffer.duration;
      const sPct = (this.start / dur) * 100;
      const ePct = (this.end / dur) * 100;

      document.getElementById('cutter-handle-start').style.left = `${sPct}%`;
      document.getElementById('cutter-handle-end').style.left = `${ePct}%`;
      document.getElementById('cutter-start-input').value = this.start.toFixed(1);
      document.getElementById('cutter-end-input').value = this.end.toFixed(1);
      document.getElementById('cutter-start-input').max = dur.toFixed(1);
      document.getElementById('cutter-end-input').max = dur.toFixed(1);

      const outDur = this.mode === 'keep'
        ? Math.max(0, this.end - this.start)
        : Math.max(0, dur - (this.end - this.start));
      document.getElementById('cutter-duration-pill').textContent = `Output: ${fmtTime(outDur)}`;
      this.drawWaveform();
    },

    drawWaveform(cursorSec = null) {
      const canvas = document.getElementById('cutter-canvas');
      const box = document.getElementById('cutter-wf-box');
      const dpr = window.devicePixelRatio || 1;
      const w = box.clientWidth || 600;
      const h = box.clientHeight || 164;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Studio dark background + subtle gridlines
      ctx.fillStyle = '#0d1322';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      [0.25, 0.5, 0.75].forEach((f) => {
        ctx.beginPath();
        ctx.moveTo(0, h * f);
        ctx.lineTo(w, h * f);
        ctx.stroke();
      });
      for (let i = 1; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo((w / 8) * i, 0);
        ctx.lineTo((w / 8) * i, h);
        ctx.stroke();
      }

      const dur = this.buffer.duration;
      const xStart = (this.start / dur) * w;
      const xEnd = (this.end / dur) * w;

      if (this.mode === 'keep') {
        ctx.fillStyle = 'rgba(229, 50, 45, 0.16)';
        ctx.fillRect(xStart, 0, Math.max(0, xEnd - xStart), h);
      } else {
        ctx.fillStyle = 'rgba(22, 163, 74, 0.12)';
        ctx.fillRect(0, 0, xStart, h);
        ctx.fillRect(xEnd, 0, Math.max(0, w - xEnd), h);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
        ctx.fillRect(xStart, 0, Math.max(0, xEnd - xStart), h);
      }

      // Waveform bars
      const count = this.peaks.length;
      const gap = w / count;
      const barW = Math.max(2, gap * 0.58);
      const mid = h / 2;

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#fb7185');
      grad.addColorStop(0.5, '#ef4444');
      grad.addColorStop(1, '#f97316');

      for (let i = 0; i < count; i++) {
        const x = i * gap + (gap - barW) / 2;
        const barH = Math.max(4, this.peaks[i] * (h * 0.8));
        const inSel = x >= xStart && x <= xEnd;
        const isKept = this.mode === 'keep' ? inSel : !inSel;
        ctx.fillStyle = isKept ? grad : '#334155';
        ctx.beginPath();
        const r = Math.min(2, barW / 2);
        const y = mid - barH / 2;
        if (ctx.roundRect) ctx.roundRect(x, y, barW, barH, r);
        else ctx.rect(x, y, barW, barH);
        ctx.fill();
      }

      if (cursorSec !== null && cursorSec >= 0 && cursorSec <= dur) {
        const cx = (cursorSec / dur) * w;
        ctx.fillStyle = '#fde047';
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 8;
        ctx.fillRect(cx - 1, 0, 2, h);
        ctx.shadowBlur = 0;
        document.getElementById('cutter-cursor-time').textContent = `Cursor: ${fmtTime(cursorSec)}`;
      }
    },

    togglePlay() {
      if (this.isPlaying) {
        this.stopPlay();
        return;
      }
      if (!this.buffer) return;
      const ctx = AudioEngine.getCtx();
      const src = ctx.createBufferSource();
      src.buffer = this.buffer;
      src.connect(ctx.destination);
      const offset = this.mode === 'keep' ? this.start : 0;
      const dur = this.mode === 'keep' ? Math.max(0.05, this.end - this.start) : this.buffer.duration;

      this.playSrc = src;
      this.isPlaying = true;
      this.playStartCtxTime = ctx.currentTime;
      this.playOffset = offset;
      this.playLimit = offset + dur;
      document.getElementById('cutter-play-btn').textContent = '■ Stop';

      src.onended = () => {
        if (this.playSrc === src) this.stopPlay();
      };
      src.start(0, offset, dur);

      const tick = () => {
        if (!this.isPlaying) return;
        const pos = this.playOffset + (ctx.currentTime - this.playStartCtxTime);
        if (pos >= this.playLimit) {
          this.stopPlay();
          return;
        }
        this.drawWaveform(pos);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    },

    stopPlay() {
      if (this.playSrc) {
        try { this.playSrc.stop(); } catch (_) {}
        this.playSrc = null;
      }
      cancelAnimationFrame(this.rafId);
      this.isPlaying = false;
      const btn = document.getElementById('cutter-play-btn');
      if (btn) btn.textContent = '▶ Play Selection';
      if (this.buffer) this.drawWaveform();
    },

    async process() {
      if (!this.buffer) return;
      this.stopPlay();
      const sr = this.buffer.sampleRate;
      const ch = this.buffer.numberOfChannels;
      const sFrame = Math.floor(this.start * sr);
      const eFrame = Math.floor(this.end * sr);

      let outFrames;
      if (this.mode === 'keep') {
        outFrames = Math.max(1, eFrame - sFrame);
      } else {
        outFrames = sFrame + (this.buffer.length - eFrame);
        if (outFrames < 100) {
          toast('Cannot remove the entire audio file.', 'error');
          return;
        }
      }

      const jobId = AudioEngine.showProgress('Cutting Audio…', 'Applying trim & fades offline');
      try {
        await new Promise((r) => setTimeout(r, 30));
        const off = new OfflineAudioContext(ch, outFrames, sr);
        const outBuf = off.createBuffer(ch, outFrames, sr);
        const fadeInSamples = Math.floor(parseFloat(document.getElementById('cutter-fadein').value) * sr);
        const fadeOutSamples = Math.floor(parseFloat(document.getElementById('cutter-fadeout').value) * sr);

        for (let c = 0; c < ch; c++) {
          const srcD = this.buffer.getChannelData(c);
          const dstD = outBuf.getChannelData(c);
          if (this.mode === 'keep') {
            dstD.set(srcD.subarray(sFrame, sFrame + outFrames), 0);
          } else {
            dstD.set(srcD.subarray(0, sFrame), 0);
            dstD.set(srcD.subarray(eFrame), sFrame);
          }
          const fi = Math.min(fadeInSamples, Math.floor(outFrames / 2));
          for (let i = 0; i < fi; i++) dstD[i] *= i / fi;
          const fo = Math.min(fadeOutSamples, Math.floor(outFrames / 2));
          for (let i = 0; i < fo; i++) dstD[outFrames - 1 - i] *= i / fo;
        }

        const fmt = document.getElementById('cutter-format').value;
        const { blob, ext, label } = await AudioEngine.encodeByChoice(outBuf, fmt, jobId);
        AudioEngine.hideProgress();

        document.getElementById('cutter-workspace').classList.add('hidden');
        renderResult('cutter-result', {
          title: 'Your audio is cut & ready!',
          filename: `${safeName(this.file.name)}_cut.${ext}`,
          blob,
          ext,
          duration: outBuf.duration,
          outputLabel: label,
          onEditMore: 'Cutter.editAgain()',
          onReset: 'Cutter.reset()',
        });
        toast('Audio cut complete!', 'success');
      } catch (err) {
        AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Cut failed', 'error');
      }
    },

    editAgain() {
      document.getElementById('cutter-result').classList.add('hidden');
      document.getElementById('cutter-workspace').classList.remove('hidden');
      this.syncUI();
    },

    reset() {
      this.stopPlay();
      this.file = null;
      this.buffer = null;
      document.getElementById('cutter-workspace').classList.add('hidden');
      document.getElementById('cutter-result').classList.add('hidden');
      document.getElementById('cutter-dropzone').classList.remove('hidden');
    },
  };

  /* ---------- 2. AUDIO MERGER ---------- */
  const Merger = {
    tracks: [],
    nextId: 1,
    dragSrcIdx: null,

    init() {
      bindDropzone('merger-dropzone', 'merger-input', (files) => this.addFiles(files));
      document.getElementById('merger-gap').addEventListener('input', (e) => {
        document.getElementById('merger-gap-val').textContent = `${parseFloat(e.target.value).toFixed(1)}s`;
        if (parseFloat(e.target.value) > 0) {
          document.getElementById('merger-xfade').value = 0;
          document.getElementById('merger-xfade-val').textContent = '0.0s';
        }
        this.updateTotals();
      });
      document.getElementById('merger-xfade').addEventListener('input', (e) => {
        document.getElementById('merger-xfade-val').textContent = `${parseFloat(e.target.value).toFixed(1)}s`;
        if (parseFloat(e.target.value) > 0) {
          document.getElementById('merger-gap').value = 0;
          document.getElementById('merger-gap-val').textContent = '0.0s';
        }
        this.updateTotals();
      });
    },

    async addFiles(files) {
      let added = 0;
      for (const file of files) {
        try {
          const buf = await AudioEngine.decodeFile(file);
          const url = AudioEngine.trackUrl(URL.createObjectURL(file));
          this.tracks.push({ id: this.nextId++, file, buffer: buf, url });
          added += 1;
        } catch (_) {
          toast(`Skipped unsupported file: ${file.name}`, 'error');
        }
      }
      if (added > 0) {
        document.getElementById('merger-dropzone').classList.add('hidden');
        document.getElementById('merger-result').classList.add('hidden');
        document.getElementById('merger-workspace').classList.remove('hidden');
        this.renderList();
        toast(`Added ${added} clip${added > 1 ? 's' : ''}`, 'success');
      }
    },

    updateTotals() {
      const gap = parseFloat(document.getElementById('merger-gap').value) || 0;
      const xfade = parseFloat(document.getElementById('merger-xfade').value) || 0;
      let total = 0;
      this.tracks.forEach((t, idx) => {
        total += t.buffer.duration;
        if (idx > 0) {
          if (gap > 0) total += gap;
          else if (xfade > 0) total -= Math.min(xfade, Math.min(t.buffer.duration, this.tracks[idx - 1].buffer.duration) * 0.45);
        }
      });
      const totalSize = this.tracks.reduce((a, b) => a + b.file.size, 0);
      document.getElementById('merger-count-label').textContent = `${this.tracks.length} clip${this.tracks.length === 1 ? '' : 's'} ready`;
      document.getElementById('merger-total-meta').textContent = `Total: ${fmtTime(Math.max(0, total))} • Input: ${fmtBytes(totalSize)}`;
      document.getElementById('merger-submit-btn').disabled = this.tracks.length < 2;
    },

    renderList() {
      const list = document.getElementById('merger-track-list');
      list.innerHTML = '';
      this.tracks.forEach((t, idx) => {
        const row = document.createElement('div');
        row.className = 'track-item';
        row.draggable = true;
        row.innerHTML = `
          <div class="track-index" title="Drag to reorder">${idx + 1}</div>
          <div class="track-info">
            <div class="track-name">${escapeHtml(t.file.name)}</div>
            <div class="track-sub">${fmtTime(t.buffer.duration)} • ${t.buffer.sampleRate} Hz • ${t.buffer.numberOfChannels === 1 ? 'Mono' : 'Stereo'} • ${fmtBytes(t.file.size)}</div>
          </div>
          <div class="track-actions">
            <button class="icon-btn" title="Move up" ${idx === 0 ? 'disabled' : ''} data-act="up">↑</button>
            <button class="icon-btn" title="Move down" ${idx === this.tracks.length - 1 ? 'disabled' : ''} data-act="down">↓</button>
            <button class="icon-btn danger" title="Remove" data-act="del">✕</button>
          </div>
        `;
        row.querySelector('[data-act="up"]').onclick = () => this.move(idx, -1);
        row.querySelector('[data-act="down"]').onclick = () => this.move(idx, 1);
        row.querySelector('[data-act="del"]').onclick = () => this.remove(idx);

        row.addEventListener('dragstart', () => {
          this.dragSrcIdx = idx;
          row.classList.add('dragging');
        });
        row.addEventListener('dragend', () => row.classList.remove('dragging'));
        row.addEventListener('dragover', (e) => {
          e.preventDefault();
          row.classList.add('drag-over');
        });
        row.addEventListener('dragleave', () => row.classList.remove('drag-over'));
        row.addEventListener('drop', (e) => {
          e.preventDefault();
          row.classList.remove('drag-over');
          if (this.dragSrcIdx !== null && this.dragSrcIdx !== idx) {
            const [item] = this.tracks.splice(this.dragSrcIdx, 1);
            this.tracks.splice(idx, 0, item);
            this.renderList();
          }
          this.dragSrcIdx = null;
        });

        list.appendChild(row);
      });
      this.updateTotals();
    },

    move(idx, dir) {
      const target = idx + dir;
      if (target < 0 || target >= this.tracks.length) return;
      [this.tracks[idx], this.tracks[target]] = [this.tracks[target], this.tracks[idx]];
      this.renderList();
    },

    remove(idx) {
      const [removed] = this.tracks.splice(idx, 1);
      if (removed) AudioEngine.revokeUrl(removed.url);
      if (this.tracks.length === 0) this.reset();
      else this.renderList();
    },

    async process() {
      if (this.tracks.length < 2) {
        toast('Add at least 2 audio files to merge.', 'error');
        return;
      }
      const gap = parseFloat(document.getElementById('merger-gap').value) || 0;
      const xfade = parseFloat(document.getElementById('merger-xfade').value) || 0;
      const targetRate = Math.min(48000, Math.max(...this.tracks.map((t) => t.buffer.sampleRate)));
      const targetCh = Math.min(2, Math.max(...this.tracks.map((t) => t.buffer.numberOfChannels)));

      const jobId = AudioEngine.showProgress('Merging Audio…', `Combining ${this.tracks.length} clips locally`);
      try {
        const starts = [];
        const overlaps = [];
        let cursor = 0;
        this.tracks.forEach((t, i) => {
          let ov = 0;
          if (i > 0) {
            if (gap > 0) cursor += gap;
            else if (xfade > 0) {
              ov = Math.min(xfade, Math.min(t.buffer.duration, this.tracks[i - 1].buffer.duration) * 0.45);
              cursor = Math.max(0, cursor - ov);
            }
          }
          starts.push(cursor);
          overlaps.push(ov);
          cursor += t.buffer.duration;
        });

        const totalFrames = Math.max(1, Math.ceil(cursor * targetRate));
        const off = new OfflineAudioContext(targetCh, totalFrames, targetRate);

        this.tracks.forEach((t, i) => {
          const src = off.createBufferSource();
          src.buffer = t.buffer;
          const gain = off.createGain();
          const st = starts[i];
          const dur = t.buffer.duration;
          const fadeIn = overlaps[i];
          const fadeOut = i < this.tracks.length - 1 ? overlaps[i + 1] : 0;

          gain.gain.setValueAtTime(fadeIn > 0 ? 0.001 : 1, st);
          if (fadeIn > 0) gain.gain.linearRampToValueAtTime(1, st + fadeIn);
          if (fadeOut > 0) {
            gain.gain.setValueAtTime(1, Math.max(st, st + dur - fadeOut));
            gain.gain.linearRampToValueAtTime(0.001, st + dur);
          }
          src.connect(gain);
          gain.connect(off.destination);
          src.start(st);
        });

        const merged = await off.startRendering();
        AudioEngine.checkJob(jobId);

        const fmt = document.getElementById('merger-format').value;
        const { blob, ext, label } = await AudioEngine.encodeByChoice(merged, fmt, jobId);
        AudioEngine.hideProgress();

        document.getElementById('merger-workspace').classList.add('hidden');
        renderResult('merger-result', {
          title: `Merged ${this.tracks.length} tracks successfully!`,
          filename: `chao_khanin_merged.${ext}`,
          blob,
          ext,
          duration: merged.duration,
          outputLabel: label,
          onEditMore: 'Merger.editAgain()',
          onReset: 'Merger.reset()',
        });
        toast('Audio merge complete!', 'success');
      } catch (err) {
        AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Merge failed', 'error');
      }
    },

    editAgain() {
      document.getElementById('merger-result').classList.add('hidden');
      document.getElementById('merger-workspace').classList.remove('hidden');
    },

    reset() {
      this.tracks.forEach((t) => AudioEngine.revokeUrl(t.url));
      this.tracks = [];
      document.getElementById('merger-workspace').classList.add('hidden');
      document.getElementById('merger-result').classList.add('hidden');
      document.getElementById('merger-dropzone').classList.remove('hidden');
    },
  };

  /* ---------- 3. AUDIO COMPRESSOR ---------- */
  const Compressor = {
    file: null,
    buffer: null,
    origUrl: null,
    preset: 'recommended',

    init() {
      bindDropzone('comp-dropzone', 'comp-input', (files) => this.load(files[0]));
      ['comp-bitrate', 'comp-sr', 'comp-ch'].forEach((id) => {
        document.getElementById(id).addEventListener('input', () => {
          document.querySelectorAll('.preset-card').forEach((c) => c.classList.remove('active'));
          this.updateEstimate();
        });
      });
    },

    selectPreset(name) {
      this.preset = name;
      document.querySelectorAll('.preset-card').forEach((c) => {
        c.classList.toggle('active', c.dataset.preset === name);
      });
      if (name === 'extreme') {
        document.getElementById('comp-bitrate').value = 48;
        document.getElementById('comp-sr').value = '22050';
        document.getElementById('comp-ch').value = '1';
      } else if (name === 'recommended') {
        document.getElementById('comp-bitrate').value = 96;
        document.getElementById('comp-sr').value = '44100';
        document.getElementById('comp-ch').value = '2';
      } else if (name === 'less') {
        document.getElementById('comp-bitrate').value = 160;
        document.getElementById('comp-sr').value = '44100';
        document.getElementById('comp-ch').value = '2';
      }
      this.updateEstimate();
    },

    async load(file) {
      try {
        const buf = await AudioEngine.decodeFile(file);
        if (this.origUrl) AudioEngine.revokeUrl(this.origUrl);
        this.file = file;
        this.buffer = buf;
        this.origUrl = AudioEngine.trackUrl(URL.createObjectURL(file));

        document.getElementById('comp-file-name').textContent = file.name;
        document.getElementById('comp-file-meta').textContent =
          `${fmtTime(buf.duration)} • ${buf.sampleRate} Hz • ${buf.numberOfChannels === 1 ? 'Mono' : 'Stereo'} • ${fmtBytes(file.size)}`;
        document.getElementById('comp-orig-audio').src = this.origUrl;
        document.getElementById('comp-dropzone').classList.add('hidden');
        document.getElementById('comp-result').classList.add('hidden');
        document.getElementById('comp-workspace').classList.remove('hidden');

        this.updateEstimate();
        toast(`Loaded ${file.name}`, 'success');
      } catch (_) {
        toast('Could not decode audio file.', 'error');
      }
    },

    updateEstimate() {
      const rawKbps = parseInt(document.getElementById('comp-bitrate').value, 10);
      const rawSr = parseInt(document.getElementById('comp-sr').value, 10);
      const { kbps } = AudioEngine.normalizeMp3Params(rawSr, rawKbps);
      document.getElementById('comp-bitrate-val').textContent = `${kbps} kbps`;

      if (!this.buffer || !this.file) return;
      const estBytes = Math.round((kbps * 1000 / 8) * this.buffer.duration);
      const diffPct = Math.round(((this.file.size - estBytes) / this.file.size) * 100);
      document.getElementById('comp-orig-size').textContent = fmtBytes(this.file.size);
      document.getElementById('comp-est-size').textContent = `~${fmtBytes(estBytes)}`;
      document.getElementById('comp-est-save').textContent = diffPct > 0
        ? `~${diffPct}% smaller`
        : 'Already compact';
    },

    async process() {
      if (!this.buffer) return;
      const rawKbps = parseInt(document.getElementById('comp-bitrate').value, 10);
      const rawSr = parseInt(document.getElementById('comp-sr').value, 10);
      const ch = parseInt(document.getElementById('comp-ch').value, 10);
      const { sampleRate, kbps } = AudioEngine.normalizeMp3Params(rawSr, rawKbps);

      const jobId = AudioEngine.showProgress('Compressing Audio…', `Encoding MP3 at ${kbps} kbps • ${sampleRate} Hz`);
      try {
        const blob = await AudioEngine.encodeMP3(this.buffer, { sampleRate, kbps, channels: ch }, jobId);
        AudioEngine.hideProgress();

        document.getElementById('comp-workspace').classList.add('hidden');
        renderResult('comp-result', {
          title: 'Audio compressed!',
          filename: `${safeName(this.file.name)}_compressed.mp3`,
          blob,
          ext: 'mp3',
          duration: this.buffer.duration,
          origSize: this.file.size,
          origUrl: this.origUrl,
          outputLabel: `Compressed (${kbps} kbps)`,
          showSavings: true,
          showCompare: true,
          onEditMore: 'Compressor.editAgain()',
          onReset: 'Compressor.reset()',
        });
        toast('Compression finished!', 'success');
      } catch (err) {
        AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Compression failed', 'error');
      }
    },

    editAgain() {
      document.getElementById('comp-result').classList.add('hidden');
      document.getElementById('comp-workspace').classList.remove('hidden');
    },

    reset() {
      if (this.origUrl) AudioEngine.revokeUrl(this.origUrl);
      this.origUrl = null;
      this.file = null;
      this.buffer = null;
      document.getElementById('comp-workspace').classList.add('hidden');
      document.getElementById('comp-result').classList.add('hidden');
      document.getElementById('comp-dropzone').classList.remove('hidden');
    },
  };

  /* ---------- 4. AUDIO CONVERTER ---------- */
  const Converter = {
    file: null,
    buffer: null,
    origUrl: null,
    format: 'mp3',

    init() {
      bindDropzone('conv-dropzone', 'conv-input', (files) => this.load(files[0]));
    },

    setFormat(fmt) {
      this.format = fmt;
      document.getElementById('conv-fmt-mp3').classList.toggle('active', fmt === 'mp3');
      document.getElementById('conv-fmt-wav').classList.toggle('active', fmt === 'wav');
      document.getElementById('conv-bitrate-wrap').style.opacity = fmt === 'mp3' ? '1' : '0.45';
      document.getElementById('conv-bitrate').disabled = fmt !== 'mp3';
    },

    async load(file) {
      try {
        const buf = await AudioEngine.decodeFile(file);
        if (this.origUrl) AudioEngine.revokeUrl(this.origUrl);
        this.file = file;
        this.buffer = buf;
        this.origUrl = AudioEngine.trackUrl(URL.createObjectURL(file));

        document.getElementById('conv-file-name').textContent = file.name;
        document.getElementById('conv-file-meta').textContent =
          `${fmtTime(buf.duration)} • ${buf.sampleRate} Hz • ${buf.numberOfChannels === 1 ? 'Mono' : 'Stereo'} • ${fmtBytes(file.size)}`;
        document.getElementById('conv-orig-audio').src = this.origUrl;
        document.getElementById('conv-dropzone').classList.add('hidden');
        document.getElementById('conv-result').classList.add('hidden');
        document.getElementById('conv-workspace').classList.remove('hidden');

        this.setFormat(/\.mp3$/i.test(file.name) ? 'wav' : 'mp3');
        toast(`Loaded ${file.name}`, 'success');
      } catch (_) {
        toast('Could not decode audio file.', 'error');
      }
    },

    async process() {
      if (!this.buffer) return;
      const sampleRate = parseInt(document.getElementById('conv-sr').value, 10);
      const channels = parseInt(document.getElementById('conv-ch').value, 10);
      const kbps = parseInt(document.getElementById('conv-bitrate').value, 10);

      const jobId = AudioEngine.showProgress(`Converting to ${this.format.toUpperCase()}…`, 'Processing offline');
      try {
        let blob;
        let label;
        if (this.format === 'wav') {
          blob = await AudioEngine.encodeWAV(this.buffer, { sampleRate, channels }, jobId);
          label = `WAV 16-bit • ${sampleRate} Hz`;
        } else {
          const p = AudioEngine.normalizeMp3Params(sampleRate, kbps);
          blob = await AudioEngine.encodeMP3(this.buffer, { ...p, channels }, jobId);
          label = `MP3 ${p.kbps} kbps • ${p.sampleRate} Hz`;
        }
        AudioEngine.hideProgress();

        document.getElementById('conv-workspace').classList.add('hidden');
        renderResult('conv-result', {
          title: `Converted to ${this.format.toUpperCase()}!`,
          filename: `${safeName(this.file.name)}.${this.format}`,
          blob,
          ext: this.format,
          duration: this.buffer.duration,
          outputLabel: label,
          onEditMore: 'Converter.editAgain()',
          onReset: 'Converter.reset()',
        });
        toast('Conversion complete!', 'success');
      } catch (err) {
        AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Conversion failed', 'error');
      }
    },

    editAgain() {
      document.getElementById('conv-result').classList.add('hidden');
      document.getElementById('conv-workspace').classList.remove('hidden');
    },

    reset() {
      if (this.origUrl) AudioEngine.revokeUrl(this.origUrl);
      this.origUrl = null;
      this.file = null;
      this.buffer = null;
      document.getElementById('conv-workspace').classList.add('hidden');
      document.getElementById('conv-result').classList.add('hidden');
      document.getElementById('conv-dropzone').classList.remove('hidden');
    },
  };

  /* ---------- App Router & Theme ---------- */
  const App = {
    current: 'home',

    initTheme() {
      let theme = 'light';
      try {
        theme = localStorage.getItem('ckt_theme') || 'light';
      } catch (_) {}
      this.applyTheme(theme);
    },

    applyTheme(theme) {
      document.documentElement.setAttribute('data-theme', theme);
      const isDark = theme === 'dark';
      document.getElementById('themeIconMoon').classList.toggle('hidden', isDark);
      document.getElementById('themeIconSun').classList.toggle('hidden', !isDark);
      try { localStorage.setItem('ckt_theme', theme); } catch (_) {}
    },

    toggleTheme() {
      const cur = document.documentElement.getAttribute('data-theme') || 'light';
      this.applyTheme(cur === 'dark' ? 'light' : 'dark');
    },

    go(view) {
      if (this.current === 'cutter' && view !== 'cutter') Cutter.stopPlay();
      if (this.current === 'pdf-tool' && view !== 'pdf-tool' && window.PdfTools) window.PdfTools.stopCamera();
      if (this.current === 'pro-tool' && view !== 'pro-tool' && window.ProTools) window.ProTools.stopCamera();
      if (this.current === 'extra-tool' && view !== 'extra-tool' && window.ExtraTools) window.ExtraTools.stopRecordingResources();
      if (this.current === 'video-tool' && view !== 'video-tool' && window.VideoTools) window.VideoTools.cleanupPreview();
      this.current = view;
      document.querySelectorAll('.view').forEach((el) => el.classList.remove('active'));
      const target = document.getElementById(`view-${view}`);
      if (target) target.classList.add('active');

      document.querySelectorAll('[data-nav]').forEach((btn) => {
        const matchView = btn.dataset.nav === view;
        const matchPdf = view === 'pdf-tool' && window.PdfTools && btn.dataset.nav === window.PdfTools.activeId;
        const matchImg = view === 'img-tool' && window.ImgTools && btn.dataset.nav === window.ImgTools.activeId;
        const matchPro = view === 'pro-tool' && window.ProTools && btn.dataset.nav === window.ProTools.activeId;
        const matchExt = view === 'extra-tool' && window.ExtraTools && btn.dataset.nav === window.ExtraTools.activeId;
        const matchVid = view === 'video-tool' && window.VideoTools && btn.dataset.nav === window.VideoTools.activeId;
        btn.classList.toggle('active', matchView || matchPdf || matchImg || matchPro || matchExt || matchVid);
      });

      this.toggleMegaMenu(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (view === 'cutter' && Cutter.buffer) {
        setTimeout(() => Cutter.syncUI(), 50);
      }
      if (view === 'home' && window.SeoRouter) window.SeoRouter.push('/', 'Chao Khanin Tipomia — 51 Free Offline Tools');
      else if (['cutter', 'merger', 'compressor', 'converter'].includes(view) && window.SeoRouter && window.SeoRouter.pushByTool) window.SeoRouter.pushByTool('audio', view);
    },

    _toast: toast,

    /* ---------- Hindi / English Toggle ---------- */
    lang: 'en',
    i18n: {
      en: {
        navAll: 'All Tools', navAudio: 'Audio', navVideo: 'Video', navPdf: 'PDF Suite', navImg: 'Image Suite', navUtils: 'Utilities',
        offlineBadge: '100% Offline', megaTitle: 'All 51 Studio Tools',
        heroTitle: 'Every <span class="accent-text">Audio, Video, PDF &amp; Image</span> tool in one place.',
        ctaBrowse: 'Browse All 51 Tools', ctaMenu: 'Quick Menu ☰',
        tabAll: 'All (51)', tabAudio: 'Audio (6)', tabVideo: 'Video (5)', tabPdf: 'PDF Suite (22)', tabImg: 'Image Suite (14)', tabUtils: 'Utilities (4)',
        searchPh: 'Search 51 tools… e.g. video, trim, lock, qr',
        howTitle: 'One studio, zero uploads', howSub: 'Every Audio, Video, PDF, Image & Utility tool runs directly inside your browser.',
        step1Title: 'Pick any tool', step1Desc: 'Choose from 6 Audio, 5 Video, 22 PDF, 14 Image & 4 Smart Utilities — or pin favorites with ★.',
        step2Title: 'Drop files locally', step2Desc: 'Preview waveforms, videos, PDF pages, photos, QR codes, or ZIP contents — all offline with built-in demos.',
        step3Title: 'Chain & download', step3Desc: 'Export real files or click a Next-Step chip to send straight into another tool without re-uploading.',
        faqTitle: 'Frequently asked questions', favTitle: 'Pinned Favorites',
        faqWhatQ: 'What can I do with Chao Khanin Tipomia?',
        faqWhatA: 'Trim & compress videos, mute/replace video audio, make GIFs, cut/merge audio, record voice, lock PDFs with AES-256, resize Exam Photos to exact KB, make UPI QR codes & edit photos — 100% offline.',
        creditBy: 'Build & Designed by',
      },
      hi: {
        navAll: 'सभी टूल्स', navAudio: 'ऑडियो', navVideo: 'वीडियो', navPdf: 'PDF टूल्स', navImg: 'इमेज टूल्स', navUtils: 'यूटिलिटीज़',
        offlineBadge: '100% ऑफ़लाइन', megaTitle: 'सभी 51 स्टूडियो टूल्स',
        heroTitle: 'सभी <span class="accent-text">Audio, Video, PDF और Image</span> टूल्स एक ही जगह।',
        ctaBrowse: 'सभी 51 टूल्स देखें', ctaMenu: 'क्विक मेन्यू ☰',
        tabAll: 'सभी (51)', tabAudio: 'ऑडियो (6)', tabVideo: 'वीडियो (5)', tabPdf: 'PDF (22)', tabImg: 'इमेज (14)', tabUtils: 'यूटिलिटी (4)',
        searchPh: '51 टूल्स खोजें… जैसे video, lock, mic, qr',
        howTitle: 'एक स्टूडियो, बिना अपलोड', howSub: 'हर Audio, Video, PDF, Image और Utility टूल सीधे आपके ब्राउज़र में चलता है।',
        step1Title: 'कोई भी टूल चुनें', step1Desc: '6 ऑडियो, 5 वीडियो, 22 PDF, 14 इमेज और 4 स्मार्ट यूटिलिटी — या ★ से पसंदीदा पिन करें।',
        step2Title: 'फ़ाइल लोड करें', step2Desc: 'वेवफ़ॉर्म, वीडियो, PDF पेज, फोटो, QR या ZIP देखें — बिल्ट-इन सैंपल के साथ तुरंत टेस्ट करें।',
        step3Title: 'चेन करें व डाउनलोड करें', step3Desc: 'सीधे डाउनलोड करें या Next-Step बटन से दूसरे टूल में तुरंत भेजें।',
        faqTitle: 'अक्सर पूछे जाने वाले सवाल', favTitle: 'पिन किए गए पसंदीदा टूल्स',
        faqWhatQ: 'Chao Khanin Tipomia पर मैं क्या-क्या कर सकता हूँ?',
        faqWhatA: 'वीडियो ट्रिम/कंप्रेस व GIF, वीडियो ऑडियो म्यूट/बदलना, ऑडियो कट/मर्ज, वॉयस रिकॉर्डर, PDF लॉक (AES-256), एग्जाम फोटो (exact KB), UPI QR और फोटो एडिट — सब 100% ऑफ़लाइन।',
        creditBy: 'डिज़ाइन और निर्माण:',
      },
    },
    initLang() {
      try { this.lang = localStorage.getItem('ckt_lang') || 'en'; } catch (_) { this.lang = 'en'; }
      this.applyLang();
    },
    toggleLang() {
      this.lang = this.lang === 'en' ? 'hi' : 'en';
      try { localStorage.setItem('ckt_lang', this.lang); } catch (_) {}
      this.applyLang();
      this.renderFavorites();
    },
    applyLang() {
      const dict = this.i18n[this.lang] || this.i18n.en;
      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const k = el.dataset.i18n;
        if (dict[k]) el.textContent = dict[k];
      });
      document.querySelectorAll('[data-i18n-html]').forEach((el) => {
        const k = el.dataset.i18nHtml;
        if (dict[k]) el.innerHTML = dict[k];
      });
      const s = document.getElementById('toolSearchInput');
      if (s && dict.searchPh) s.placeholder = dict.searchPh;
      const btn = document.getElementById('langToggleBtn');
      if (btn) btn.textContent = this.lang === 'en' ? 'हिंदी' : 'EN';
    },

    /* ---------- Pin Favorites (★) ---------- */
    getFavs() {
      try {
        const arr = JSON.parse(localStorage.getItem('ckt_favs') || '[]');
        return Array.isArray(arr) ? arr : [];
      } catch (_) { return []; }
    },
    toggleFav(id, e) {
      if (e) { e.stopPropagation(); e.preventDefault(); }
      const favs = this.getFavs();
      const idx = favs.indexOf(id);
      if (idx >= 0) favs.splice(idx, 1);
      else favs.unshift(id);
      try { localStorage.setItem('ckt_favs', JSON.stringify(favs)); } catch (_) {}
      document.querySelectorAll(`[data-fav-btn="${id}"]`).forEach((b) => {
        const pinned = favs.includes(id);
        b.classList.toggle('pinned', pinned);
        b.textContent = pinned ? '★' : '☆';
        b.title = pinned ? 'Unpin favorite' : 'Pin to favorites';
      });
      this.renderFavorites();
      toast(favs.includes(id) ? 'Pinned to Favorites ★' : 'Removed from Favorites', 'info', 1600);
    },
    allToolRegistry() {
      const audio = [
        { id: 'cutter', title: 'Audio Cutter', accent: '#e5322d', soft: 'var(--brand-soft)', badge: 'Waveform', desc: 'Trim songs, add fade-in/out & export MP3/WAV.', act: "App.go('cutter')", icon: '✂' },
        { id: 'merger', title: 'Audio Merger', accent: '#2563eb', soft: 'var(--blue-soft)', badge: 'Multi-Track', desc: 'Combine multiple audio clips with gaps or crossfade.', act: "App.go('merger')", icon: '☰' },
        { id: 'compressor', title: 'Audio Compressor', accent: '#16a34a', soft: 'var(--green-soft)', badge: 'Size Saver', desc: 'Shrink audio up to 97% smaller with A/B preview.', act: "App.go('compressor')", icon: '↘' },
        { id: 'converter', title: 'Audio Converter', accent: '#7c3aed', soft: 'var(--purple-soft)', badge: 'MP3 ↔ WAV', desc: 'Convert between MP3 and lossless 16-bit WAV.', act: "App.go('converter')", icon: '⇄' },
      ];
      const video = (window.VideoTools ? window.VideoTools.list : []).map((t) => ({ ...t, act: `VideoTools.open('${t.id}')` }));
      const pdf = (window.PdfTools ? window.PdfTools.list : []).map((t) => ({ ...t, act: `PdfTools.open('${t.id}')` }));
      const img = (window.ImgTools ? window.ImgTools.list : []).map((t) => ({ ...t, act: `ImgTools.open('${t.id}')` }));
      const pro = (window.ProTools ? window.ProTools.list : []).map((t) => ({ ...t, act: `ProTools.open('${t.id}')` }));
      const ext = (window.ExtraTools ? window.ExtraTools.list : []).map((t) => ({ ...t, act: `ExtraTools.open('${t.id}')` }));
      return [...audio, ...video, ...pdf, ...img, ...pro, ...ext];
    },
    renderFavorites() {
      const host = document.getElementById('favorites-host');
      if (!host) return;
      const favs = this.getFavs();
      if (!favs.length) { host.innerHTML = ''; return; }
      const reg = this.allToolRegistry();
      const map = Object.fromEntries(reg.map((t) => [t.id, t]));
      const items = favs.map((id) => map[id]).filter(Boolean);
      if (!items.length) { host.innerHTML = ''; return; }
      const dict = this.i18n[this.lang] || this.i18n.en;
      host.innerHTML = `
        <div class="favorites-block">
          <div class="cat-header">
            <span class="cat-title" style="--cat-color:#f59e0b;"><span class="cat-dot"></span>★ ${escapeHtml(dict.favTitle || 'Pinned Favorites')}</span>
            <span class="cat-count">${items.length} pinned</span>
          </div>
          <div class="pdf-cards-grid">
            ${items.map((t) => `
              <button class="tool-card compact reveal-in" style="--accent:${t.accent};--accent-soft:${t.soft};" onclick="${t.act}">
                <span class="fav-pin-btn pinned" data-fav-btn="${t.id}" title="Unpin favorite" onclick="App.toggleFav('${t.id}', event)">★</span>
                <div class="tool-card-top">
                  <div class="tool-icon" style="font-size:20px;">${t.icon}</div>
                  <span class="tool-badge">${escapeHtml(t.badge)}</span>
                </div>
                <h3>${escapeHtml(t.title)}</h3>
                <p>${escapeHtml(t.desc)}</p>
                <div class="tool-card-foot"><span>Open Tool</span><span class="tool-arrow">→</span></div>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    },

    toggleMegaMenu(open) {
      const el = document.getElementById('megaBackdrop');
      if (!el) return;
      el.classList.toggle('open', Boolean(open));
    },

    activeCat: 'all',
    searchQuery: '',

    setCategory(cat, shouldScroll = false) {
      this.activeCat = cat;
      document.querySelectorAll('.filter-tab').forEach((t) => {
        t.classList.toggle('active', t.dataset.cat === cat);
      });
      const navMap = { all: 'home', audio: 'audio-tab', video: 'video-tab', pdf: 'pdf-tab', image: 'img-tab', utils: 'utils-tab' };
      const activeNav = navMap[cat] || 'home';
      document.querySelectorAll('.nav-links .nav-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.nav === activeNav);
      });
      this.applyFilters();
      if (shouldScroll) {
        setTimeout(() => {
          const anchor = document.getElementById('suiteToolbarAnchor');
          if (anchor) anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 65);
      }
    },

    onSearch(q) {
      this.searchQuery = (q || '').trim().toLowerCase();
      this.applyFilters();
    },

    applyFilters() {
      const q = this.searchQuery;
      const cat = this.activeCat;
      const audioCats = ['audio', 'audio-extra'];
      const pdfCats = ['organize', 'optimize', 'to-pdf', 'from-pdf', 'pdf-pro'];
      const imgCats = ['img-optimize', 'img-create', 'img-modify', 'img-convert', 'img-security'];
      let totalVisible = 0;

      document.querySelectorAll('[data-cat-block]').forEach((block) => {
        const bCat = block.dataset.catBlock;
        const catMatches =
          cat === 'all' ||
          cat === bCat ||
          (cat === 'audio' && audioCats.includes(bCat)) ||
          (cat === 'video' && bCat === 'video') ||
          (cat === 'pdf' && pdfCats.includes(bCat)) ||
          (cat === 'image' && imgCats.includes(bCat)) ||
          (cat === 'utils' && bCat === 'pro-utils');
        if (!catMatches) {
          block.classList.add('hidden');
          return;
        }
        let blockVisible = 0;
        block.querySelectorAll('.tool-card').forEach((card) => {
          const hay = ((card.dataset.search || '') + ' ' + card.textContent).toLowerCase();
          const show = !q || hay.includes(q);
          card.classList.toggle('hidden', !show);
          if (show) {
            card.classList.remove('reveal-pending');
            card.classList.add('reveal-in');
            blockVisible += 1;
          }
        });
        block.classList.toggle('hidden', blockVisible === 0);
        totalVisible += blockVisible;
      });

      const empty = document.getElementById('emptySearchMsg');
      if (empty) empty.classList.toggle('hidden', totalVisible > 0);
    },

    renderCatalog() {
      const favs = this.getFavs();
      const audioMap = { cutter: 'cutter', merger: 'merger', compressor: 'compressor', converter: 'converter' };
      document.querySelectorAll('#cat-audio .tool-card').forEach((card) => {
        const oc = card.getAttribute('onclick') || '';
        const m = oc.match(/App\.go\('([^']+)'\)/);
        if (!m || !audioMap[m[1]] || card.querySelector('.fav-pin-btn')) return;
        const id = m[1];
        const pinned = favs.includes(id);
        const btn = document.createElement('span');
        btn.className = `fav-pin-btn ${pinned ? 'pinned' : ''}`;
        btn.setAttribute('data-fav-btn', id);
        btn.setAttribute('role', 'button');
        btn.setAttribute('aria-label', `Pin ${id}`);
        btn.textContent = pinned ? '★' : '☆';
        btn.title = pinned ? 'Unpin favorite' : 'Pin to favorites';
        btn.onclick = (e) => App.toggleFav(id, e);
        card.appendChild(btn);
      });

      const extList = window.ExtraTools ? window.ExtraTools.list : [];
      const audioExtraCats = [{ key: 'audio-extra', label: 'Video & Voice Audio Tools', color: '#db2777' }];
      const videoCats = [{ key: 'video', label: 'Video Editing Studio', color: '#ea580c' }];
      const pdfCats = [
        { key: 'organize', label: 'Organize PDF', color: '#e5322d' },
        { key: 'optimize', label: 'Optimize PDF', color: '#16a34a' },
        { key: 'to-pdf', label: 'Convert to PDF', color: '#d97706' },
        { key: 'from-pdf', label: 'Convert from PDF', color: '#2563eb' },
      ];
      const imgCats = [
        { key: 'img-optimize', label: 'Optimize Image', color: '#16a34a' },
        { key: 'img-create', label: 'Create Image', color: '#9333ea' },
        { key: 'img-modify', label: 'Modify Image', color: '#0284c7' },
        { key: 'img-convert', label: 'Convert Image', color: '#d97706' },
        { key: 'img-security', label: 'Image Security', color: '#1d4ed8' },
      ];
      const proCats = [
        { key: 'pdf-pro', label: 'PDF Sign, Watermark & Lock', color: '#be123c' },
        { key: 'pro-utils', label: 'Smart Utilities (India & Daily)', color: '#e11d48' },
      ];

      const renderBlock = (c, items, kw) => `
        <div class="cat-block" data-cat-block="${c.key}">
          <div class="cat-header">
            <span class="cat-title" style="--cat-color:${c.color};"><span class="cat-dot"></span>${c.label}</span>
            <span class="cat-count">${items.length} tools</span>
          </div>
          <div class="pdf-cards-grid">
            ${items.map((t) => {
              const pinned = favs.includes(t.id);
              const fn = t._opener || 'PdfTools.open';
              return `
              <button class="tool-card compact" data-search="${escapeHtml(t.title + ' ' + t.desc + ' ' + t.badge + ' ' + kw + ' ' + c.label)}" style="--accent:${t.accent};--accent-soft:${t.soft};" onclick="${fn}('${t.id}')">
                <span class="fav-pin-btn ${pinned ? 'pinned' : ''}" data-fav-btn="${t.id}" role="button" aria-label="Pin ${escapeHtml(t.title)}" title="${pinned ? 'Unpin favorite' : 'Pin to favorites'}" onclick="App.toggleFav('${t.id}', event)">${pinned ? '★' : '☆'}</span>
                <div class="tool-card-top">
                  <div class="tool-icon">${t.icon}</div>
                  <span class="tool-badge">${escapeHtml(t.badge)}</span>
                </div>
                <h3>${escapeHtml(t.title)}</h3>
                <p>${escapeHtml(t.desc)}</p>
                <div class="tool-card-foot"><span>Open Tool</span><span class="tool-arrow">→</span></div>
              </button>`;
            }).join('')}
          </div>
        </div>
      `;

      const videoList = (window.VideoTools ? window.VideoTools.list : []).map((t) => ({ ...t, _opener: 'VideoTools.open' }));
      const pdfList = (window.PdfTools ? window.PdfTools.list : []).map((t) => ({ ...t, _opener: 'PdfTools.open' }));
      const imgList = [
        ...(window.ImgTools ? window.ImgTools.list : []).map((t) => ({ ...t, _opener: 'ImgTools.open' })),
        ...extList.filter((t) => t.cat === 'img-create').map((t) => ({ ...t, _opener: 'ExtraTools.open' })),
      ];
      const proList = [
        ...(window.ProTools ? window.ProTools.list : []).map((t) => ({ ...t, _opener: 'ProTools.open' })),
        ...extList.filter((t) => t.cat === 'pdf-pro').map((t) => ({ ...t, _opener: 'ExtraTools.open' })),
      ];
      const audioExtraList = extList.filter((t) => t.cat === 'audio-extra').map((t) => ({ ...t, _opener: 'ExtraTools.open' }));

      const aHost = document.getElementById('audio-extra-host');
      if (aHost) aHost.innerHTML = audioExtraCats.map((c) => renderBlock(c, audioExtraList, 'audio video mp3 mic recorder')).join('');
      const vHost = document.getElementById('video-catalog-host');
      if (vHost) vHost.innerHTML = videoCats.map((c) => renderBlock(c, videoList, 'video trim cut compress mute audio gif snapshot filter rotate')).join('');
      const pdfHost = document.getElementById('pdf-catalog-host');
      if (pdfHost) pdfHost.innerHTML = pdfCats.map((c) => renderBlock(c, pdfList.filter((t) => t.cat === c.key), 'pdf')).join('');
      const imgHost = document.getElementById('img-catalog-host');
      if (imgHost) imgHost.innerHTML = imgCats.map((c) => renderBlock(c, imgList.filter((t) => t.cat === c.key), 'image photo compare')).join('');
      const proHost = document.getElementById('pro-catalog-host');
      if (proHost) proHost.innerHTML = proCats.map((c) => renderBlock(c, proList.filter((t) => t.cat === c.key), 'exam qr upi sign lock aes zip utility india')).join('');

      const mega = document.getElementById('megaMenuContent');
      if (mega) {
        const audioItems = [
          { label: 'Audio Cutter', color: '#e5322d', act: "App.go('cutter')" },
          { label: 'Audio Merger', color: '#2563eb', act: "App.go('merger')" },
          { label: 'Audio Compressor', color: '#16a34a', act: "App.go('compressor')" },
          { label: 'Audio Converter', color: '#7c3aed', act: "App.go('converter')" },
          ...audioExtraList.map((t) => ({ label: t.title, color: t.accent, act: `ExtraTools.open('${t.id}')` })),
        ];
        const audioHtml = `
          <div>
            <div class="mega-group-label">Audio Studio (${audioItems.length})</div>
            <div class="mega-list">
              ${audioItems.map((a) => `
                <button class="mega-item" onclick="${a.act}">
                  <span class="mega-icon" style="--accent:${a.color};">♪</span>
                  <span>${a.label}</span>
                </button>
              `).join('')}
            </div>
          </div>
        `;
        const renderMega = (cats, list) => cats.map((c) => {
          const items = list.filter((t) => t.cat === c.key);
          return `
            <div style="margin-top:16px;">
              <div class="mega-group-label">${c.label} (${items.length})</div>
              <div class="mega-list">
                ${items.map((t) => `
                  <button class="mega-item" onclick="${t._opener}('${t.id}')">
                    <span class="mega-icon" style="--accent:${t.accent};transform:scale(0.95);">${t.icon}</span>
                    <span>${escapeHtml(t.title)}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          `;
        }).join('');
        mega.innerHTML = audioHtml + renderMega(videoCats, videoList) + renderMega(pdfCats, pdfList) + renderMega(imgCats, imgList) + renderMega(proCats, proList);
      }

      this.renderFavorites();
    },

    async loadDemo(tool) {
      try {
        toast('Generating offline sample audio…', 'info', 1600);
        if (tool === 'cutter') {
          const f = await AudioEngine.createSampleFile('melody', 'chao_demo_melody.wav');
          await Cutter.load(f);
        } else if (tool === 'merger') {
          const f1 = await AudioEngine.createSampleFile('melody', 'clip_1_intro.wav');
          const f2 = await AudioEngine.createSampleFile('part2', 'clip_2_outro.wav');
          await Merger.addFiles([f1, f2]);
        } else if (tool === 'compressor') {
          const f = await AudioEngine.createSampleFile('melody', 'uncompressed_track.wav');
          await Compressor.load(f);
        } else if (tool === 'converter') {
          const f = await AudioEngine.createSampleFile('melody', 'sample_audio.wav');
          await Converter.load(f);
        }
      } catch (_) {
        toast('Could not generate demo audio.', 'error');
      }
    },

    initMotion() {
      document.addEventListener('pointermove', (e) => {
        const card = e.target.closest && e.target.closest('.tool-card');
        if (!card) return;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      }, { passive: true });

      const cards = Array.from(document.querySelectorAll('.tool-card'));
      if ('IntersectionObserver' in window) {
        const obs = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const el = entry.target;
              el.classList.remove('reveal-pending');
              el.classList.add('reveal-in');
              obs.unobserve(el);
            }
          });
        }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });

        cards.forEach((card, i) => {
          card.style.transitionDelay = `${(i % 6) * 45}ms`;
          card.classList.add('reveal-pending');
          obs.observe(card);
        });
      }

      document.querySelectorAll('#megaMenuContent .mega-item').forEach((item, idx) => {
        item.style.animationDelay = `${Math.min(idx * 18, 420)}ms`;
      });
    },

    init() {
      this.initTheme();
      this.initLang();
      this.renderCatalog();
      this.initMotion();
      Cutter.init();
      Merger.init();
      Compressor.init();
      Converter.init();
      if (window.PwaInstall) window.PwaInstall.init();
      if (window.SeoRouter) window.SeoRouter.init();
      if (window.SiteMusic) window.SiteMusic.autoStart();

      window.addEventListener('keydown', (e) => {
        if (e.code === 'Escape') { this.toggleMegaMenu(false); window.SiteModals?.close(); }
        if (e.code === 'Space' && this.current === 'cutter' && Cutter.buffer) {
          const tag = (e.target && e.target.tagName) || '';
          if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
          e.preventDefault();
          Cutter.togglePlay();
        }
      });

      if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      }
    },
  };

  window.App = App;
  window.AudioEngine = AudioEngine;
  window.Cutter = Cutter;
  window.Merger = Merger;
  window.Compressor = Compressor;
  window.Converter = Converter;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => App.init());
  } else {
    App.init();
  }
})();

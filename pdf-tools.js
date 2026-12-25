(() => {
  'use strict';

  /* ---------- PDF.js Worker Setup ---------- */
  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.js';
  }

  /* ---------- Shared Helpers ---------- */
  const fmtBytes = (b) => {
    if (!Number.isFinite(b) || b < 0) return '0 B';
    if (b < 1024) return `${b} B`;
    if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1048576).toFixed(2)} MB`;
  };
  const safeName = (n) => (n || 'file').replace(/\.[^/.]+$/, '').replace(/[^\w\- ]+/g, '_').trim().slice(0, 56) || 'file';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, t = 'info', ms = 2500) => {
    const wrap = document.getElementById('toastContainer');
    if (!wrap) return;
    wrap.innerHTML = '';
    const el = document.createElement('div');
    el.className = `toast ${t}`;
    el.textContent = m;
    wrap.appendChild(el);
    setTimeout(() => {
      if (!el.parentNode) return;
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 0.18s ease, transform 0.18s ease';
      setTimeout(() => el.remove(), 200);
    }, ms);
  };

  /* ---------- SVG Icons ---------- */
  const ICONS = {
    merge: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
    split: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
    remove: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="m9 9 6 6M15 9l-6 6"/></svg>',
    extract: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    organize: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>',
    scan: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/></svg>',
    compress: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 9 6-6M15 9h5M15 9V4M9 15l-6 6M9 15H4M9 15v5"/></svg>',
    repair: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
    ocr: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3"/><path d="M8 12h8M8 8h5M8 16h6"/></svg>',
    image: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>',
    word: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13l1.5 5L12 14l2.5 4L16 13"/></svg>',
    ppt: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4M10 8h3a2 2 0 0 1 0 4h-3V8z"/></svg>',
    excel: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/></svg>',
    html: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  };

  /* ---------- Complete 18 PDF Tools Registry ---------- */
  const PDF_TOOL_LIST = [
    // ORGANIZE PDF
    { id: 'merge-pdf', cat: 'organize', title: 'Merge PDF', accent: '#e5322d', soft: 'var(--brand-soft)', badge: 'Multi-PDF', desc: 'Combine multiple PDF documents into a single file in the exact order you want.', chips: ['Reorder', 'Lossless'], icon: ICONS.merge },
    { id: 'split-pdf', cat: 'organize', title: 'Split PDF', accent: '#ea580c', soft: 'rgba(234,88,12,0.12)', badge: 'Ranges / ZIP', desc: 'Split a PDF by custom page ranges, every N pages, or extract every single page into a ZIP.', chips: ['Custom Range', 'ZIP Bundle'], icon: ICONS.split },
    { id: 'remove-pages', cat: 'organize', title: 'Remove pages', accent: '#dc2626', soft: 'rgba(220,38,38,0.12)', badge: 'Visual Grid', desc: 'Preview every page thumbnail, click the unwanted pages, and delete them cleanly.', chips: ['Thumbnails', 'Instant'], icon: ICONS.remove },
    { id: 'extract-pages', cat: 'organize', title: 'Extract pages', accent: '#e11d48', soft: 'rgba(225,29,72,0.12)', badge: 'Visual Grid', desc: 'Select the exact pages you need from a PDF and save them as a brand-new document.', chips: ['Pick Pages', 'Clean PDF'], icon: ICONS.extract },
    { id: 'organize-pdf', cat: 'organize', title: 'Organize PDF', accent: '#f97316', soft: 'rgba(249,115,22,0.12)', badge: 'Sort & Rotate', desc: 'Reorder, rotate 90°, or delete individual PDF pages visually before exporting.', chips: ['Reorder', 'Rotate 90°'], icon: ICONS.organize },
    { id: 'scan-to-pdf', cat: 'organize', title: 'Scan to PDF', accent: '#ef4444', soft: 'var(--brand-soft)', badge: 'Camera / Scan', desc: 'Capture pages with your camera or upload photos with B&W document enhancement.', chips: ['Camera', 'B&W Enhance'], icon: ICONS.scan },

    // OPTIMIZE PDF
    { id: 'compress-pdf', cat: 'optimize', title: 'Compress PDF', accent: '#16a34a', soft: 'var(--green-soft)', badge: 'Size Saver', desc: 'Reduce PDF file size using Extreme, Recommended, or Less presets with real savings meter.', chips: ['3 Presets', 'Real Savings'], icon: ICONS.compress },
    { id: 'repair-pdf', cat: 'optimize', title: 'Repair PDF', accent: '#22c55e', soft: 'rgba(34,197,94,0.12)', badge: 'Rebuild', desc: 'Recover & rebuild corrupted PDF cross-reference tables and normalize page structure.', chips: ['XRef Rebuild', 'Report'], icon: ICONS.repair },
    { id: 'ocr-pdf', cat: 'optimize', title: 'OCR PDF', accent: '#15803d', soft: 'rgba(21,128,61,0.12)', badge: 'Text Layer', desc: 'Extract readable text from PDFs, inspect scanned pages, and export TXT or searchable PDF.', chips: ['Extract Text', 'Export TXT/PDF'], icon: ICONS.ocr },

    // CONVERT TO PDF
    { id: 'jpg-to-pdf', cat: 'to-pdf', title: 'JPG to PDF', accent: '#eab308', soft: 'rgba(234,179,8,0.14)', badge: 'Images', desc: 'Convert JPG, PNG, or WebP photos into a clean PDF with A4/Letter size, orientation & margins.', chips: ['Multi-Image', 'A4 / Fit'], icon: ICONS.image },
    { id: 'word-to-pdf', cat: 'to-pdf', title: 'WORD to PDF', accent: '#2563eb', soft: 'var(--blue-soft)', badge: '.DOCX', desc: 'Convert Microsoft Word (.docx) documents into crisp styled PDF pages offline.', chips: ['DOCX Parser', 'Preview'], icon: ICONS.word },
    { id: 'powerpoint-to-pdf', cat: 'to-pdf', title: 'POWERPOINT to PDF', accent: '#ea580c', soft: 'rgba(234,88,12,0.12)', badge: '.PPTX', desc: 'Extract PowerPoint (.pptx) slides & text cleanly into landscape PDF presentation pages.', chips: ['PPTX Slides', 'Landscape'], icon: ICONS.ppt },
    { id: 'excel-to-pdf', cat: 'to-pdf', title: 'EXCEL to PDF', accent: '#16a34a', soft: 'var(--green-soft)', badge: '.XLSX / .CSV', desc: 'Turn Excel spreadsheets and CSV tables into neatly formatted PDF pages ready to share.', chips: ['SheetJS', 'Table PDF'], icon: ICONS.excel },
    { id: 'html-to-pdf', cat: 'to-pdf', title: 'HTML to PDF', accent: '#d97706', soft: 'rgba(217,119,6,0.13)', badge: 'Web / Code', desc: 'Paste HTML markup or upload an .html file, preview it live, and export to PDF instantly.', chips: ['Live Preview', 'Multi-Page'], icon: ICONS.html },

    // CONVERT FROM PDF
    { id: 'pdf-to-jpg', cat: 'from-pdf', title: 'PDF to JPG', accent: '#ca8a04', soft: 'rgba(202,138,4,0.13)', badge: 'JPG / ZIP', desc: 'Render every PDF page as crisp high-resolution JPG images and download individually or as ZIP.', chips: ['High DPI', 'ZIP Export'], icon: ICONS.image },
    { id: 'pdf-to-word', cat: 'from-pdf', title: 'PDF to WORD', accent: '#1d4ed8', soft: 'var(--blue-soft)', badge: '.DOCX', desc: 'Convert PDF documents into real editable Microsoft Word (.docx) files right in your browser.', chips: ['Real .DOCX', 'Offline'], icon: ICONS.word },
    { id: 'pdf-to-powerpoint', cat: 'from-pdf', title: 'PDF to POWERPOINT', accent: '#c2410c', soft: 'rgba(194,65,12,0.12)', badge: '.PPTX', desc: 'Turn every PDF page into a crisp PowerPoint (.pptx) slide presentation you can present or edit.', chips: ['Real .PPTX', 'Widescreen'], icon: ICONS.ppt },
    { id: 'pdf-to-excel', cat: 'from-pdf', title: 'PDF to EXCEL', accent: '#15803d', soft: 'var(--green-soft)', badge: '.XLSX', desc: 'Extract structured rows and columns from PDF text into a real Excel (.xlsx) workbook.', chips: ['Real .XLSX', 'Multi-Sheet'], icon: ICONS.excel },
  ];

  const PDF_TOOL_MAP = Object.fromEntries(PDF_TOOL_LIST.map((t) => [t.id, t]));

  /* ---------- Low-Level PDF Utilities ---------- */
  async function loadPdfDocForRender(arrayBuffer) {
    const data = arrayBuffer.slice(0);
    try {
      return await window.pdfjsLib.getDocument({ data }).promise;
    } catch (_) {
      return await window.pdfjsLib.getDocument({ data, disableWorker: true }).promise;
    }
  }

  async function renderPdfPageCanvas(pdfDoc, pageNum, scale = 1.0, bg = '#ffffff') {
    const page = await pdfDoc.getPage(pageNum);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return canvas;
  }

  async function createSamplePdfBytes(pagesCount = 3, title = 'Chao Khanin Tipomia') {
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const doc = await PDFDocument.create();
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    const font = await doc.embedFont(StandardFonts.Helvetica);

    const colors = [
      rgb(0.9, 0.2, 0.18),
      rgb(0.15, 0.39, 0.92),
      rgb(0.09, 0.64, 0.29),
      rgb(0.49, 0.23, 0.93),
    ];

    for (let i = 0; i < pagesCount; i++) {
      const page = doc.addPage([595.28, 841.89]);
      const c = colors[i % colors.length];
      page.drawRectangle({ x: 0, y: 760, width: 595.28, height: 82, color: c });
      page.drawText(`${title} — Sample Page ${i + 1}`, { x: 44, y: 794, size: 20, font: fontBold, color: rgb(1, 1, 1) });
      page.drawText(`Generated offline in your browser • Page ${i + 1} of ${pagesCount}`, { x: 44, y: 772, size: 11, font, color: rgb(0.95, 0.95, 0.95) });

      page.drawText(`Section ${i + 1}: Sample Document & Table Data`, { x: 44, y: 700, size: 15, font: fontBold, color: rgb(0.08, 0.1, 0.16) });
      page.drawText('This sample PDF lets you test Merge, Split, Remove, Extract, Organize,', { x: 44, y: 672, size: 12, font, color: rgb(0.25, 0.29, 0.38) });
      page.drawText('Compress, Repair, OCR, and Word/PPT/Excel/JPG conversions offline.', { x: 44, y: 654, size: 12, font, color: rgb(0.25, 0.29, 0.38) });

      // Simple table-like rows (great for testing PDF to Excel!)
      const rows = [
        ['Item', 'Category', 'Quantity', 'Price'],
        [`Audio Pack ${i + 1}`, 'Studio', '1', '$0.00'],
        [`PDF Toolset ${i + 1}`, 'Office', '1', '$0.00'],
        [`Offline Mode`, 'Privacy', '100%', 'Free'],
      ];
      let y = 590;
      rows.forEach((r, ri) => {
        if (ri === 0) page.drawRectangle({ x: 44, y: y - 8, width: 507, height: 26, color: rgb(0.94, 0.95, 0.98) });
        const xs = [54, 210, 355, 455];
        r.forEach((cell, ci) => {
          page.drawText(cell, { x: xs[ci], y, size: 11, font: ri === 0 ? fontBold : font, color: rgb(0.1, 0.12, 0.18) });
        });
        y -= 28;
      });

      // Decorative card block so compression has measurable bytes
      page.drawRectangle({ x: 44, y: 240, width: 507, height: 180, color: rgb(0.96, 0.97, 0.99), borderColor: c, borderWidth: 2 });
      page.drawText(`PAGE ${i + 1}`, { x: 225, y: 315, size: 42, font: fontBold, color: c });
      page.drawText('100% Offline • Zero Server Upload • Chao Khanin Tipomia', { x: 135, y: 280, size: 11, font, color: rgb(0.35, 0.39, 0.48) });
    }
    return await doc.save();
  }

  async function createSampleImageFile(label = 'Scanned Page 1', color = '#e5322d') {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 1200;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, c.width, 130);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(label, 60, 82);
    ctx.fillStyle = '#1e293b';
    ctx.font = '28px sans-serif';
    ctx.fillText('Chao Khanin Tipomia — Offline Sample Image', 60, 220);
    ctx.fillStyle = '#64748b';
    ctx.font = '24px sans-serif';
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(60, 290 + i * 74, 780 - (i % 3) * 110, 24);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.strokeRect(56, 920, 788, 190);
    ctx.fillStyle = color;
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('READY FOR PDF EXPORT', 220, 1025);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
    return new File([blob], `${label.toLowerCase().replace(/\s+/g, '_')}.jpg`, { type: 'image/jpeg' });
  }

  function parseRanges(str, maxPage) {
    const set = new Set();
    String(str || '').split(',').forEach((part) => {
      const p = part.trim();
      if (!p) return;
      if (p.includes('-')) {
        const [a, b] = p.split('-').map((x) => parseInt(x.trim(), 10));
        if (Number.isFinite(a) && Number.isFinite(b)) {
          const lo = Math.max(1, Math.min(a, b));
          const hi = Math.min(maxPage, Math.max(a, b));
          for (let i = lo; i <= hi; i++) set.add(i);
        }
      } else {
        const n = parseInt(p, 10);
        if (Number.isFinite(n) && n >= 1 && n <= maxPage) set.add(n);
      }
    });
    return Array.from(set).sort((a, b) => a - b);
  }

  async function htmlElementToMultiPagePdf(el, { landscape = false, margin = 24 } = {}, jobId = null) {
    const canvas = await window.html2canvas(el, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    });
    const { PDFDocument } = window.PDFLib;
    const pdf = await PDFDocument.create();
    const pageW = landscape ? 841.89 : 595.28;
    const pageH = landscape ? 595.28 : 841.89;
    const usableW = pageW - margin * 2;
    const usableH = pageH - margin * 2;

    const pxPerPt = canvas.width / usableW;
    const slicePxH = Math.max(1, Math.floor(usableH * pxPerPt));
    let y = 0;
    let idx = 0;
    const totalSlices = Math.ceil(canvas.height / slicePxH);

    while (y < canvas.height) {
      if (jobId !== null) window.AudioEngine.checkJob(jobId);
      const h = Math.min(slicePxH, canvas.height - y);
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = h;
      const sctx = slice.getContext('2d');
      sctx.fillStyle = '#ffffff';
      sctx.fillRect(0, 0, slice.width, slice.height);
      sctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
      const dataUrl = slice.toDataURL('image/jpeg', 0.9);
      const img = await pdf.embedJpg(dataUrl);
      const ptH = h / pxPerPt;
      const page = pdf.addPage([pageW, pageH]);
      page.drawImage(img, { x: margin, y: pageH - margin - ptH, width: usableW, height: ptH });
      y += h;
      idx += 1;
      if (jobId !== null) window.AudioEngine.setProgress(Math.min(95, (idx / totalSlices) * 95));
      await new Promise((r) => setTimeout(r, 0));
    }
    if (jobId !== null) window.AudioEngine.setProgress(100);
    const bytes = await pdf.save();
    return new Blob([bytes], { type: 'application/pdf' });
  }

  async function extractLinesFromPdf(arrayBuffer) {
    const pdfDoc = await loadPdfDocForRender(arrayBuffer);
    const pages = [];
    for (let p = 1; p <= pdfDoc.numPages; p++) {
      const page = await pdfDoc.getPage(p);
      const content = await page.getTextContent();
      // Group text items by rounded Y coordinate (top to bottom)
      const buckets = new Map();
      content.items.forEach((item) => {
        if (!item.str || !item.str.trim()) return;
        const yKey = Math.round(item.transform[5] / 4) * 4;
        const x = item.transform[4];
        if (!buckets.has(yKey)) buckets.set(yKey, []);
        buckets.get(yKey).push({ x, str: item.str });
      });
      const rows = Array.from(buckets.entries())
        .sort((a, b) => b[0] - a[0])
        .map(([, items]) => items.sort((a, b) => a.x - b.x).map((it) => it.str));
      pages.push({ pageNum: p, rows });
    }
    return pages;
  }

  /* ---------- Dynamic PDF Tool Controller ---------- */
  const PdfTools = {
    list: PDF_TOOL_LIST,
    map: PDF_TOOL_MAP,
    activeId: null,
    state: {},
    camStream: null,
    resultUrl: null,

    stopCamera() {
      if (this.camStream) {
        this.camStream.getTracks().forEach((t) => t.stop());
        this.camStream = null;
      }
    },

    open(toolId) {
      const tool = this.map[toolId];
      if (!tool) return;
      this.stopCamera();
      if (this.resultUrl) {
        window.AudioEngine.revokeUrl(this.resultUrl);
        this.resultUrl = null;
      }
      this.activeId = toolId;
      this.state = {
        files: [],
        pages: [], // { origIndex (0-based), thumb, rot: 0, selected: false, remove: false }
        images: [], // { file, dataUrl, name, width, height }
        htmlText: '',
        previewHtml: '',
        pptSlides: [],
        excelSheets: [],
        ocrText: '',
        preset: 'recommended',
      };

      const section = document.getElementById('view-pdf-tool');
      section.style.setProperty('--tool-accent', tool.accent);
      section.style.setProperty('--tool-soft', tool.soft);

      this.renderShell(tool);
      window.App.go('pdf-tool');
      if (window.SeoRouter && window.SeoRouter.pushByTool) window.SeoRouter.pushByTool('pdf', toolId);
    },

    renderShell(tool) {
      const host = document.getElementById('pdf-tool-host');
      const acceptMap = {
        'jpg-to-pdf': 'image/jpeg,image/png,image/webp',
        'scan-to-pdf': 'image/*',
        'word-to-pdf': '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'powerpoint-to-pdf': '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'excel-to-pdf': '.xlsx,.xls,.csv',
        'html-to-pdf': '.html,.htm,text/html',
      };
      const accept = acceptMap[tool.id] || 'application/pdf,.pdf';
      const multi = ['merge-pdf', 'jpg-to-pdf', 'scan-to-pdf'].includes(tool.id);

      const demoLabels = {
        'merge-pdf': 'Load 2 sample PDFs',
        'split-pdf': 'Try with 3-page sample PDF',
        'remove-pages': 'Try with 4-page sample PDF',
        'extract-pages': 'Try with 4-page sample PDF',
        'organize-pdf': 'Try with 4-page sample PDF',
        'scan-to-pdf': 'Load 2 sample scans',
        'compress-pdf': 'Try with sample PDF',
        'repair-pdf': 'Try with sample PDF',
        'ocr-pdf': 'Try with sample PDF',
        'jpg-to-pdf': 'Load 2 sample images',
        'word-to-pdf': 'Try sample document preview',
        'powerpoint-to-pdf': 'Try sample 3-slide deck',
        'excel-to-pdf': 'Try sample spreadsheet',
        'html-to-pdf': 'Load sample HTML invoice',
        'pdf-to-jpg': 'Try with 3-page sample PDF',
        'pdf-to-word': 'Try with sample PDF',
        'pdf-to-powerpoint': 'Try with 3-page sample PDF',
        'pdf-to-excel': 'Try with table sample PDF',
      };

      const hintMap = {
        'jpg-to-pdf': 'JPG • PNG • WEBP — multiple images supported',
        'scan-to-pdf': 'Upload photos or capture live via camera',
        'word-to-pdf': 'Supports Microsoft Word .DOCX files',
        'powerpoint-to-pdf': 'Supports PowerPoint .PPTX files',
        'excel-to-pdf': 'Supports .XLSX, .XLS, and .CSV spreadsheets',
        'html-to-pdf': 'Upload an .HTML file or paste HTML code below',
      };

      const isHtml = tool.id === 'html-to-pdf';
      const isScan = tool.id === 'scan-to-pdf';

      host.innerHTML = `
        <div class="tool-header">
          <div class="tool-header-icon">${tool.icon}</div>
          <h1>${esc(tool.title)}</h1>
          <p>${esc(tool.desc)}</p>
        </div>

        <div id="pdf-dropzone" class="dropzone-card">
          <input id="pdf-file-input" type="file" accept="${accept}" ${multi ? 'multiple' : ''} class="hidden" />
          <div class="drop-icon-circle">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
          </div>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            <button type="button" class="dropzone-btn" id="pdf-select-btn">${multi ? 'Select Files' : 'Select File'}</button>
            ${isScan ? '<button type="button" class="btn-ghost" id="pdf-open-cam-btn" style="padding:14px 20px;border-radius:13px;">📷 Open Camera</button>' : ''}
          </div>
          <div class="dropzone-hint">or drag and drop your file${multi ? 's' : ''} here</div>
          <div class="dropzone-formats">${hintMap[tool.id] || 'PDF Document • 100% Local Processing'}</div>
          ${isHtml ? `
            <div style="margin-top:18px;text-align:left;" onclick="event.stopPropagation()">
              <button type="button" class="btn-ghost" id="pdf-html-paste-btn">Or paste HTML directly →</button>
            </div>
          ` : ''}
          <div class="sample-row" onclick="event.stopPropagation()">
            <span style="font-size:13px;color:var(--text-muted);">No file handy?</span>
            <button type="button" class="btn-ghost" id="pdf-demo-btn">${esc(demoLabels[tool.id] || 'Try sample')}</button>
          </div>
        </div>

        <div id="pdf-workspace" class="workspace hidden"></div>
        <div id="pdf-result" class="result-card hidden"></div>
      `;

      const dz = document.getElementById('pdf-dropzone');
      const inp = document.getElementById('pdf-file-input');
      document.getElementById('pdf-select-btn').onclick = (e) => { e.stopPropagation(); inp.click(); };
      dz.onclick = () => inp.click();
      inp.onchange = () => {
        if (inp.files && inp.files.length) this.handleFiles(Array.from(inp.files));
        inp.value = '';
      };
      ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('dragover'); }));
      ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('dragover'); }));
      dz.addEventListener('drop', (e) => {
        const fs = Array.from(e.dataTransfer.files || []);
        if (fs.length) this.handleFiles(fs);
      });

      document.getElementById('pdf-demo-btn').onclick = () => this.loadDemo();
      const camBtn = document.getElementById('pdf-open-cam-btn');
      if (camBtn) camBtn.onclick = (e) => { e.stopPropagation(); this.startCameraMode(); };
      const htmlPasteBtn = document.getElementById('pdf-html-paste-btn');
      if (htmlPasteBtn) htmlPasteBtn.onclick = () => this.openHtmlWorkspace('<h1>Hello from Chao Khanin Tipomia</h1>\n<p>Edit this HTML and click Convert to PDF.</p>');
    },

    resetWorkspace() {
      this.stopCamera();
      if (this.resultUrl) { window.AudioEngine.revokeUrl(this.resultUrl); this.resultUrl = null; }
      this.open(this.activeId);
    },

    showWorkspace(html) {
      document.getElementById('pdf-dropzone').classList.add('hidden');
      document.getElementById('pdf-result').classList.add('hidden');
      const ws = document.getElementById('pdf-workspace');
      ws.innerHTML = html;
      ws.classList.remove('hidden');
    },

    showResult({ title, filename, blob, ext, info, origSize = 0, showSavings = false, extraHtml = '' }) {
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
          items.push({ lbl: '✍ Sign PDF', run: "Chain.toPro('sign-pdf')" });
          items.push({ lbl: '💧 Watermark PDF', run: "Chain.toPro('watermark-pdf')" });
          items.push({ lbl: '🔒 Protect PDF', run: "Chain.toExtra('protect-pdf')" });
          if (this.activeId !== 'pdf-to-jpg') items.push({ lbl: '🖼 PDF to JPG', run: "Chain.toPdf('pdf-to-jpg')" });
        } else if (lowExt === 'jpg' || lowExt === 'jpeg' || lowExt === 'png' || lowExt === 'webp') {
          items.push({ lbl: '🪪 Exam Photo KB', run: "Chain.toPro('exam-photo')" });
          items.push({ lbl: '💧 Watermark Image', run: "Chain.toImg('watermark-img')" });
          items.push({ lbl: '✂ Crop Image', run: "Chain.toImg('crop-img')" });
        }
        if (items.length) chainHtml = window.Chain.bar(items.slice(0, 4));
      }

      const savedBytes = origSize ? origSize - blob.size : 0;
      const savedPct = origSize ? Math.round((savedBytes / origSize) * 100) : 0;
      let statsHtml = '';
      if (showSavings && origSize > 0) {
        const ratio = Math.max(3, Math.min(100, (blob.size / origSize) * 100));
        statsHtml = `
          <div class="result-stats">
            <span>${fmtBytes(origSize)}</span><span>→</span><span>${fmtBytes(blob.size)}</span>
            <span class="stat-save">${savedPct > 0 ? `${savedPct}% smaller` : `${Math.abs(savedPct)}% ${savedPct === 0 ? 'same' : 'larger'}`}</span>
          </div>
          <div class="size-bar-wrap">
            <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);font-weight:600;">
              <span>Output vs Original size</span><span>${Math.round(ratio)}%</span>
            </div>
            <div class="size-bar-track"><div class="size-bar-fill" style="width:${ratio}%;"></div></div>
          </div>
        `;
      } else {
        statsHtml = `<div class="result-stats"><span>${esc(info || 'Ready')}</span><span>•</span><span>${fmtBytes(blob.size)}</span></div>`;
      }

      document.getElementById('pdf-workspace').classList.add('hidden');
      const res = document.getElementById('pdf-result');
      res.innerHTML = `
        <div class="result-check">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
        </div>
        <h2>${esc(title)}</h2>
        <p style="font-size:14px;color:var(--text-muted);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${esc(filename)}</p>
        ${statsHtml}
        ${extraHtml}
        <div class="result-actions">
          <a class="btn-download" href="${this.resultUrl}" download="${esc(filename)}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download ${esc((ext || 'file').toUpperCase())}
          </a>
          <button class="btn-ghost" onclick="PdfTools.resetWorkspace()">Process Another</button>
        </div>
        ${chainHtml}
      `;
      res.classList.remove('hidden');
    },

    /* ---------- File Router ---------- */
    async handleFiles(files) {
      const id = this.activeId;
      try {
        if (id === 'merge-pdf') {
          this.state.files.push(...files);
          this.renderMergePdf();
        } else if (['split-pdf', 'remove-pages', 'extract-pages', 'organize-pdf'].includes(id)) {
          await this.loadPdfForPages(files[0]);
        } else if (id === 'compress-pdf') {
          this.state.files = [files[0]];
          this.renderCompressPdf(files[0]);
        } else if (id === 'repair-pdf') {
          this.state.files = [files[0]];
          this.renderRepairPdf(files[0]);
        } else if (id === 'ocr-pdf') {
          this.state.files = [files[0]];
          await this.runOcrExtract(files[0]);
        } else if (id === 'jpg-to-pdf' || id === 'scan-to-pdf') {
          await this.addImages(files, id === 'scan-to-pdf');
        } else if (id === 'word-to-pdf') {
          await this.loadDocx(files[0]);
        } else if (id === 'powerpoint-to-pdf') {
          await this.loadPptx(files[0]);
        } else if (id === 'excel-to-pdf') {
          await this.loadExcel(files[0]);
        } else if (id === 'html-to-pdf') {
          const text = await files[0].text();
          this.openHtmlWorkspace(text, files[0].name);
        } else if (['pdf-to-jpg', 'pdf-to-word', 'pdf-to-powerpoint', 'pdf-to-excel'].includes(id)) {
          this.state.files = [files[0]];
          await this.renderConvertFromPdf(files[0]);
        }
      } catch (err) {
        window.AudioEngine.hideProgress();
        toast(err.message || 'Could not process this file.', 'error');
      }
    },

    /* ---------- Demo Loader ---------- */
    async loadDemo() {
      const id = this.activeId;
      try {
        if (id === 'merge-pdf') {
          const b1 = await createSamplePdfBytes(2, 'Part 1 — Intro');
          const b2 = await createSamplePdfBytes(2, 'Part 2 — Report');
          this.state.files = [
            new File([b1], 'part_1_intro.pdf', { type: 'application/pdf' }),
            new File([b2], 'part_2_report.pdf', { type: 'application/pdf' }),
          ];
          this.renderMergePdf();
        } else if (['split-pdf', 'remove-pages', 'extract-pages', 'organize-pdf', 'compress-pdf', 'repair-pdf', 'ocr-pdf', 'pdf-to-jpg', 'pdf-to-word', 'pdf-to-powerpoint', 'pdf-to-excel'].includes(id)) {
          const n = ['remove-pages', 'extract-pages', 'organize-pdf'].includes(id) ? 4 : 3;
          const bytes = await createSamplePdfBytes(n);
          const f = new File([bytes], `sample_${n}_pages.pdf`, { type: 'application/pdf' });
          await this.handleFiles([f]);
        } else if (id === 'jpg-to-pdf' || id === 'scan-to-pdf') {
          const f1 = await createSampleImageFile('Document Page 1', '#e5322d');
          const f2 = await createSampleImageFile('Document Page 2', '#2563eb');
          await this.addImages([f1, f2], id === 'scan-to-pdf');
        } else if (id === 'word-to-pdf') {
          this.state.fileName = 'sample_document.docx';
          this.state.previewHtml = `
            <h1 style="margin:0 0 10px;color:#1e3a8a;">Project Proposal — Chao Khanin Tipomia</h1>
            <p style="margin:0 0 12px;">Prepared 100% offline using client-side browser conversion. Zero files uploaded to any external server.</p>
            <h2 style="margin:14px 0 6px;">Key Highlights</h2>
            <ul style="margin:0 0 12px 20px;">
              <li>Audio Studio: Cutter, Merger, Compressor, Converter</li>
              <li>Full PDF Organize, Optimize &amp; Convert Suite</li>
              <li>Private, fast, free, and mobile-ready</li>
            </ul>
            <table style="margin-top:14px;"><tr><th>Module</th><th>Engine</th><th>Privacy</th></tr>
            <tr><td>Audio</td><td>Web Audio + LAME MP3</td><td>100% Local</td></tr>
            <tr><td>PDF</td><td>pdf-lib + PDF.js</td><td>100% Local</td></tr></table>
          `;
          this.renderOfficePreview('Word Document Ready', 'Export to PDF →', 'word');
        } else if (id === 'powerpoint-to-pdf') {
          this.state.fileName = 'sample_deck.pptx';
          this.state.pptSlides = [
            { title: 'Chao Khanin Tipomia', body: ['All-in-One Offline Audio & PDF Studio', 'Zero Uploads • Free Forever • Instant Results'] },
            { title: 'Core Audio Tools', body: ['• Audio Cutter with interactive waveform', '• Audio Merger with crossfade', '• MP3 Compressor up to 97% smaller', '• MP3 ↔ Lossless WAV Converter'] },
            { title: 'Complete PDF Suite', body: ['• Merge, Split, Remove, Extract, Organize & Scan', '• Compress, Repair & OCR Text Extraction', '• JPG, Word, PowerPoint, Excel & HTML ↔ PDF'] },
          ];
          this.renderPptPreview();
        } else if (id === 'excel-to-pdf') {
          this.state.fileName = 'sample_report.xlsx';
          this.state.previewHtml = `
            <h2 style="margin:0 0 12px;">Monthly Summary Report</h2>
            <table>
              <thead><tr><th>Tool Category</th><th>Tools Count</th><th>Offline Status</th><th>Server Cost</th></tr></thead>
              <tbody>
                <tr><td>Audio Studio</td><td>4</td><td>100% Offline</td><td>$0</td></tr>
                <tr><td>Organize PDF</td><td>6</td><td>100% Offline</td><td>$0</td></tr>
                <tr><td>Optimize PDF</td><td>3</td><td>100% Offline</td><td>$0</td></tr>
                <tr><td>Convert to PDF</td><td>5</td><td>100% Offline</td><td>$0</td></tr>
                <tr><td>Convert from PDF</td><td>4</td><td>100% Offline</td><td>$0</td></tr>
                <tr><td><strong>Total</strong></td><td><strong>22</strong></td><td><strong>Ready</strong></td><td><strong>$0</strong></td></tr>
              </tbody>
            </table>
          `;
          this.renderOfficePreview('Spreadsheet Ready', 'Export Table PDF →', 'excel');
        } else if (id === 'html-to-pdf') {
          this.openHtmlWorkspace(
`<div style="font-family:sans-serif;padding:8px;">
  <div style="background:#e5322d;color:#fff;padding:18px 22px;border-radius:10px;margin-bottom:16px;">
    <h1 style="margin:0;font-size:22px;">INVOICE #CKT-2026-001</h1>
    <p style="margin:4px 0 0;opacity:.9;font-size:13px;">Chao Khanin Tipomia — Offline Studio</p>
  </div>
  <p><strong>Billed To:</strong> Valued Client</p>
  <p><strong>Date:</strong> December 25, 2026</p>
  <table style="width:100%;border-collapse:collapse;margin-top:12px;">
    <tr><th style="border:1px solid #cbd5e1;padding:8px;background:#f1f5f9;">Description</th><th style="border:1px solid #cbd5e1;padding:8px;background:#f1f5f9;">Amount</th></tr>
    <tr><td style="border:1px solid #cbd5e1;padding:8px;">Offline Audio &amp; PDF Suite</td><td style="border:1px solid #cbd5e1;padding:8px;">$0.00</td></tr>
    <tr><td style="border:1px solid #cbd5e1;padding:8px;"><strong>Total Due</strong></td><td style="border:1px solid #cbd5e1;padding:8px;"><strong>$0.00</strong></td></tr>
  </table>
</div>`, 'sample_invoice.html');
        }
        toast('Sample loaded!', 'success');
      } catch (err) {
        toast('Failed to generate sample.', 'error');
      }
    },

    /* ---------- 1. MERGE PDF ---------- */
    renderMergePdf() {
      const files = this.state.files;
      const total = files.reduce((a, b) => a + b.size, 0);
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${ICONS.merge}</div>
            <div>
              <div class="file-meta-name">${files.length} PDF file${files.length === 1 ? '' : 's'} queued</div>
              <div class="file-meta-sub">Total input: ${fmtBytes(total)}</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn-ghost" id="mpdf-add">+ Add PDFs</button>
            <button class="btn-ghost" onclick="PdfTools.resetWorkspace()">Clear</button>
          </div>
        </div>
        <div class="workspace-body">
          <div class="track-list">
            ${files.map((f, i) => `
              <div class="track-item">
                <div class="track-index" style="background:var(--tool-accent);">${i + 1}</div>
                <div class="track-info">
                  <div class="track-name">${esc(f.name)}</div>
                  <div class="track-sub">${fmtBytes(f.size)}</div>
                </div>
                <div class="track-actions">
                  <button class="icon-btn" ${i === 0 ? 'disabled' : ''} onclick="PdfTools.moveFile(${i},-1)">↑</button>
                  <button class="icon-btn" ${i === files.length - 1 ? 'disabled' : ''} onclick="PdfTools.moveFile(${i},1)">↓</button>
                  <button class="icon-btn danger" onclick="PdfTools.removeFile(${i})">✕</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Lossless merge — keeps original text, vectors, and resolution.</div>
          <button class="btn-primary" ${files.length < 2 ? 'disabled' : ''} onclick="PdfTools.runMergePdf()">Merge PDF →</button>
        </div>
      `);
      document.getElementById('mpdf-add').onclick = () => {
        const inp = document.createElement('input');
        inp.type = 'file'; inp.accept = '.pdf,application/pdf'; inp.multiple = true;
        inp.onchange = () => { this.state.files.push(...Array.from(inp.files || [])); this.renderMergePdf(); };
        inp.click();
      };
    },
    moveFile(i, d) {
      const t = i + d;
      if (t < 0 || t >= this.state.files.length) return;
      [this.state.files[i], this.state.files[t]] = [this.state.files[t], this.state.files[i]];
      this.renderMergePdf();
    },
    removeFile(i) {
      this.state.files.splice(i, 1);
      if (!this.state.files.length) this.resetWorkspace();
      else this.renderMergePdf();
    },
    async runMergePdf() {
      const jobId = window.AudioEngine.showProgress('Merging PDFs…', `Combining ${this.state.files.length} files`);
      try {
        const { PDFDocument } = window.PDFLib;
        const out = await PDFDocument.create();
        for (let i = 0; i < this.state.files.length; i++) {
          window.AudioEngine.checkJob(jobId);
          const bytes = await this.state.files[i].arrayBuffer();
          const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
          const copied = await out.copyPages(src, src.getPageIndices());
          copied.forEach((p) => out.addPage(p));
          window.AudioEngine.setProgress(((i + 1) / this.state.files.length) * 95);
        }
        const merged = await out.save();
        window.AudioEngine.hideProgress();
        this.showResult({
          title: `Merged ${this.state.files.length} PDFs!`,
          filename: 'chao_khanin_merged.pdf',
          blob: new Blob([merged], { type: 'application/pdf' }),
          ext: 'pdf',
          info: `${out.getPageCount()} pages total`,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Merge failed', 'error');
      }
    },

    /* ---------- 2-5. SPLIT / REMOVE / EXTRACT / ORGANIZE ---------- */
    async loadPdfForPages(file) {
      const jobId = window.AudioEngine.showProgress('Reading PDF Pages…', 'Rendering visual thumbnails');
      const ab = await file.arrayBuffer();
      this.state.files = [file];
      this.state.rawBytes = ab;
      const pdfDoc = await loadPdfDocForRender(ab);
      const count = pdfDoc.numPages;
      const maxThumbs = Math.min(count, 40);
      this.state.pages = [];
      for (let i = 1; i <= count; i++) {
        window.AudioEngine.checkJob(jobId);
        let thumb = '';
        if (i <= maxThumbs) {
          const canvas = await renderPdfPageCanvas(pdfDoc, i, 0.32);
          thumb = canvas.toDataURL('image/jpeg', 0.72);
        }
        this.state.pages.push({ origIndex: i - 1, pageNum: i, thumb, rot: 0, selected: false, remove: false });
        window.AudioEngine.setProgress((i / count) * 98);
      }
      window.AudioEngine.hideProgress();
      this.renderPagesWorkspace();
    },

    renderPagesWorkspace() {
      const id = this.activeId;
      const f = this.state.files[0];
      const pages = this.state.pages;

      let extraControls = '';
      let actionText = 'Save PDF →';
      let note = '';

      if (id === 'split-pdf') {
        extraControls = `
          <div class="controls-grid">
            <div class="field">
              <label>Split Mode</label>
              <select id="split-mode" class="select">
                <option value="range">Custom Range (e.g. 1-2, 3)</option>
                <option value="each">Every single page (ZIP)</option>
                <option value="fixed">Every N pages (ZIP)</option>
              </select>
            </div>
            <div class="field">
              <label>Range or N value</label>
              <input id="split-val" class="input" value="1-${Math.max(1, Math.min(2, pages.length))}" />
            </div>
          </div>
        `;
        actionText = 'Split PDF →';
        note = `Total pages: <strong>${pages.length}</strong>`;
      } else if (id === 'remove-pages') {
        const rmCount = pages.filter((p) => p.remove).length;
        actionText = `Remove ${rmCount} Page${rmCount === 1 ? '' : 's'} →`;
        note = `Click pages to mark red for removal. Keeping <strong>${pages.length - rmCount}</strong> of ${pages.length}.`;
      } else if (id === 'extract-pages') {
        const selCount = pages.filter((p) => p.selected).length;
        actionText = `Extract ${selCount} Page${selCount === 1 ? '' : 's'} →`;
        note = `Click pages to select. Extracting <strong>${selCount}</strong> page${selCount === 1 ? '' : 's'}.`;
      } else if (id === 'organize-pdf') {
        actionText = 'Save Organized PDF →';
        note = `Use ← → to reorder, ↻ to rotate 90°, ✕ to delete (${pages.length} pages).`;
      }

      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${this.map[id].icon}</div>
            <div>
              <div class="file-meta-name">${esc(f.name)}</div>
              <div class="file-meta-sub">${pages.length} pages • ${fmtBytes(f.size)}</div>
            </div>
          </div>
          <button class="btn-ghost" onclick="PdfTools.resetWorkspace()">Change PDF</button>
        </div>
        <div class="workspace-body">
          ${extraControls}
          <div class="pages-grid">
            ${pages.map((p, idx) => {
              const cls = id === 'remove-pages' && p.remove ? 'marked-remove' : (id === 'extract-pages' && p.selected ? 'selected' : '');
              const badge = id === 'remove-pages' && p.remove ? 'DELETE' : (id === 'extract-pages' && p.selected ? 'KEEP' : '');
              return `
                <div class="page-card ${cls}" onclick="PdfTools.onPageClick(${idx})">
                  <span class="page-badge">P${p.pageNum}</span>
                  ${badge ? `<span class="page-status-badge">${badge}</span>` : ''}
                  <div class="page-thumb-box">
                    ${p.thumb ? `<img src="${p.thumb}" alt="Page ${p.pageNum}" style="transform:rotate(${p.rot}deg)" />` : `<span style="font-size:12px;color:#64748b;font-weight:700;">Page ${p.pageNum}</span>`}
                  </div>
                  ${id === 'organize-pdf' ? `
                    <div class="page-controls" onclick="event.stopPropagation()">
                      <button class="icon-btn" ${idx === 0 ? 'disabled' : ''} onclick="PdfTools.movePage(${idx},-1)" title="Move left">←</button>
                      <button class="icon-btn" onclick="PdfTools.rotatePage(${idx})" title="Rotate 90°">↻</button>
                      <button class="icon-btn" ${idx === pages.length - 1 ? 'disabled' : ''} onclick="PdfTools.movePage(${idx},1)" title="Move right">→</button>
                      <button class="icon-btn danger" onclick="PdfTools.deletePage(${idx})" title="Delete">✕</button>
                    </div>
                  ` : `<div class="page-caption">Page ${p.pageNum}</div>`}
                </div>
              `;
            }).join('')}
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">${note}</div>
          <button class="btn-primary" onclick="PdfTools.runPageAction()">${actionText}</button>
        </div>
      `);
    },

    onPageClick(idx) {
      const id = this.activeId;
      if (id === 'remove-pages') {
        this.state.pages[idx].remove = !this.state.pages[idx].remove;
        this.renderPagesWorkspace();
      } else if (id === 'extract-pages') {
        this.state.pages[idx].selected = !this.state.pages[idx].selected;
        this.renderPagesWorkspace();
      }
    },
    movePage(i, d) {
      const t = i + d;
      if (t < 0 || t >= this.state.pages.length) return;
      [this.state.pages[i], this.state.pages[t]] = [this.state.pages[t], this.state.pages[i]];
      this.renderPagesWorkspace();
    },
    rotatePage(i) {
      this.state.pages[i].rot = (this.state.pages[i].rot + 90) % 360;
      this.renderPagesWorkspace();
    },
    deletePage(i) {
      if (this.state.pages.length <= 1) { toast('Cannot delete the last page.', 'error'); return; }
      this.state.pages.splice(i, 1);
      this.renderPagesWorkspace();
    },

    async runPageAction() {
      const id = this.activeId;
      const f = this.state.files[0];
      const { PDFDocument, degrees } = window.PDFLib;
      const jobId = window.AudioEngine.showProgress('Building PDF…', 'Applying page changes locally');
      try {
        const src = await PDFDocument.load(this.state.rawBytes, { ignoreEncryption: true });

        if (id === 'split-pdf') {
          const mode = document.getElementById('split-mode').value;
          const val = document.getElementById('split-val').value;
          if (mode === 'range') {
            const nums = parseRanges(val, src.getPageCount());
            if (!nums.length) throw new Error('Enter valid page numbers like 1-2, 4');
            const out = await PDFDocument.create();
            const copied = await out.copyPages(src, nums.map((n) => n - 1));
            copied.forEach((p) => out.addPage(p));
            const bytes = await out.save();
            window.AudioEngine.hideProgress();
            return this.showResult({
              title: 'PDF split ready!',
              filename: `${safeName(f.name)}_split.pdf`,
              blob: new Blob([bytes], { type: 'application/pdf' }),
              ext: 'pdf',
              info: `${nums.length} pages extracted`,
            });
          } else {
            const step = mode === 'each' ? 1 : Math.max(1, parseInt(val, 10) || 1);
            const zip = new window.JSZip();
            const total = src.getPageCount();
            let part = 1;
            for (let i = 0; i < total; i += step) {
              const indices = [];
              for (let j = i; j < Math.min(total, i + step); j++) indices.push(j);
              const out = await PDFDocument.create();
              const copied = await out.copyPages(src, indices);
              copied.forEach((p) => out.addPage(p));
              zip.file(`${safeName(f.name)}_part${part}.pdf`, await out.save());
              part += 1;
              window.AudioEngine.setProgress(((i + step) / total) * 90);
            }
            const zblob = await zip.generateAsync({ type: 'blob' });
            window.AudioEngine.hideProgress();
            return this.showResult({
              title: `Split into ${part - 1} PDFs!`,
              filename: `${safeName(f.name)}_split_files.zip`,
              blob: zblob,
              ext: 'zip',
              info: `${part - 1} PDFs inside ZIP`,
            });
          }
        }

        let keepPages = this.state.pages;
        if (id === 'remove-pages') keepPages = this.state.pages.filter((p) => !p.remove);
        if (id === 'extract-pages') keepPages = this.state.pages.filter((p) => p.selected);
        if (!keepPages.length) throw new Error('Select at least 1 page to keep.');

        const out = await PDFDocument.create();
        const copied = await out.copyPages(src, keepPages.map((p) => p.origIndex));
        copied.forEach((page, i) => {
          if (keepPages[i].rot) {
            const cur = page.getRotation().angle || 0;
            page.setRotation(degrees((cur + keepPages[i].rot) % 360));
          }
          out.addPage(page);
        });
        const bytes = await out.save();
        window.AudioEngine.hideProgress();
        this.showResult({
          title: 'PDF updated successfully!',
          filename: `${safeName(f.name)}_${id.replace('-pdf', '')}.pdf`,
          blob: new Blob([bytes], { type: 'application/pdf' }),
          ext: 'pdf',
          info: `${keepPages.length} pages`,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Operation failed', 'error');
      }
    },

    /* ---------- 6. COMPRESS PDF ---------- */
    renderCompressPdf(file) {
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${ICONS.compress}</div>
            <div>
              <div class="file-meta-name">${esc(file.name)}</div>
              <div class="file-meta-sub">${fmtBytes(file.size)}</div>
            </div>
          </div>
          <button class="btn-ghost" onclick="PdfTools.resetWorkspace()">Change PDF</button>
        </div>
        <div class="workspace-body">
          <div class="preset-grid">
            <button class="preset-card" data-cp="extreme" onclick="PdfTools.setCompPreset('extreme')">
              <div class="preset-head"><span class="preset-title">Extreme</span></div>
              <div class="preset-dots"><span class="preset-dot filled"></span><span class="preset-dot filled"></span><span class="preset-dot filled"></span></div>
              <div class="preset-desc">Maximum size reduction. Great for portals &amp; WhatsApp.</div>
              <div class="preset-spec">1.0× DPI • JPEG 45%</div>
            </button>
            <button class="preset-card active" data-cp="recommended" onclick="PdfTools.setCompPreset('recommended')">
              <div class="preset-head"><span class="preset-title">Recommended</span><span class="preset-badge">Best</span></div>
              <div class="preset-dots"><span class="preset-dot filled"></span><span class="preset-dot filled"></span><span class="preset-dot"></span></div>
              <div class="preset-desc">Balanced readability and compact size.</div>
              <div class="preset-spec">1.35× DPI • JPEG 68%</div>
            </button>
            <button class="preset-card" data-cp="less" onclick="PdfTools.setCompPreset('less')">
              <div class="preset-head"><span class="preset-title">Less</span></div>
              <div class="preset-dots"><span class="preset-dot filled"></span><span class="preset-dot"></span><span class="preset-dot"></span></div>
              <div class="preset-desc">Crisp quality with moderate compression.</div>
              <div class="preset-spec">1.8× DPI • JPEG 84%</div>
            </button>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Compresses PDF pages offline via optimized JPEG re-encoding.</div>
          <button class="btn-primary" onclick="PdfTools.runCompressPdf()">Compress PDF →</button>
        </div>
      `);
    },
    setCompPreset(p) {
      this.state.preset = p;
      document.querySelectorAll('[data-cp]').forEach((el) => el.classList.toggle('active', el.dataset.cp === p));
    },
    async runCompressPdf() {
      const f = this.state.files[0];
      const presets = {
        extreme: { scale: 1.0, q: 0.45 },
        recommended: { scale: 1.35, q: 0.68 },
        less: { scale: 1.8, q: 0.84 },
      };
      const cfg = presets[this.state.preset] || presets.recommended;
      const jobId = window.AudioEngine.showProgress('Compressing PDF…', 'Optimizing pages offline');
      try {
        const ab = await f.arrayBuffer();
        const pdfDoc = await loadPdfDocForRender(ab);
        const { PDFDocument } = window.PDFLib;
        const out = await PDFDocument.create();
        for (let i = 1; i <= pdfDoc.numPages; i++) {
          window.AudioEngine.checkJob(jobId);
          const canvas = await renderPdfPageCanvas(pdfDoc, i, cfg.scale);
          const jpg = await out.embedJpg(canvas.toDataURL('image/jpeg', cfg.q));
          const page = await pdfDoc.getPage(i);
          const vp = page.getViewport({ scale: 1 });
          const newPage = out.addPage([vp.width, vp.height]);
          newPage.drawImage(jpg, { x: 0, y: 0, width: vp.width, height: vp.height });
          window.AudioEngine.setProgress((i / pdfDoc.numPages) * 95);
          await new Promise((r) => setTimeout(r, 0));
        }
        const rasterBytes = await out.save({ useObjectStreams: true });
        let finalBytes = rasterBytes;
        let noteHtml = '';
        if (rasterBytes.byteLength >= f.size) {
          try {
            const origDoc = await PDFDocument.load(ab, { ignoreEncryption: true });
            const optBytes = await origDoc.save({ useObjectStreams: true });
            finalBytes = optBytes.byteLength < f.size ? optBytes : new Uint8Array(ab);
            noteHtml = `<div class="info-note-banner" style="max-width:520px;margin:12px auto 0;text-align:left;">This PDF is already highly compact (pure text/vector), so lossless optimization was kept instead of inflating it with images.</div>`;
          } catch (_) {
            finalBytes = new Uint8Array(ab);
          }
        }
        window.AudioEngine.hideProgress();
        this.showResult({
          title: finalBytes.byteLength < f.size ? 'PDF compressed!' : 'PDF is already optimized!',
          filename: `${safeName(f.name)}_compressed.pdf`,
          blob: new Blob([finalBytes], { type: 'application/pdf' }),
          ext: 'pdf',
          origSize: f.size,
          showSavings: true,
          extraHtml: noteHtml,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Compression failed', 'error');
      }
    },

    /* ---------- 7. REPAIR PDF ---------- */
    renderRepairPdf(file) {
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${ICONS.repair}</div>
            <div><div class="file-meta-name">${esc(file.name)}</div><div class="file-meta-sub">${fmtBytes(file.size)}</div></div>
          </div>
          <button class="btn-ghost" onclick="PdfTools.resetWorkspace()">Change PDF</button>
        </div>
        <div class="workspace-body">
          <div class="info-note-banner">Rebuilds cross-reference (XRef) tables, strips broken metadata streams, and re-serializes every recoverable page into a clean PDF document.</div>
        </div>
        <div class="action-bar">
          <div class="action-note">100% local recovery attempt — original file is untouched.</div>
          <button class="btn-primary" onclick="PdfTools.runRepairPdf()">Repair PDF →</button>
        </div>
      `);
    },
    async runRepairPdf() {
      const f = this.state.files[0];
      const jobId = window.AudioEngine.showProgress('Repairing PDF…', 'Rebuilding structure & XRef table');
      try {
        const ab = await f.arrayBuffer();
        const { PDFDocument } = window.PDFLib;
        let report = '';
        let outBytes;
        try {
          const doc = await PDFDocument.load(ab, { ignoreEncryption: true, throwOnInvalidObject: false });
          const clean = await PDFDocument.create();
          const copied = await clean.copyPages(doc, doc.getPageIndices());
          copied.forEach((p) => clean.addPage(p));
          outBytes = await clean.save({ useObjectStreams: false });
          report = `Rebuilt clean XRef table • Recovered ${clean.getPageCount()} pages`;
        } catch (_) {
          // Fallback: rasterize recoverable pages via PDF.js
          const pdfDoc = await loadPdfDocForRender(ab);
          const clean = await PDFDocument.create();
          for (let i = 1; i <= pdfDoc.numPages; i++) {
            const c = await renderPdfPageCanvas(pdfDoc, i, 1.5);
            const img = await clean.embedJpg(c.toDataURL('image/jpeg', 0.88));
            const vp = (await pdfDoc.getPage(i)).getViewport({ scale: 1 });
            clean.addPage([vp.width, vp.height]).drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
            window.AudioEngine.setProgress((i / pdfDoc.numPages) * 95);
          }
          outBytes = await clean.save();
          report = `Deep visual rebuild • Recovered ${clean.getPageCount()} pages`;
        }
        window.AudioEngine.hideProgress();
        this.showResult({
          title: 'PDF repaired!',
          filename: `${safeName(f.name)}_repaired.pdf`,
          blob: new Blob([outBytes], { type: 'application/pdf' }),
          ext: 'pdf',
          info: report,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        if (!err.isCancel) toast('File is too corrupted for offline repair.', 'error');
      }
    },

    /* ---------- 8. OCR PDF ---------- */
    async runOcrExtract(file) {
      const jobId = window.AudioEngine.showProgress('Scanning PDF Text…', 'Extracting embedded text layers');
      try {
        const ab = await file.arrayBuffer();
        const pages = await extractLinesFromPdf(ab);
        let text = '';
        let totalWords = 0;
        pages.forEach((p) => {
          text += `=== Page ${p.pageNum} ===\n`;
          p.rows.forEach((r) => {
            const line = r.join(' ').trim();
            if (line) {
              text += line + '\n';
              totalWords += line.split(/\s+/).length;
            }
          });
          text += '\n';
        });
        window.AudioEngine.hideProgress();
        this.state.ocrText = text.trim();
        this.showWorkspace(`
          <div class="workspace-topbar">
            <div class="file-summary">
              <div class="file-badge">${ICONS.ocr}</div>
              <div><div class="file-meta-name">${esc(file.name)}</div><div class="file-meta-sub">${pages.length} pages • ${totalWords} words found</div></div>
            </div>
            <button class="btn-ghost" onclick="PdfTools.resetWorkspace()">Change PDF</button>
          </div>
          <div class="workspace-body">
            ${totalWords < 5 ? `<div class="info-note-banner">This PDF appears to be a scanned/image-only file with little embedded text. You can type or paste recognized text below and export a clean searchable PDF (for automatic AI image OCR of photos, a server or Tesseract WASM language pack is needed).</div>` : `<div class="info-note-banner">Extracted <strong>${totalWords} words</strong> from ${pages.length} pages. Edit below if needed, then download TXT or a clean searchable PDF.</div>`}
            <textarea id="ocr-textarea" class="code-textarea" style="min-height:260px;">${esc(this.state.ocrText)}</textarea>
          </div>
          <div class="action-bar">
            <button class="btn-ghost" onclick="PdfTools.downloadOcrTxt()">Download .TXT</button>
            <button class="btn-primary" onclick="PdfTools.downloadOcrPdf()">Save Searchable PDF →</button>
          </div>
        `);
      } catch (err) {
        window.AudioEngine.hideProgress();
        toast(err.message || 'Text extraction failed', 'error');
      }
    },
    downloadOcrTxt() {
      const text = document.getElementById('ocr-textarea').value;
      const f = this.state.files[0];
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `${safeName(f.name)}_text.txt`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('TXT downloaded!', 'success');
    },
    async downloadOcrPdf() {
      const text = document.getElementById('ocr-textarea').value || '(empty)';
      const f = this.state.files[0];
      const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
      const pdf = await PDFDocument.create();
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      const lines = text.split('\n');
      let page = pdf.addPage([595.28, 841.89]);
      let y = 795;
      lines.forEach((raw) => {
        const clean = raw.replace(/[^\x20-\x7E]/g, ' ');
        const chunks = clean.match(/.{1,88}(\s|$)/g) || [''];
        chunks.forEach((line) => {
          if (y < 48) { page = pdf.addPage([595.28, 841.89]); y = 795; }
          page.drawText(line.trimEnd(), { x: 42, y, size: 10.5, font, color: rgb(0.1, 0.12, 0.16) });
          y -= 15;
        });
      });
      const bytes = await pdf.save();
      this.showResult({
        title: 'Searchable PDF created!',
        filename: `${safeName(f.name)}_ocr.pdf`,
        blob: new Blob([bytes], { type: 'application/pdf' }),
        ext: 'pdf',
        info: `${pdf.getPageCount()} searchable pages`,
      });
    },

    /* ---------- 9 & 10. JPG TO PDF & SCAN TO PDF ---------- */
    async addImages(files, isScan = false) {
      for (const f of files) {
        if (!f.type.startsWith('image/')) continue;
        const url = await new Promise((res) => {
          const fr = new FileReader();
          fr.onload = () => res(fr.result);
          fr.readAsDataURL(f);
        });
        this.state.images.push({ name: f.name, dataUrl: url, size: f.size, rot: 0, filter: isScan ? 'bw' : 'none' });
      }
      this.renderImagesWorkspace(isScan);
    },

    async startCameraMode() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        this.camStream = stream;
        this.renderImagesWorkspace(true, true);
        const video = document.getElementById('scan-video');
        if (video) { video.srcObject = stream; video.play().catch(() => {}); }
      } catch (_) {
        toast('Camera permission denied or unavailable. Please upload photos instead.', 'error');
      }
    },

    captureScan() {
      const video = document.getElementById('scan-video');
      if (!video || !video.videoWidth) return;
      const c = document.createElement('canvas');
      c.width = video.videoWidth; c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0);
      const url = c.toDataURL('image/jpeg', 0.92);
      this.state.images.push({ name: `scan_${this.state.images.length + 1}.jpg`, dataUrl: url, size: url.length, rot: 0, filter: 'bw' });
      this.renderImagesWorkspace(true, true);
      const v2 = document.getElementById('scan-video');
      if (v2 && this.camStream) { v2.srcObject = this.camStream; v2.play().catch(() => {}); }
      toast('Scan captured!', 'success');
    },

    renderImagesWorkspace(isScan = false, showCam = false) {
      const imgs = this.state.images;
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${isScan ? ICONS.scan : ICONS.image}</div>
            <div>
              <div class="file-meta-name">${imgs.length} image${imgs.length === 1 ? '' : 's'} ready</div>
              <div class="file-meta-sub">${isScan ? 'Scan to PDF mode' : 'Convert images to PDF'}</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn-ghost" id="img-add-btn">+ Add Images</button>
            <button class="btn-ghost" onclick="PdfTools.resetWorkspace()">Clear</button>
          </div>
        </div>
        <div class="workspace-body">
          ${showCam ? `
            <div class="camera-box">
              <video id="scan-video" autoplay playsinline muted></video>
              <div style="display:flex;gap:10px;">
                <button class="btn-primary" onclick="PdfTools.captureScan()">📸 Capture Page</button>
                <button class="btn-ghost" onclick="PdfTools.stopCamera();PdfTools.renderImagesWorkspace(true,false);">Close Camera</button>
              </div>
            </div>
          ` : ''}
          <div class="pages-grid">
            ${imgs.map((im, i) => `
              <div class="page-card">
                <span class="page-badge">${i + 1}</span>
                <div class="page-thumb-box">
                  <img src="${im.dataUrl}" style="transform:rotate(${im.rot}deg);filter:${im.filter === 'bw' ? 'grayscale(1) contrast(1.45)' : 'none'}" alt="${esc(im.name)}" />
                </div>
                <div class="page-controls">
                  <button class="icon-btn" ${i === 0 ? 'disabled' : ''} onclick="PdfTools.moveImg(${i},-1)">←</button>
                  <button class="icon-btn" onclick="PdfTools.rotImg(${i})" title="Rotate">↻</button>
                  ${isScan ? `<button class="icon-btn" onclick="PdfTools.toggleImgFilter(${i})" title="Toggle B&W">◐</button>` : ''}
                  <button class="icon-btn" ${i === imgs.length - 1 ? 'disabled' : ''} onclick="PdfTools.moveImg(${i},1)">→</button>
                  <button class="icon-btn danger" onclick="PdfTools.delImg(${i})">✕</button>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="controls-grid">
            <div class="field">
              <label>Page Size</label>
              <select id="img-pdf-size" class="select">
                <option value="a4" selected>A4 (210 × 297 mm)</option>
                <option value="letter">US Letter</option>
                <option value="fit">Fit to Image</option>
              </select>
            </div>
            <div class="field">
              <label>Orientation</label>
              <select id="img-pdf-orient" class="select">
                <option value="portrait" selected>Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>
            <div class="field">
              <label>Margin (pt)</label>
              <select id="img-pdf-margin" class="select">
                <option value="0">No margin (0)</option>
                <option value="24" selected>Small (24)</option>
                <option value="48">Large (48)</option>
              </select>
            </div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Click ↻ to rotate${isScan ? ', ◐ to toggle crisp B&W scan filter' : ''}.</div>
          <button class="btn-primary" ${imgs.length === 0 ? 'disabled' : ''} onclick="PdfTools.runImagesToPdf()">Create PDF →</button>
        </div>
      `);
      document.getElementById('img-add-btn').onclick = () => {
        const inp = document.createElement('input');
        inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
        inp.onchange = () => this.addImages(Array.from(inp.files || []), isScan);
        inp.click();
      };
    },
    moveImg(i, d) {
      const t = i + d; if (t < 0 || t >= this.state.images.length) return;
      [this.state.images[i], this.state.images[t]] = [this.state.images[t], this.state.images[i]];
      this.renderImagesWorkspace(this.activeId === 'scan-to-pdf');
    },
    rotImg(i) { this.state.images[i].rot = (this.state.images[i].rot + 90) % 360; this.renderImagesWorkspace(this.activeId === 'scan-to-pdf'); },
    toggleImgFilter(i) { this.state.images[i].filter = this.state.images[i].filter === 'bw' ? 'none' : 'bw'; this.renderImagesWorkspace(true); },
    delImg(i) { this.state.images.splice(i, 1); if (!this.state.images.length) this.resetWorkspace(); else this.renderImagesWorkspace(this.activeId === 'scan-to-pdf'); },

    async runImagesToPdf() {
      const size = document.getElementById('img-pdf-size').value;
      const orient = document.getElementById('img-pdf-orient').value;
      const margin = parseInt(document.getElementById('img-pdf-margin').value, 10) || 0;
      const jobId = window.AudioEngine.showProgress('Creating PDF…', `Embedding ${this.state.images.length} images`);
      try {
        const { PDFDocument } = window.PDFLib;
        const pdf = await PDFDocument.create();
        for (let i = 0; i < this.state.images.length; i++) {
          const item = this.state.images[i];
          const imgEl = await new Promise((res, rej) => {
            const el = new Image(); el.onload = () => res(el); el.onerror = rej; el.src = item.dataUrl;
          });
          const swap = item.rot % 180 !== 0;
          const cw = swap ? imgEl.height : imgEl.width;
          const ch = swap ? imgEl.width : imgEl.height;
          const c = document.createElement('canvas'); c.width = cw; c.height = ch;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
          if (item.filter === 'bw') ctx.filter = 'grayscale(1) contrast(1.45)';
          ctx.translate(cw / 2, ch / 2);
          ctx.rotate((item.rot * Math.PI) / 180);
          ctx.drawImage(imgEl, -imgEl.width / 2, -imgEl.height / 2);
          const jpg = await pdf.embedJpg(c.toDataURL('image/jpeg', 0.9));

          let pw = size === 'letter' ? 612 : 595.28;
          let ph = size === 'letter' ? 792 : 841.89;
          if (orient === 'landscape' && size !== 'fit') [pw, ph] = [ph, pw];
          if (size === 'fit') { pw = cw * 0.75 + margin * 2; ph = ch * 0.75 + margin * 2; }
          const page = pdf.addPage([pw, ph]);
          const maxW = pw - margin * 2; const maxH = ph - margin * 2;
          const ratio = Math.min(maxW / cw, maxH / ch);
          const dw = cw * ratio; const dh = ch * ratio;
          page.drawImage(jpg, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
          window.AudioEngine.setProgress(((i + 1) / this.state.images.length) * 95);
        }
        const bytes = await pdf.save();
        window.AudioEngine.hideProgress();
        this.showResult({
          title: 'PDF created from images!',
          filename: this.activeId === 'scan-to-pdf' ? 'scanned_document.pdf' : 'images_to_pdf.pdf',
          blob: new Blob([bytes], { type: 'application/pdf' }),
          ext: 'pdf',
          info: `${pdf.getPageCount()} pages`,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        toast(err.message || 'Image to PDF failed', 'error');
      }
    },

    /* ---------- 11-14. WORD / PPT / EXCEL / HTML TO PDF ---------- */
    async loadDocx(file) {
      const ab = await file.arrayBuffer();
      const result = await window.mammoth.convertToHtml({ arrayBuffer: ab });
      this.state.fileName = file.name;
      this.state.previewHtml = result.value || '<p>(Empty document)</p>';
      this.renderOfficePreview('Word Document Preview', 'Convert Word to PDF →', 'word');
    },

    async loadExcel(file) {
      const ab = await file.arrayBuffer();
      const wb = window.XLSX.read(ab, { type: 'array' });
      let html = '';
      wb.SheetNames.forEach((name) => {
        const ws = wb.Sheets[name];
        html += `<h3 style="margin:12px 0 6px;">Sheet: ${esc(name)}</h3>` + window.XLSX.utils.sheet_to_html(ws);
      });
      this.state.fileName = file.name;
      this.state.previewHtml = html;
      this.renderOfficePreview('Excel Sheet Preview', 'Convert Excel to PDF →', 'excel');
    },

    renderOfficePreview(title, btnLabel, kind) {
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${ICONS[kind]}</div>
            <div><div class="file-meta-name">${esc(this.state.fileName || 'document')}</div><div class="file-meta-sub">${esc(title)}</div></div>
          </div>
          <button class="btn-ghost" onclick="PdfTools.resetWorkspace()">Change file</button>
        </div>
        <div class="workspace-body">
          <div id="office-render-box" class="doc-preview-frame">${this.state.previewHtml}</div>
          <div class="controls-grid">
            <div class="field">
              <label>Orientation</label>
              <select id="office-orient" class="select">
                <option value="portrait" ${kind === 'word' ? 'selected' : ''}>Portrait</option>
                <option value="landscape" ${kind === 'excel' ? 'selected' : ''}>Landscape</option>
              </select>
            </div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Rendered locally via ${kind === 'word' ? 'Mammoth.js' : 'SheetJS'} + html2canvas.</div>
          <button class="btn-primary" onclick="PdfTools.runOfficeToPdf()">${esc(btnLabel)}</button>
        </div>
      `);
    },

    async runOfficeToPdf() {
      const box = document.getElementById('office-render-box');
      const landscape = document.getElementById('office-orient').value === 'landscape';
      const oldMax = box.style.maxHeight; const oldOv = box.style.overflow;
      box.style.maxHeight = 'none'; box.style.overflow = 'visible';
      const jobId = window.AudioEngine.showProgress('Converting to PDF…', 'Rendering document pages');
      try {
        const blob = await htmlElementToMultiPagePdf(box, { landscape, margin: 22 }, jobId);
        box.style.maxHeight = oldMax; box.style.overflow = oldOv;
        window.AudioEngine.hideProgress();
        this.showResult({
          title: 'Converted to PDF!',
          filename: `${safeName(this.state.fileName)}.pdf`,
          blob,
          ext: 'pdf',
          info: landscape ? 'PDF Landscape' : 'PDF Portrait',
        });
      } catch (err) {
        box.style.maxHeight = oldMax; box.style.overflow = oldOv;
        window.AudioEngine.hideProgress();
        toast(err.message || 'Conversion failed', 'error');
      }
    },

    async loadPptx(file) {
      const zip = await window.JSZip.loadAsync(await file.arrayBuffer());
      const slideNames = Object.keys(zip.files)
        .filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
        .sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10));
      const slides = [];
      for (const sname of slideNames) {
        const xml = await zip.files[sname].async('string');
        const parser = new DOMParser();
        const doc = parser.parseFromString(xml, 'application/xml');
        const texts = Array.from(doc.getElementsByTagNameNS('*', 't')).map((n) => n.textContent.trim()).filter(Boolean);
        slides.push({ title: texts[0] || `Slide ${slides.length + 1}`, body: texts.slice(1) });
      }
      this.state.fileName = file.name;
      this.state.pptSlides = slides;
      this.renderPptPreview();
    },

    renderPptPreview() {
      const slides = this.state.pptSlides;
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${ICONS.ppt}</div>
            <div><div class="file-meta-name">${esc(this.state.fileName || 'deck.pptx')}</div><div class="file-meta-sub">${slides.length} slide${slides.length === 1 ? '' : 's'} extracted</div></div>
          </div>
          <button class="btn-ghost" onclick="PdfTools.resetWorkspace()">Change PPTX</button>
        </div>
        <div class="workspace-body">
          <div class="info-note-banner">Note: Offline PPTX parser extracts slide titles and text into clean landscape PDF slides.</div>
          <div class="doc-preview-frame" style="background:#f8fafc;">
            ${slides.map((s, i) => `
              <div style="background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:18px;margin-bottom:12px;">
                <div style="font-size:11px;font-weight:700;color:#ea580c;margin-bottom:4px;">SLIDE ${i + 1}</div>
                <div style="font-size:18px;font-weight:800;margin-bottom:8px;">${esc(s.title)}</div>
                <div style="font-size:13px;color:#334155;">${s.body.map((b) => `<div style="margin-bottom:3px;">${esc(b)}</div>`).join('')}</div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Exports landscape widescreen PDF slides.</div>
          <button class="btn-primary" onclick="PdfTools.runPptxToPdf()">Convert Slides to PDF →</button>
        </div>
      `);
    },

    async runPptxToPdf() {
      const jobId = window.AudioEngine.showProgress('Converting PPTX to PDF…', 'Creating landscape slides');
      try {
        const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
        const pdf = await PDFDocument.create();
        const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
        const font = await pdf.embedFont(StandardFonts.Helvetica);
        this.state.pptSlides.forEach((s, i) => {
          const page = pdf.addPage([841.89, 473.56]); // 16:9 slide
          page.drawRectangle({ x: 0, y: 400, width: 841.89, height: 73.56, color: rgb(0.92, 0.35, 0.05) });
          page.drawText(String(s.title).replace(/[^\x20-\x7E]/g, ' ').slice(0, 62), { x: 42, y: 426, size: 24, font: bold, color: rgb(1, 1, 1) });
          let y = 355;
          s.body.forEach((line) => {
            const clean = String(line).replace(/[^\x20-\x7E]/g, ' ');
            const chunks = clean.match(/.{1,82}(\s|$)/g) || [''];
            chunks.forEach((c) => {
              if (y > 40) { page.drawText(c.trimEnd(), { x: 46, y, size: 15, font, color: rgb(0.12, 0.16, 0.24) }); y -= 24; }
            });
          });
          page.drawText(`Slide ${i + 1} / ${this.state.pptSlides.length}`, { x: 740, y: 20, size: 10, font, color: rgb(0.5, 0.55, 0.65) });
        });
        const bytes = await pdf.save();
        window.AudioEngine.hideProgress();
        this.showResult({
          title: 'PowerPoint converted to PDF!',
          filename: `${safeName(this.state.fileName)}.pdf`,
          blob: new Blob([bytes], { type: 'application/pdf' }),
          ext: 'pdf',
          info: `${pdf.getPageCount()} widescreen slides`,
        });
      } catch (err) {
        window.AudioEngine.hideProgress();
        toast(err.message || 'PPTX conversion failed', 'error');
      }
    },

    openHtmlWorkspace(html = '', name = 'webpage.html') {
      this.state.fileName = name;
      this.state.htmlText = html;
      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${ICONS.html}</div>
            <div><div class="file-meta-name">${esc(name)}</div><div class="file-meta-sub">HTML Editor &amp; Live Preview</div></div>
          </div>
          <button class="btn-ghost" onclick="PdfTools.resetWorkspace()">Reset</button>
        </div>
        <div class="workspace-body">
          <div class="field" style="margin-bottom:14px;">
            <label>HTML Markup</label>
            <textarea id="html-source-input" class="code-textarea">${esc(html)}</textarea>
          </div>
          <div class="field">
            <label>Live Preview</label>
            <div id="html-preview-box" class="doc-preview-frame">${html}</div>
          </div>
        </div>
        <div class="action-bar">
          <div class="action-note">Preview updates automatically as you type.</div>
          <button class="btn-primary" onclick="PdfTools.runHtmlToPdf()">Convert HTML to PDF →</button>
        </div>
      `);
      document.getElementById('html-source-input').addEventListener('input', (e) => {
        document.getElementById('html-preview-box').innerHTML = e.target.value;
      });
    },

    async runHtmlToPdf() {
      const box = document.getElementById('html-preview-box');
      const oldMax = box.style.maxHeight; const oldOv = box.style.overflow;
      box.style.maxHeight = 'none'; box.style.overflow = 'visible';
      const jobId = window.AudioEngine.showProgress('Converting HTML to PDF…', 'Rendering page layout');
      try {
        const blob = await htmlElementToMultiPagePdf(box, { landscape: false, margin: 22 }, jobId);
        box.style.maxHeight = oldMax; box.style.overflow = oldOv;
        window.AudioEngine.hideProgress();
        this.showResult({
          title: 'HTML converted to PDF!',
          filename: `${safeName(this.state.fileName)}.pdf`,
          blob,
          ext: 'pdf',
          info: 'PDF Portrait',
        });
      } catch (err) {
        box.style.maxHeight = oldMax; box.style.overflow = oldOv;
        window.AudioEngine.hideProgress();
        toast(err.message || 'HTML conversion failed', 'error');
      }
    },

    /* ---------- 15-18. CONVERT FROM PDF ---------- */
    async renderConvertFromPdf(file) {
      const id = this.activeId;
      const ab = await file.arrayBuffer();
      this.state.rawBytes = ab;
      const pdfDoc = await loadPdfDocForRender(ab);
      const count = pdfDoc.numPages;

      let controls = '';
      let btn = 'Convert Now →';
      if (id === 'pdf-to-jpg') {
        controls = `
          <div class="controls-grid">
            <div class="field">
              <label>Image Quality (DPI Scale)</label>
              <select id="p2j-scale" class="select">
                <option value="1.5">Normal (1.5×)</option>
                <option value="2" selected>High (2× HD)</option>
                <option value="3">Ultra (3× Print)</option>
              </select>
            </div>
            <div class="field">
              <label>JPEG Quality</label>
              <select id="p2j-q" class="select">
                <option value="0.78">Compact (78%)</option>
                <option value="0.9" selected>High (90%)</option>
                <option value="0.96">Max (96%)</option>
              </select>
            </div>
          </div>
        `;
        btn = `Convert ${count} Page${count === 1 ? '' : 's'} to JPG →`;
      } else if (id === 'pdf-to-word') {
        btn = 'Convert to .DOCX →';
      } else if (id === 'pdf-to-powerpoint') {
        btn = 'Convert to .PPTX →';
      } else if (id === 'pdf-to-excel') {
        btn = 'Convert to .XLSX →';
      }

      this.showWorkspace(`
        <div class="workspace-topbar">
          <div class="file-summary">
            <div class="file-badge">${this.map[id].icon}</div>
            <div><div class="file-meta-name">${esc(file.name)}</div><div class="file-meta-sub">${count} pages • ${fmtBytes(file.size)}</div></div>
          </div>
          <button class="btn-ghost" onclick="PdfTools.resetWorkspace()">Change PDF</button>
        </div>
        <div class="workspace-body">
          ${controls}
          <div class="info-note-banner">Ready to convert <strong>${count} page${count === 1 ? '' : 's'}</strong> locally using ${id === 'pdf-to-jpg' ? 'PDF.js high-DPI renderer' : id === 'pdf-to-word' ? 'docx builder' : id === 'pdf-to-powerpoint' ? 'PptxGenJS' : 'SheetJS (.xlsx)'}.</div>
        </div>
        <div class="action-bar">
          <div class="action-note">100% private offline conversion.</div>
          <button class="btn-primary" onclick="PdfTools.runConvertFromPdf()">${btn}</button>
        </div>
      `);
    },

    async runConvertFromPdf() {
      const id = this.activeId;
      const f = this.state.files[0];
      const jobId = window.AudioEngine.showProgress(`Converting ${f.name}…`, 'Processing offline');
      try {
        if (id === 'pdf-to-jpg') {
          const scale = parseFloat(document.getElementById('p2j-scale').value) || 2;
          const q = parseFloat(document.getElementById('p2j-q').value) || 0.9;
          const pdfDoc = await loadPdfDocForRender(this.state.rawBytes);
          if (pdfDoc.numPages === 1) {
            const c = await renderPdfPageCanvas(pdfDoc, 1, scale);
            const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
            window.AudioEngine.hideProgress();
            return this.showResult({ title: 'Page converted to JPG!', filename: `${safeName(f.name)}.jpg`, blob, ext: 'jpg', info: '1 JPG image' });
          }
          const zip = new window.JSZip();
          for (let i = 1; i <= pdfDoc.numPages; i++) {
            window.AudioEngine.checkJob(jobId);
            const c = await renderPdfPageCanvas(pdfDoc, i, scale);
            const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
            zip.file(`${safeName(f.name)}_page_${i}.jpg`, blob);
            window.AudioEngine.setProgress((i / pdfDoc.numPages) * 92);
          }
          const zblob = await zip.generateAsync({ type: 'blob' });
          window.AudioEngine.hideProgress();
          return this.showResult({ title: `Converted ${pdfDoc.numPages} pages to JPG!`, filename: `${safeName(f.name)}_images.zip`, blob: zblob, ext: 'zip', info: `${pdfDoc.numPages} JPGs in ZIP` });
        }

        if (id === 'pdf-to-word') {
          const pages = await extractLinesFromPdf(this.state.rawBytes);
          const { Document, Packer, Paragraph, HeadingLevel, TextRun } = window.docx;
          const children = [];
          pages.forEach((p, idx) => {
            children.push(new Paragraph({ text: `Page ${p.pageNum}`, heading: HeadingLevel.HEADING_2 }));
            p.rows.forEach((row) => {
              children.push(new Paragraph({ children: [new TextRun(row.join(' '))] }));
            });
            if (idx < pages.length - 1) children.push(new Paragraph({ text: '' }));
          });
          const doc = new Document({ sections: [{ children }] });
          const blob = await Packer.toBlob(doc);
          window.AudioEngine.hideProgress();
          return this.showResult({ title: 'Converted to Word (.DOCX)!', filename: `${safeName(f.name)}.docx`, blob, ext: 'docx', info: `${pages.length} pages exported` });
        }

        if (id === 'pdf-to-powerpoint') {
          const pdfDoc = await loadPdfDocForRender(this.state.rawBytes);
          const pptx = new window.PptxGenJS();
          pptx.layout = 'LAYOUT_16x9';
          for (let i = 1; i <= pdfDoc.numPages; i++) {
            window.AudioEngine.checkJob(jobId);
            const c = await renderPdfPageCanvas(pdfDoc, i, 1.5);
            const slide = pptx.addSlide();
            slide.background = { color: 'FFFFFF' };
            slide.addImage({ data: c.toDataURL('image/jpeg', 0.85), x: 0.25, y: 0.15, w: 9.5, h: 5.3, sizing: { type: 'contain', w: 9.5, h: 5.3 } });
            window.AudioEngine.setProgress((i / pdfDoc.numPages) * 90);
          }
          const blob = await pptx.write({ outputType: 'blob' });
          window.AudioEngine.hideProgress();
          return this.showResult({ title: 'Converted to PowerPoint (.PPTX)!', filename: `${safeName(f.name)}.pptx`, blob, ext: 'pptx', info: `${pdfDoc.numPages} slides` });
        }

        if (id === 'pdf-to-excel') {
          const pages = await extractLinesFromPdf(this.state.rawBytes);
          const wb = window.XLSX.utils.book_new();
          pages.forEach((p) => {
            const aoa = p.rows.length ? p.rows : [['(No text detected on this page)']];
            const ws = window.XLSX.utils.aoa_to_sheet(aoa);
            window.XLSX.utils.book_append_sheet(wb, ws, `Page_${p.pageNum}`);
          });
          const out = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
          const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
          window.AudioEngine.hideProgress();
          return this.showResult({ title: 'Converted to Excel (.XLSX)!', filename: `${safeName(f.name)}.xlsx`, blob, ext: 'xlsx', info: `${pages.length} worksheet${pages.length === 1 ? '' : 's'}` });
        }
      } catch (err) {
        window.AudioEngine.hideProgress();
        if (!err.isCancel) toast(err.message || 'Conversion failed', 'error');
      }
    },
  };

  window.PdfTools = PdfTools;
})();

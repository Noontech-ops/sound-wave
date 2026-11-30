window.Visualizer = (function () {
  'use strict';

  let canvas, ctx;
  let animId = null;
  let currentMode = 'bars';
  let transitionAlpha = 1;
  let prevMode = null;

  // Particle pool
  const MAX_PARTICLES = 600;
  const particles = [];

  // Spectrogram buffer
  let spectrogramBuffer = [];
  const SPECTROGRAM_WIDTH = 300;
  let spectrogramImageData = null;

  // Geometric rotation state
  let geoAngle = 0;

  // Ribbon history
  const RIBBON_HISTORY = 60;
  let ribbonFrames = [];

  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    initParticlePool();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    spectrogramImageData = null;
    spectrogramBuffer = [];
  }

  function setMode(mode) {
    if (mode === currentMode) return;
    prevMode = currentMode;
    currentMode = mode;
    transitionAlpha = 0;
    if (mode === 'spectrogram') {
      spectrogramBuffer = [];
      spectrogramImageData = null;
    }
    if (mode === 'ribbon') ribbonFrames = [];
    if (mode === 'particles') resetParticles();
  }

  function getMode() { return currentMode; }

  // --- Particle pool ---
  function initParticlePool() {
    particles.length = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, size: 0, hue: 0 });
    }
  }

  function resetParticles() {
    for (const p of particles) p.active = false;
  }

  function emitParticle(cx, cy, angle, speed, hue) {
    for (const p of particles) {
      if (!p.active) {
        p.active = true;
        p.x = cx;
        p.y = cy;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.life = 1;
        p.maxLife = 60 + Math.random() * 60;
        p.size = 1.5 + Math.random() * 2.5;
        p.hue = hue;
        return;
      }
    }
  }

  // --- Draw functions ---
  function drawBars(freq, w, h) {
    const barCount = 64;
    const binStep = Math.floor(freq.length / barCount);
    const barW = w / barCount - 2;

    for (let i = 0; i < barCount; i++) {
      let sum = 0;
      for (let j = 0; j < binStep; j++) sum += freq[i * binStep + j];
      const val = sum / binStep / 255;
      const barH = val * h * 0.85;

      const hue = 260 - (i / barCount) * 60;
      const x = i * (barW + 2) + 1;
      const y = h - barH;

      const grad = ctx.createLinearGradient(x, h, x, y);
      grad.addColorStop(0, `hsla(${hue}, 70%, 50%, 0.9)`);
      grad.addColorStop(1, `hsla(${hue + 30}, 80%, 65%, 0.9)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, [3, 3, 0, 0]);
      ctx.fill();

      if (val > 0.5) {
        ctx.fillStyle = `hsla(${hue + 20}, 90%, 70%, ${(val - 0.5) * 0.6})`;
        ctx.fillRect(x - 1, y - 2, barW + 2, 4);
      }
    }
  }

  function drawCircular(freq, w, h) {
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) * 0.25;
    const count = 128;
    const step = Math.floor(freq.length / count);

    let volume = 0;
    for (let i = 0; i < freq.length; i++) volume += freq[i];
    volume = volume / freq.length / 255;
    const pulseR = radius * (1 + volume * 0.15);

    ctx.strokeStyle = `hsla(260, 50%, 40%, 0.3)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
    ctx.stroke();

    for (let half = 0; half < 2; half++) {
      for (let i = 0; i < count; i++) {
        let sum = 0;
        for (let j = 0; j < step; j++) sum += freq[i * step + j];
        const val = sum / step / 255;

        const angle = (i / count) * Math.PI + (half * Math.PI);
        const len = val * radius * 1.2;
        const x1 = cx + Math.cos(angle) * pulseR;
        const y1 = cy + Math.sin(angle) * pulseR;
        const x2 = cx + Math.cos(angle) * (pulseR + len);
        const y2 = cy + Math.sin(angle) * (pulseR + len);

        const hue = 200 + (i / count) * 120;
        ctx.strokeStyle = `hsla(${hue}, 80%, ${50 + val * 25}%, ${0.4 + val * 0.6})`;
        ctx.lineWidth = 1.5 + val * 2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }

    const innerGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, pulseR * 0.8);
    innerGrad.addColorStop(0, `hsla(260, 60%, 50%, ${0.1 + volume * 0.15})`);
    innerGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, pulseR * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(freq, w, h, bands) {
    const cx = w / 2;
    const cy = h / 2;
    const gravity = 0.02;

    const bandVals = [bands.bass, bands.mid, bands.treble];
    for (let b = 0; b < 3; b++) {
      const energy = bandVals[b];
      const count = Math.floor(energy * 8);
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1 + energy * 5 + Math.random() * 2;
        const hue = [280, 220, 160][b] + Math.random() * 30;
        emitParticle(cx, cy, angle, speed, hue);
      }
    }

    for (const p of particles) {
      if (!p.active) continue;

      const dx = cx - p.x;
      const dy = cy - p.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      p.vx += (dx / dist) * gravity;
      p.vy += (dy / dist) * gravity;

      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.99;
      p.vy *= 0.99;
      p.life -= 1 / p.maxLife;

      if (p.life <= 0) { p.active = false; continue; }

      ctx.globalAlpha = p.life * 0.8;
      ctx.fillStyle = `hsl(${p.hue}, 80%, 60%)`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();

      if (p.life > 0.5) {
        ctx.fillStyle = `hsla(${p.hue}, 90%, 75%, ${(p.life - 0.5) * 0.4})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawRibbon(timeData, w, h) {
    const slice = [];
    for (let i = 0; i < timeData.length; i += 4) {
      slice.push((timeData[i] - 128) / 128);
    }
    ribbonFrames.push(slice);
    if (ribbonFrames.length > RIBBON_HISTORY) ribbonFrames.shift();

    const rows = ribbonFrames.length;
    for (let r = 0; r < rows; r++) {
      const frame = ribbonFrames[r];
      const depth = r / RIBBON_HISTORY;
      const alpha = 0.1 + depth * 0.7;
      const yOffset = h * 0.5 + (depth - 0.5) * h * 0.5;
      const squeeze = 0.4 + depth * 0.6;
      const thickness = 1 + depth * 2;

      const hue = 260 - depth * 40;
      ctx.strokeStyle = `hsla(${hue}, 70%, ${45 + depth * 20}%, ${alpha})`;
      ctx.lineWidth = thickness;
      ctx.beginPath();

      for (let i = 0; i < frame.length; i++) {
        const x = (i / frame.length) * w;
        const y = yOffset + frame[i] * h * 0.15 * squeeze;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  function drawSpectrogram(freq, w, h) {
    const slice = new Uint8Array(freq.length);
    slice.set(freq);
    spectrogramBuffer.push(slice);
    if (spectrogramBuffer.length > SPECTROGRAM_WIDTH) spectrogramBuffer.shift();

    const cols = spectrogramBuffer.length;
    const rows = freq.length;
    const colW = w / SPECTROGRAM_WIDTH;
    const rowH = h / rows;

    for (let c = 0; c < cols; c++) {
      const data = spectrogramBuffer[c];
      for (let r = 0; r < rows; r += 2) {
        const val = data[r] / 255;
        if (val < 0.02) continue;
        const hue = 260 - val * 120;
        const light = 15 + val * 50;
        ctx.fillStyle = `hsl(${hue}, 80%, ${light}%)`;
        ctx.fillRect(c * colW, h - (r * rowH), colW + 0.5, rowH * 2 + 0.5);
      }
    }

    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let f = 1000; f < 20000; f += 1000) {
      const nyquist = AudioEngine.getSampleRate() / 2;
      const binIdx = Math.floor(f / nyquist * rows);
      const y = h - binIdx * rowH;
      ctx.fillRect(0, y, w, 0.5);
    }
  }

  function drawGeometric(w, h, bands) {
    const cx = w / 2;
    const cy = h / 2;
    const bass = bands.bass;
    const mid = bands.mid;
    const treble = bands.treble;

    geoAngle += 0.005 + treble * 0.03;

    const baseSize = Math.min(w, h) * 0.3;

    for (let ring = 0; ring < 4; ring++) {
      const sides = [6, 3, 8, 12][ring];
      const scale = (0.5 + ring * 0.3) * (1 + [bass, mid, treble, (bass + treble) / 2][ring] * 0.5);
      const r = baseSize * scale;
      const rot = geoAngle * (ring % 2 === 0 ? 1 : -1) * (1 + ring * 0.3);
      const hue = 260 + ring * 30 - bass * 60;
      const energy = [bass, mid, treble, (bass + mid + treble) / 3][ring];

      ctx.strokeStyle = `hsla(${hue}, 70%, ${45 + energy * 25}%, ${0.3 + energy * 0.5})`;
      ctx.lineWidth = 1 + energy * 2;

      ctx.beginPath();
      for (let i = 0; i <= sides; i++) {
        const angle = rot + (i / sides) * Math.PI * 2;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      if (energy > 0.3) {
        const inner = r * 0.6;
        ctx.strokeStyle = `hsla(${hue + 30}, 80%, 60%, ${(energy - 0.3) * 0.6})`;
        ctx.lineWidth = 0.5 + energy;
        ctx.beginPath();
        for (let i = 0; i <= sides; i++) {
          const angle = rot + (i / sides) * Math.PI * 2 + Math.PI / sides;
          const px = cx + Math.cos(angle) * inner;
          const py = cy + Math.sin(angle) * inner;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }

    for (let i = 0; i < 6; i++) {
      const angle = geoAngle * 0.5 + (i / 6) * Math.PI * 2;
      const dist = baseSize * (0.8 + mid * 0.6);
      const orbR = 3 + treble * 8;
      const ox = cx + Math.cos(angle) * dist;
      const oy = cy + Math.sin(angle) * dist;
      const hue = 200 + i * 25;

      ctx.fillStyle = `hsla(${hue}, 80%, 60%, ${0.3 + bass * 0.5})`;
      ctx.beginPath();
      ctx.arc(ox, oy, orbR, 0, Math.PI * 2);
      ctx.fill();
    }

    const outerR = baseSize * 1.4 * (1 + bass * 0.3);
    ctx.strokeStyle = `hsla(260, 40%, 40%, ${0.1 + bass * 0.15})`;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // --- Main render loop ---
  function render() {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;

    ctx.clearRect(0, 0, w, h);

    if (transitionAlpha < 1) {
      transitionAlpha = Math.min(1, transitionAlpha + 0.05);
      ctx.globalAlpha = transitionAlpha;
    }

    const freq = AudioEngine.getFrequencyData();
    const time = AudioEngine.getTimeDomainData();
    const bands = AudioEngine.getBands();

    switch (currentMode) {
      case 'bars': drawBars(freq, w, h); break;
      case 'circular': drawCircular(freq, w, h); break;
      case 'particles': drawParticles(freq, w, h, bands); break;
      case 'ribbon': drawRibbon(time, w, h); break;
      case 'spectrogram': drawSpectrogram(freq, w, h); break;
      case 'geometric': drawGeometric(w, h, bands); break;
    }

    ctx.globalAlpha = 1;
    animId = requestAnimationFrame(render);
  }

  function start() {
    if (animId) return;
    render();
  }

  function stop() {
    if (animId) {
      cancelAnimationFrame(animId);
      animId = null;
    }
  }

  function destroy() {
    stop();
    window.removeEventListener('resize', resize);
  }

  return { init, start, stop, destroy, setMode, getMode, resize };
})();

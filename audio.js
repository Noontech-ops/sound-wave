window.AudioEngine = (function () {
  'use strict';

  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  let audioCtx = null;
  let analyser = null;
  let gainNode = null;
  let stream = null;
  let source = null;

  const FFT_SIZE = 2048;

  let freqData = null;
  let timeData = null;

  function init(mediaStream) {
    stream = mediaStream;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    analyser.smoothingTimeConstant = 0.8;

    gainNode = audioCtx.createGain();
    gainNode.gain.value = 1.5;

    source = audioCtx.createMediaStreamSource(stream);
    source.connect(gainNode);
    gainNode.connect(analyser);

    freqData = new Uint8Array(analyser.frequencyBinCount);
    timeData = new Uint8Array(analyser.fftSize);
  }

  function setSensitivity(val) {
    if (gainNode) gainNode.gain.value = val;
  }

  function getFrequencyData() {
    if (!analyser) return new Uint8Array(0);
    analyser.getByteFrequencyData(freqData);
    return freqData;
  }

  function getTimeDomainData() {
    if (!analyser) return new Uint8Array(0);
    analyser.getByteTimeDomainData(timeData);
    return timeData;
  }

  function getVolume() {
    if (!analyser) return 0;
    analyser.getByteFrequencyData(freqData);
    let sum = 0;
    for (let i = 0; i < freqData.length; i++) sum += freqData[i];
    return sum / freqData.length / 255;
  }

  function getBands() {
    if (!analyser || !audioCtx) return { bass: 0, mid: 0, treble: 0 };
    analyser.getByteFrequencyData(freqData);
    const nyquist = audioCtx.sampleRate / 2;
    const binHz = nyquist / freqData.length;

    const bassEnd = Math.min(Math.floor(200 / binHz), freqData.length);
    const midEnd = Math.min(Math.floor(2000 / binHz), freqData.length);

    let bass = 0, mid = 0, treble = 0;
    let bc = 0, mc = 0, tc = 0;

    for (let i = 0; i < freqData.length; i++) {
      const v = freqData[i] / 255;
      if (i < bassEnd) { bass += v; bc++; }
      else if (i < midEnd) { mid += v; mc++; }
      else { treble += v; tc++; }
    }

    return {
      bass: bc > 0 ? bass / bc : 0,
      mid: mc > 0 ? mid / mc : 0,
      treble: tc > 0 ? treble / tc : 0
    };
  }

  function autoCorrelate(buf, sampleRate) {
    let size = buf.length;
    let rms = 0;
    for (let i = 0; i < size; i++) {
      const v = (buf[i] - 128) / 128;
      rms += v * v;
    }
    rms = Math.sqrt(rms / size);
    if (rms < 0.01) return -1;

    let r1 = 0, r2 = size - 1;
    const thresh = 0.2;
    for (let i = 0; i < size / 2; i++) {
      if (Math.abs((buf[i] - 128) / 128) < thresh) { r1 = i; break; }
    }
    for (let i = 1; i < size / 2; i++) {
      if (Math.abs((buf[size - i] - 128) / 128) < thresh) { r2 = size - i; break; }
    }

    buf = buf.slice(r1, r2);
    size = buf.length;
    if (size < 2) return -1;

    const c = new Array(size).fill(0);
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size - i; j++) {
        c[i] += ((buf[j] - 128) / 128) * ((buf[j + i] - 128) / 128);
      }
    }

    let d = 0;
    while (c[d] > c[d + 1] && d < size - 1) d++;

    let maxVal = -1, maxPos = -1;
    for (let i = d; i < size; i++) {
      if (c[i] > maxVal) { maxVal = c[i]; maxPos = i; }
    }

    if (maxPos < 1 || maxPos >= size - 1) return -1;

    const y0 = c[maxPos - 1];
    const y1 = c[maxPos];
    const y2 = c[maxPos + 1];
    const denom = y0 - 2 * y1 + y2;
    const shift = denom !== 0 ? (y0 - y2) / (2 * denom) : 0;

    return sampleRate / (maxPos + shift);
  }

  function detectPitch() {
    if (!analyser || !audioCtx) return null;
    analyser.getByteTimeDomainData(timeData);
    const freq = autoCorrelate(timeData, audioCtx.sampleRate);
    if (freq < 20 || freq > 5000) return null;
    return frequencyToNote(freq);
  }

  function frequencyToNote(freq) {
    const noteNum = 12 * (Math.log2(freq / 440));
    const roundedNote = Math.round(noteNum);
    const cents = Math.round((noteNum - roundedNote) * 100);
    const midi = roundedNote + 69;
    const octave = Math.floor(midi / 12) - 1;
    const name = NOTE_NAMES[((midi % 12) + 12) % 12];
    return { note: name + octave, frequency: Math.round(freq * 10) / 10, cents };
  }

  function getSampleRate() {
    return audioCtx ? audioCtx.sampleRate : 44100;
  }

  function getFFTSize() {
    return FFT_SIZE;
  }

  function destroy() {
    if (source) source.disconnect();
    if (gainNode) gainNode.disconnect();
    if (audioCtx && audioCtx.state !== 'closed') audioCtx.close();
    if (stream) stream.getTracks().forEach(t => t.stop());
    source = null;
    gainNode = null;
    analyser = null;
    audioCtx = null;
    stream = null;
  }

  return {
    init,
    setSensitivity,
    getFrequencyData,
    getTimeDomainData,
    getVolume,
    getBands,
    detectPitch,
    autoCorrelate,
    frequencyToNote,
    getSampleRate,
    getFFTSize,
    destroy
  };
})();

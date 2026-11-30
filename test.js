function runTests() {
  const results = { passed: 0, failed: 0, tests: [] };

  function assert(name, condition) {
    if (condition) {
      results.passed++;
      results.tests.push({ name, status: 'PASS' });
    } else {
      results.failed++;
      results.tests.push({ name, status: 'FAIL' });
    }
  }

  function approxEqual(a, b, tolerance) {
    return Math.abs(a - b) <= tolerance;
  }

  // --- frequencyToNote tests ---
  const ftn = AudioEngine.frequencyToNote;

  // Test 1: A4 = 440 Hz
  const a4 = ftn(440);
  assert('A4 at 440Hz', a4.note === 'A4' && a4.frequency === 440 && a4.cents === 0);

  // Test 2: A3 = 220 Hz
  const a3 = ftn(220);
  assert('A3 at 220Hz', a3.note === 'A3' && a3.frequency === 220);

  // Test 3: C4 = ~261.63 Hz
  const c4 = ftn(261.63);
  assert('C4 at 261.63Hz', c4.note === 'C4' && approxEqual(c4.cents, 0, 2));

  // Test 4: E4 = ~329.63 Hz
  const e4 = ftn(329.63);
  assert('E4 at 329.63Hz', e4.note === 'E4');

  // Test 5: B4 = ~493.88 Hz
  const b4 = ftn(493.88);
  assert('B4 at 493.88Hz', b4.note === 'B4');

  // Test 6: Sharp cents
  const sharpA = ftn(445);
  assert('445Hz is sharp of A4', sharpA.note === 'A4' && sharpA.cents > 0);

  // Test 7: Flat cents
  const flatA = ftn(435);
  assert('435Hz is flat of A4', flatA.note === 'A4' && flatA.cents < 0);

  // Test 8: Very high note
  const high = ftn(4186);
  assert('C8 at 4186Hz', high.note === 'C8');

  // Test 9: Low note
  const low = ftn(65.41);
  assert('C2 at 65.41Hz', low.note === 'C2');

  // Test 10: G#/Ab
  const gsharp = ftn(415.3);
  assert('G#4 at 415.3Hz', gsharp.note === 'G#4');

  // --- autoCorrelate tests ---
  // Test 11: Silence returns -1
  const silence = new Uint8Array(2048).fill(128);
  const silenceResult = AudioEngine.autoCorrelate(silence, 44100);
  assert('Silence returns -1', silenceResult === -1);

  // Test 12: Pure sine at 440Hz
  const sine440 = new Uint8Array(2048);
  for (let i = 0; i < 2048; i++) {
    sine440[i] = 128 + Math.round(100 * Math.sin(2 * Math.PI * 440 * i / 44100));
  }
  const detected440 = AudioEngine.autoCorrelate(sine440, 44100);
  assert('Detects 440Hz sine', detected440 > 0 && approxEqual(detected440, 440, 10));

  // Test 13: Pure sine at 220Hz
  const sine220 = new Uint8Array(2048);
  for (let i = 0; i < 2048; i++) {
    sine220[i] = 128 + Math.round(100 * Math.sin(2 * Math.PI * 220 * i / 44100));
  }
  const detected220 = AudioEngine.autoCorrelate(sine220, 44100);
  assert('Detects 220Hz sine', detected220 > 0 && approxEqual(detected220, 220, 10));

  // Test 14: Low amplitude returns -1
  const quiet = new Uint8Array(2048);
  for (let i = 0; i < 2048; i++) {
    quiet[i] = 128 + Math.round(1 * Math.sin(2 * Math.PI * 440 * i / 44100));
  }
  const quietResult = AudioEngine.autoCorrelate(quiet, 44100);
  assert('Low amplitude returns -1', quietResult === -1);

  // --- Band analysis structure tests ---
  // Test 15: getBands returns correct shape
  const bands = AudioEngine.getBands();
  assert('getBands returns bass/mid/treble', 'bass' in bands && 'mid' in bands && 'treble' in bands);

  // Test 16: Band values are 0-1 range
  assert('Band values in 0-1', bands.bass >= 0 && bands.bass <= 1 && bands.mid >= 0 && bands.mid <= 1 && bands.treble >= 0 && bands.treble <= 1);

  // --- Module existence tests ---
  // Test 17: AudioEngine exists
  assert('AudioEngine module exists', typeof AudioEngine === 'object');

  // Test 18: AudioEngine has required methods
  assert('AudioEngine has init', typeof AudioEngine.init === 'function');
  assert('AudioEngine has detectPitch', typeof AudioEngine.detectPitch === 'function');
  assert('AudioEngine has getVolume', typeof AudioEngine.getVolume === 'function');

  // Test 19: Visualizer module exists
  assert('Visualizer module exists', typeof Visualizer === 'object');

  // Test 20: Visualizer has required methods
  assert('Visualizer has init', typeof Visualizer.init === 'function');
  assert('Visualizer has setMode', typeof Visualizer.setMode === 'function');
  assert('Visualizer has start', typeof Visualizer.start === 'function');

  // Test 21: FFT size is correct
  assert('FFT size is 2048', AudioEngine.getFFTSize() === 2048);

  // Test 22: Frequency to note - cents calculation range
  const cents50sharp = ftn(452.89);
  assert('50 cents sharp is next semitone boundary', cents50sharp.cents >= 40 && cents50sharp.cents <= 55);

  // Test 23: Note wrapping at C
  const b0 = ftn(30.87);
  assert('B0 at 30.87Hz', b0.note === 'B0');

  // Test 24: Mode switching
  Visualizer.setMode('particles');
  assert('Mode switches to particles', Visualizer.getMode() === 'particles');
  Visualizer.setMode('bars');
  assert('Mode switches back to bars', Visualizer.getMode() === 'bars');

  return results;
}

if (typeof window !== 'undefined' && window.__runTests) {
  window.__testResults = runTests();
}

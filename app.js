(function () {
  'use strict';

  const startBtn = document.getElementById('start-btn');
  const permScreen = document.getElementById('permission-screen');
  const permError = document.getElementById('permission-error');
  const mainUI = document.getElementById('main-ui');
  const canvas = document.getElementById('canvas');
  const pitchNote = document.getElementById('pitch-note');
  const pitchFreq = document.getElementById('pitch-freq');
  const pitchCents = document.getElementById('pitch-cents');
  const volumeBar = document.getElementById('volume-bar');
  const sensitivitySlider = document.getElementById('sensitivity');
  const themeToggle = document.getElementById('theme-toggle');
  const stopBtn = document.getElementById('stop-btn');

  if (!document.documentElement.getAttribute('data-theme')) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
  const modeBtns = document.querySelectorAll('.mode-btn');

  let pitchInterval = null;
  let volumeInterval = null;

  startBtn.addEventListener('click', async function () {
    try {
      permError.hidden = true;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      AudioEngine.init(stream);
      Visualizer.init(canvas);

      permScreen.hidden = true;
      mainUI.hidden = false;

      Visualizer.start();
      startPitchDetection();
      startVolumeTracking();
    } catch (err) {
      permError.hidden = false;
    }
  });

  modeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      modeBtns.forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      Visualizer.setMode(btn.dataset.mode);
    });
  });

  sensitivitySlider.addEventListener('input', function () {
    AudioEngine.setSensitivity(parseFloat(sensitivitySlider.value));
  });

  themeToggle.addEventListener('click', function () {
    const root = document.documentElement;
    const current = root.getAttribute('data-theme');
    if (current === 'light') {
      root.setAttribute('data-theme', 'dark');
    } else {
      root.setAttribute('data-theme', 'light');
    }
  });

  stopBtn.addEventListener('click', function () {
    Visualizer.destroy();
    AudioEngine.destroy();
    clearInterval(pitchInterval);
    clearInterval(volumeInterval);
    mainUI.hidden = true;
    permScreen.hidden = false;
    pitchNote.textContent = '—';
    pitchFreq.textContent = '';
    pitchCents.textContent = '';
    pitchCents.className = '';
    volumeBar.style.height = '0%';
  });

  function startPitchDetection() {
    pitchInterval = setInterval(function () {
      const result = AudioEngine.detectPitch();
      if (result) {
        pitchNote.textContent = result.note;
        pitchFreq.textContent = result.frequency + ' Hz';
        const c = result.cents;
        if (Math.abs(c) <= 5) {
          pitchCents.textContent = 'in tune';
          pitchCents.className = 'cents-tune';
        } else if (c > 0) {
          pitchCents.textContent = '+' + c + '¢';
          pitchCents.className = 'cents-sharp';
        } else {
          pitchCents.textContent = c + '¢';
          pitchCents.className = 'cents-flat';
        }
      } else {
        pitchNote.textContent = '—';
        pitchFreq.textContent = '';
        pitchCents.textContent = '';
        pitchCents.className = '';
      }
    }, 100);
  }

  function startVolumeTracking() {
    volumeInterval = setInterval(function () {
      const vol = AudioEngine.getVolume();
      volumeBar.style.height = (vol * 100) + '%';

      const hue = 260 - vol * 40;
      document.body.style.setProperty('--volume-hue', hue);
    }, 50);
  }
})();

# Sound Wave

A real-time voice visualizer that turns your microphone input into stunning visual art. Six distinct visualization modes, real-time pitch detection with musical note display, and a volume-reactive interface.

**[Live Demo](https://noontech-ops.github.io/sound-wave/)**

## What It Does

Speak, sing, clap, or make any sound — Sound Wave captures your microphone audio and renders it as one of six live visualizations:

- **Frequency Bars** — Classic equalizer with gradient coloring by frequency band
- **Circular Spectrum** — Radial frequency plot mirrored around a pulsing circle
- **Particle Explosion** — Physics-driven particles emitted by bass, mid, and treble energy
- **Waveform Ribbon** — Time-domain audio as a flowing 3D ribbon with depth perspective
- **Spectrogram Waterfall** — Scrolling heatmap of frequency intensity over time
- **Geometric Patterns** — Sacred geometry shapes driven independently by bass, mid, and treble

## Audio Processing

- **FFT Analysis**: 2048-point FFT for high frequency resolution via Web Audio API's AnalyserNode
- **Pitch Detection**: Autocorrelation algorithm that handles harmonics correctly (not just peak frequency detection)
- **Note Display**: Detected pitch shown as musical note name with Hz frequency and cents offset for tuning accuracy
- **Band Splitting**: Audio split into bass (20–200 Hz), mid (200–2000 Hz), and treble (2000–20000 Hz) for independent visualization control
- **Volume Tracking**: Real-time RMS volume drives a visual meter and subtle background color shifts

## Technical Details

Static site — vanilla HTML, CSS, and JavaScript. No build step, no dependencies.

- Canvas-based rendering with `requestAnimationFrame` for smooth 60fps animation
- Object pool pattern for the particle system (600 particles, no GC pressure)
- Rolling buffer spectrogram rendered efficiently
- Dark mode first with full light mode support via CSS custom properties
- Responsive layout works on mobile with touch-friendly controls

## License

MIT

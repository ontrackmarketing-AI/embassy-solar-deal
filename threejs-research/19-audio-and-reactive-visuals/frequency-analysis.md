# Frequency Analysis
> Category: 19 - Audio and Reactive Visuals | Difficulty: Intermediate | Three.js r170+

## Overview

Frequency analysis is the process of decomposing an audio signal into its constituent frequencies, revealing how much energy exists at each frequency band at any given moment. The Web Audio API's `AnalyserNode` performs this decomposition using the Fast Fourier Transform (FFT), converting time-domain audio samples into frequency-domain data. This frequency data is the foundation of all audio-reactive visualizations.

For music visualization and audio-reactive 3D graphics, raw FFT data is rarely used directly. Instead, it undergoes several processing steps: grouping into meaningful frequency bands (bass, mids, treble), smoothing to reduce visual jitter, peak detection to identify rhythmic hits, and beat detection to synchronize visual effects with musical rhythm. These processed signals are then mapped to visual parameters like scale, color, emission, and particle behavior.

Understanding FFT output, frequency-to-bin mapping, octave band splitting, and beat detection algorithms allows you to create visualizations that genuinely respond to musical structure rather than random noise.

## Prerequisites

- Understanding of THREE.AudioAnalyser and Web Audio API basics
- Knowledge of audio concepts: frequency, amplitude, sample rate
- Basic signal processing concepts (FFT, frequency bins)
- Familiarity with mathematical smoothing techniques
- JavaScript typed arrays (Uint8Array, Float32Array)

## Core Concepts

### FFT Output Structure

The `AnalyserNode.getByteFrequencyData()` method returns a `Uint8Array` where each element represents the magnitude (0-255) at a specific frequency bin:

```javascript
const audioContext = new AudioContext();
const analyser = audioContext.createAnalyser();
analyser.fftSize = 2048;

// Number of frequency bins = fftSize / 2
const binCount = analyser.frequencyBinCount; // 1024

// Frequency resolution per bin
const sampleRate = audioContext.sampleRate; // typically 44100
const freqPerBin = sampleRate / analyser.fftSize; // ~21.5 Hz per bin

// Max frequency represented
const maxFreq = sampleRate / 2; // 22050 Hz (Nyquist)

// Pre-allocate arrays
const frequencyData = new Uint8Array(binCount);
const timeDomainData = new Uint8Array(binCount);

function update() {
  analyser.getByteFrequencyData(frequencyData);
  analyser.getByteTimeDomainData(timeDomainData);
}
```

### Frequency-to-Bin Mapping

Convert between frequency (Hz) and bin index:

```javascript
function freqToBin(frequency, fftSize, sampleRate) {
  return Math.round(frequency / (sampleRate / fftSize));
}

function binToFreq(bin, fftSize, sampleRate) {
  return bin * (sampleRate / fftSize);
}

// Example: find the bin for 440 Hz (concert A)
// fftSize=2048, sampleRate=44100
// bin = 440 / (44100 / 2048) = 440 / 21.53 ≈ 20
const bin440 = freqToBin(440, 2048, 44100); // ~20
```

### Frequency Band Splitting

Group FFT bins into musically meaningful bands:

```javascript
class FrequencyBands {
  constructor(analyser) {
    this.analyser = analyser;
    this.binCount = analyser.frequencyBinCount;
    this.sampleRate = analyser.context.sampleRate;
    this.fftSize = analyser.fftSize;
    this.data = new Uint8Array(this.binCount);

    // Define frequency ranges (Hz)
    this.bands = {
      subBass:  { min: 20,   max: 60 },
      bass:     { min: 60,   max: 250 },
      lowMid:   { min: 250,  max: 500 },
      mid:      { min: 500,  max: 2000 },
      highMid:  { min: 2000, max: 4000 },
      treble:   { min: 4000, max: 8000 },
      brilliance: { min: 8000, max: 20000 },
    };

    // Pre-calculate bin ranges
    this.bandBins = {};
    for (const [name, range] of Object.entries(this.bands)) {
      this.bandBins[name] = {
        start: freqToBin(range.min, this.fftSize, this.sampleRate),
        end: freqToBin(range.max, this.fftSize, this.sampleRate),
      };
    }
  }

  update() {
    this.analyser.getByteFrequencyData(this.data);
  }

  // Get average energy in a specific band (0-255)
  getBand(name) {
    const { start, end } = this.bandBins[name];
    let sum = 0;
    let count = 0;
    for (let i = start; i <= end && i < this.binCount; i++) {
      sum += this.data[i];
      count++;
    }
    return count > 0 ? sum / count : 0;
  }

  // Get normalized energy (0-1)
  getBandNormalized(name) {
    return this.getBand(name) / 255;
  }

  // Get all bands as an object
  getAllBands() {
    const result = {};
    for (const name of Object.keys(this.bands)) {
      result[name] = this.getBandNormalized(name);
    }
    return result;
  }
}
```

### Octave Band Splitting

Split the spectrum into logarithmically-spaced octave bands (more perceptually uniform than linear bands):

```javascript
class OctaveBands {
  constructor(analyser, numBands = 8) {
    this.analyser = analyser;
    this.numBands = numBands;
    this.binCount = analyser.frequencyBinCount;
    this.sampleRate = analyser.context.sampleRate;
    this.fftSize = analyser.fftSize;
    this.data = new Uint8Array(this.binCount);

    // Calculate logarithmically-spaced band boundaries
    const minFreq = 20;
    const maxFreq = this.sampleRate / 2;
    const logMin = Math.log2(minFreq);
    const logMax = Math.log2(maxFreq);
    const logStep = (logMax - logMin) / numBands;

    this.bandRanges = [];
    for (let i = 0; i < numBands; i++) {
      const low = Math.pow(2, logMin + i * logStep);
      const high = Math.pow(2, logMin + (i + 1) * logStep);
      this.bandRanges.push({
        lowBin: Math.max(0, Math.floor(low / (this.sampleRate / this.fftSize))),
        highBin: Math.min(this.binCount - 1,
          Math.ceil(high / (this.sampleRate / this.fftSize))),
        lowFreq: low,
        highFreq: high,
      });
    }

    this.values = new Float32Array(numBands);
    this.smoothed = new Float32Array(numBands);
  }

  update(smoothing = 0.8) {
    this.analyser.getByteFrequencyData(this.data);

    for (let i = 0; i < this.numBands; i++) {
      const { lowBin, highBin } = this.bandRanges[i];
      let sum = 0;
      let count = 0;

      for (let bin = lowBin; bin <= highBin; bin++) {
        sum += this.data[bin];
        count++;
      }

      const raw = count > 0 ? sum / count / 255 : 0;
      this.values[i] = raw;

      // Exponential smoothing
      this.smoothed[i] = this.smoothed[i] * smoothing + raw * (1 - smoothing);
    }
  }

  // Get smoothed band value (0-1)
  getBand(index) {
    return this.smoothed[index] || 0;
  }
}
```

### Smoothing and Peak Detection

Raw FFT data is noisy. Smoothing reduces visual jitter while peak detection identifies rhythmic transients:

```javascript
class AudioAnalysis {
  constructor(analyser) {
    this.analyser = analyser;
    this.binCount = analyser.frequencyBinCount;
    this.data = new Uint8Array(this.binCount);

    // Smoothing buffers
    this.smoothed = new Float32Array(this.binCount);
    this.peaks = new Float32Array(this.binCount);
    this.peakDecay = 0.98; // how fast peaks fall

    // History for beat detection
    this.history = [];
    this.historyLength = 43; // ~43 frames at 60fps = ~0.7 seconds
    this.threshold = 1.3;   // threshold multiplier for beat detection
  }

  update() {
    this.analyser.getByteFrequencyData(this.data);

    for (let i = 0; i < this.binCount; i++) {
      const value = this.data[i] / 255;

      // Exponential smoothing
      this.smoothed[i] = this.smoothed[i] * 0.85 + value * 0.15;

      // Peak hold with decay
      if (value > this.peaks[i]) {
        this.peaks[i] = value;
      } else {
        this.peaks[i] *= this.peakDecay;
      }
    }

    // Store energy history for beat detection
    const energy = this._computeEnergy(0, this.binCount);
    this.history.push(energy);
    if (this.history.length > this.historyLength) {
      this.history.shift();
    }
  }

  _computeEnergy(startBin, endBin) {
    let sum = 0;
    for (let i = startBin; i < endBin; i++) {
      sum += (this.data[i] / 255) * (this.data[i] / 255);
    }
    return sum / (endBin - startBin);
  }

  getSmoothedValue(bin) {
    return this.smoothed[bin];
  }

  getPeakValue(bin) {
    return this.peaks[bin];
  }

  // Simple energy-based beat detection
  isBeat() {
    if (this.history.length < this.historyLength) return false;

    const current = this.history[this.history.length - 1];
    const average = this.history.reduce((a, b) => a + b) / this.history.length;

    return current > average * this.threshold;
  }

  // Band-specific beat detection (bass beats)
  isBassBeat() {
    const bassEnd = Math.ceil(250 / (this.analyser.context.sampleRate / this.analyser.fftSize));
    const bassEnergy = this._computeEnergy(0, bassEnd);

    if (this.history.length < this.historyLength) return false;

    // Compare to recent average
    let avgEnergy = 0;
    for (let i = 0; i < this.history.length; i++) {
      avgEnergy += this.history[i];
    }
    avgEnergy /= this.history.length;

    return bassEnergy > avgEnergy * 1.5;
  }
}
```

### Beat Detection Algorithms

More sophisticated beat detection using energy variance:

```javascript
class BeatDetector {
  constructor(analyser, options = {}) {
    this.analyser = analyser;
    this.sampleRate = analyser.context.sampleRate;
    this.fftSize = analyser.fftSize;
    this.binCount = analyser.frequencyBinCount;
    this.data = new Uint8Array(this.binCount);

    // Configuration
    this.historySize = options.historySize || 43;
    this.thresholdMultiplier = options.threshold || 1.3;
    this.decayRate = options.decay || 0.02;
    this.minInterval = options.minInterval || 0.2; // minimum seconds between beats

    // State
    this.energyHistory = [];
    this.lastBeatTime = 0;
    this.currentBPM = 0;
    this.beatIntervals = [];
    this.onBeat = null; // callback
  }

  update(currentTime) {
    this.analyser.getByteFrequencyData(this.data);

    // Compute weighted energy (emphasize bass frequencies)
    let energy = 0;
    const bassEnd = Math.ceil(300 / (this.sampleRate / this.fftSize));
    for (let i = 0; i < bassEnd; i++) {
      const normalized = this.data[i] / 255;
      energy += normalized * normalized;
    }
    energy /= bassEnd;

    // Store in history
    this.energyHistory.push(energy);
    if (this.energyHistory.length > this.historySize) {
      this.energyHistory.shift();
    }

    // Compute average and variance
    let avgEnergy = 0;
    for (const e of this.energyHistory) {
      avgEnergy += e;
    }
    avgEnergy /= this.energyHistory.length;

    let variance = 0;
    for (const e of this.energyHistory) {
      variance += (e - avgEnergy) * (e - avgEnergy);
    }
    variance /= this.energyHistory.length;

    // Dynamic threshold based on variance
    const threshold = avgEnergy + this.thresholdMultiplier * Math.sqrt(variance);

    // Beat detection
    const timeSinceLastBeat = currentTime - this.lastBeatTime;
    if (energy > threshold && timeSinceLastBeat > this.minInterval) {
      this.lastBeatTime = currentTime;

      // Track intervals for BPM calculation
      if (timeSinceLastBeat < 2.0) { // ignore long gaps
        this.beatIntervals.push(timeSinceLastBeat);
        if (this.beatIntervals.length > 20) {
          this.beatIntervals.shift();
        }
        this._updateBPM();
      }

      if (this.onBeat) {
        this.onBeat(energy, this.currentBPM);
      }
      return true;
    }

    return false;
  }

  _updateBPM() {
    if (this.beatIntervals.length < 4) return;

    // Average interval, ignoring outliers
    const sorted = [...this.beatIntervals].sort((a, b) => a - b);
    // Use middle 50%
    const start = Math.floor(sorted.length * 0.25);
    const end = Math.ceil(sorted.length * 0.75);

    let sum = 0;
    let count = 0;
    for (let i = start; i < end; i++) {
      sum += sorted[i];
      count++;
    }

    const avgInterval = sum / count;
    this.currentBPM = Math.round(60 / avgInterval);
  }

  getBPM() {
    return this.currentBPM;
  }
}
```

### Spectral Centroid and Flux

Advanced spectral features for more nuanced audio analysis:

```javascript
class SpectralAnalysis {
  constructor(analyser) {
    this.analyser = analyser;
    this.binCount = analyser.frequencyBinCount;
    this.sampleRate = analyser.context.sampleRate;
    this.fftSize = analyser.fftSize;
    this.data = new Uint8Array(this.binCount);
    this.prevData = new Uint8Array(this.binCount);
  }

  update() {
    // Save previous frame
    this.prevData.set(this.data);
    this.analyser.getByteFrequencyData(this.data);
  }

  // Spectral centroid: "brightness" of the sound (weighted average frequency)
  getSpectralCentroid() {
    let weightedSum = 0;
    let totalMagnitude = 0;

    for (let i = 0; i < this.binCount; i++) {
      const freq = i * (this.sampleRate / this.fftSize);
      const magnitude = this.data[i] / 255;
      weightedSum += freq * magnitude;
      totalMagnitude += magnitude;
    }

    if (totalMagnitude === 0) return 0;
    return weightedSum / totalMagnitude;
  }

  // Spectral flux: rate of change between frames (onset/transient detection)
  getSpectralFlux() {
    let flux = 0;
    for (let i = 0; i < this.binCount; i++) {
      const diff = (this.data[i] - this.prevData[i]) / 255;
      // Only count increases (half-wave rectification)
      if (diff > 0) {
        flux += diff * diff;
      }
    }
    return flux;
  }

  // Spectral rolloff: frequency below which N% of energy lies
  getSpectralRolloff(percentile = 0.85) {
    let totalEnergy = 0;
    for (let i = 0; i < this.binCount; i++) {
      totalEnergy += this.data[i] * this.data[i];
    }

    const target = totalEnergy * percentile;
    let cumulative = 0;

    for (let i = 0; i < this.binCount; i++) {
      cumulative += this.data[i] * this.data[i];
      if (cumulative >= target) {
        return i * (this.sampleRate / this.fftSize);
      }
    }
    return this.sampleRate / 2;
  }

  // RMS energy (overall loudness)
  getRMS() {
    let sum = 0;
    for (let i = 0; i < this.binCount; i++) {
      const normalized = this.data[i] / 255;
      sum += normalized * normalized;
    }
    return Math.sqrt(sum / this.binCount);
  }
}
```

## Complete Code Examples

### Example 1: Multi-Band Visualizer with Three.js

```javascript
import * as THREE from 'three';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050510);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 5, 12);
camera.lookAt(0, 2, 0);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Audio setup
const listener = new THREE.AudioListener();
camera.add(listener);
const sound = new THREE.Audio(listener);
const audioLoader = new THREE.AudioLoader();

let bands;

audioLoader.load('audio/music.mp3', (buffer) => {
  sound.setBuffer(buffer);
  sound.setLoop(true);
  sound.setVolume(0.6);

  const nativeAnalyser = listener.context.createAnalyser();
  nativeAnalyser.fftSize = 2048;
  nativeAnalyser.smoothingTimeConstant = 0.8;
  sound.getOutput().connect(nativeAnalyser);

  bands = new OctaveBands(nativeAnalyser, 8);
});

// Create visual elements for each band
const bandMeshes = [];
const bandColors = [
  0xff0000, 0xff6600, 0xffcc00, 0x00ff00,
  0x00ccff, 0x0066ff, 0x6600ff, 0xff00ff,
];

for (let i = 0; i < 8; i++) {
  const group = new THREE.Group();

  // Main bar
  const geo = new THREE.CylinderGeometry(0.3, 0.4, 1, 8);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: bandColors[i],
    emissive: bandColors[i],
    emissiveIntensity: 0.2,
    metalness: 0.5,
    roughness: 0.3,
  });
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);

  // Ring indicator
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.05, 8, 16),
    new THREE.MeshBasicMaterial({ color: bandColors[i], transparent: true, opacity: 0.3 })
  );
  ring.rotation.x = Math.PI / 2;
  group.add(ring);

  group.position.x = (i - 3.5) * 2;
  scene.add(group);
  bandMeshes.push({ group, mesh, ring, material: mat });
}

// Lighting
scene.add(new THREE.AmbientLight(0x222233, 0.5));
const pointLight = new THREE.PointLight(0xffffff, 1, 20);
pointLight.position.set(0, 8, 5);
scene.add(pointLight);

// Play on click
document.addEventListener('click', () => {
  if (listener.context.state === 'suspended') listener.context.resume();
  if (!sound.isPlaying) sound.play();
}, { once: true });

function animate() {
  requestAnimationFrame(animate);

  if (bands) {
    bands.update(0.85);

    for (let i = 0; i < 8; i++) {
      const value = bands.getBand(i);
      const { mesh, ring, material } = bandMeshes[i];

      // Scale bar height
      const targetHeight = 0.1 + value * 8;
      mesh.scale.y += (targetHeight - mesh.scale.y) * 0.3;

      // Pulse ring
      const ringScale = 1 + value * 2;
      ring.scale.set(ringScale, ringScale, 1);
      ring.material.opacity = value * 0.6;
      ring.position.y = mesh.scale.y;

      // Emissive intensity
      material.emissiveIntensity = value * 0.8;
    }
  }

  renderer.render(scene, camera);
}
animate();
```

### Example 2: Beat-Synchronized Pulse Effect

```javascript
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 8);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const listener = new THREE.AudioListener();
camera.add(listener);
const sound = new THREE.Audio(listener);
const audioLoader = new THREE.AudioLoader();

let beatDetector;
let spectral;

audioLoader.load('audio/music.mp3', (buffer) => {
  sound.setBuffer(buffer);
  sound.setLoop(true);
  sound.setVolume(0.7);

  const nativeAnalyser = listener.context.createAnalyser();
  nativeAnalyser.fftSize = 1024;
  nativeAnalyser.smoothingTimeConstant = 0.6;
  sound.getOutput().connect(nativeAnalyser);

  beatDetector = new BeatDetector(nativeAnalyser, {
    threshold: 1.4,
    minInterval: 0.25,
  });

  spectral = new SpectralAnalysis(nativeAnalyser);
});

// Central sphere
const sphere = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.5, 3),
  new THREE.MeshStandardMaterial({
    color: 0x4400ff,
    emissive: 0x220088,
    emissiveIntensity: 0.5,
    metalness: 0.8,
    roughness: 0.2,
    wireframe: true,
  })
);
scene.add(sphere);

// Outer ring particles
const ringCount = 200;
const ringGeo = new THREE.BufferGeometry();
const ringPositions = new Float32Array(ringCount * 3);
for (let i = 0; i < ringCount; i++) {
  const angle = (i / ringCount) * Math.PI * 2;
  ringPositions[i * 3] = Math.cos(angle) * 3;
  ringPositions[i * 3 + 1] = Math.sin(angle) * 3;
  ringPositions[i * 3 + 2] = 0;
}
ringGeo.setAttribute('position', new THREE.BufferAttribute(ringPositions, 3));
const ringMesh = new THREE.Points(ringGeo, new THREE.PointsMaterial({
  size: 0.1,
  color: 0x8844ff,
  transparent: true,
  blending: THREE.AdditiveBlending,
}));
scene.add(ringMesh);

// Beat pulse state
let beatPulse = 0;
let targetScale = 1;

scene.add(new THREE.AmbientLight(0x111133, 0.5));
const light = new THREE.PointLight(0x8844ff, 2, 15);
scene.add(light);

document.addEventListener('click', () => {
  if (listener.context.state === 'suspended') listener.context.resume();
  if (!sound.isPlaying) sound.play();
}, { once: true });

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();

  if (beatDetector && spectral) {
    spectral.update();
    const isBeat = beatDetector.update(elapsed);

    if (isBeat) {
      beatPulse = 1.0;
      targetScale = 1.5 + Math.random() * 0.5;
    }

    // Decay
    beatPulse *= 0.92;
    targetScale += (1.0 - targetScale) * 0.1;

    // Apply to sphere
    sphere.scale.setScalar(targetScale);
    sphere.material.emissiveIntensity = 0.3 + beatPulse;

    // Color from spectral centroid
    const centroid = spectral.getSpectralCentroid();
    const hue = THREE.MathUtils.mapLinear(centroid, 200, 4000, 0.6, 0.0);
    sphere.material.emissive.setHSL(hue, 0.8, 0.3 + beatPulse * 0.2);
    light.color.setHSL(hue, 0.8, 0.5);
    light.intensity = 2 + beatPulse * 5;

    // Pulse ring
    const rms = spectral.getRMS();
    const ringScale = 1 + rms * 2 + beatPulse;
    ringMesh.scale.setScalar(ringScale);
    ringMesh.material.opacity = 0.3 + rms;

    // BPM display (in console for simplicity)
    const bpm = beatDetector.getBPM();
    if (bpm > 0) {
      document.title = `BPM: ${bpm}`;
    }
  }

  sphere.rotation.y = elapsed * 0.3;
  sphere.rotation.x = Math.sin(elapsed * 0.5) * 0.2;
  ringMesh.rotation.z = elapsed * 0.1;

  renderer.render(scene, camera);
}
animate();
```

### Example 3: Waveform Oscilloscope

```javascript
import * as THREE from 'three';

function createOscilloscope(scene, analyser, options = {}) {
  const width = options.width || 10;
  const height = options.height || 3;
  const segments = analyser.frequencyBinCount;

  // Create line geometry
  const positions = new Float32Array(segments * 3);
  const colors = new Float32Array(segments * 3);

  for (let i = 0; i < segments; i++) {
    const x = (i / (segments - 1)) * width - width / 2;
    positions[i * 3] = x;
    positions[i * 3 + 1] = 0;
    positions[i * 3 + 2] = 0;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    linewidth: 1,
    transparent: true,
    opacity: 0.9,
  });

  const line = new THREE.Line(geometry, material);
  scene.add(line);

  const timeDomainData = new Uint8Array(segments);

  return {
    mesh: line,
    update() {
      analyser.getByteTimeDomainData(timeDomainData);

      const posArray = geometry.attributes.position.array;
      const colorArray = geometry.attributes.color.array;

      for (let i = 0; i < segments; i++) {
        // Map 0-255 to -height/2 to +height/2
        const value = (timeDomainData[i] / 128 - 1) * height / 2;
        posArray[i * 3 + 1] = value;

        // Color based on amplitude
        const intensity = Math.abs(value) / (height / 2);
        const hue = 0.6 - intensity * 0.6; // blue -> red
        const color = new THREE.Color().setHSL(hue, 0.8, 0.5 + intensity * 0.3);
        colorArray[i * 3] = color.r;
        colorArray[i * 3 + 1] = color.g;
        colorArray[i * 3 + 2] = color.b;
      }

      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
    },
  };
}
```

## Best Practices

1. **Use `smoothingTimeConstant`** on the AnalyserNode (0.7-0.9) to reduce frame-to-frame jitter in frequency data.
2. **Choose fftSize based on your use case**: 512-1024 for responsive beat detection, 2048-4096 for detailed frequency visualization.
3. **Use logarithmic (octave) band splitting** for music visualization since human pitch perception is logarithmic, not linear.
4. **Implement a minimum interval** between detected beats to prevent false positives from reverb or sustained energy.
5. **Pre-allocate typed arrays** for frequency and time-domain data. Creating new arrays each frame causes garbage collection pauses.
6. **Use spectral flux** (rate of change between frames) for onset detection rather than absolute energy, as it better captures transients.
7. **Map frequency bands to visual elements semantically**: bass for large-scale motion, mids for mid-level detail, treble for fine particles or shimmer.

## Common Pitfalls

1. **Linear frequency band splitting** makes bass underrepresented and treble overrepresented. Use logarithmic spacing to match human perception.
2. **Beat detection too sensitive** - producing false positives on sustained notes. Use variance-based dynamic thresholds and minimum interval constraints.
3. **Visual jitter from raw FFT data** - always smooth the output, either via `smoothingTimeConstant` or manual exponential averaging.
4. **Not accounting for `fftSize` in bin calculations** - frequency per bin = sampleRate / fftSize, not sampleRate / binCount (though binCount = fftSize / 2).
5. **Assuming fixed sample rate** - some devices use 48000 Hz instead of 44100. Always read `analyser.context.sampleRate`.
6. **BPM detection on non-rhythmic music** - beat detection algorithms work best on music with clear percussion. Ambient or orchestral music may not produce reliable results.

## Performance Considerations

- `getByteFrequencyData()` and `getByteTimeDomainData()` are lightweight reads from a pre-computed buffer. Call them freely each frame.
- `getFloatFrequencyData()` returns decibel values (Float32Array) and has the same cost as the byte version.
- The FFT computation itself happens asynchronously in the audio thread. There is no direct CPU cost in the rendering thread.
- Smoothing, band splitting, and beat detection add negligible CPU overhead (simple array arithmetic).
- For complex multi-band analysis, pre-calculate bin ranges once at initialization rather than computing them per frame.
- History-based beat detection uses small arrays (20-50 elements). Memory overhead is trivial.

## References

- [MDN AnalyserNode Documentation](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode)
- [MDN Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [Beat Detection Using Web Audio - Joe Sullivan](http://joesul.li/van/beat-detection-using-web-audio/)
- [web-audio-beat-detector npm Package](https://www.npmjs.com/package/web-audio-beat-detector)
- [Addpipe - Understanding Audio Frequency Analysis](https://blog.addpipe.com/understanding-audio-frequency-analysis-in-javascript-a-guide-to-using-analysernode-and-getbytefrequencydata/)
- [BeatDetect.js](https://arthurbeaulieu.github.io/BeatDetect.js/doc/)
- [realtime-bpm-analyzer](https://www.npmjs.com/package/realtime-bpm-analyzer)

## Related Topics

- [Web Audio API Basics](./web-audio-api-basics.md)
- [Audio-Driven Animation](./audio-driven-animation.md)
- [Custom Particle Systems](../16-particle-systems-and-vfx/custom-particle-systems.md)

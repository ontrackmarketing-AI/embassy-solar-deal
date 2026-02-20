# Web Audio API Basics
> Category: 19 - Audio and Reactive Visuals | Difficulty: Beginner | Three.js r170+

## Overview

The Web Audio API provides a powerful system for controlling audio on the web, enabling developers to generate, process, and analyze audio in real time. Three.js builds on top of the Web Audio API with its own audio classes (`THREE.AudioListener`, `THREE.Audio`, `THREE.PositionalAudio`, and `THREE.AudioAnalyser`) that integrate seamlessly into the 3D scene graph.

`THREE.AudioListener` represents the virtual listener in the scene (typically attached to the camera). `THREE.Audio` is a non-positional audio source that plays at the same volume regardless of distance. `THREE.PositionalAudio` uses the Web Audio API's spatialization to create 3D sound that changes volume and panning based on the distance and direction between the listener and the source. `THREE.AudioAnalyser` wraps the native `AnalyserNode` to provide frequency and time-domain data that drives audio-reactive visuals.

Understanding these fundamentals is essential for building music visualizers, interactive sound environments, games with spatial audio, and any Three.js application that responds to audio input.

## Prerequisites

- Basic Three.js scene setup (scene, camera, renderer)
- Understanding of the Three.js scene graph (parent-child relationships)
- Familiarity with JavaScript Promises and async patterns
- Awareness of browser autoplay policies for audio
- Basic knowledge of audio concepts (frequency, amplitude, sampling)

## Core Concepts

### AudioContext and Browser Autoplay Policy

Modern browsers require a user interaction (click, tap, keypress) before audio can play. This is critical for any audio application:

```javascript
// Audio will not play until user interacts with the page
document.addEventListener('click', () => {
  // Resume the AudioContext after user interaction
  if (listener.context.state === 'suspended') {
    listener.context.resume();
  }
}, { once: true });
```

### THREE.AudioListener

The `AudioListener` is the virtual "ear" in the scene. Attach it to the camera so it moves and rotates with the user's viewpoint:

```javascript
import * as THREE from 'three';

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const listener = new THREE.AudioListener();
camera.add(listener);
```

The listener automatically creates and manages the underlying `AudioContext`. Access it via `listener.context`.

### THREE.Audio (Non-Positional)

`THREE.Audio` plays audio at a constant volume regardless of distance. Ideal for background music, UI sounds, or ambient audio:

```javascript
import * as THREE from 'three';

const listener = new THREE.AudioListener();
camera.add(listener);

const sound = new THREE.Audio(listener);
const audioLoader = new THREE.AudioLoader();

audioLoader.load('audio/music.mp3', (buffer) => {
  sound.setBuffer(buffer);
  sound.setLoop(true);
  sound.setVolume(0.5);
  sound.play();
});
```

Key methods and properties:

| Method / Property | Description |
|-------------------|-------------|
| `setBuffer(buffer)` | Set the AudioBuffer to play |
| `play()` | Start playback |
| `pause()` | Pause playback |
| `stop()` | Stop and reset to beginning |
| `setLoop(boolean)` | Enable/disable looping |
| `setVolume(value)` | Set volume (0.0 to 1.0) |
| `isPlaying` | Boolean indicating playback state |
| `offset` | Current playback position in seconds |
| `duration` | Total duration of the buffer |

### THREE.AudioLoader

Loads audio files and decodes them into `AudioBuffer` objects:

```javascript
const audioLoader = new THREE.AudioLoader();

// Promise-based loading
audioLoader.loadAsync('audio/effect.wav').then((buffer) => {
  sound.setBuffer(buffer);
  sound.play();
});

// With loading manager for progress tracking
const loadingManager = new THREE.LoadingManager();
loadingManager.onProgress = (url, loaded, total) => {
  console.log(`Loading: ${loaded}/${total}`);
};

const trackedLoader = new THREE.AudioLoader(loadingManager);
```

### THREE.PositionalAudio

`PositionalAudio` creates spatialized 3D sound. Volume decreases with distance, and stereo panning changes based on the listener's orientation relative to the source:

```javascript
// Create a sound that exists at a position in the scene
const positionalSound = new THREE.PositionalAudio(listener);

audioLoader.load('audio/engine.wav', (buffer) => {
  positionalSound.setBuffer(buffer);
  positionalSound.setRefDistance(5);    // distance at which volume is full
  positionalSound.setRolloffFactor(1);  // how quickly volume drops off
  positionalSound.setDistanceModel('inverse'); // 'linear', 'inverse', 'exponential'
  positionalSound.setLoop(true);
  positionalSound.play();
});

// Attach to a mesh so sound position tracks the object
const carMesh = new THREE.Mesh(geometry, material);
carMesh.add(positionalSound);
scene.add(carMesh);
```

Distance model parameters:

| Parameter | Description |
|-----------|-------------|
| `setRefDistance(d)` | Distance at which volume starts to decrease (default: 1) |
| `setMaxDistance(d)` | Maximum distance beyond which volume stays constant |
| `setRolloffFactor(f)` | Rate of volume decrease with distance |
| `setDistanceModel(m)` | Algorithm: 'linear', 'inverse', or 'exponential' |
| `setDirectionalCone(inner, outer, gain)` | Create directional sound with cone angles |

### THREE.AudioAnalyser

`AudioAnalyser` provides frequency and waveform data from an audio source. This is the bridge between audio and visual effects:

```javascript
const analyser = new THREE.AudioAnalyser(sound, 2048); // fftSize

// In animation loop:
function animate() {
  // Average frequency (single number, 0-255)
  const avgFreq = analyser.getAverageFrequency();

  // Full frequency data array (Uint8Array, 0-255 per bin)
  const freqData = analyser.getFrequencyData();

  // Use for visualization
  mesh.scale.setScalar(1 + avgFreq / 256);

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
```

The `fftSize` parameter controls the resolution of the frequency analysis:

| fftSize | Frequency Bins | Frequency Resolution | Time Resolution |
|---------|---------------|---------------------|-----------------|
| 256 | 128 | Low | High (fast response) |
| 512 | 256 | Medium-low | Medium-high |
| 1024 | 512 | Medium | Medium |
| 2048 | 1024 | Good (default) | Good |
| 4096 | 2048 | High | Lower |
| 8192 | 4096 | Very high | Low (slow response) |

The frequency bin resolution is: `sampleRate / fftSize`. For a 44100 Hz sample rate with fftSize=2048, each bin represents ~21.5 Hz.

### Direct Web Audio API Access

For advanced use cases, access the underlying Web Audio API nodes:

```javascript
// Get the native AudioContext
const audioContext = listener.context;

// Create a custom AnalyserNode
const nativeAnalyser = audioContext.createAnalyser();
nativeAnalyser.fftSize = 2048;
nativeAnalyser.smoothingTimeConstant = 0.8;

// Connect audio source to analyser
sound.getOutput().connect(nativeAnalyser);

// Time domain data (waveform)
const timeDomainData = new Uint8Array(nativeAnalyser.frequencyBinCount);
nativeAnalyser.getByteTimeDomainData(timeDomainData);

// Frequency data
const frequencyData = new Uint8Array(nativeAnalyser.frequencyBinCount);
nativeAnalyser.getByteFrequencyData(frequencyData);
```

### Microphone Input

Capture live audio from the user's microphone:

```javascript
async function setupMicrophone(listener) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const audioContext = listener.context;
  const source = audioContext.createMediaStreamSource(stream);

  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);

  const frequencyData = new Uint8Array(analyser.frequencyBinCount);

  return {
    analyser,
    getFrequencyData() {
      analyser.getByteFrequencyData(frequencyData);
      return frequencyData;
    },
    getAverageFrequency() {
      analyser.getByteFrequencyData(frequencyData);
      let sum = 0;
      for (let i = 0; i < frequencyData.length; i++) {
        sum += frequencyData[i];
      }
      return sum / frequencyData.length;
    },
    dispose() {
      stream.getTracks().forEach(track => track.stop());
      source.disconnect();
    },
  };
}
```

## Complete Code Examples

### Example 1: Basic Audio Player with Volume Visualization

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Audio setup
const listener = new THREE.AudioListener();
camera.add(listener);

const sound = new THREE.Audio(listener);
const audioLoader = new THREE.AudioLoader();
let analyser;

audioLoader.load('audio/music.mp3', (buffer) => {
  sound.setBuffer(buffer);
  sound.setLoop(true);
  sound.setVolume(0.7);
  analyser = new THREE.AudioAnalyser(sound, 256);
});

// Visualization mesh
const sphere = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1, 4),
  new THREE.MeshStandardMaterial({
    color: 0x4488ff,
    wireframe: true,
    emissive: 0x2244aa,
  })
);
scene.add(sphere);

// Lights
scene.add(new THREE.AmbientLight(0x404040, 0.5));
const pointLight = new THREE.PointLight(0x4488ff, 2, 20);
pointLight.position.set(0, 3, 3);
scene.add(pointLight);

// Play on click (browser autoplay policy)
document.addEventListener('click', () => {
  if (listener.context.state === 'suspended') {
    listener.context.resume();
  }
  if (!sound.isPlaying) {
    sound.play();
  }
}, { once: true });

const controls = new OrbitControls(camera, renderer.domElement);

function animate() {
  requestAnimationFrame(animate);

  if (analyser) {
    const avgFreq = analyser.getAverageFrequency();
    const scale = 1 + avgFreq / 128;
    sphere.scale.setScalar(scale);

    // Color reactive
    const hue = (avgFreq / 256) * 0.3;
    sphere.material.color.setHSL(hue + 0.55, 0.8, 0.5);
    sphere.material.emissive.setHSL(hue + 0.55, 0.5, avgFreq / 512);
    pointLight.color.setHSL(hue + 0.55, 0.8, 0.5);
    pointLight.intensity = 1 + avgFreq / 64;
  }

  sphere.rotation.y += 0.005;
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: 3D Positional Audio Scene

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 5, 15);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Audio listener on camera
const listener = new THREE.AudioListener();
camera.add(listener);

// Ground plane
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(50, 50),
  new THREE.MeshStandardMaterial({ color: 0x333344, roughness: 0.8 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Lights
scene.add(new THREE.AmbientLight(0x404060, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 0.8));

// Audio sources - multiple sound-emitting objects
const audioLoader = new THREE.AudioLoader();

function createSoundObject(position, color, audioFile, refDistance = 5) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 16, 16),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.3,
    })
  );
  mesh.position.copy(position);
  scene.add(mesh);

  // Ring indicator for sound range
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(refDistance - 0.1, refDistance, 32),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  mesh.add(ring);

  // Positional audio
  const positionalAudio = new THREE.PositionalAudio(listener);
  audioLoader.load(audioFile, (buffer) => {
    positionalAudio.setBuffer(buffer);
    positionalAudio.setRefDistance(refDistance);
    positionalAudio.setRolloffFactor(1);
    positionalAudio.setLoop(true);
    positionalAudio.setVolume(0.8);
  });
  mesh.add(positionalAudio);

  return { mesh, audio: positionalAudio };
}

const source1 = createSoundObject(
  new THREE.Vector3(-5, 0.5, 0), 0xff4444, 'audio/drums.wav', 5
);
const source2 = createSoundObject(
  new THREE.Vector3(5, 0.5, 0), 0x44ff44, 'audio/bass.wav', 7
);
const source3 = createSoundObject(
  new THREE.Vector3(0, 0.5, -5), 0x4444ff, 'audio/melody.wav', 4
);

// Start all sounds on click
document.addEventListener('click', () => {
  if (listener.context.state === 'suspended') {
    listener.context.resume();
  }
  [source1, source2, source3].forEach(({ audio }) => {
    if (!audio.isPlaying && audio.buffer) {
      audio.play();
    }
  });
}, { once: true });

// Helper to visualize listener position
const listenerMarker = new THREE.Mesh(
  new THREE.ConeGeometry(0.3, 0.5, 8),
  new THREE.MeshBasicMaterial({ color: 0xffff00 })
);
listenerMarker.rotation.x = Math.PI;
scene.add(listenerMarker);

const controls = new OrbitControls(camera, renderer.domElement);

function animate() {
  requestAnimationFrame(animate);

  // Animate sound sources
  const t = Date.now() * 0.001;
  source1.mesh.position.x = Math.sin(t * 0.5) * 5;
  source2.mesh.position.z = Math.cos(t * 0.3) * 5;

  // Update listener marker
  listenerMarker.position.copy(camera.position);
  listenerMarker.position.y = 0.3;

  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Frequency Data Visualization Bars

```javascript
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a0a);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 8, 20);
camera.lookAt(0, 3, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const listener = new THREE.AudioListener();
camera.add(listener);

const sound = new THREE.Audio(listener);
const audioLoader = new THREE.AudioLoader();
let analyser;

audioLoader.load('audio/music.mp3', (buffer) => {
  sound.setBuffer(buffer);
  sound.setLoop(true);
  sound.setVolume(0.6);
  analyser = new THREE.AudioAnalyser(sound, 512); // 256 frequency bins
});

// Create frequency bars
const barCount = 64; // use first 64 of 256 bins
const bars = [];
const barWidth = 0.3;
const barSpacing = 0.4;
const totalWidth = barCount * barSpacing;

for (let i = 0; i < barCount; i++) {
  const geometry = new THREE.BoxGeometry(barWidth, 1, barWidth);
  // Shift origin to bottom
  geometry.translate(0, 0.5, 0);

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color().setHSL(i / barCount, 0.8, 0.5),
    emissive: new THREE.Color().setHSL(i / barCount, 0.5, 0.1),
    metalness: 0.3,
    roughness: 0.6,
  });

  const bar = new THREE.Mesh(geometry, material);
  bar.position.x = i * barSpacing - totalWidth / 2;
  bar.position.y = 0;
  scene.add(bar);
  bars.push(bar);
}

// Ground reflection plane
const mirror = new THREE.Mesh(
  new THREE.PlaneGeometry(totalWidth + 4, 10),
  new THREE.MeshStandardMaterial({
    color: 0x111111,
    roughness: 0.1,
    metalness: 0.9,
  })
);
mirror.rotation.x = -Math.PI / 2;
mirror.position.y = -0.01;
scene.add(mirror);

// Lighting
scene.add(new THREE.AmbientLight(0x222222));
const spotLight = new THREE.SpotLight(0xffffff, 2, 50, Math.PI / 4);
spotLight.position.set(0, 15, 10);
scene.add(spotLight);

// Play on click
document.addEventListener('click', () => {
  if (listener.context.state === 'suspended') listener.context.resume();
  if (!sound.isPlaying) sound.play();
}, { once: true });

// Smoothed values for bars
const smoothed = new Float32Array(barCount).fill(0);

function animate() {
  requestAnimationFrame(animate);

  if (analyser) {
    const freqData = analyser.getFrequencyData();

    for (let i = 0; i < barCount; i++) {
      const value = freqData[i] / 255;

      // Smooth the animation
      smoothed[i] += (value - smoothed[i]) * 0.3;

      const height = Math.max(smoothed[i] * 10, 0.05);
      bars[i].scale.y = height;

      // Color intensity based on value
      bars[i].material.emissiveIntensity = smoothed[i] * 0.5;
    }
  }

  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Always handle the autoplay policy** by resuming the AudioContext on user interaction. Without this, audio will silently fail in most browsers.
2. **Attach the AudioListener to the camera** for proper spatial audio perception.
3. **Use `THREE.AudioAnalyser`** for simple frequency analysis rather than creating raw `AnalyserNode` instances, unless you need time-domain data.
4. **Set appropriate `refDistance`** for positional audio. This is the distance at which volume begins to decrease, and it should match the visual scale of your scene.
5. **Preload audio buffers** before they are needed. Audio loading is asynchronous and can cause noticeable delays if triggered during gameplay.
6. **Use `smoothingTimeConstant`** on the AnalyserNode (0.0-1.0) to reduce visual jitter in frequency visualizations. Values around 0.8 work well.
7. **Check `sound.isPlaying`** before calling `play()` to avoid errors from attempting to play an already-playing sound.

## Common Pitfalls

1. **Audio not playing at all** - most likely the AudioContext is suspended due to browser autoplay policy. Resume it on user interaction.
2. **Analyser returning all zeros** - the audio source is not connected to the analyser, or the audio has not started playing yet.
3. **Positional audio not changing with distance** - `refDistance` may be set too high relative to the scene scale, or the listener is not attached to the camera.
4. **Calling `play()` on an already playing sound** throws an error. Always check `isPlaying` first.
5. **Memory leaks from audio buffers** - call `sound.disconnect()` and set the buffer to null when removing sounds from the scene.
6. **CORS errors when loading audio** - audio files must be served with proper CORS headers if loaded from a different origin.
7. **FFT size not a power of 2** - the `fftSize` parameter must be a power of 2 (256, 512, 1024, 2048, etc.) or an error will be thrown.

## Performance Considerations

- `getFrequencyData()` and `getByteTimeDomainData()` are lightweight operations that read from the already-computed FFT buffer. Safe to call every frame.
- Larger `fftSize` values provide better frequency resolution but slightly increase memory usage (the array size is `fftSize / 2`).
- `THREE.Audio` and `THREE.PositionalAudio` use the native Web Audio API spatialization, which is hardware-accelerated in most browsers.
- Loading large audio files (full songs) can consume significant memory. Consider streaming for long audio files using `<audio>` elements with `createMediaElementSource()`.
- Multiple `PositionalAudio` sources are handled efficiently by the Web Audio API, but each adds a small CPU cost for distance and panning calculations.
- Avoid creating new `Uint8Array` or `Float32Array` objects each frame for analyser data. Reuse pre-allocated arrays.

## References

- [Three.js AudioListener Documentation](https://threejs.org/docs/#api/en/audio/AudioListener)
- [Three.js Audio Documentation](https://threejs.org/docs/#api/en/audio/Audio)
- [Three.js PositionalAudio Documentation](https://threejs.org/docs/#api/en/audio/PositionalAudio)
- [Three.js AudioAnalyser Documentation](https://threejs.org/docs/#api/en/audio/AudioAnalyser)
- [Three.js AudioLoader Documentation](https://threejs.org/docs/#api/en/loaders/AudioLoader)
- [MDN Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [MDN AnalyserNode](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode)

## Related Topics

- [Frequency Analysis](./frequency-analysis.md)
- [Audio-Driven Animation](./audio-driven-animation.md)
- [Custom Particle Systems](../16-particle-systems-and-vfx/custom-particle-systems.md)

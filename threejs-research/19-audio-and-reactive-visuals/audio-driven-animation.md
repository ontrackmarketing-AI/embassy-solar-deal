# Audio-Driven Animation
> Category: 19 - Audio and Reactive Visuals | Difficulty: Advanced | Three.js r170+

## Overview

Audio-driven animation connects frequency analysis and beat detection to Three.js visual parameters, creating geometry, materials, particles, and shaders that respond dynamically to music. The core challenge is mapping audio features (bass energy, treble brightness, beat events, spectral centroid) to visual properties (scale, position, color, emission, particle count) in a way that feels musical and intentional rather than random.

Effective audio-reactive visuals use different frequency bands to drive different visual layers: bass frequencies control large-scale structural changes (camera movement, global scale pulses), mid frequencies drive medium-detail animation (mesh deformation, color shifts), and treble frequencies animate fine details (particles, shimmer, high-frequency noise). Beat events trigger one-shot effects like particle bursts, flash effects, or camera shakes.

Building a complete music visualizer requires combining frequency band extraction, beat detection, smoothing, and mapping functions with Three.js rendering techniques including custom shaders, particle systems, post-processing effects, and procedural geometry. The result is an immersive visual experience that feels inseparably connected to the music.

## Prerequisites

- Understanding of Web Audio API and THREE.AudioAnalyser
- Knowledge of frequency analysis and beat detection
- Proficiency with Three.js ShaderMaterial and GLSL
- Familiarity with particle systems and post-processing
- Understanding of easing functions and animation curves
- Experience with Three.js geometry manipulation

## Core Concepts

### Mapping Audio to Visual Parameters

The fundamental operation is mapping a normalized audio value (0-1) to a visual range:

```javascript
class AudioMapper {
  constructor() {
    this.smoothValues = {};
  }

  // Map a value from one range to another with optional easing
  map(value, inMin, inMax, outMin, outMax, easing = null) {
    let t = (value - inMin) / (inMax - inMin);
    t = Math.max(0, Math.min(1, t));

    if (easing) t = easing(t);

    return outMin + t * (outMax - outMin);
  }

  // Smoothed mapping (prevents jitter)
  smoothMap(key, value, smoothing = 0.9) {
    if (!(key in this.smoothValues)) {
      this.smoothValues[key] = value;
    }
    this.smoothValues[key] = this.smoothValues[key] * smoothing + value * (1 - smoothing);
    return this.smoothValues[key];
  }

  // Trigger-based mapping (resets on beat)
  triggerDecay(key, beatActive, decayRate = 0.95) {
    if (!(key in this.smoothValues)) {
      this.smoothValues[key] = 0;
    }
    if (beatActive) {
      this.smoothValues[key] = 1.0;
    } else {
      this.smoothValues[key] *= decayRate;
    }
    return this.smoothValues[key];
  }
}

// Common easing functions for audio mapping
const easings = {
  quadIn: (t) => t * t,
  quadOut: (t) => t * (2 - t),
  cubicOut: (t) => (--t) * t * t + 1,
  exponential: (t) => t === 0 ? 0 : Math.pow(2, 10 * (t - 1)),
  elastic: (t) => Math.sin(-13 * Math.PI / 2 * (t + 1)) * Math.pow(2, -10 * t) + 1,
};
```

### Audio-Reactive Materials

Pass frequency data to shaders via uniforms:

```javascript
const reactiveVertexShader = `
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uTime;

  varying vec3 vNormal;
  varying float vDisplacement;

  // Simplex noise (abbreviated for clarity)
  float snoise(vec3 v) {
    // ... noise implementation
    return 0.0;
  }

  void main() {
    vNormal = normal;

    // Displace vertices based on frequency bands
    vec3 pos = position;

    // Bass: large-scale pulsing
    pos *= 1.0 + uBass * 0.3;

    // Mid: noise-based surface deformation
    float noiseScale = 2.0 + uMid * 3.0;
    float noiseValue = snoise(pos * noiseScale + uTime * 0.5);
    pos += normal * noiseValue * uMid * 0.2;

    // Treble: high-frequency vibration
    pos += normal * sin(position.y * 20.0 + uTime * 10.0) * uTreble * 0.05;

    vDisplacement = length(pos - position);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const reactiveFragmentShader = `
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uBeat;
  uniform vec3 uBaseColor;

  varying vec3 vNormal;
  varying float vDisplacement;

  void main() {
    // Base color shifts with mid frequencies
    float hueShift = uMid * 0.3;
    vec3 color = uBaseColor;

    // Displacement-based coloring
    vec3 hotColor = vec3(1.0, 0.3, 0.1);
    color = mix(color, hotColor, vDisplacement * 3.0);

    // Beat flash
    color += vec3(1.0) * uBeat * 0.5;

    // Treble-driven rim glow
    float rim = 1.0 - max(dot(normalize(vNormal), vec3(0, 0, 1)), 0.0);
    rim = pow(rim, 3.0);
    color += vec3(0.2, 0.5, 1.0) * rim * uTreble * 2.0;

    // Emissive intensity from overall energy
    float emission = uBass * 0.3 + uMid * 0.2 + uTreble * 0.1;

    gl_FragColor = vec4(color * (1.0 + emission), 1.0);
  }
`;

const reactiveMaterial = new THREE.ShaderMaterial({
  vertexShader: reactiveVertexShader,
  fragmentShader: reactiveFragmentShader,
  uniforms: {
    uBass: { value: 0 },
    uMid: { value: 0 },
    uTreble: { value: 0 },
    uBeat: { value: 0 },
    uTime: { value: 0 },
    uBaseColor: { value: new THREE.Color(0.1, 0.3, 0.8) },
  },
});
```

### Bass-Driven Scale and Camera Shake

Large visual elements respond to bass frequencies:

```javascript
class BassReactor {
  constructor(target, camera) {
    this.target = target;
    this.camera = camera;
    this.baseScale = target.scale.clone();
    this.cameraBasePos = camera.position.clone();
    this.shakeAmount = 0;
  }

  update(bassValue, isBeat) {
    // Scale pulse on bass
    const scaleFactor = 1.0 + bassValue * 0.3;
    this.target.scale.copy(this.baseScale).multiplyScalar(scaleFactor);

    // Camera shake on beat
    if (isBeat) {
      this.shakeAmount = 0.3;
    }
    this.shakeAmount *= 0.9; // decay

    if (this.shakeAmount > 0.01) {
      this.camera.position.x = this.cameraBasePos.x +
        (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.y = this.cameraBasePos.y +
        (Math.random() - 0.5) * this.shakeAmount;
    } else {
      this.camera.position.copy(this.cameraBasePos);
    }
  }
}
```

### Treble-Driven Particles

High frequencies drive fine particle effects:

```javascript
class TrebleParticles {
  constructor(scene, count = 3000) {
    this.scene = scene;
    this.maxCount = count;

    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const lifetimes = new Float32Array(count);
    const maxLifetimes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      lifetimes[i] = -1; // inactive
    }

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(positions, 3);
    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('lifetime', new THREE.BufferAttribute(lifetimes, 1));
    this.geometry.setAttribute('maxLifetime', new THREE.BufferAttribute(maxLifetimes, 1));

    this.velocities = velocities;
    this.lifetimes = lifetimes;
    this.maxLifetimes = maxLifetimes;

    const vertexShader = `
      attribute float lifetime;
      attribute float maxLifetime;
      varying float vLife;

      void main() {
        vLife = lifetime / maxLifetime;
        if (lifetime < 0.0) {
          gl_PointSize = 0.0;
          gl_Position = vec4(0.0);
          return;
        }
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (1.0 - vLife) * 4.0 * (100.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `;

    const fragmentShader = `
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float alpha = (1.0 - d * 2.0) * (1.0 - vLife);
        vec3 color = mix(vec3(1.0, 0.8, 0.4), vec3(0.2, 0.5, 1.0), vLife);
        gl_FragColor = vec4(color, alpha);
      }
    `;

    this.material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.mesh = new THREE.Points(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.nextIndex = 0;
  }

  emit(trebleValue, origin) {
    // Emission rate proportional to treble energy
    const count = Math.floor(trebleValue * 20);
    const positions = this.posAttr.array;

    for (let n = 0; n < count; n++) {
      const i = this.nextIndex;
      this.nextIndex = (this.nextIndex + 1) % this.maxCount;

      positions[i * 3] = origin.x + (Math.random() - 0.5) * 0.5;
      positions[i * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.5;
      positions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.5;

      const speed = trebleValue * 3;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      this.velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      this.velocities[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
      this.velocities[i * 3 + 2] = Math.cos(phi) * speed;

      this.lifetimes[i] = 0;
      this.maxLifetimes[i] = 0.5 + Math.random() * 1.5;
    }
  }

  update(dt) {
    const positions = this.posAttr.array;

    for (let i = 0; i < this.maxCount; i++) {
      if (this.lifetimes[i] < 0) continue;

      this.lifetimes[i] += dt;
      if (this.lifetimes[i] >= this.maxLifetimes[i]) {
        this.lifetimes[i] = -1;
        continue;
      }

      positions[i * 3] += this.velocities[i * 3] * dt;
      positions[i * 3 + 1] += this.velocities[i * 3 + 1] * dt;
      positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;

      // Friction
      this.velocities[i * 3] *= 0.98;
      this.velocities[i * 3 + 1] *= 0.98;
      this.velocities[i * 3 + 2] *= 0.98;
    }

    this.posAttr.needsUpdate = true;
    this.geometry.attributes.lifetime.needsUpdate = true;
  }
}
```

### Audio-Reactive Shaders (Full-Screen)

Pass frequency data as a texture uniform for shader-driven visualizations:

```javascript
function createFrequencyTexture(analyser) {
  const binCount = analyser.frequencyBinCount;
  const data = new Uint8Array(binCount);
  const texture = new THREE.DataTexture(
    data, binCount, 1,
    THREE.RedFormat,
    THREE.UnsignedByteType
  );
  texture.needsUpdate = true;

  return {
    texture,
    data,
    update() {
      analyser.getByteFrequencyData(data);
      texture.needsUpdate = true;
    },
  };
}

const visualizerShader = {
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uFrequencyData;
    uniform float uTime;
    uniform float uBeat;
    uniform vec2 uResolution;

    varying vec2 vUv;

    void main() {
      vec2 uv = vUv;
      vec2 center = uv - 0.5;
      float dist = length(center);
      float angle = atan(center.y, center.x);

      // Sample frequency data based on distance from center
      float freqSample = texture2D(uFrequencyData, vec2(dist * 2.0, 0.0)).r;

      // Radial frequency visualization
      float angleNorm = (angle + 3.14159) / (2.0 * 3.14159);
      float freqAngle = texture2D(uFrequencyData, vec2(angleNorm, 0.0)).r;

      // Ring pattern
      float ring = abs(sin(dist * 20.0 - uTime * 2.0 - freqSample * 5.0));
      ring = smoothstep(0.0, 0.1, ring);

      // Color
      vec3 color1 = vec3(0.1, 0.3, 0.9);
      vec3 color2 = vec3(0.9, 0.2, 0.5);
      vec3 color = mix(color1, color2, freqSample);

      // Beat flash
      color += vec3(1.0) * uBeat * 0.3 * (1.0 - dist * 2.0);

      float alpha = ring * freqSample * (1.0 - dist * 1.5);
      alpha = max(alpha, freqAngle * 0.3 * (1.0 - dist));

      gl_FragColor = vec4(color * alpha * 2.0, 1.0);
    }
  `,
};
```

### Waveform Geometry Visualization

Map time-domain data to 3D geometry:

```javascript
function createWaveformRing(scene, analyser) {
  const segments = 128;
  const radius = 3;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(segments * 3);
  const colors = new Float32Array(segments * 3);

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    linewidth: 1,
    transparent: true,
    opacity: 0.8,
  });

  // Create a closed loop
  const indices = [];
  for (let i = 0; i < segments; i++) {
    indices.push(i, (i + 1) % segments);
  }
  geometry.setIndex(indices);

  const mesh = new THREE.LineSegments(geometry, material);
  scene.add(mesh);

  const timeDomainData = new Uint8Array(analyser.frequencyBinCount);
  const step = Math.floor(analyser.frequencyBinCount / segments);

  return {
    mesh,
    update() {
      analyser.getByteTimeDomainData(timeDomainData);

      for (let i = 0; i < segments; i++) {
        const angle = (i / segments) * Math.PI * 2;
        const sample = timeDomainData[i * step] / 128 - 1; // -1 to 1
        const r = radius + sample * 1.5;

        positions[i * 3] = Math.cos(angle) * r;
        positions[i * 3 + 1] = Math.sin(angle) * r;
        positions[i * 3 + 2] = 0;

        // Color based on amplitude
        const intensity = Math.abs(sample);
        const hue = 0.6 - intensity * 0.5;
        const color = new THREE.Color().setHSL(hue, 0.8, 0.5 + intensity * 0.3);
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
      }

      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
    },
  };
}
```

## Complete Code Examples

### Example 1: Complete Music Visualizer

```javascript
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// Setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 10);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Post-processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  1.5, 0.4, 0.85
);
composer.addPass(bloom);

// Audio
const listener = new THREE.AudioListener();
camera.add(listener);
const sound = new THREE.Audio(listener);

let nativeAnalyser;
let bands;
let beatDetector;
let mapper;

new THREE.AudioLoader().load('audio/music.mp3', (buffer) => {
  sound.setBuffer(buffer);
  sound.setLoop(true);
  sound.setVolume(0.7);

  nativeAnalyser = listener.context.createAnalyser();
  nativeAnalyser.fftSize = 2048;
  nativeAnalyser.smoothingTimeConstant = 0.8;
  sound.getOutput().connect(nativeAnalyser);

  bands = new FrequencyBands(nativeAnalyser);
  beatDetector = new BeatDetector(nativeAnalyser, {
    threshold: 1.4,
    minInterval: 0.2,
  });
  mapper = new AudioMapper();
});

// Central reactive sphere
const sphere = new THREE.Mesh(
  new THREE.IcosahedronGeometry(2, 5),
  new THREE.ShaderMaterial({
    vertexShader: reactiveVertexShader,
    fragmentShader: reactiveFragmentShader,
    uniforms: {
      uBass: { value: 0 },
      uMid: { value: 0 },
      uTreble: { value: 0 },
      uBeat: { value: 0 },
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color(0.1, 0.2, 0.6) },
    },
  })
);
scene.add(sphere);

// Frequency ring bars
const ringBars = [];
const ringBarCount = 64;
for (let i = 0; i < ringBarCount; i++) {
  const angle = (i / ringBarCount) * Math.PI * 2;
  const r = 4;
  const geo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  geo.translate(0, 0.05, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color().setHSL(i / ringBarCount, 0.8, 0.5),
    transparent: true,
    opacity: 0.8,
  });
  const bar = new THREE.Mesh(geo, mat);
  bar.position.set(Math.cos(angle) * r, Math.sin(angle) * r, 0);
  bar.rotation.z = angle - Math.PI / 2;
  scene.add(bar);
  ringBars.push(bar);
}

// Treble particles
const trebleParticles = new TrebleParticles(scene, 2000);

// Waveform ring
let waveformRing;

// Background stars
const starsGeo = new THREE.BufferGeometry();
const starPositions = new Float32Array(1000 * 3);
for (let i = 0; i < 1000; i++) {
  starPositions[i * 3] = (Math.random() - 0.5) * 50;
  starPositions[i * 3 + 1] = (Math.random() - 0.5) * 50;
  starPositions[i * 3 + 2] = -10 - Math.random() * 30;
}
starsGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const starsMesh = new THREE.Points(starsGeo, new THREE.PointsMaterial({
  size: 0.05,
  color: 0x444466,
  transparent: true,
  blending: THREE.AdditiveBlending,
}));
scene.add(starsMesh);

// Start
document.addEventListener('click', () => {
  if (listener.context.state === 'suspended') listener.context.resume();
  if (!sound.isPlaying) sound.play();
}, { once: true });

const clock = new THREE.Clock();
const smoothedBands = { bass: 0, mid: 0, treble: 0 };

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const elapsed = clock.getElapsedTime();

  if (bands && beatDetector && mapper) {
    bands.update();
    const isBeat = beatDetector.update(elapsed);

    // Get smoothed band values
    const bass = bands.getBandNormalized('bass');
    const mid = bands.getBandNormalized('mid');
    const treble = bands.getBandNormalized('treble');

    smoothedBands.bass = mapper.smoothMap('bass', bass, 0.85);
    smoothedBands.mid = mapper.smoothMap('mid', mid, 0.85);
    smoothedBands.treble = mapper.smoothMap('treble', treble, 0.85);

    const beatValue = mapper.triggerDecay('beat', isBeat, 0.92);

    // Update sphere shader
    sphere.material.uniforms.uBass.value = smoothedBands.bass;
    sphere.material.uniforms.uMid.value = smoothedBands.mid;
    sphere.material.uniforms.uTreble.value = smoothedBands.treble;
    sphere.material.uniforms.uBeat.value = beatValue;
    sphere.material.uniforms.uTime.value = elapsed;

    // Update ring bars
    const freqData = nativeAnalyser ? (() => {
      const d = new Uint8Array(nativeAnalyser.frequencyBinCount);
      nativeAnalyser.getByteFrequencyData(d);
      return d;
    })() : null;

    if (freqData) {
      const step = Math.floor(freqData.length / ringBarCount);
      for (let i = 0; i < ringBarCount; i++) {
        const value = freqData[i * step] / 255;
        ringBars[i].scale.y = 0.5 + value * 15;
        ringBars[i].material.opacity = 0.3 + value * 0.7;
      }
    }

    // Treble particles
    trebleParticles.emit(smoothedBands.treble, new THREE.Vector3(0, 0, 0));
    trebleParticles.update(dt);

    // Camera response
    camera.position.z = 10 - smoothedBands.bass * 2;
    camera.rotation.z = Math.sin(elapsed * 0.5) * 0.05 + beatValue * 0.1;

    // Bloom intensity from energy
    bloom.strength = 1.0 + smoothedBands.bass * 1.5 + beatValue;

    // Star brightness
    starsMesh.material.opacity = 0.3 + smoothedBands.treble * 0.7;
  }

  sphere.rotation.y = elapsed * 0.2;
  sphere.rotation.x = Math.sin(elapsed * 0.3) * 0.3;

  composer.render();
}
animate();
```

### Example 2: Audio-Reactive Terrain

```javascript
import * as THREE from 'three';

function createAudioTerrain(scene, analyser) {
  const size = 20;
  const segments = 64;
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
  geometry.rotateX(-Math.PI / 2);

  const vertexShader = `
    uniform sampler2D uFrequencyTexture;
    uniform float uTime;
    uniform float uBass;

    varying float vHeight;
    varying vec2 vUv;

    void main() {
      vUv = uv;

      vec3 pos = position;

      // Sample frequency based on position
      float freqSample = texture2D(uFrequencyTexture, vec2(uv.x, 0.0)).r;

      // Height displacement
      float wave1 = sin(pos.x * 0.5 + uTime) * 0.3;
      float wave2 = cos(pos.z * 0.3 + uTime * 0.7) * 0.2;
      float audioHeight = freqSample * 3.0 * (1.0 - abs(uv.y - 0.5) * 2.0);

      pos.y = wave1 + wave2 + audioHeight + uBass * 0.5;
      vHeight = pos.y;

      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `;

  const fragmentShader = `
    uniform float uTime;
    varying float vHeight;
    varying vec2 vUv;

    void main() {
      // Color based on height
      vec3 low = vec3(0.05, 0.1, 0.3);
      vec3 mid = vec3(0.1, 0.4, 0.8);
      vec3 high = vec3(1.0, 0.5, 0.2);

      float h = clamp(vHeight / 3.0, 0.0, 1.0);
      vec3 color;
      if (h < 0.5) {
        color = mix(low, mid, h * 2.0);
      } else {
        color = mix(mid, high, (h - 0.5) * 2.0);
      }

      // Grid lines
      float gridX = abs(fract(vUv.x * 32.0) - 0.5) * 2.0;
      float gridZ = abs(fract(vUv.y * 32.0) - 0.5) * 2.0;
      float grid = max(
        smoothstep(0.95, 1.0, gridX),
        smoothstep(0.95, 1.0, gridZ)
      );
      color += vec3(0.2, 0.4, 0.8) * grid * 0.3;

      gl_FragColor = vec4(color, 1.0);
    }
  `;

  const freqTexture = createFrequencyTexture(analyser);

  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: {
      uFrequencyTexture: { value: freqTexture.texture },
      uTime: { value: 0 },
      uBass: { value: 0 },
    },
    wireframe: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  return {
    mesh,
    update(elapsed, bassValue) {
      freqTexture.update();
      material.uniforms.uTime.value = elapsed;
      material.uniforms.uBass.value = bassValue;
    },
  };
}
```

### Example 3: Audio-Reactive Particle Sphere

```javascript
import * as THREE from 'three';

function createAudioParticleSphere(scene, analyser) {
  const count = 5000;
  const radius = 3;

  const geometry = new THREE.BufferGeometry();
  const basePositions = new Float32Array(count * 3);
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const freqIndices = new Float32Array(count); // which frequency bin drives this particle

  // Distribute on sphere surface
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = radius;

    basePositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    basePositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    basePositions[i * 3 + 2] = r * Math.cos(phi);

    positions[i * 3] = basePositions[i * 3];
    positions[i * 3 + 1] = basePositions[i * 3 + 1];
    positions[i * 3 + 2] = basePositions[i * 3 + 2];

    sizes[i] = 2 + Math.random() * 3;

    // Map phi angle to frequency index (poles = bass, equator = treble)
    freqIndices[i] = Math.abs(phi / Math.PI - 0.5) * 2; // 0-1
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('freqIndex', new THREE.BufferAttribute(freqIndices, 1));

  const vertexShader = `
    attribute float size;
    attribute float freqIndex;

    uniform sampler2D uFrequencyTexture;
    uniform float uTime;
    uniform float uBeat;

    varying float vFreqValue;

    void main() {
      // Sample frequency for this particle
      float freq = texture2D(uFrequencyTexture, vec2(freqIndex, 0.0)).r;
      vFreqValue = freq;

      // Displace outward based on frequency
      vec3 dir = normalize(position);
      vec3 pos = position + dir * freq * 2.0;

      // Beat pulse
      pos += dir * uBeat * 0.5;

      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = size * (1.0 + freq * 2.0) * (100.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }
  `;

  const fragmentShader = `
    varying float vFreqValue;

    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;

      float alpha = (1.0 - d * 2.0) * (0.3 + vFreqValue * 0.7);

      // Color: low freq = red, high freq = blue
      vec3 color = mix(vec3(1.0, 0.2, 0.1), vec3(0.1, 0.5, 1.0), vFreqValue);
      color *= 1.0 + vFreqValue;

      gl_FragColor = vec4(color, alpha);
    }
  `;

  const freqTexture = createFrequencyTexture(analyser);

  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: {
      uFrequencyTexture: { value: freqTexture.texture },
      uTime: { value: 0 },
      uBeat: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Points(geometry, material);
  scene.add(mesh);

  return {
    mesh,
    update(elapsed, beatValue) {
      freqTexture.update();
      material.uniforms.uTime.value = elapsed;
      material.uniforms.uBeat.value = beatValue;
      mesh.rotation.y = elapsed * 0.1;
    },
  };
}
```

## Best Practices

1. **Map frequency bands to visual layers semantically**: bass (20-250 Hz) for structural motion, mids (250-4000 Hz) for detail and color, treble (4000-20000 Hz) for fine particles and shimmer.
2. **Smooth all audio-driven values** before applying them to visuals. Raw FFT data produces jittery, unpleasant motion.
3. **Use beat detection for trigger events** (particle bursts, flash effects, color changes) rather than continuous mapping, as it creates more impactful moments.
4. **Apply non-linear mapping** (easing functions) between audio values and visual parameters. Linear mapping often makes effects feel flat.
5. **Layer multiple visual elements** driven by different frequency ranges to create depth and complexity.
6. **Use post-processing bloom** to enhance the glow of audio-reactive emissive materials.
7. **Pass frequency data as a texture** to shaders rather than individual uniforms when you need per-frequency resolution in the shader.

## Common Pitfalls

1. **All visuals responding identically to the same audio signal** looks monotonous. Differentiate by mapping different bands to different elements.
2. **Overly aggressive audio mapping** produces seizure-inducing flashing. Use smooth transitions and moderate scaling factors.
3. **Beat detection false positives** cause unexpected visual triggers. Use a minimum interval between detected beats and variance-based thresholds.
4. **Not smoothing between frames** causes visuals to vibrate rather than pulse musically.
5. **Frequency data as DataTexture not updating** - remember to set `texture.needsUpdate = true` every frame after writing new data.
6. **Camera shaking too aggressively** - scale shake intensity to a small fraction (0.1-0.3) of the beat signal, not the full value.

## Performance Considerations

- Audio analysis (FFT) runs on the audio thread and has zero cost on the rendering thread. Reading the data each frame is negligible.
- Passing frequency data as a 1D DataTexture (1024x1 pixels) to shaders is efficient and avoids per-bin uniform overhead.
- Post-processing bloom is the most expensive visual component in most audio visualizers. Reduce bloom resolution for better performance.
- Particle systems driven by audio should cap their maximum count to prevent emission rate from scaling unboundedly with loud music.
- Vertex displacement in the audio-reactive shader scales with geometry complexity. Use LOD or reduce segment counts for mobile.
- If using multiple AnalyserNode instances, connect them in parallel from the audio source rather than chaining them.

## References

- [Codrops - 3D Audio Visualizer with Three.js](https://tympanus.net/codrops/2025/06/18/coding-a-3d-audio-visualizer-with-three-js-gsap-web-audio-api/)
- [Codrops - Audio-Reactive Visuals with Dynamic Particles](https://tympanus.net/codrops/2023/12/19/creating-audio-reactive-visuals-with-dynamic-particles-in-three-js/)
- [Codrops - Audio Reactive Shaders with Shader Park](https://tympanus.net/codrops/2023/02/07/audio-reactive-shaders-with-three-js-and-shader-park/)
- [Medium - Music Visualiser with THREE.js & Web Audio API](https://medium.com/@mag_ops/music-visualiser-with-three-js-web-audio-api-b30175e7b5ba)
- [Audio Reactive Visuals Documentation](https://audioreactivevisuals.com/)
- [r3f-audio-visualizer](https://github.com/dcyoung/r3f-audio-visualizer)
- [Three.js Music Visualiser](https://github.com/jhancock532/Three-JS-Music-Visualiser)

## Related Topics

- [Web Audio API Basics](./web-audio-api-basics.md)
- [Frequency Analysis](./frequency-analysis.md)
- [Custom Particle Systems](../16-particle-systems-and-vfx/custom-particle-systems.md)
- [Trails and Ribbons](../16-particle-systems-and-vfx/trails-and-ribbons.md)

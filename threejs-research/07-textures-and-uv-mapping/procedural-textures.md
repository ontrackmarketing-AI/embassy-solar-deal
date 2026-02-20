# Procedural Textures
> Category: 07 - Textures and UV Mapping | Difficulty: Intermediate | Three.js r170+

## Overview

Procedural textures are generated algorithmically at runtime rather than loaded from image files. They offer several advantages: infinite resolution, dynamic content, parameterized variation, and zero network transfer cost. Three.js provides multiple approaches for creating procedural textures, from simple canvas-based drawing to GPU-computed noise patterns.

The three primary mechanisms for procedural textures in Three.js are CanvasTexture (using the HTML5 Canvas 2D API), DataTexture (raw pixel data arrays), and VideoTexture (live video or webcam feeds). For more complex patterns, fragment shaders can generate textures entirely on the GPU using noise functions, mathematical patterns, and fractal algorithms.

Procedural textures are particularly valuable for terrain generation, animated effects, unique material variations, data visualization overlays, and any scenario where pre-made textures would be impractical or too memory-intensive.

## Prerequisites

- Understanding of Three.js textures and materials
- Familiarity with HTML5 Canvas 2D API
- Basic knowledge of typed arrays (Uint8Array, Float32Array)
- Understanding of UV mapping concepts
- Optional: GLSL shader knowledge for GPU-based procedural textures

## Core Concepts

### CanvasTexture

CanvasTexture wraps an HTML5 Canvas element as a Three.js texture. Any content drawn on the canvas appears on the 3D surface. This is the most accessible approach for procedural textures, since the Canvas 2D API is widely understood and versatile.

```javascript
import * as THREE from 'three';

// Create a canvas and draw on it
const canvas = document.createElement('canvas');
canvas.width = 512;
canvas.height = 512;
const ctx = canvas.getContext('2d');

// Draw a gradient
const gradient = ctx.createLinearGradient(0, 0, 512, 512);
gradient.addColorStop(0, '#ff0000');
gradient.addColorStop(0.5, '#00ff00');
gradient.addColorStop(1, '#0000ff');
ctx.fillStyle = gradient;
ctx.fillRect(0, 0, 512, 512);

// Draw some shapes
ctx.fillStyle = '#ffffff';
ctx.beginPath();
ctx.arc(256, 256, 100, 0, Math.PI * 2);
ctx.fill();

// Create texture from canvas
const texture = new THREE.CanvasTexture(canvas);
texture.colorSpace = THREE.SRGBColorSpace;

const material = new THREE.MeshStandardMaterial({ map: texture });
```

**Dynamic updates:** To animate the texture, redraw the canvas and set `needsUpdate`:

```javascript
function animate() {
  requestAnimationFrame(animate);

  // Redraw canvas content
  ctx.clearRect(0, 0, 512, 512);
  ctx.fillStyle = `hsl(${Date.now() * 0.1 % 360}, 100%, 50%)`;
  ctx.fillRect(0, 0, 512, 512);

  // Tell Three.js the texture has changed
  texture.needsUpdate = true;

  renderer.render(scene, camera);
}
```

### DataTexture

DataTexture creates a texture from raw pixel data stored in a typed array. Each pixel is defined by its component values (R, G, B, A or single channels). This gives you direct control over every pixel.

```javascript
import * as THREE from 'three';

const width = 256;
const height = 256;
const data = new Uint8Array(width * height * 4); // RGBA

// Generate a checkerboard pattern
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const index = (y * width + x) * 4;
    const isWhite = ((x >> 4) + (y >> 4)) % 2 === 0;
    const value = isWhite ? 255 : 64;
    data[index] = value;       // R
    data[index + 1] = value;   // G
    data[index + 2] = value;   // B
    data[index + 3] = 255;     // A
  }
}

const texture = new THREE.DataTexture(data, width, height);
texture.needsUpdate = true; // Required after creating DataTexture
```

**Single-channel DataTexture (for roughness, metalness, etc.):**

```javascript
const width = 256;
const height = 256;
const data = new Uint8Array(width * height);

// Generate noise pattern
for (let i = 0; i < data.length; i++) {
  data[i] = Math.random() * 255;
}

const roughnessTexture = new THREE.DataTexture(
  data, width, height,
  THREE.RedFormat       // Single channel
);
roughnessTexture.needsUpdate = true;

const material = new THREE.MeshStandardMaterial({
  roughnessMap: roughnessTexture,
  roughness: 1.0
});
```

**Float DataTexture (for HDR or computation):**

```javascript
const data = new Float32Array(width * height * 4);

for (let i = 0; i < width * height; i++) {
  const idx = i * 4;
  data[idx] = Math.random() * 10.0;     // HDR values > 1.0
  data[idx + 1] = Math.random() * 10.0;
  data[idx + 2] = Math.random() * 10.0;
  data[idx + 3] = 1.0;
}

const hdrTexture = new THREE.DataTexture(
  data, width, height,
  THREE.RGBAFormat,
  THREE.FloatType
);
hdrTexture.needsUpdate = true;
```

### VideoTexture

VideoTexture streams video content from an HTML5 Video element onto a 3D surface. This includes video files, webcam feeds, and MediaStream sources.

```javascript
import * as THREE from 'three';

// From video file
const video = document.createElement('video');
video.src = 'video.mp4';
video.loop = true;
video.muted = true;
video.playsInline = true;
video.play();

const videoTexture = new THREE.VideoTexture(video);
videoTexture.colorSpace = THREE.SRGBColorSpace;
videoTexture.minFilter = THREE.LinearFilter; // Video does not need mipmaps

const material = new THREE.MeshBasicMaterial({ map: videoTexture });

// From webcam
async function setupWebcam() {
  const stream = await navigator.mediaDevices.getUserMedia({ video: true });
  const webcamVideo = document.createElement('video');
  webcamVideo.srcObject = stream;
  webcamVideo.play();

  const webcamTexture = new THREE.VideoTexture(webcamVideo);
  webcamTexture.colorSpace = THREE.SRGBColorSpace;
  return webcamTexture;
}
```

VideoTexture automatically calls `needsUpdate` each frame, so no manual update is needed in the render loop.

### Noise-Based Textures

Noise functions produce natural-looking randomness suitable for terrain, clouds, water, and organic patterns. The most common noise algorithms are Perlin noise and Simplex noise.

```javascript
import * as THREE from 'three';

// Simple 2D value noise implementation
function valueNoise(x, y, seed = 0) {
  // Hash function
  function hash(x, y) {
    let h = seed + x * 374761393 + y * 668265263;
    h = (h ^ (h >> 13)) * 1274126177;
    h = h ^ (h >> 16);
    return (h & 0x7fffffff) / 0x7fffffff;
  }

  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;

  // Smooth interpolation
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = hash(ix, iy);
  const n10 = hash(ix + 1, iy);
  const n01 = hash(ix, iy + 1);
  const n11 = hash(ix + 1, iy + 1);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;

  return nx0 + (nx1 - nx0) * sy;
}

// Fractal Brownian Motion (layered noise for natural patterns)
function fbm(x, y, octaves = 6) {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1.0;

  for (let i = 0; i < octaves; i++) {
    value += amplitude * valueNoise(x * frequency, y * frequency, i);
    amplitude *= 0.5;
    frequency *= 2.0;
  }

  return value;
}

// Generate a cloud-like texture
const size = 512;
const data = new Uint8Array(size * size * 4);
const scale = 8.0;

for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const nx = x / size * scale;
    const ny = y / size * scale;
    const noise = fbm(nx, ny, 6);

    const idx = (y * size + x) * 4;
    const value = Math.floor(noise * 255);
    data[idx] = value;
    data[idx + 1] = value;
    data[idx + 2] = value;
    data[idx + 3] = 255;
  }
}

const cloudTexture = new THREE.DataTexture(data, size, size);
cloudTexture.wrapS = THREE.RepeatWrapping;
cloudTexture.wrapT = THREE.RepeatWrapping;
cloudTexture.needsUpdate = true;
```

### Shader-Based Procedural Textures

For maximum performance and resolution-independent patterns, generate textures in the fragment shader. This runs on the GPU and produces infinite-resolution patterns:

```javascript
import * as THREE from 'three';

const proceduralMaterial = new THREE.ShaderMaterial({
  uniforms: {
    time: { value: 0 },
    scale: { value: 10.0 },
    color1: { value: new THREE.Color(0x1a1a2e) },
    color2: { value: new THREE.Color(0xe94560) }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float time;
    uniform float scale;
    uniform vec3 color1;
    uniform vec3 color2;
    varying vec2 vUv;

    // Simplex noise helper functions
    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

    float snoise(vec2 v) {
      const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                         -0.577350269189626, 0.024390243902439);
      vec2 i = floor(v + dot(v, C.yy));
      vec2 x0 = v - i + dot(i, C.xx);
      vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
      vec4 x12 = x0.xyxy + C.xxzz;
      x12.xy -= i1;
      i = mod289(i);
      vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0))
                               + i.x + vec3(0.0, i1.x, 1.0));
      vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy),
                               dot(x12.zw, x12.zw)), 0.0);
      m = m * m;
      m = m * m;
      vec3 x = 2.0 * fract(p * C.www) - 1.0;
      vec3 h = abs(x) - 0.5;
      vec3 ox = floor(x + 0.5);
      vec3 a0 = x - ox;
      m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
      vec3 g;
      g.x = a0.x * x0.x + h.x * x0.y;
      g.yz = a0.yz * x12.xz + h.yz * x12.yw;
      return 130.0 * dot(m, g);
    }

    float fbm(vec2 p) {
      float f = 0.0;
      float w = 0.5;
      for (int i = 0; i < 5; i++) {
        f += w * snoise(p);
        p *= 2.0;
        w *= 0.5;
      }
      return f;
    }

    void main() {
      vec2 uv = vUv * scale;
      float n = fbm(uv + time * 0.2);
      n = n * 0.5 + 0.5; // Remap from [-1,1] to [0,1]

      vec3 color = mix(color1, color2, n);
      gl_FragColor = vec4(color, 1.0);
    }
  `
});

// Animate
function animate(time) {
  requestAnimationFrame(animate);
  proceduralMaterial.uniforms.time.value = time * 0.001;
  renderer.render(scene, camera);
}
```

### Render Target Textures

Use WebGLRenderTarget to render a scene or shader to a texture that can be used on other materials. This is useful for mirrors, portals, security cameras, and baking procedural textures:

```javascript
import * as THREE from 'three';

// Create a render target
const renderTarget = new THREE.WebGLRenderTarget(512, 512, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  format: THREE.RGBAFormat
});

// Scene to render into the texture
const rtScene = new THREE.Scene();
const rtCamera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
rtCamera.position.z = 3;

// Add content to the render-target scene
const rtSphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 32, 32),
  new THREE.MeshNormalMaterial()
);
rtScene.add(rtSphere);

// Use the render target as a texture on the main scene
const screenMaterial = new THREE.MeshBasicMaterial({
  map: renderTarget.texture
});
const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), screenMaterial);
scene.add(screen);

// Render loop: render to target first, then to screen
function animate() {
  requestAnimationFrame(animate);

  rtSphere.rotation.y += 0.01;

  // Render the RT scene into the texture
  renderer.setRenderTarget(renderTarget);
  renderer.render(rtScene, rtCamera);

  // Render the main scene to the screen
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
}
```

## Complete Code Examples

### Example 1: Animated Canvas Texture - Oscilloscope Display

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 3);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Create oscilloscope display canvas
const canvas = document.createElement('canvas');
canvas.width = 512;
canvas.height = 256;
const ctx = canvas.getContext('2d');

const texture = new THREE.CanvasTexture(canvas);
texture.colorSpace = THREE.SRGBColorSpace;

const material = new THREE.MeshBasicMaterial({
  map: texture,
  emissive: 0x003300,
  emissiveIntensity: 0.5
});

// Create a screen mesh with slight curve
const screenGeometry = new THREE.PlaneGeometry(2, 1, 32, 1);
const positions = screenGeometry.attributes.position;
for (let i = 0; i < positions.count; i++) {
  const x = positions.getX(i);
  positions.setZ(i, -x * x * 0.05); // Slight curve
}
screenGeometry.computeVertexNormals();

const screen = new THREE.Mesh(screenGeometry, material);
scene.add(screen);

// Add frame
const frame = new THREE.Mesh(
  new THREE.BoxGeometry(2.1, 1.1, 0.1),
  new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.3 })
);
frame.position.z = -0.05;
scene.add(frame);

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.PointLight(0xffffff, 1, 10));

// Waveform data buffer
const waveformHistory = [];
const historyLength = 512;

function drawOscilloscope(time) {
  ctx.fillStyle = 'rgba(0, 10, 0, 0.3)'; // Fade effect
  ctx.fillRect(0, 0, 512, 256);

  // Generate waveform
  const frequency = 3 + Math.sin(time * 0.5) * 2;
  const amplitude = 80 + Math.sin(time * 0.3) * 30;

  ctx.strokeStyle = '#00ff44';
  ctx.lineWidth = 2;
  ctx.beginPath();

  for (let x = 0; x < 512; x++) {
    const t = x / 512 * Math.PI * 2 * frequency;
    const y = 128 + Math.sin(t + time * 2) * amplitude
              + Math.sin(t * 2.5 + time) * amplitude * 0.3;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Grid lines
  ctx.strokeStyle = '#003300';
  ctx.lineWidth = 0.5;
  for (let x = 0; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  texture.needsUpdate = true;
}

function animate(time) {
  requestAnimationFrame(animate);
  const t = time * 0.001;
  drawOscilloscope(t);
  controls.update();
  renderer.render(scene, camera);
}
animate(0);
```

### Example 2: Procedural Terrain Height Map

```javascript
import * as THREE from 'three';

// Improved noise with smooth interpolation
function smoothNoise(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;

  // Quintic interpolation for smoother results
  const sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);

  function hash(x, y) {
    let n = x * 157 + y * 113 + seed * 53;
    n = (n << 13) ^ n;
    return ((n * (n * n * 15731 + 789221) + 1376312589) & 0x7fffffff) / 0x7fffffff;
  }

  const n00 = hash(ix, iy);
  const n10 = hash(ix + 1, iy);
  const n01 = hash(ix, iy + 1);
  const n11 = hash(ix + 1, iy + 1);

  return n00 * (1 - sx) * (1 - sy) + n10 * sx * (1 - sy) +
         n01 * (1 - sx) * sy + n11 * sx * sy;
}

function terrainFBM(x, y, octaves, lacunarity, persistence) {
  let value = 0;
  let amplitude = 1;
  let frequency = 1;
  let maxValue = 0;

  for (let i = 0; i < octaves; i++) {
    value += amplitude * smoothNoise(x * frequency, y * frequency, i * 17);
    maxValue += amplitude;
    amplitude *= persistence;
    frequency *= lacunarity;
  }

  return value / maxValue;
}

// Generate heightmap as DataTexture
const size = 512;
const heightData = new Float32Array(size * size);
const colorData = new Uint8Array(size * size * 4);
const scale = 4.0;

for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const nx = x / size * scale;
    const ny = y / size * scale;
    const height = terrainFBM(nx, ny, 8, 2.0, 0.5);

    const idx = y * size + x;
    heightData[idx] = height;

    // Color based on height
    const cidx = idx * 4;
    if (height < 0.3) {
      // Water (blue)
      colorData[cidx] = 30; colorData[cidx + 1] = 80; colorData[cidx + 2] = 160;
    } else if (height < 0.45) {
      // Sand (yellow)
      colorData[cidx] = 210; colorData[cidx + 1] = 190; colorData[cidx + 2] = 140;
    } else if (height < 0.7) {
      // Grass (green)
      const g = 80 + (height - 0.45) * 400;
      colorData[cidx] = 40; colorData[cidx + 1] = g; colorData[cidx + 2] = 30;
    } else if (height < 0.85) {
      // Rock (gray)
      const v = 100 + (height - 0.7) * 300;
      colorData[cidx] = v; colorData[cidx + 1] = v - 10; colorData[cidx + 2] = v - 20;
    } else {
      // Snow (white)
      colorData[cidx] = 240; colorData[cidx + 1] = 245; colorData[cidx + 2] = 250;
    }
    colorData[cidx + 3] = 255;
  }
}

// Height map for displacement
const heightTexture = new THREE.DataTexture(
  new Uint8Array(heightData.map(v => v * 255)),
  size, size,
  THREE.RedFormat
);
heightTexture.needsUpdate = true;

// Color map
const colorTexture = new THREE.DataTexture(colorData, size, size);
colorTexture.colorSpace = THREE.SRGBColorSpace;
colorTexture.needsUpdate = true;

// Create terrain mesh
const terrainGeometry = new THREE.PlaneGeometry(10, 10, 256, 256);
terrainGeometry.rotateX(-Math.PI / 2);

const terrainMaterial = new THREE.MeshStandardMaterial({
  map: colorTexture,
  displacementMap: heightTexture,
  displacementScale: 3.0,
  roughness: 0.8,
  flatShading: false
});

const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
scene.add(terrain);
```

### Example 3: Real-Time Data Visualization Texture

```javascript
import * as THREE from 'three';

/**
 * A texture that displays a real-time heatmap of dynamic data.
 * Useful for visualizing sensor data, analytics, or simulation output.
 */
class HeatmapTexture {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Float32Array(width * height);
    this.colorData = new Uint8Array(width * height * 4);

    this.texture = new THREE.DataTexture(
      this.colorData, width, height
    );
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;

    // Color stops for the heatmap
    this.colorStops = [
      { t: 0.0, r: 0, g: 0, b: 128 },     // Dark blue
      { t: 0.25, r: 0, g: 128, b: 255 },   // Blue
      { t: 0.5, r: 0, g: 255, b: 0 },      // Green
      { t: 0.75, r: 255, g: 255, b: 0 },    // Yellow
      { t: 1.0, r: 255, g: 0, b: 0 },       // Red
    ];
  }

  /**
   * Set a value at a specific grid position
   */
  setValue(x, y, value) {
    if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
      this.data[y * this.width + x] = Math.max(0, Math.min(1, value));
    }
  }

  /**
   * Add a heat source at a position with radius falloff
   */
  addHeatSource(cx, cy, radius, intensity) {
    const r2 = radius * radius;
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(this.width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(this.height - 1, Math.ceil(cy + radius));

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < r2) {
          const falloff = 1 - Math.sqrt(d2) / radius;
          const idx = y * this.width + x;
          this.data[idx] = Math.min(1, this.data[idx] + intensity * falloff);
        }
      }
    }
  }

  /**
   * Apply cooling (decay) to all values
   */
  cool(rate = 0.01) {
    for (let i = 0; i < this.data.length; i++) {
      this.data[i] = Math.max(0, this.data[i] - rate);
    }
  }

  /**
   * Convert data values to RGBA colors and update the texture
   */
  update() {
    for (let i = 0; i < this.data.length; i++) {
      const t = this.data[i];
      const color = this._sampleGradient(t);
      const idx = i * 4;
      this.colorData[idx] = color.r;
      this.colorData[idx + 1] = color.g;
      this.colorData[idx + 2] = color.b;
      this.colorData[idx + 3] = 255;
    }
    this.texture.needsUpdate = true;
  }

  _sampleGradient(t) {
    const stops = this.colorStops;
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i].t) {
        const prev = stops[i - 1];
        const next = stops[i];
        const f = (t - prev.t) / (next.t - prev.t);
        return {
          r: Math.round(prev.r + (next.r - prev.r) * f),
          g: Math.round(prev.g + (next.g - prev.g) * f),
          b: Math.round(prev.b + (next.b - prev.b) * f)
        };
      }
    }
    const last = stops[stops.length - 1];
    return { r: last.r, g: last.g, b: last.b };
  }

  getTexture() {
    return this.texture;
  }

  dispose() {
    this.texture.dispose();
  }
}

// Usage
const heatmap = new HeatmapTexture(128, 128);
const material = new THREE.MeshBasicMaterial({ map: heatmap.getTexture() });
const plane = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), material);
scene.add(plane);

function animate() {
  requestAnimationFrame(animate);

  // Simulate moving heat sources
  const t = Date.now() * 0.001;
  const x = 64 + Math.sin(t) * 40;
  const y = 64 + Math.cos(t * 0.7) * 40;
  heatmap.addHeatSource(x, y, 15, 0.1);
  heatmap.cool(0.005);
  heatmap.update();

  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Use CanvasTexture for text and 2D graphics.** The Canvas 2D API has built-in text rendering, path drawing, and image compositing. It is the simplest way to add dynamic text or UI elements to 3D surfaces.

2. **Use DataTexture for computed patterns.** When generating pixel-by-pixel data (noise, gradients, simulation output), DataTexture avoids the overhead of the Canvas 2D API.

3. **Use ShaderMaterial for resolution-independent patterns.** GPU-based procedural textures have infinite resolution and zero CPU cost per frame. Prefer this for noise, gradients, and mathematical patterns.

4. **Minimize needsUpdate frequency.** Each `texture.needsUpdate = true` uploads the texture data to the GPU. For CanvasTexture and DataTexture, this is a full re-upload. Update only when the content actually changes.

5. **Choose appropriate texture sizes.** Procedural textures do not need to match the display resolution. A 256x256 noise texture often looks fine when tiled with RepeatWrapping.

6. **Set colorSpace correctly.** Color textures displayed to the user need `SRGBColorSpace`. Data textures used for roughness, metalness, displacement, or computation should use the default linear space.

7. **Dispose render targets.** WebGLRenderTarget allocates GPU framebuffers. Call `renderTarget.dispose()` when no longer needed.

## Common Pitfalls

1. **Forgetting needsUpdate on DataTexture.** Unlike loaded textures, DataTexture does not auto-upload. You must set `needsUpdate = true` after creation and after any data modification.

2. **Canvas color space mismatch.** Canvas 2D operations output in sRGB. If you create a CanvasTexture for data (not color), the sRGB encoding distorts values. Use DataTexture for non-color data.

3. **Video texture not playing.** Browsers require user interaction before playing video with sound. Use `video.muted = true` and `video.playsInline = true` for autoplay.

4. **Memory leak from un-disposed textures.** Creating new DataTexture or CanvasTexture every frame without disposing the old one leaks GPU memory rapidly.

5. **Render target not cleared.** WebGLRenderTarget retains content between frames. If you expect a clean render, call `renderer.clear()` or `renderer.setClearColor()` before rendering.

6. **Using mipmaps on dynamic textures.** CanvasTexture and VideoTexture automatically disable mipmaps by default (`texture.generateMipmaps = false` for video). If you manually create a DataTexture and expect tiling, you may need to explicitly disable mipmaps or use power-of-two dimensions.

## Performance Considerations

- CanvasTexture re-upload cost: ~1-5ms per frame for 512x512, ~5-20ms for 2048x2048. Keep dynamic textures as small as possible.
- DataTexture with `Uint8Array` is cheaper to upload than `Float32Array` because the data is half the size (1 byte vs 4 bytes per channel).
- VideoTexture upload is handled by the browser's media pipeline and is generally efficient, but 4K video can consume significant bandwidth.
- GPU-based procedural textures (ShaderMaterial) have zero CPU cost and zero upload cost since the pattern is computed per-fragment. They are the best option for real-time animated patterns.
- When using render targets for procedural textures, rendering at a lower resolution (e.g., 256x256 instead of screen resolution) and applying as a texture is often sufficient and much cheaper.
- For static procedural textures, generate once using a render target or canvas, then use the result as a regular texture without further updates.

## References

- [Three.js CanvasTexture Documentation](https://threejs.org/docs/#api/en/textures/CanvasTexture)
- [Three.js DataTexture Documentation](https://threejs.org/docs/#api/en/textures/DataTexture)
- [Three.js VideoTexture Documentation](https://threejs.org/docs/#api/en/textures/VideoTexture)
- [Canvas Textures - Three.js Fundamentals](https://threejsfundamentals.org/threejs/lessons/threejs-canvas-textures.html)
- [DataTexture Creation - Dustin Pfister](https://dustinpfister.github.io/2022/04/15/threejs-data-texture/)
- [Canvas Texture in Three.js - Dustin Pfister](https://dustinpfister.github.io/2018/04/17/threejs-canvas-texture/)
- [Procedural Textures Guide - MoldStud](https://moldstud.com/articles/p-exploring-procedural-textures-a-comprehensive-guide-for-threejs-developers)

## Related Topics

- [Texture Types Complete](./texture-types-complete.md)
- [UV Mapping and Atlasing](./uv-mapping-and-atlasing.md)
- [Texture Compression Formats](./texture-compression-formats.md)
- [Material Performance](../04-materials-and-pbr/material-performance.md)

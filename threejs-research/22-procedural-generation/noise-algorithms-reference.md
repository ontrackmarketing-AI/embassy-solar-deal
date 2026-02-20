# Noise Algorithms Reference
> Category: 22 - Procedural Generation | Difficulty: Intermediate | Three.js r170+

## Overview

Noise functions are the foundational building blocks of procedural generation. They produce pseudo-random values that vary smoothly over space, creating patterns that mimic natural phenomena -- terrain elevation, cloud density, marble veins, water surfaces, and organic textures. Unlike pure random numbers, noise functions guarantee spatial coherence: nearby input coordinates produce similar output values, creating smooth, continuous variation.

This reference covers the major noise algorithm families (Value, Perlin, Simplex, Worley/Voronoi), layering techniques (fBm, ridged multifractal, turbulence), and advanced methods (domain warping, noise derivatives). Each algorithm has distinct visual characteristics that make it suitable for different effects. Understanding these differences is key to selecting the right noise for your procedural generation needs.

All implementations presented here work in both JavaScript (CPU-side, for geometry generation) and GLSL (GPU-side, for shader effects). The JavaScript versions are useful for pre-computing heightmaps and world data, while the GLSL versions enable real-time animated effects.

## Prerequisites

- Basic understanding of interpolation (linear, cubic, quintic)
- Knowledge of hash functions and pseudo-random number generation
- Familiarity with coordinate systems and gradients
- Understanding of frequency and amplitude in signal processing
- For GLSL versions: basic shader programming knowledge

## Core Concepts

### Value Noise

The simplest coherent noise. Random values are assigned to integer lattice points and interpolated between them.

```javascript
// 2D Value Noise
function valueNoise2D(x, y) {
  // Integer coordinates
  const ix = Math.floor(x);
  const iy = Math.floor(y);

  // Fractional coordinates
  const fx = x - ix;
  const fy = y - iy;

  // Smoothstep interpolation (Hermite curve)
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  // Hash function for pseudo-random values at lattice points
  function hash(xi, yi) {
    let n = xi * 374761393 + yi * 668265263;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) & 0x7fffffff) / 0x7fffffff;
  }

  // Sample corners
  const n00 = hash(ix, iy);
  const n10 = hash(ix + 1, iy);
  const n01 = hash(ix, iy + 1);
  const n11 = hash(ix + 1, iy + 1);

  // Bilinear interpolation with smoothstep
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}
```

GLSL version:

```glsl
float hash(vec2 p) {
    p = fract(p * vec2(443.897, 441.423));
    p += dot(p, p.yx + 19.19);
    return fract((p.x + p.y) * p.x);
}

float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f); // smoothstep

    float n00 = hash(i);
    float n10 = hash(i + vec2(1.0, 0.0));
    float n01 = hash(i + vec2(0.0, 1.0));
    float n11 = hash(i + vec2(1.0, 1.0));

    return mix(mix(n00, n10, u.x), mix(n01, n11, u.x), u.y);
}
```

**Characteristics:** Simple and fast, but tends to produce axis-aligned artifacts due to its grid-based nature. Output range: 0 to 1.

### Perlin Noise

Instead of interpolating random values, Perlin noise interpolates random gradients. This produces smoother, more organic patterns than value noise with fewer directional artifacts.

```javascript
// 2D Perlin Noise
class PerlinNoise {
  constructor(seed = 0) {
    // Generate permutation table
    this.perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;

    // Fisher-Yates shuffle with seed
    let s = seed;
    for (let i = 255; i > 0; i--) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const j = s % (i + 1);
      [p[i], p[j]] = [p[j], p[i]];
    }

    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
  }

  // 2D gradient from permutation table
  grad2D(hash, x, y) {
    const h = hash & 3;
    switch (h) {
      case 0: return  x + y;
      case 1: return -x + y;
      case 2: return  x - y;
      case 3: return -x - y;
    }
  }

  // Improved smoothstep (quintic curve): 6t^5 - 15t^4 + 10t^3
  fade(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  noise2D(x, y) {
    const ix = Math.floor(x) & 255;
    const iy = Math.floor(y) & 255;
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);

    const u = this.fade(fx);
    const v = this.fade(fy);

    const p = this.perm;
    const aa = p[p[ix] + iy];
    const ab = p[p[ix] + iy + 1];
    const ba = p[p[ix + 1] + iy];
    const bb = p[p[ix + 1] + iy + 1];

    const g00 = this.grad2D(aa, fx, fy);
    const g10 = this.grad2D(ba, fx - 1, fy);
    const g01 = this.grad2D(ab, fx, fy - 1);
    const g11 = this.grad2D(bb, fx - 1, fy - 1);

    const nx0 = g00 + u * (g10 - g00);
    const nx1 = g01 + u * (g11 - g01);

    return nx0 + v * (nx1 - nx0); // Range approximately -1 to 1
  }
}
```

GLSL version:

```glsl
vec2 perlinGrad(vec2 p) {
    p = fract(p * vec2(443.897, 441.423));
    p += dot(p, p.yx + 19.19);
    return fract(sin(p) * 43758.5453) * 2.0 - 1.0;
}

float perlinNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); // Quintic fade

    vec2 g00 = perlinGrad(i);
    vec2 g10 = perlinGrad(i + vec2(1.0, 0.0));
    vec2 g01 = perlinGrad(i + vec2(0.0, 1.0));
    vec2 g11 = perlinGrad(i + vec2(1.0, 1.0));

    float n00 = dot(g00, f);
    float n10 = dot(g10, f - vec2(1.0, 0.0));
    float n01 = dot(g01, f - vec2(0.0, 1.0));
    float n11 = dot(g11, f - vec2(1.0, 1.0));

    return mix(mix(n00, n10, u.x), mix(n01, n11, u.x), u.y);
}
```

**Characteristics:** Smoother than value noise. Output range: approximately -1 to 1. Can exhibit subtle axis-aligned bias in 2D (the "Perlin problem").

### Simplex Noise

Simplex noise (Ken Perlin, 2001) uses a simplex grid (triangles in 2D, tetrahedra in 3D) instead of a square/cubic grid. This reduces computational complexity in higher dimensions and eliminates the axis-aligned artifacts of classic Perlin noise.

```javascript
// 2D Simplex Noise
class SimplexNoise {
  constructor(seed = 0) {
    this.perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;

    let s = seed;
    for (let i = 255; i > 0; i--) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const j = s % (i + 1);
      [p[i], p[j]] = [p[j], p[i]];
    }

    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];

    this.grad2 = [
      [1, 1], [-1, 1], [1, -1], [-1, -1],
      [1, 0], [-1, 0], [0, 1], [0, -1]
    ];
  }

  noise2D(x, y) {
    const F2 = 0.5 * (Math.sqrt(3) - 1); // Skew factor
    const G2 = (3 - Math.sqrt(3)) / 6;   // Unskew factor

    // Skew input space to determine simplex cell
    const s = (x + y) * F2;
    const i = Math.floor(x + s);
    const j = Math.floor(y + s);

    // Unskew back to (x,y) space
    const t = (i + j) * G2;
    const X0 = i - t;
    const Y0 = j - t;
    const x0 = x - X0;
    const y0 = y - Y0;

    // Determine which simplex we are in
    let i1, j1;
    if (x0 > y0) { i1 = 1; j1 = 0; } // Lower triangle
    else { i1 = 0; j1 = 1; }           // Upper triangle

    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2;
    const y2 = y0 - 1 + 2 * G2;

    const ii = i & 255;
    const jj = j & 255;

    // Calculate contribution from three corners
    let n0 = 0, n1 = 0, n2 = 0;

    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) {
      t0 *= t0;
      const gi = this.perm[ii + this.perm[jj]] % 8;
      n0 = t0 * t0 * (this.grad2[gi][0] * x0 + this.grad2[gi][1] * y0);
    }

    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) {
      t1 *= t1;
      const gi = this.perm[ii + i1 + this.perm[jj + j1]] % 8;
      n1 = t1 * t1 * (this.grad2[gi][0] * x1 + this.grad2[gi][1] * y1);
    }

    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) {
      t2 *= t2;
      const gi = this.perm[ii + 1 + this.perm[jj + 1]] % 8;
      n2 = t2 * t2 * (this.grad2[gi][0] * x2 + this.grad2[gi][1] * y2);
    }

    return 70 * (n0 + n1 + n2); // Scale to approximately [-1, 1]
  }
}
```

**Characteristics:** No axis-aligned artifacts. Faster in higher dimensions (3D, 4D) than Perlin noise. Output range: approximately -1 to 1. The simplex grid produces more isotropic (direction-independent) patterns.

### Worley / Voronoi Noise

Worley noise (also called cellular noise) computes the distance from each point to the nearest feature points scattered in space. It produces cell-like, organic patterns.

```javascript
// 2D Worley Noise
function worleyNoise2D(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);

  let minDist = Infinity;
  let secondMinDist = Infinity;

  // Check 3x3 neighborhood of cells
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx;
      const cy = iy + dz;

      // Pseudo-random feature point within this cell
      const fpx = cx + hash2D(cx, cy, 0);
      const fpy = cy + hash2D(cx, cy, 1);

      const dist = Math.sqrt((x - fpx) ** 2 + (y - fpy) ** 2);

      if (dist < minDist) {
        secondMinDist = minDist;
        minDist = dist;
      } else if (dist < secondMinDist) {
        secondMinDist = dist;
      }
    }
  }

  return { f1: minDist, f2: secondMinDist };
}

function hash2D(x, y, seed) {
  let n = x * 374761393 + y * 668265263 + seed * 1274126177;
  n = ((n ^ (n >> 13)) * 1274126177) & 0x7fffffff;
  return (n & 0xffff) / 0xffff;
}
```

GLSL version:

```glsl
vec2 worleyNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);

    float f1 = 1.0; // Closest distance
    float f2 = 1.0; // Second closest

    for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
            vec2 neighbor = vec2(float(x), float(y));
            vec2 featurePoint = hash(i + neighbor); // Random point in cell
            vec2 diff = neighbor + featurePoint - f;
            float dist = length(diff);

            if (dist < f1) {
                f2 = f1;
                f1 = dist;
            } else if (dist < f2) {
                f2 = dist;
            }
        }
    }

    return vec2(f1, f2);
}
```

**Common Worley patterns:**
- `f1` alone: Cell interiors (Voronoi)
- `f2 - f1`: Cell edges/cracks
- `f1 * f2`: Organic bubbles
- `f2 / f1`: Cobblestone patterns

### Fractal Brownian Motion (fBm)

Layer multiple octaves of noise at different frequencies and amplitudes to create complex, multi-scale patterns.

```javascript
function fbm(x, y, noise, octaves, lacunarity, persistence) {
  let value = 0;
  let amplitude = 1;
  let frequency = 1;
  let maxValue = 0;

  for (let i = 0; i < octaves; i++) {
    value += noise(x * frequency, y * frequency) * amplitude;
    maxValue += amplitude;
    amplitude *= persistence;  // Typically 0.5 (each octave is half as strong)
    frequency *= lacunarity;   // Typically 2.0 (each octave is double the frequency)
  }

  return value / maxValue; // Normalize to input noise range
}
```

**Parameters:**
- `octaves` (4-8): Number of noise layers. More octaves = more detail.
- `lacunarity` (2.0): Frequency multiplier per octave. Higher = sharper detail.
- `persistence` (0.5): Amplitude multiplier per octave. Lower = smoother result.

GLSL version:

```glsl
float fbm(vec2 p, int octaves) {
    float value = 0.0;
    float amplitude = 1.0;
    float frequency = 1.0;
    float maxValue = 0.0;

    for (int i = 0; i < octaves; i++) {
        value += perlinNoise(p * frequency) * amplitude;
        maxValue += amplitude;
        amplitude *= 0.5;
        frequency *= 2.0;
    }

    return value / maxValue;
}
```

### Ridged Multifractal

Take the absolute value of noise and invert it to create sharp ridges, ideal for mountain ranges.

```javascript
function ridgedMultifractal(x, y, noise, octaves, lacunarity, gain) {
  let value = 0;
  let amplitude = 1;
  let frequency = 1;
  let weight = 1;

  for (let i = 0; i < octaves; i++) {
    let signal = noise(x * frequency, y * frequency);
    signal = 1.0 - Math.abs(signal);  // Create ridge
    signal *= signal;                   // Sharpen
    signal *= weight;                   // Weight by previous octave
    weight = Math.min(Math.max(signal * gain, 0), 1); // Clamp weight

    value += signal * amplitude;
    amplitude *= 0.5;
    frequency *= lacunarity;
  }

  return value;
}
```

### Turbulence

Similar to fBm but uses the absolute value of each noise octave, creating billowy, cloud-like patterns.

```javascript
function turbulence(x, y, noise, octaves, lacunarity, persistence) {
  let value = 0;
  let amplitude = 1;
  let frequency = 1;
  let maxValue = 0;

  for (let i = 0; i < octaves; i++) {
    value += Math.abs(noise(x * frequency, y * frequency)) * amplitude;
    maxValue += amplitude;
    amplitude *= persistence;
    frequency *= lacunarity;
  }

  return value / maxValue;
}
```

### Domain Warping

Feed the output of one noise function into the input coordinates of another, creating twisted, organic distortions.

```javascript
function domainWarp(x, y, noise, warpStrength) {
  // First layer of warping
  const qx = fbm(x, y, noise, 4, 2.0, 0.5);
  const qy = fbm(x + 5.2, y + 1.3, noise, 4, 2.0, 0.5);

  // Second layer of warping (optional, for more complexity)
  const rx = fbm(x + warpStrength * qx + 1.7, y + warpStrength * qy + 9.2, noise, 4, 2.0, 0.5);
  const ry = fbm(x + warpStrength * qx + 8.3, y + warpStrength * qy + 2.8, noise, 4, 2.0, 0.5);

  return fbm(x + warpStrength * rx, y + warpStrength * ry, noise, 4, 2.0, 0.5);
}
```

GLSL version:

```glsl
float domainWarp(vec2 p) {
    vec2 q = vec2(
        fbm(p, 4),
        fbm(p + vec2(5.2, 1.3), 4)
    );

    vec2 r = vec2(
        fbm(p + 4.0 * q + vec2(1.7, 9.2), 4),
        fbm(p + 4.0 * q + vec2(8.3, 2.8), 4)
    );

    return fbm(p + 4.0 * r, 4);
}
```

### Noise Derivatives

Computing the gradient (partial derivatives) of noise enables effects like normal mapping from noise, flow-aware displacement, and erosion simulation.

```javascript
// Perlin noise with analytical derivatives
function perlinNoiseWithDerivatives(x, y, perlin) {
  const epsilon = 0.001;

  const value = perlin.noise2D(x, y);
  const dx = (perlin.noise2D(x + epsilon, y) - perlin.noise2D(x - epsilon, y)) / (2 * epsilon);
  const dy = (perlin.noise2D(x, y + epsilon) - perlin.noise2D(x, y - epsilon)) / (2 * epsilon);

  return { value, dx, dy };
}

// Use derivatives for terrain normals
function noiseNormal(x, z, perlin, heightScale) {
  const { dx, dy } = perlinNoiseWithDerivatives(x, z, perlin);
  const normal = new THREE.Vector3(-dx * heightScale, 1, -dy * heightScale);
  return normal.normalize();
}
```

## Complete Code Examples

### Example 1: Visual Noise Comparison

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 10, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

const perlin = new PerlinNoise(42);
const simplex = new SimplexNoise(42);

// Create terrain meshes for each noise type
function createNoiseMesh(noiseFn, name, posX) {
  const size = 5;
  const segments = 128;
  const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
  geometry.rotateX(-Math.PI / 2);

  const posAttr = geometry.getAttribute('position');
  const colors = new Float32Array(posAttr.count * 3);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const height = noiseFn(x * 0.5, z * 0.5) * 2;

    posAttr.setY(i, height);

    // Color by height
    const t = (height + 2) / 4;
    colors[i * 3] = t;
    colors[i * 3 + 1] = 0.5 + t * 0.3;
    colors[i * 3 + 2] = 1 - t * 0.5;
  }

  posAttr.needsUpdate = true;
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: false
  }));
  mesh.position.x = posX;
  scene.add(mesh);
}

// Value noise
createNoiseMesh((x, y) => valueNoise2D(x, y) * 2 - 1, 'Value', -6);

// Perlin noise
createNoiseMesh((x, y) => perlin.noise2D(x, y), 'Perlin', 0);

// Simplex noise
createNoiseMesh((x, y) => simplex.noise2D(x, y), 'Simplex', 6);

// Lighting
scene.add(new THREE.AmbientLight(0x404040, 2));
const light = new THREE.DirectionalLight(0xffffff, 3);
light.position.set(5, 10, 5);
scene.add(light);

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Animated Domain Warping Shader

```javascript
import * as THREE from 'three';

const domainWarpMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uWarpStrength: { value: 4.0 },
    uColorA: { value: new THREE.Color(0x0a0a2e) },
    uColorB: { value: new THREE.Color(0x00ff88) },
    uColorC: { value: new THREE.Color(0xff6600) }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uWarpStrength;
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    uniform vec3 uColorC;
    varying vec2 vUv;

    // Hash and noise functions (include valueNoise or perlinNoise here)
    float hash(vec2 p) {
      p = fract(p * vec2(443.897, 441.423));
      p += dot(p, p.yx + 19.19);
      return fract((p.x + p.y) * p.x);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float val = 0.0, amp = 1.0, freq = 1.0, maxVal = 0.0;
      for (int i = 0; i < 5; i++) {
        val += noise(p * freq) * amp;
        maxVal += amp;
        amp *= 0.5;
        freq *= 2.0;
      }
      return val / maxVal;
    }

    float domainWarp(vec2 p) {
      float t = uTime * 0.1;
      vec2 q = vec2(
        fbm(p + vec2(t, 0.0)),
        fbm(p + vec2(5.2, 1.3 + t))
      );
      vec2 r = vec2(
        fbm(p + uWarpStrength * q + vec2(1.7 + t * 0.5, 9.2)),
        fbm(p + uWarpStrength * q + vec2(8.3, 2.8 - t * 0.3))
      );
      return fbm(p + uWarpStrength * r);
    }

    void main() {
      vec2 p = vUv * 4.0;
      float n = domainWarp(p);

      // Three-color gradient
      vec3 color;
      if (n < 0.4) {
        color = mix(uColorA, uColorB, n / 0.4);
      } else {
        color = mix(uColorB, uColorC, (n - 0.4) / 0.6);
      }

      gl_FragColor = vec4(color, 1.0);
    }
  `
});

const plane = new THREE.Mesh(
  new THREE.PlaneGeometry(5, 5),
  domainWarpMaterial
);
scene.add(plane);

function animate(time) {
  domainWarpMaterial.uniforms.uTime.value = time * 0.001;
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate(0);
```

### Example 3: Worley Noise Texture Generator

```javascript
import * as THREE from 'three';

function generateWorleyTexture(resolution, scale, mode) {
  const canvas = document.createElement('canvas');
  canvas.width = resolution;
  canvas.height = resolution;
  const ctx = canvas.getContext('2d');
  const imageData = ctx.createImageData(resolution, resolution);

  for (let y = 0; y < resolution; y++) {
    for (let x = 0; x < resolution; x++) {
      const nx = (x / resolution) * scale;
      const ny = (y / resolution) * scale;
      const { f1, f2 } = worleyNoise2D(nx, ny);

      let value;
      switch (mode) {
        case 'f1': value = f1; break;
        case 'f2-f1': value = f2 - f1; break;
        case 'f1*f2': value = f1 * f2; break;
        case 'f2/f1': value = Math.min(f2 / (f1 + 0.001), 1); break;
        default: value = f1;
      }

      value = Math.min(Math.max(value, 0), 1);
      const idx = (y * resolution + x) * 4;
      imageData.data[idx]     = value * 255;
      imageData.data[idx + 1] = value * 255;
      imageData.data[idx + 2] = value * 255;
      imageData.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Create textured spheres showing different Worley modes
const modes = ['f1', 'f2-f1', 'f1*f2', 'f2/f1'];
modes.forEach((mode, i) => {
  const tex = generateWorleyTexture(256, 6, mode);
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 32),
    new THREE.MeshStandardMaterial({ map: tex })
  );
  sphere.position.x = (i - 1.5) * 3;
  scene.add(sphere);
});
```

## Best Practices

1. **Use Simplex noise over classic Perlin** for most applications. It has fewer visual artifacts and better performance in 3D and 4D.
2. **Start with 4-6 octaves of fBm** and adjust from there. More octaves add diminishing detail at increasing cost.
3. **Normalize noise output** to a consistent range (0-1 or -1 to 1) before using it. Different noise functions have different output ranges.
4. **Seed your noise functions** for reproducibility. Same seed + same coordinates should always produce the same output.
5. **Use domain warping sparingly.** One or two layers of warping creates organic effects; more layers become muddy and expensive.
6. **Pre-compute noise textures** on the CPU and upload as textures rather than computing complex noise in real-time shaders for static content.

## Common Pitfalls

1. **Using `Math.random()` instead of deterministic noise.** Random values change every frame and produce incoherent noise. Use seeded hash functions.
2. **Forgetting to tile noise at seams.** For repeating textures, use periodic noise functions or manually blend at boundaries.
3. **Too high frequency without enough octaves.** High-frequency noise without lower frequencies to anchor it looks like static rather than natural variation.
4. **Confusing noise frequency with amplitude.** Frequency controls the spatial scale of features; amplitude controls their height/intensity. Both must be tuned independently.
5. **Not normalizing after fBm.** Each octave adds to the total range. Without normalization, values can exceed expected bounds.
6. **Integer coordinates returning zero in Perlin noise.** At exact integer coordinates, all gradient contributions are zero. Add a small offset (e.g., 0.5) to avoid this.

## Performance Considerations

- GLSL noise functions run per-pixel per-frame. Keep octave counts low in fragment shaders (4-6 maximum for 60fps).
- Pre-bake noise into textures when the noise does not need to animate. A 1024x1024 noise texture covers most use cases.
- Use texture-based lookup noise (precomputed noise stored in a texture) instead of computed noise in performance-critical shaders.
- For CPU-side noise (terrain generation), consider using Web Workers to avoid blocking the main thread.
- Worley noise is more expensive than Perlin/Simplex due to the distance calculations in the 3x3 cell neighborhood. In 3D, this becomes 27 cell checks.
- Cache noise values when sampling the same coordinates multiple times (e.g., for both heightmap and coloring in terrain generation).

## References

- [The Book of Shaders: Noise](https://thebookofshaders.com/11/)
- [The Book of Shaders: Fractal Brownian Motion](https://thebookofshaders.com/13/)
- [Inigo Quilez: Domain Warping](https://iquilezles.org/articles/warp/)
- [Red Blob Games: Noise Functions](https://www.redblobgames.com/articles/noise/introduction.html)
- [Perlin Noise Algorithm Explained](https://rtouti.github.io/graphics/perlin-noise-algorithm)
- [10 Noise Functions for Three.js TSL Shaders](https://threejsroadmap.com/blog/10-noise-functions-for-threejs-tsl-shaders)
- [Stefan Gustavson: Simplex Noise Demystified](http://staffwww.itn.liu.se/~stegu/simplexnoise/simplexnoise.pdf)

## Related Topics

- [Terrain Generation](./terrain-generation.md)
- [L-Systems and Trees](./l-systems-and-trees.md)
- [Procedural Cities](./procedural-cities.md)

# Terrain Generation
> Category: 22 - Procedural Generation | Difficulty: Intermediate | Three.js r170+

## Overview

Terrain generation is one of the most common applications of procedural techniques in 3D graphics. In Three.js, terrain is typically represented as a subdivided plane geometry where vertex Y positions are displaced according to a heightmap -- either generated procedurally using noise functions or loaded from an image. The result can range from simple rolling hills to complex mountain ranges with rivers, erosion patterns, and biome-based texturing.

This guide covers the full spectrum of terrain generation techniques: noise-based heightmaps, the diamond-square algorithm, hydraulic erosion simulation, LOD (Level of Detail) chunked terrain for large worlds, texture splatting for realistic ground surfaces, and strategies for infinite terrain streaming. Each technique builds on the fundamentals of BufferGeometry vertex manipulation.

Real-time terrain rendering is a balance between visual fidelity and performance. A single high-resolution terrain mesh can have millions of vertices, far exceeding what a browser can render at 60fps. Chunking, LOD, and GPU-based displacement are essential tools for achieving both quality and performance.

## Prerequisites

- Understanding of BufferGeometry and vertex manipulation (see [Buffer Geometry Deep Dive](../03-geometry-and-meshes/buffer-geometry-deep-dive.md))
- Basic knowledge of noise functions (see [Noise Algorithms Reference](./noise-algorithms-reference.md))
- Familiarity with textures and UV mapping
- Understanding of ShaderMaterial for advanced terrain rendering

## Core Concepts

### Heightmap-Based Terrain

The simplest approach: create a PlaneGeometry and displace vertex Y values based on height data.

```javascript
import * as THREE from 'three';

function createTerrainFromHeightmap(image, width, depth, heightScale) {
  // Read heightmap pixels
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const imageData = ctx.getImageData(0, 0, image.width, image.height);

  const segmentsX = image.width - 1;
  const segmentsZ = image.height - 1;
  const geometry = new THREE.PlaneGeometry(width, depth, segmentsX, segmentsZ);
  geometry.rotateX(-Math.PI / 2);

  const posAttr = geometry.getAttribute('position');

  for (let i = 0; i < posAttr.count; i++) {
    // PlaneGeometry vertices are in row-major order after rotation
    const col = i % (segmentsX + 1);
    const row = Math.floor(i / (segmentsX + 1));

    // Sample heightmap (red channel)
    const pixelIndex = (row * image.width + col) * 4;
    const height = imageData.data[pixelIndex] / 255; // 0-1 range

    posAttr.setY(i, height * heightScale);
  }

  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}
```

### Noise-Based Terrain

Procedural noise provides infinite, deterministic terrain without loading images.

```javascript
// Simple value noise for demonstration (use a proper noise library in production)
function hash(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function smoothNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  // Smoothstep interpolation
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);

  const n00 = hash(ix, iz);
  const n10 = hash(ix + 1, iz);
  const n01 = hash(ix, iz + 1);
  const n11 = hash(ix + 1, iz + 1);

  return (n00 * (1 - sx) + n10 * sx) * (1 - sz) +
         (n01 * (1 - sx) + n11 * sx) * sz;
}

function fbm(x, z, octaves, lacunarity, persistence) {
  let value = 0, amplitude = 1, frequency = 1, maxValue = 0;
  for (let i = 0; i < octaves; i++) {
    value += smoothNoise(x * frequency, z * frequency) * amplitude;
    maxValue += amplitude;
    amplitude *= persistence;
    frequency *= lacunarity;
  }
  return value / maxValue;
}

function createNoiseTerrain(width, depth, segments, heightScale) {
  const geometry = new THREE.PlaneGeometry(width, depth, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const posAttr = geometry.getAttribute('position');

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);

    // Multi-octave fBm noise
    const height = fbm(x * 0.05, z * 0.05, 6, 2.0, 0.5);
    posAttr.setY(i, height * heightScale);
  }

  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}
```

### Diamond-Square Algorithm

A classic algorithm for generating fractal-like terrain. It works on grids with dimensions of (2^n + 1).

```javascript
function diamondSquare(size, roughness) {
  const n = size; // Must be 2^n + 1
  const grid = new Float32Array(n * n);

  // Seed corners
  grid[0] = Math.random();
  grid[n - 1] = Math.random();
  grid[(n - 1) * n] = Math.random();
  grid[(n - 1) * n + n - 1] = Math.random();

  let stepSize = n - 1;
  let scale = roughness;

  while (stepSize > 1) {
    const half = stepSize / 2;

    // Diamond step
    for (let z = 0; z < n - 1; z += stepSize) {
      for (let x = 0; x < n - 1; x += stepSize) {
        const avg = (
          grid[z * n + x] +
          grid[z * n + x + stepSize] +
          grid[(z + stepSize) * n + x] +
          grid[(z + stepSize) * n + x + stepSize]
        ) / 4;
        grid[(z + half) * n + x + half] = avg + (Math.random() - 0.5) * scale;
      }
    }

    // Square step
    for (let z = 0; z < n; z += half) {
      for (let x = ((z / half) % 2 === 0 ? half : 0); x < n; x += stepSize) {
        let sum = 0, count = 0;
        if (z >= half) { sum += grid[(z - half) * n + x]; count++; }
        if (z + half < n) { sum += grid[(z + half) * n + x]; count++; }
        if (x >= half) { sum += grid[z * n + x - half]; count++; }
        if (x + half < n) { sum += grid[z * n + x + half]; count++; }
        grid[z * n + x] = sum / count + (Math.random() - 0.5) * scale;
      }
    }

    stepSize = half;
    scale *= 0.5;
  }

  return grid;
}

function createDiamondSquareTerrain(gridSize, terrainWidth, heightScale) {
  const heightData = diamondSquare(gridSize, 1.0);
  const segments = gridSize - 1;
  const geometry = new THREE.PlaneGeometry(terrainWidth, terrainWidth, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const posAttr = geometry.getAttribute('position');

  for (let i = 0; i < posAttr.count; i++) {
    posAttr.setY(i, heightData[i] * heightScale);
  }

  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

// gridSize must be 2^n + 1 (e.g., 65, 129, 257, 513)
const terrain = createDiamondSquareTerrain(129, 50, 10);
```

### Hydraulic Erosion Simulation

Simulates water flow to carve realistic river channels and smooth terrain.

```javascript
function hydraulicErosion(heightmap, width, iterations, options = {}) {
  const {
    inertia = 0.05,
    sedimentCapacity = 4,
    minSedimentCapacity = 0.01,
    erosionRate = 0.3,
    depositionRate = 0.3,
    evaporationRate = 0.01,
    gravity = 4,
    maxDropletLifetime = 30,
    erosionRadius = 3
  } = options;

  for (let iter = 0; iter < iterations; iter++) {
    // Random starting position
    let posX = Math.random() * (width - 2) + 1;
    let posZ = Math.random() * (width - 2) + 1;
    let dirX = 0, dirZ = 0;
    let speed = 1;
    let water = 1;
    let sediment = 0;

    for (let lifetime = 0; lifetime < maxDropletLifetime; lifetime++) {
      const cellX = Math.floor(posX), cellZ = Math.floor(posZ);
      const offsetX = posX - cellX, offsetZ = posZ - cellZ;

      // Calculate height gradient using bilinear interpolation
      const idx = cellZ * width + cellX;
      if (idx < 0 || idx + width + 1 >= heightmap.length) break;

      const h00 = heightmap[idx];
      const h10 = heightmap[idx + 1];
      const h01 = heightmap[idx + width];
      const h11 = heightmap[idx + width + 1];

      const gradX = (h10 - h00) * (1 - offsetZ) + (h11 - h01) * offsetZ;
      const gradZ = (h01 - h00) * (1 - offsetX) + (h11 - h10) * offsetX;

      // Update direction with inertia
      dirX = dirX * inertia - gradX * (1 - inertia);
      dirZ = dirZ * inertia - gradZ * (1 - inertia);

      const len = Math.sqrt(dirX * dirX + dirZ * dirZ);
      if (len < 0.0001) break;
      dirX /= len;
      dirZ /= len;

      const newPosX = posX + dirX;
      const newPosZ = posZ + dirZ;

      // Check bounds
      if (newPosX < 1 || newPosX >= width - 2 || newPosZ < 1 || newPosZ >= width - 2) break;

      const oldHeight = h00 * (1 - offsetX) * (1 - offsetZ) + h10 * offsetX * (1 - offsetZ) +
                        h01 * (1 - offsetX) * offsetZ + h11 * offsetX * offsetZ;

      const newCellX = Math.floor(newPosX), newCellZ = Math.floor(newPosZ);
      const newIdx = newCellZ * width + newCellX;
      const newOffX = newPosX - newCellX, newOffZ = newPosZ - newCellZ;
      const newHeight = heightmap[newIdx] * (1 - newOffX) * (1 - newOffZ) +
                        heightmap[newIdx + 1] * newOffX * (1 - newOffZ) +
                        heightmap[newIdx + width] * (1 - newOffX) * newOffZ +
                        heightmap[newIdx + width + 1] * newOffX * newOffZ;

      const heightDiff = newHeight - oldHeight;

      // Deposit or erode
      const cap = Math.max(-heightDiff * speed * water * sedimentCapacity, minSedimentCapacity);

      if (sediment > cap || heightDiff > 0) {
        const amount = heightDiff > 0 ? Math.min(heightDiff, sediment) : (sediment - cap) * depositionRate;
        sediment -= amount;
        heightmap[idx] += amount * (1 - offsetX) * (1 - offsetZ);
        heightmap[idx + 1] += amount * offsetX * (1 - offsetZ);
        heightmap[idx + width] += amount * (1 - offsetX) * offsetZ;
        heightmap[idx + width + 1] += amount * offsetX * offsetZ;
      } else {
        const amount = Math.min((cap - sediment) * erosionRate, -heightDiff);
        sediment += amount;
        heightmap[idx] -= amount * (1 - offsetX) * (1 - offsetZ);
        heightmap[idx + 1] -= amount * offsetX * (1 - offsetZ);
        heightmap[idx + width] -= amount * (1 - offsetX) * offsetZ;
        heightmap[idx + width + 1] -= amount * offsetX * offsetZ;
      }

      speed = Math.sqrt(Math.max(0, speed * speed + heightDiff * gravity));
      water *= (1 - evaporationRate);
      posX = newPosX;
      posZ = newPosZ;
    }
  }

  return heightmap;
}
```

### Terrain Texture Splatting

Blend multiple textures based on height, slope, or noise to create realistic ground surfaces.

```javascript
// Shader-based splatmap terrain material
const terrainMaterial = new THREE.ShaderMaterial({
  uniforms: {
    grassTexture: { value: grassTex },
    rockTexture: { value: rockTex },
    snowTexture: { value: snowTex },
    sandTexture: { value: sandTex },
    heightScale: { value: 10.0 },
    textureRepeat: { value: 20.0 }
  },
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vNormal;
    varying float vHeight;

    void main() {
      vUv = uv;
      vNormal = normalize(normalMatrix * normal);
      vHeight = position.y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D grassTexture;
    uniform sampler2D rockTexture;
    uniform sampler2D snowTexture;
    uniform sampler2D sandTexture;
    uniform float heightScale;
    uniform float textureRepeat;

    varying vec2 vUv;
    varying vec3 vNormal;
    varying float vHeight;

    void main() {
      vec2 scaledUv = vUv * textureRepeat;
      float normalizedHeight = vHeight / heightScale;
      float slope = 1.0 - dot(vNormal, vec3(0.0, 1.0, 0.0));

      // Sample all textures
      vec4 sand = texture2D(sandTexture, scaledUv);
      vec4 grass = texture2D(grassTexture, scaledUv);
      vec4 rock = texture2D(rockTexture, scaledUv);
      vec4 snow = texture2D(snowTexture, scaledUv);

      // Blend weights based on height and slope
      float sandWeight = smoothstep(0.0, 0.15, normalizedHeight) * (1.0 - smoothstep(0.15, 0.25, normalizedHeight));
      float grassWeight = smoothstep(0.1, 0.25, normalizedHeight) * (1.0 - smoothstep(0.5, 0.65, normalizedHeight));
      float rockWeight = slope > 0.5 ? 1.0 : smoothstep(0.4, 0.6, normalizedHeight) * (1.0 - smoothstep(0.75, 0.9, normalizedHeight));
      float snowWeight = smoothstep(0.7, 0.85, normalizedHeight);

      // Override with rock on steep slopes
      rockWeight = max(rockWeight, smoothstep(0.4, 0.7, slope));
      grassWeight *= (1.0 - smoothstep(0.3, 0.6, slope));
      snowWeight *= (1.0 - smoothstep(0.5, 0.8, slope));

      // Normalize weights
      float totalWeight = sandWeight + grassWeight + rockWeight + snowWeight;
      if (totalWeight > 0.0) {
        sandWeight /= totalWeight;
        grassWeight /= totalWeight;
        rockWeight /= totalWeight;
        snowWeight /= totalWeight;
      }

      vec4 color = sand * sandWeight + grass * grassWeight + rock * rockWeight + snow * snowWeight;

      // Simple directional lighting
      float light = max(dot(vNormal, normalize(vec3(1.0, 1.0, 0.5))), 0.0) * 0.7 + 0.3;
      gl_FragColor = vec4(color.rgb * light, 1.0);
    }
  `
});
```

### LOD Chunked Terrain

Split terrain into chunks with different detail levels based on distance to camera.

```javascript
class TerrainChunk {
  constructor(chunkX, chunkZ, chunkSize, resolution, heightFn) {
    this.chunkX = chunkX;
    this.chunkZ = chunkZ;
    this.chunkSize = chunkSize;

    const geometry = new THREE.PlaneGeometry(chunkSize, chunkSize, resolution, resolution);
    geometry.rotateX(-Math.PI / 2);

    const posAttr = geometry.getAttribute('position');
    const worldOffsetX = chunkX * chunkSize;
    const worldOffsetZ = chunkZ * chunkSize;

    for (let i = 0; i < posAttr.count; i++) {
      const localX = posAttr.getX(i);
      const localZ = posAttr.getZ(i);
      const worldX = localX + worldOffsetX;
      const worldZ = localZ + worldOffsetZ;
      posAttr.setY(i, heightFn(worldX, worldZ));
      posAttr.setX(i, worldX);
      posAttr.setZ(i, worldZ);
    }

    posAttr.needsUpdate = true;
    geometry.computeVertexNormals();

    this.mesh = new THREE.Mesh(geometry, material);
  }

  dispose() {
    this.mesh.geometry.dispose();
  }
}

class ChunkedTerrain {
  constructor(scene, chunkSize, viewDistance, heightFn) {
    this.scene = scene;
    this.chunkSize = chunkSize;
    this.viewDistance = viewDistance;
    this.heightFn = heightFn;
    this.chunks = new Map();
  }

  update(cameraPosition) {
    const camChunkX = Math.floor(cameraPosition.x / this.chunkSize);
    const camChunkZ = Math.floor(cameraPosition.z / this.chunkSize);
    const radius = Math.ceil(this.viewDistance / this.chunkSize);

    const activeKeys = new Set();

    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const cx = camChunkX + dx;
        const cz = camChunkZ + dz;
        const key = `${cx},${cz}`;
        activeKeys.add(key);

        if (!this.chunks.has(key)) {
          // Choose resolution based on distance
          const dist = Math.max(Math.abs(dx), Math.abs(dz));
          let resolution;
          if (dist <= 1) resolution = 64;
          else if (dist <= 3) resolution = 32;
          else resolution = 16;

          const chunk = new TerrainChunk(cx, cz, this.chunkSize, resolution, this.heightFn);
          this.chunks.set(key, chunk);
          this.scene.add(chunk.mesh);
        }
      }
    }

    // Remove chunks that are too far
    for (const [key, chunk] of this.chunks) {
      if (!activeKeys.has(key)) {
        this.scene.remove(chunk.mesh);
        chunk.dispose();
        this.chunks.delete(key);
      }
    }
  }
}
```

## Complete Code Examples

### Example 1: Complete Terrain with Erosion

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.FogExp2(0x87ceeb, 0.015);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 15, 30);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Generate terrain heightmap
const mapSize = 257; // 2^8 + 1
let heightmap = diamondSquare(mapSize, 1.2);

// Apply erosion
heightmap = hydraulicErosion(heightmap, mapSize, 50000);

// Build geometry
const terrainSize = 80;
const segments = mapSize - 1;
const geometry = new THREE.PlaneGeometry(terrainSize, terrainSize, segments, segments);
geometry.rotateX(-Math.PI / 2);
const posAttr = geometry.getAttribute('position');
const colors = new Float32Array(posAttr.count * 3);

for (let i = 0; i < posAttr.count; i++) {
  const h = heightmap[i] * 12;
  posAttr.setY(i, h);

  // Height-based coloring
  const t = (h + 2) / 14;
  if (t < 0.2) {
    colors[i * 3] = 0.76; colors[i * 3 + 1] = 0.7; colors[i * 3 + 2] = 0.5; // Sand
  } else if (t < 0.5) {
    colors[i * 3] = 0.2; colors[i * 3 + 1] = 0.5; colors[i * 3 + 2] = 0.15; // Grass
  } else if (t < 0.75) {
    colors[i * 3] = 0.4; colors[i * 3 + 1] = 0.35; colors[i * 3 + 2] = 0.3; // Rock
  } else {
    colors[i * 3] = 0.95; colors[i * 3 + 1] = 0.95; colors[i * 3 + 2] = 1.0; // Snow
  }
}

posAttr.needsUpdate = true;
geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
geometry.computeVertexNormals();

const terrain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: false
}));
terrain.receiveShadow = true;
scene.add(terrain);

// Water plane
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(terrainSize, terrainSize),
  new THREE.MeshStandardMaterial({
    color: 0x2288cc,
    transparent: true,
    opacity: 0.6
  })
);
water.rotation.x = -Math.PI / 2;
water.position.y = 1.5;
scene.add(water);

// Lighting
scene.add(new THREE.AmbientLight(0x8899aa, 1));
const sun = new THREE.DirectionalLight(0xffeedd, 3);
sun.position.set(20, 30, 10);
sun.castShadow = true;
sun.shadow.camera.left = -40;
sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40;
sun.shadow.camera.bottom = -40;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Infinite Terrain with Chunking

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbde0fe);
scene.fog = new THREE.Fog(0xbde0fe, 50, 150);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 20, 30);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

const material = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: false
});

function terrainHeight(worldX, worldZ) {
  return fbm(worldX * 0.02, worldZ * 0.02, 6, 2.0, 0.5) * 15 - 3;
}

const chunkSize = 32;
const viewDistance = 100;
const chunks = new Map();

function getChunkKey(cx, cz) { return `${cx},${cz}`; }

function createChunk(cx, cz) {
  const resolution = 32;
  const geometry = new THREE.PlaneGeometry(chunkSize, chunkSize, resolution, resolution);
  geometry.rotateX(-Math.PI / 2);

  const posAttr = geometry.getAttribute('position');
  const colors = new Float32Array(posAttr.count * 3);
  const offsetX = cx * chunkSize;
  const offsetZ = cz * chunkSize;

  for (let i = 0; i < posAttr.count; i++) {
    const lx = posAttr.getX(i);
    const lz = posAttr.getZ(i);
    const wx = lx + offsetX;
    const wz = lz + offsetZ;
    const h = terrainHeight(wx, wz);

    posAttr.setX(i, wx);
    posAttr.setY(i, h);
    posAttr.setZ(i, wz);

    const t = (h + 3) / 18;
    if (t < 0.25) {
      colors[i * 3] = 0.2; colors[i * 3 + 1] = 0.45; colors[i * 3 + 2] = 0.1;
    } else if (t < 0.6) {
      colors[i * 3] = 0.35; colors[i * 3 + 1] = 0.3; colors[i * 3 + 2] = 0.2;
    } else {
      colors[i * 3] = 0.9; colors[i * 3 + 1] = 0.9; colors[i * 3 + 2] = 0.95;
    }
  }

  posAttr.needsUpdate = true;
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  return new THREE.Mesh(geometry, material);
}

function updateChunks() {
  const camCX = Math.floor(camera.position.x / chunkSize);
  const camCZ = Math.floor(camera.position.z / chunkSize);
  const radius = Math.ceil(viewDistance / chunkSize);
  const active = new Set();

  for (let dz = -radius; dz <= radius; dz++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dz * dz > radius * radius) continue;
      const cx = camCX + dx;
      const cz = camCZ + dz;
      const key = getChunkKey(cx, cz);
      active.add(key);

      if (!chunks.has(key)) {
        const mesh = createChunk(cx, cz);
        chunks.set(key, mesh);
        scene.add(mesh);
      }
    }
  }

  for (const [key, mesh] of chunks) {
    if (!active.has(key)) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      chunks.delete(key);
    }
  }
}

// Lighting
scene.add(new THREE.AmbientLight(0x667788, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.position.set(30, 50, 20);
scene.add(sun);

updateChunks();

function animate() {
  requestAnimationFrame(animate);
  updateChunks();
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Use indexed PlaneGeometry** as the starting point. Three.js PlaneGeometry is already optimized with shared vertices and indices.
2. **Match segment count to visual needs.** For a 100m terrain, 256x256 segments (65k vertices) is often sufficient. Higher counts should be justified by close-up views.
3. **Apply erosion sparingly.** 10,000-50,000 droplet iterations produce visible results without excessive computation time.
4. **Compute normals after height displacement.** `computeVertexNormals()` must be called after modifying vertex positions for correct lighting.
5. **Use vertex colors for prototyping**, then switch to shader-based splatmaps for production quality.
6. **Cache chunk geometry** when the player revisits a region rather than regenerating it.

## Common Pitfalls

1. **Seams between LOD chunks.** Different resolution levels create visible gaps at chunk boundaries. Use skirt geometry or match edge vertices to solve this.
2. **Diamond-square requires exact grid sizes.** The algorithm only works on (2^n + 1) grids. Using other sizes produces artifacts.
3. **Normals pointing wrong direction after rotation.** When using `geometry.rotateX(-Math.PI / 2)` on PlaneGeometry, compute normals after rotating and displacing.
4. **UV coordinates breaking with world-space vertices.** When offsetting vertices to world space, UVs should remain in 0-1 range per chunk for tiling textures.
5. **Generating terrain on the main thread.** Large terrain generation blocks the UI. Use Web Workers for heightmap computation.
6. **Not accounting for terrain scale in noise frequency.** The same noise frequency produces very different features at different terrain sizes. Scale frequency with terrain dimensions.

## Performance Considerations

- Use GPU displacement (vertex shader) for real-time terrain deformation instead of CPU-side vertex updates.
- For infinite terrain, generate chunks in a Web Worker and transfer ArrayBuffers to avoid main thread stalls.
- Limit the number of active terrain chunks. Dispose chunks beyond the view distance to free GPU memory.
- Use `BufferAttribute.updateRange` when only part of a terrain chunk changes (e.g., player-caused deformation) to minimize GPU upload bandwidth.
- Consider geometry clipmaps or CDLOD (Continuous Distance-Dependent Level of Detail) for terrain that needs smooth LOD transitions without visible popping.
- For very large worlds, store heightmap data in texture samplers and displace vertices entirely in the vertex shader, avoiding CPU-side geometry generation.

## References

- [THREE.Terrain Library](https://github.com/IceCreamYou/THREE.Terrain)
- [Red Blob Games: Terrain from Noise](https://www.redblobgames.com/maps/terrain-from-noise/)
- [Diamond-Square Algorithm](https://en.wikipedia.org/wiki/Diamond-square_algorithm)
- [Hydraulic Erosion (Sebastian Lague)](https://github.com/SebLague/Hydraulic-Erosion)
- [Three.js PlaneGeometry Documentation](https://threejs.org/docs/#api/en/geometries/PlaneGeometry)

## Related Topics

- [Noise Algorithms Reference](./noise-algorithms-reference.md)
- [Buffer Geometry Deep Dive](../03-geometry-and-meshes/buffer-geometry-deep-dive.md)
- [Procedural Cities](./procedural-cities.md)

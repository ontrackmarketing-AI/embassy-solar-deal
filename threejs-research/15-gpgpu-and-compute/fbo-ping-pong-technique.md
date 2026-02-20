# FBO Ping-Pong Technique
> Category: 15 - GPGPU and Compute | Difficulty: Advanced | Three.js r170+

## Overview

The Frame Buffer Object (FBO) Ping-Pong technique is the foundation of GPU-based computation in WebGL. It enables stateful GPU simulations by alternating between two render targets -- one used as input (read) and the other as output (write). After each simulation step, the targets swap roles, creating a feedback loop where each frame's output becomes the next frame's input.

This technique is essential because WebGL fragment shaders cannot read from and write to the same texture simultaneously. By maintaining two copies and alternating between them, you create the illusion of in-place updates while respecting GPU hardware constraints. The result is massively parallel computation: each texel (pixel in the texture) can represent an independent data element -- a particle position, a fluid cell, a physics state -- all updated simultaneously by the GPU.

Three.js provides the `GPUComputationRenderer` utility (in the examples folder) that abstracts the ping-pong setup, variable management, and shader compilation. Understanding the underlying FBO technique is crucial for debugging, extending the utility, and implementing custom GPGPU solutions.

## Prerequisites

- Understanding of WebGL render targets (`WebGLRenderTarget`)
- Fragment shader programming with `ShaderMaterial`
- Knowledge of textures as data storage (not just images)
- Familiarity with Three.js scene/camera/renderer pipeline

## Core Concepts

### Render-to-Texture Basics

WebGL can render to textures instead of the screen using `WebGLRenderTarget`:

```javascript
import * as THREE from 'three';

// Create a render target (FBO)
const renderTarget = new THREE.WebGLRenderTarget(256, 256, {
  minFilter: THREE.NearestFilter,    // No interpolation for data
  magFilter: THREE.NearestFilter,
  format: THREE.RGBAFormat,
  type: THREE.FloatType,             // 32-bit float per channel
});

// Render a scene to this texture instead of the screen
renderer.setRenderTarget(renderTarget);
renderer.render(computeScene, computeCamera);
renderer.setRenderTarget(null); // switch back to screen

// The result is now in renderTarget.texture
```

### The Ping-Pong Pattern

```javascript
// Two render targets that swap roles each frame
let current = new THREE.WebGLRenderTarget(width, height, options);
let previous = new THREE.WebGLRenderTarget(width, height, options);

// Each frame:
// 1. Read from 'previous'
computeMaterial.uniforms.uPreviousState.value = previous.texture;

// 2. Write to 'current'
renderer.setRenderTarget(current);
renderer.render(computeScene, computeCamera);
renderer.setRenderTarget(null);

// 3. Swap for next frame
[current, previous] = [previous, current];
```

### Data Textures as State

A `DataTexture` initializes the FBO with starting values. Each RGBA pixel stores 4 floats:

```javascript
// Initialize a 256x256 texture with particle positions
const size = 256;
const count = size * size; // 65,536 particles
const data = new Float32Array(count * 4); // RGBA per texel

for (let i = 0; i < count; i++) {
  const i4 = i * 4;
  data[i4 + 0] = (Math.random() - 0.5) * 10; // x position
  data[i4 + 1] = (Math.random() - 0.5) * 10; // y position
  data[i4 + 2] = (Math.random() - 0.5) * 10; // z position
  data[i4 + 3] = Math.random();                // extra data (e.g., mass)
}

const dataTexture = new THREE.DataTexture(
  data, size, size,
  THREE.RGBAFormat,
  THREE.FloatType
);
dataTexture.needsUpdate = true;
```

### Manual FBO Ping-Pong Implementation

```javascript
import * as THREE from 'three';

class PingPongBuffer {
  constructor(renderer, width, height) {
    this.renderer = renderer;
    this.width = width;
    this.height = height;

    const options = {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.FloatType,
      depthBuffer: false,
      stencilBuffer: false,
    };

    this.read = new THREE.WebGLRenderTarget(width, height, options);
    this.write = new THREE.WebGLRenderTarget(width, height, options);

    // Orthographic camera for fullscreen quad rendering
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      null // material set per compute pass
    );
    this.scene.add(this.quad);
  }

  // Initialize with data
  initialize(dataTexture, initMaterial) {
    initMaterial.uniforms.uData = { value: dataTexture };
    this.quad.material = initMaterial;
    this.renderer.setRenderTarget(this.write);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.swap();
  }

  // Run one compute step
  compute(material) {
    material.uniforms.uInput = { value: this.read.texture };
    this.quad.material = material;
    this.renderer.setRenderTarget(this.write);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.swap();
  }

  swap() {
    [this.read, this.write] = [this.write, this.read];
  }

  // Get the current state texture for rendering
  get texture() {
    return this.read.texture;
  }

  dispose() {
    this.read.dispose();
    this.write.dispose();
    this.quad.geometry.dispose();
  }
}
```

### GPUComputationRenderer

Three.js includes `GPUComputationRenderer` in its examples. It manages multiple ping-pong variables, dependencies between them, and shader compilation:

```javascript
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js';

// Create the computation renderer
const gpuCompute = new GPUComputationRenderer(256, 256, renderer);

// Check float texture support
if (!renderer.capabilities.isWebGL2) {
  const ext = renderer.extensions.get('OES_texture_float');
  if (!ext) {
    console.error('Float textures not supported');
  }
}

// Create initial data texture
const positionTexture = gpuCompute.createTexture();
const velocityTexture = gpuCompute.createTexture();

// Fill with initial data
const posData = positionTexture.image.data;
const velData = velocityTexture.image.data;
for (let i = 0; i < posData.length; i += 4) {
  posData[i + 0] = (Math.random() - 0.5) * 10; // x
  posData[i + 1] = (Math.random() - 0.5) * 10; // y
  posData[i + 2] = (Math.random() - 0.5) * 10; // z
  posData[i + 3] = 1.0;

  velData[i + 0] = 0.0;
  velData[i + 1] = 0.0;
  velData[i + 2] = 0.0;
  velData[i + 3] = 1.0;
}

// Add computation variables with their shaders
const positionVariable = gpuCompute.addVariable(
  'texturePosition',
  positionShader, // GLSL fragment shader string
  positionTexture
);

const velocityVariable = gpuCompute.addVariable(
  'textureVelocity',
  velocityShader,
  velocityTexture
);

// Set dependencies (both variables can read from both textures)
gpuCompute.setVariableDependencies(positionVariable, [positionVariable, velocityVariable]);
gpuCompute.setVariableDependencies(velocityVariable, [positionVariable, velocityVariable]);

// Add custom uniforms
positionVariable.material.uniforms.uDeltaTime = { value: 0.016 };
velocityVariable.material.uniforms.uGravity = { value: new THREE.Vector3(0, -9.8, 0) };
velocityVariable.material.uniforms.uDeltaTime = { value: 0.016 };

// Set wrapping (important for edge handling)
positionVariable.wrapS = THREE.RepeatWrapping;
positionVariable.wrapT = THREE.RepeatWrapping;
velocityVariable.wrapS = THREE.RepeatWrapping;
velocityVariable.wrapT = THREE.RepeatWrapping;

// Initialize
const error = gpuCompute.init();
if (error !== null) {
  console.error(error);
}
```

### GPGPU Shader for Position Update

```glsl
// Position update shader (used with GPUComputationRenderer)
uniform float uDeltaTime;

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy; // resolution is provided by GPUComputationRenderer

  // Read current state
  vec4 pos = texture2D(texturePosition, uv);
  vec4 vel = texture2D(textureVelocity, uv);

  // Update position: p = p + v * dt
  pos.xyz += vel.xyz * uDeltaTime;

  // Boundary conditions: wrap around a box
  pos.xyz = mod(pos.xyz + 5.0, 10.0) - 5.0;

  gl_FragColor = pos;
}
```

### GPGPU Shader for Velocity Update

```glsl
// Velocity update shader
uniform float uDeltaTime;
uniform vec3 uGravity;

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;

  vec4 pos = texture2D(texturePosition, uv);
  vec4 vel = texture2D(textureVelocity, uv);

  // Apply gravity
  vel.xyz += uGravity * uDeltaTime;

  // Simple attractor at origin
  vec3 toOrigin = -pos.xyz;
  float dist = length(toOrigin);
  if (dist > 0.1) {
    vel.xyz += normalize(toOrigin) * (1.0 / (dist * dist)) * uDeltaTime;
  }

  // Damping
  vel.xyz *= 0.999;

  gl_FragColor = vel;
}
```

### Reading GPGPU Results for Rendering

```javascript
// In the animation loop:
gpuCompute.compute();

// Get the current position texture
const posTexture = gpuCompute.getCurrentRenderTarget(positionVariable).texture;

// Use it in a render material
particleMaterial.uniforms.uPositionTexture.value = posTexture;
```

## Complete Code Examples

### Example 1: Complete Particle Simulation with GPUComputationRenderer

```javascript
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js';

// Setup
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 5, 15);
camera.lookAt(0, 0, 0);

// GPGPU Setup
const TEXTURE_SIZE = 128; // 128 * 128 = 16,384 particles
const gpuCompute = new GPUComputationRenderer(TEXTURE_SIZE, TEXTURE_SIZE, renderer);

// Initialize textures
const posTexture = gpuCompute.createTexture();
const velTexture = gpuCompute.createTexture();

const posData = posTexture.image.data;
const velData = velTexture.image.data;
for (let i = 0; i < TEXTURE_SIZE * TEXTURE_SIZE; i++) {
  const i4 = i * 4;
  const theta = Math.random() * Math.PI * 2;
  const r = Math.random() * 5;
  posData[i4] = Math.cos(theta) * r;
  posData[i4 + 1] = Math.random() * 5;
  posData[i4 + 2] = Math.sin(theta) * r;
  posData[i4 + 3] = 1;
  velData[i4] = velData[i4 + 1] = velData[i4 + 2] = 0;
  velData[i4 + 3] = 1;
}

const posVar = gpuCompute.addVariable('texturePosition', `
  uniform float uDeltaTime;
  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec4 pos = texture2D(texturePosition, uv);
    vec4 vel = texture2D(textureVelocity, uv);
    pos.xyz += vel.xyz * uDeltaTime;
    gl_FragColor = pos;
  }
`, posTexture);

const velVar = gpuCompute.addVariable('textureVelocity', `
  uniform float uDeltaTime;
  uniform float uTime;
  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec4 pos = texture2D(texturePosition, uv);
    vec4 vel = texture2D(textureVelocity, uv);

    // Orbit around Y axis
    vec3 toCenter = -pos.xyz;
    toCenter.y = 0.0;
    float dist = length(toCenter);
    if (dist > 0.1) {
      vec3 tangent = normalize(cross(toCenter, vec3(0, 1, 0)));
      vel.xyz += tangent * 2.0 * uDeltaTime;
      vel.xyz += normalize(toCenter) * (2.0 / max(dist, 1.0)) * uDeltaTime;
    }

    // Vertical oscillation
    vel.y += sin(uTime + pos.x * 0.5) * 0.5 * uDeltaTime;
    vel.y -= pos.y * 0.3 * uDeltaTime;

    // Damping
    vel.xyz *= 0.995;

    gl_FragColor = vel;
  }
`, velTexture);

gpuCompute.setVariableDependencies(posVar, [posVar, velVar]);
gpuCompute.setVariableDependencies(velVar, [posVar, velVar]);

posVar.material.uniforms.uDeltaTime = { value: 0.016 };
velVar.material.uniforms.uDeltaTime = { value: 0.016 };
velVar.material.uniforms.uTime = { value: 0 };

gpuCompute.init();

// Particle rendering
const particleCount = TEXTURE_SIZE * TEXTURE_SIZE;
const geometry = new THREE.BufferGeometry();
const positions = new Float32Array(particleCount * 3);
const references = new Float32Array(particleCount * 2);

for (let i = 0; i < particleCount; i++) {
  const x = (i % TEXTURE_SIZE) / TEXTURE_SIZE;
  const y = Math.floor(i / TEXTURE_SIZE) / TEXTURE_SIZE;
  references[i * 2] = x;
  references[i * 2 + 1] = y;
}

geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aReference', new THREE.BufferAttribute(references, 2));

const particleMaterial = new THREE.ShaderMaterial({
  vertexShader: /* glsl */`
    uniform sampler2D uPositionTexture;
    attribute vec2 aReference;
    varying vec3 vColor;

    void main() {
      vec4 posData = texture2D(uPositionTexture, aReference);
      vec3 pos = posData.xyz;

      vColor = 0.5 + 0.5 * normalize(pos);

      vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
      gl_PointSize = 3.0 * (10.0 / -mvPos.z);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: /* glsl */`
    varying vec3 vColor;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float alpha = 1.0 - smoothstep(0.3, 0.5, d);
      gl_FragColor = vec4(vColor, alpha);
    }
  `,
  uniforms: {
    uPositionTexture: { value: null },
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const particles = new THREE.Points(geometry, particleMaterial);
scene.add(particles);

// Animation loop
const clock = new THREE.Clock();
function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);

  posVar.material.uniforms.uDeltaTime.value = dt;
  velVar.material.uniforms.uDeltaTime.value = dt;
  velVar.material.uniforms.uTime.value += dt;

  gpuCompute.compute();

  particleMaterial.uniforms.uPositionTexture.value =
    gpuCompute.getCurrentRenderTarget(posVar).texture;

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
```

### Example 2: Game of Life with Manual Ping-Pong

```javascript
import * as THREE from 'three';

const SIZE = 512;
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Initialize with random data
const initData = new Float32Array(SIZE * SIZE * 4);
for (let i = 0; i < SIZE * SIZE; i++) {
  const alive = Math.random() > 0.7 ? 1.0 : 0.0;
  initData[i * 4] = alive;
  initData[i * 4 + 1] = alive;
  initData[i * 4 + 2] = alive;
  initData[i * 4 + 3] = 1.0;
}

const initTexture = new THREE.DataTexture(initData, SIZE, SIZE, THREE.RGBAFormat, THREE.FloatType);
initTexture.needsUpdate = true;

// Ping-pong render targets
const rtOptions = {
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  format: THREE.RGBAFormat,
  type: THREE.FloatType,
};
let rtA = new THREE.WebGLRenderTarget(SIZE, SIZE, rtOptions);
let rtB = new THREE.WebGLRenderTarget(SIZE, SIZE, rtOptions);

// Compute scene
const computeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const computeScene = new THREE.Scene();

const computeMaterial = new THREE.ShaderMaterial({
  vertexShader: /* glsl */`
    void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D uState;
    uniform vec2 uResolution;

    void main() {
      vec2 uv = gl_FragCoord.xy / uResolution;
      vec2 texel = 1.0 / uResolution;

      // Count live neighbors
      float neighbors = 0.0;
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          if (x == 0 && y == 0) continue;
          vec2 offset = vec2(float(x), float(y)) * texel;
          neighbors += texture2D(uState, uv + offset).r;
        }
      }

      float current = texture2D(uState, uv).r;

      // Conway's rules
      float alive = 0.0;
      if (current > 0.5) {
        alive = (neighbors >= 2.0 && neighbors <= 3.0) ? 1.0 : 0.0;
      } else {
        alive = (neighbors >= 2.5 && neighbors <= 3.5) ? 1.0 : 0.0;
      }

      gl_FragColor = vec4(vec3(alive), 1.0);
    }
  `,
  uniforms: {
    uState: { value: initTexture },
    uResolution: { value: new THREE.Vector2(SIZE, SIZE) },
  },
});

const computeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), computeMaterial);
computeScene.add(computeQuad);

// Display scene
const displayScene = new THREE.Scene();
const displayCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const displayMaterial = new THREE.MeshBasicMaterial({ map: null });
const displayQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), displayMaterial);
displayScene.add(displayQuad);

// Initialize: render initial data into rtA
computeMaterial.uniforms.uState.value = initTexture;
renderer.setRenderTarget(rtA);
renderer.render(computeScene, computeCamera);
renderer.setRenderTarget(null);

// Animation loop
function animate() {
  // Compute: read from rtA, write to rtB
  computeMaterial.uniforms.uState.value = rtA.texture;
  renderer.setRenderTarget(rtB);
  renderer.render(computeScene, computeCamera);
  renderer.setRenderTarget(null);

  // Swap
  [rtA, rtB] = [rtB, rtA];

  // Display
  displayMaterial.map = rtA.texture;
  displayMaterial.needsUpdate = true;
  renderer.render(displayScene, displayCamera);

  requestAnimationFrame(animate);
}
animate();
```

### Example 3: Reaction-Diffusion System

```javascript
import * as THREE from 'three';

const SIZE = 512;
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Gray-Scott reaction-diffusion
const computeShader = /* glsl */`
  uniform sampler2D uState;
  uniform vec2 uResolution;
  uniform float uFeed;
  uniform float uKill;
  uniform float uDiffuseA;
  uniform float uDiffuseB;

  void main() {
    vec2 uv = gl_FragCoord.xy / uResolution;
    vec2 texel = 1.0 / uResolution;

    vec4 state = texture2D(uState, uv);
    float a = state.r; // Chemical A
    float b = state.g; // Chemical B

    // Laplacian (discrete 2D)
    float laplacianA = 0.0;
    float laplacianB = 0.0;

    // Cardinal neighbors (weight 0.2)
    vec4 n = texture2D(uState, uv + vec2(0.0, texel.y));
    vec4 s = texture2D(uState, uv - vec2(0.0, texel.y));
    vec4 e = texture2D(uState, uv + vec2(texel.x, 0.0));
    vec4 w = texture2D(uState, uv - vec2(texel.x, 0.0));

    // Diagonal neighbors (weight 0.05)
    vec4 ne = texture2D(uState, uv + texel);
    vec4 nw = texture2D(uState, uv + vec2(-texel.x, texel.y));
    vec4 se = texture2D(uState, uv + vec2(texel.x, -texel.y));
    vec4 sw = texture2D(uState, uv - texel);

    laplacianA = 0.2 * (n.r + s.r + e.r + w.r) + 0.05 * (ne.r + nw.r + se.r + sw.r) - a;
    laplacianB = 0.2 * (n.g + s.g + e.g + w.g) + 0.05 * (ne.g + nw.g + se.g + sw.g) - b;

    // Gray-Scott equations
    float reaction = a * b * b;
    float newA = a + uDiffuseA * laplacianA - reaction + uFeed * (1.0 - a);
    float newB = b + uDiffuseB * laplacianB + reaction - (uKill + uFeed) * b;

    gl_FragColor = vec4(clamp(newA, 0.0, 1.0), clamp(newB, 0.0, 1.0), 0.0, 1.0);
  }
`;

// Initialize with chemical A everywhere, seed of B in center
const initData = new Float32Array(SIZE * SIZE * 4);
for (let i = 0; i < SIZE * SIZE; i++) {
  const x = i % SIZE;
  const y = Math.floor(i / SIZE);
  const cx = SIZE / 2, cy = SIZE / 2;
  const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);

  initData[i * 4] = 1.0; // A = 1 everywhere
  initData[i * 4 + 1] = dist < 10 ? 1.0 : 0.0; // B seeded in center
  initData[i * 4 + 2] = 0;
  initData[i * 4 + 3] = 1;
}

const initTexture = new THREE.DataTexture(initData, SIZE, SIZE, THREE.RGBAFormat, THREE.FloatType);
initTexture.needsUpdate = true;

// Setup (similar to Game of Life, omitting duplicate setup code)
// ... render targets, compute scene, display scene ...

// The key difference is the uniform parameters:
const computeMaterial = new THREE.ShaderMaterial({
  vertexShader: `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: computeShader,
  uniforms: {
    uState: { value: initTexture },
    uResolution: { value: new THREE.Vector2(SIZE, SIZE) },
    uFeed: { value: 0.055 },    // Feed rate (try 0.03 - 0.07)
    uKill: { value: 0.062 },    // Kill rate (try 0.05 - 0.07)
    uDiffuseA: { value: 1.0 },  // Diffusion rate A
    uDiffuseB: { value: 0.5 },  // Diffusion rate B
  },
});

// Run multiple simulation steps per frame for faster evolution
// In the animate loop:
// for (let step = 0; step < 10; step++) { compute(); swap(); }
```

## Best Practices

1. **Use `THREE.NearestFilter`** for data textures. Bilinear filtering (`LinearFilter`) would interpolate between data values, corrupting your simulation state.
2. **Use `THREE.FloatType`** for data textures. `UnsignedByteType` only provides 8-bit precision per channel, which is insufficient for physics simulations.
3. **Check for float texture support**: Call `renderer.extensions.get('OES_texture_float')` on WebGL 1 or verify `renderer.capabilities.isWebGL2` before creating float render targets.
4. **Disable depth and stencil buffers** on compute render targets. They waste memory and are never used for GPGPU: `{ depthBuffer: false, stencilBuffer: false }`.
5. **Use `GPUComputationRenderer`** for multi-variable simulations. It handles ping-pong, variable dependencies, and resolution uniforms automatically.
6. **Pack data efficiently**: Use all four RGBA channels. One texel can store a 3D position (RGB) plus a scalar (A), or two 2D vectors (RG + BA).
7. **Set wrapping modes** appropriately: `RepeatWrapping` for toroidal boundaries, `ClampToEdgeWrapping` for walled boundaries.

## Common Pitfalls

1. **Reading and writing the same texture**: WebGL does not allow this. Always use separate read/write targets and swap. Attempting to do both causes undefined behavior (often renders black).
2. **Forgetting to swap targets**: If you always read from the same target, the simulation appears frozen or produces garbage.
3. **Wrong texture coordinates in compute shader**: `GPUComputationRenderer` provides `resolution` as a uniform. Use `gl_FragCoord.xy / resolution.xy` to compute UV, not the varying `vUv` from a fullscreen quad.
4. **Float texture precision on mobile**: Many mobile GPUs support `OES_texture_float` for rendering but not for filtering. Use `NearestFilter` to avoid issues.
5. **DataTexture not updating**: After modifying `DataTexture` data, set `dataTexture.needsUpdate = true` or the GPU will use stale data.
6. **Render target size mismatch**: The compute texture resolution must match the render target resolution exactly. A 256x256 texture rendered to a 512x512 target will not work correctly.

## Performance Considerations

- **Texture size determines parallelism**: A 512x512 texture = 262,144 parallel compute elements. Larger textures mean more particles/cells but also more GPU work per frame.
- **Multiple passes per frame**: For fast-evolving simulations (reaction-diffusion, fluid), running 5-20 compute passes per render frame is common and efficient since the data stays on the GPU.
- **Minimize CPU readback**: Never use `renderer.readRenderTargetPixels()` in a hot loop. Reading data back from GPU to CPU is extremely slow. Keep all simulation data on the GPU and use it directly in render shaders.
- **Float16 when possible**: `THREE.HalfFloatType` uses half the memory of `FloatType` and is sufficient for many simulations. It also has better filtering support on mobile.
- **Texture lookups are the bottleneck**: Each `texture2D()` call in the compute shader has latency. Minimize the number of neighbor lookups and cache results in local variables.
- **GPUComputationRenderer overhead**: For simple single-variable simulations, a manual ping-pong can be faster by avoiding the overhead of the utility's scene management.

## References

- [GPUComputationRenderer (Three.js GitHub)](https://github.com/mrdoob/three.js/blob/master/examples/jsm/misc/GPUComputationRenderer.js)
- [GPUComputationRenderer Pull Request #9043](https://github.com/mrdoob/three.js/pull/9043/files)
- [Stateful Rendering with Ping-Pong Technique (Medium)](https://olha-stefanishyna.medium.com/stateful-rendering-with-ping-pong-technique-6c6ef3f5091a)
- [GPGPU Particle Animation (MatSha Workshop)](https://ctechfilmuniversity.github.io/workshop_ws2425_matsha/02_code/06_gpgpu/gpgpu_steps.html)
- [Three.js GPGPU Flocking Example](https://threejs.org/examples/#webgl_gpgpu_birds)
- [Three.js GPGPU Water Example](https://threejs.org/examples/#webgl_gpgpu_water)

## Related Topics

- [GPU Particle Systems](./gpu-particle-systems.md)
- [GPU Physics Simulation](./gpu-physics-simulation.md)
- [Compute Shaders WebGPU](./compute-shaders-webgpu.md)
- [Uniforms, Varyings, and Attributes](../06-custom-shaders-and-glsl/uniforms-varyings-attributes.md)
- [Vertex and Fragment Shaders](../06-custom-shaders-and-glsl/vertex-and-fragment-shaders.md)

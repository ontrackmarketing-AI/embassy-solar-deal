# Compute Shaders (WebGPU)
> Category: 15 - GPGPU and Compute | Difficulty: Advanced | Three.js r170+

## Overview

Compute shaders are a dedicated GPU pipeline stage designed exclusively for general-purpose computation, independent of the graphics rendering pipeline. Unlike the FBO ping-pong technique used in WebGL (which repurposes the fragment shader for computation), WebGPU compute shaders run in their own compute pipeline with direct access to storage buffers, shared memory, and flexible thread dispatch -- making them faster, more memory-efficient, and more natural for parallel algorithms.

Three.js integrates WebGPU compute shaders through its `WebGPURenderer` and the TSL (Three.js Shading Language) node system. This allows developers to write compute logic in JavaScript-like TSL syntax that compiles to WGSL (WebGPU Shading Language) automatically, or to write raw WGSL when needed. Compute shaders eliminate the texture read/write overhead of FBO-based GPGPU and enable true random-access writes, atomic operations, and workgroup-shared memory.

The implications for real-time 3D applications are significant: particle systems with millions of elements, physics simulations, spatial data structures, image processing, and AI inference can all run directly on the GPU with minimal CPU involvement.

## Prerequisites

- Understanding of FBO ping-pong technique (WebGL GPGPU baseline)
- Familiarity with Three.js `WebGPURenderer` setup
- Basic knowledge of TSL (Three.js Shading Language)
- Understanding of parallel computing concepts (threads, workgroups)

## Core Concepts

### Compute Pipeline vs Graphics Pipeline

In WebGL, GPGPU computation abuses the graphics pipeline:
1. Create a fullscreen quad
2. Bind input data as textures
3. Run a fragment shader that writes computed results
4. Read results from the render target texture

In WebGPU, compute has its own pipeline:
1. Create a storage buffer with data
2. Dispatch a compute shader with N workgroups
3. The shader reads/writes the buffer directly
4. Use the buffer in rendering or read it back

```
WebGL GPGPU:  Vertex Shader -> Rasterizer -> Fragment Shader -> Texture
WebGPU:       Compute Shader -> Storage Buffer (direct access)
```

### Workgroups and Thread Organization

Compute shaders are dispatched in workgroups -- small collections of threads that execute together and can share local memory:

```
Dispatch(4, 4, 1) = 16 workgroups
Each workgroup has workgroup_size(8, 8, 1) = 64 threads
Total threads: 16 * 64 = 1024
```

Key concepts:
- **Global invocation ID**: Unique index for each thread across the entire dispatch
- **Workgroup ID**: Which workgroup this thread belongs to
- **Local invocation ID**: Thread's index within its workgroup
- **Workgroup size**: Number of threads per workgroup (typically 64 or 256)

### WGSL Compute Shader Syntax

Raw WGSL compute shader for reference:

```wgsl
struct Particle {
  position: vec3f,
  velocity: vec3f,
}

@group(0) @binding(0) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(1) var<uniform> deltaTime: f32;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let index = id.x;
  if (index >= arrayLength(&particles)) {
    return;
  }

  var p = particles[index];
  p.position += p.velocity * deltaTime;
  particles[index] = p;
}
```

### Three.js TSL Compute Integration

Three.js wraps compute shaders in its TSL node system:

```javascript
import * as THREE from 'three/webgpu';
import { Fn, instanceIndex, storage, uniform, float, vec3 } from 'three/tsl';

// Create storage buffers
const count = 100000;
const positionBuffer = new THREE.StorageBufferAttribute(
  new Float32Array(count * 3), 3
);
const velocityBuffer = new THREE.StorageBufferAttribute(
  new Float32Array(count * 3), 3
);

// Initialize positions
const posArray = positionBuffer.array;
for (let i = 0; i < count; i++) {
  posArray[i * 3] = (Math.random() - 0.5) * 10;
  posArray[i * 3 + 1] = (Math.random() - 0.5) * 10;
  posArray[i * 3 + 2] = (Math.random() - 0.5) * 10;
}

// Create storage nodes
const positionStorage = storage(positionBuffer, 'vec3', count);
const velocityStorage = storage(velocityBuffer, 'vec3', count);

// Define compute function
const dt = uniform(float(0.016));

const computeUpdate = Fn(() => {
  const index = instanceIndex;
  const position = positionStorage.element(index);
  const velocity = velocityStorage.element(index);

  // Update position
  position.addAssign(velocity.mul(dt));

  // Simple boundary: wrap around
  position.x.assign(
    position.x.greaterThan(5.0).select(position.x.sub(10.0), position.x)
  );
  position.x.assign(
    position.x.lessThan(-5.0).select(position.x.add(10.0), position.x)
  );
})().compute(count);

// In animation loop:
renderer.computeAsync(computeUpdate);
```

### Storage Buffers

Storage buffers are the primary data structure for compute shaders, replacing textures used in FBO-based GPGPU:

```javascript
import * as THREE from 'three/webgpu';
import { storage, instanceIndex } from 'three/tsl';

// Create a storage buffer attribute
const dataBuffer = new THREE.StorageBufferAttribute(
  new Float32Array(count * 4), // 4 floats per element
  4                            // item size
);

// Create a storage node for compute shader access
const dataStorage = storage(dataBuffer, 'vec4', count);

// Read an element in a compute function
const element = dataStorage.element(instanceIndex);

// Storage buffers can also be used directly in render materials
// by passing the buffer as a node to positionNode, etc.
```

### Storage Buffers vs Textures

| Feature | Storage Buffer | Texture (FBO) |
|---|---|---|
| Random read | Yes | Yes (texture lookup) |
| Random write | Yes | No (fragment writes to fixed location) |
| Atomic operations | Yes | No |
| Shared memory | Yes (workgroup) | No |
| Data layout | Flexible structs | Fixed RGBA grid |
| Max size | GPU-dependent (~128MB+) | Limited by texture dimensions |
| WebGL support | No | Yes |
| Overhead | Low | Higher (render pass setup) |

### Workgroup Shared Memory

Threads within a workgroup can share a fast local memory region:

```wgsl
// WGSL example of shared memory for reduction
var<workgroup> shared_data: array<f32, 256>;

@compute @workgroup_size(256)
fn sum_reduce(@builtin(local_invocation_id) lid: vec3u,
              @builtin(workgroup_id) gid: vec3u) {
  let index = gid.x * 256u + lid.x;
  shared_data[lid.x] = input_data[index];

  workgroupBarrier(); // sync all threads

  // Parallel reduction
  for (var stride = 128u; stride > 0u; stride = stride / 2u) {
    if (lid.x < stride) {
      shared_data[lid.x] += shared_data[lid.x + stride];
    }
    workgroupBarrier();
  }

  if (lid.x == 0u) {
    output_data[gid.x] = shared_data[0];
  }
}
```

### Atomic Operations

Compute shaders support atomic operations for safe concurrent writes:

```wgsl
@group(0) @binding(0) var<storage, read_write> counter: atomic<u32>;

@compute @workgroup_size(64)
fn count_items(@builtin(global_invocation_id) id: vec3u) {
  if (meets_condition(id.x)) {
    atomicAdd(&counter, 1u);
  }
}
```

## Complete Code Examples

### Example 1: N-Body Gravity Simulation with Compute Shaders

```javascript
import * as THREE from 'three/webgpu';
import {
  Fn, instanceIndex, storage, uniform, float, vec3, vec4,
  loop, Break, sqrt, max, normalize, length
} from 'three/tsl';

async function init() {
  const renderer = new THREE.WebGPURenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);
  await renderer.init();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 20;

  const COUNT = 10000;
  const WORKGROUP_SIZE = 64;

  // Create buffers
  const posBuffer = new THREE.StorageBufferAttribute(new Float32Array(COUNT * 4), 4);
  const velBuffer = new THREE.StorageBufferAttribute(new Float32Array(COUNT * 4), 4);

  // Initialize: galaxy disc distribution
  for (let i = 0; i < COUNT; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.pow(Math.random(), 0.5) * 8;
    const height = (Math.random() - 0.5) * 0.5;

    posBuffer.array[i * 4] = Math.cos(angle) * radius;
    posBuffer.array[i * 4 + 1] = height;
    posBuffer.array[i * 4 + 2] = Math.sin(angle) * radius;
    posBuffer.array[i * 4 + 3] = 0.1 + Math.random() * 0.9; // mass

    // Orbital velocity
    const speed = Math.sqrt(1.0 / Math.max(radius, 0.5)) * 2;
    velBuffer.array[i * 4] = -Math.sin(angle) * speed;
    velBuffer.array[i * 4 + 1] = 0;
    velBuffer.array[i * 4 + 2] = Math.cos(angle) * speed;
    velBuffer.array[i * 4 + 3] = 0;
  }

  const positionStorage = storage(posBuffer, 'vec4', COUNT);
  const velocityStorage = storage(velBuffer, 'vec4', COUNT);
  const dt = uniform(float(0.002));
  const particleCount = uniform(float(COUNT));

  // Compute velocity (gravity)
  const computeVelocity = Fn(() => {
    const i = instanceIndex;
    const myPos = positionStorage.element(i);
    const myVel = velocityStorage.element(i);
    const pos = vec3(myPos.x, myPos.y, myPos.z);
    const acc = vec3(0, 0, 0).toVar();

    // N-body gravity (simplified - O(N^2) per particle)
    // In production, use Barnes-Hut or tiled reduction
    loop({ start: 0, end: COUNT, type: 'uint' }, ({ i: j }) => {
      const otherPos = positionStorage.element(j);
      const other = vec3(otherPos.x, otherPos.y, otherPos.z);
      const diff = other.sub(pos);
      const dist = max(length(diff), float(0.1));
      const force = otherPos.w.div(dist.mul(dist).mul(dist)); // mass / r^3
      acc.addAssign(diff.mul(force));
    });

    // Update velocity
    myVel.x.addAssign(acc.x.mul(dt));
    myVel.y.addAssign(acc.y.mul(dt));
    myVel.z.addAssign(acc.z.mul(dt));

    // Damping
    myVel.x.mulAssign(0.999);
    myVel.y.mulAssign(0.999);
    myVel.z.mulAssign(0.999);
  })().compute(COUNT);

  // Compute position
  const computePosition = Fn(() => {
    const i = instanceIndex;
    const pos = positionStorage.element(i);
    const vel = velocityStorage.element(i);
    pos.x.addAssign(vel.x.mul(dt));
    pos.y.addAssign(vel.y.mul(dt));
    pos.z.addAssign(vel.z.mul(dt));
  })().compute(COUNT);

  // Render as points
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  geometry.setAttribute('aRef', new THREE.BufferAttribute(
    new Float32Array(Array.from({ length: COUNT }, (_, i) => i)), 1
  ));

  const material = new THREE.SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Use storage buffer positions directly
  material.positionNode = Fn(() => {
    const data = positionStorage.element(instanceIndex);
    return vec3(data.x, data.y, data.z);
  })();

  material.scaleNode = float(0.05);
  material.colorNode = vec3(0.3, 0.6, 1.0);

  const particles = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1), material, COUNT
  );
  scene.add(particles);

  // Animation
  function animate() {
    renderer.computeAsync(computeVelocity).then(() => {
      renderer.computeAsync(computePosition);
    });
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();
}

init();
```

### Example 2: Image Processing Compute Pipeline

```javascript
import * as THREE from 'three/webgpu';
import { Fn, instanceIndex, storage, uniform, float, vec4, uvec2 } from 'three/tsl';

async function init() {
  const renderer = new THREE.WebGPURenderer();
  renderer.setSize(512, 512);
  document.body.appendChild(renderer.domElement);
  await renderer.init();

  const WIDTH = 512;
  const HEIGHT = 512;
  const PIXEL_COUNT = WIDTH * HEIGHT;

  // Input image as storage buffer
  const inputBuffer = new THREE.StorageBufferAttribute(
    new Float32Array(PIXEL_COUNT * 4), 4
  );
  const outputBuffer = new THREE.StorageBufferAttribute(
    new Float32Array(PIXEL_COUNT * 4), 4
  );

  // Fill with test pattern (gradient)
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const i = (y * WIDTH + x) * 4;
      inputBuffer.array[i] = x / WIDTH;
      inputBuffer.array[i + 1] = y / HEIGHT;
      inputBuffer.array[i + 2] = 0.5;
      inputBuffer.array[i + 3] = 1.0;
    }
  }

  const inputStorage = storage(inputBuffer, 'vec4', PIXEL_COUNT);
  const outputStorage = storage(outputBuffer, 'vec4', PIXEL_COUNT);
  const width = uniform(float(WIDTH));

  // Gaussian blur compute shader
  const computeBlur = Fn(() => {
    const index = instanceIndex;
    const x = index.mod(width).toVar();
    const y = index.div(width).toVar();

    // 3x3 Gaussian kernel
    const result = vec4(0, 0, 0, 0).toVar();
    const kernel = [
      1.0 / 16.0, 2.0 / 16.0, 1.0 / 16.0,
      2.0 / 16.0, 4.0 / 16.0, 2.0 / 16.0,
      1.0 / 16.0, 2.0 / 16.0, 1.0 / 16.0,
    ];

    // Sample neighbors with boundary clamping
    for (let ky = -1; ky <= 1; ky++) {
      for (let kx = -1; kx <= 1; kx++) {
        const ki = (ky + 1) * 3 + (kx + 1);
        const sx = x.add(kx).clamp(0, width.sub(1));
        const sy = y.add(ky).clamp(0, width.sub(1));
        const si = sy.mul(width).add(sx);
        const sample = inputStorage.element(si);
        result.addAssign(sample.mul(kernel[ki]));
      }
    }

    outputStorage.element(index).assign(result);
  })().compute(PIXEL_COUNT);

  // Run compute
  await renderer.computeAsync(computeBlur);

  // Use output buffer in a render pass
  // ... display results
}

init();
```

### Example 3: Spatial Hash Grid for Collision Detection

```javascript
import * as THREE from 'three/webgpu';
import { Fn, instanceIndex, storage, uniform, float, int, vec3 } from 'three/tsl';

async function init() {
  const renderer = new THREE.WebGPURenderer();
  await renderer.init();

  const PARTICLE_COUNT = 50000;
  const GRID_SIZE = 64;
  const CELL_COUNT = GRID_SIZE * GRID_SIZE * GRID_SIZE;

  // Particle positions
  const posBuffer = new THREE.StorageBufferAttribute(
    new Float32Array(PARTICLE_COUNT * 4), 4
  );

  // Grid cell counters (atomic-like via storage buffer)
  const cellCountBuffer = new THREE.StorageBufferAttribute(
    new Uint32Array(CELL_COUNT), 1
  );

  // Cell-to-particle mapping
  const cellParticlesBuffer = new THREE.StorageBufferAttribute(
    new Uint32Array(CELL_COUNT * 16), 1 // max 16 particles per cell
  );

  // Initialize particles
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    posBuffer.array[i * 4] = (Math.random() - 0.5) * 10;
    posBuffer.array[i * 4 + 1] = (Math.random() - 0.5) * 10;
    posBuffer.array[i * 4 + 2] = (Math.random() - 0.5) * 10;
    posBuffer.array[i * 4 + 3] = 1.0;
  }

  const positionStorage = storage(posBuffer, 'vec4', PARTICLE_COUNT);
  const cellCountStorage = storage(cellCountBuffer, 'uint', CELL_COUNT);
  const gridSize = uniform(float(GRID_SIZE));
  const worldSize = uniform(float(10.0));

  // Step 1: Clear grid
  const clearGrid = Fn(() => {
    cellCountStorage.element(instanceIndex).assign(0);
  })().compute(CELL_COUNT);

  // Step 2: Insert particles into grid cells
  const insertParticles = Fn(() => {
    const i = instanceIndex;
    const pos = positionStorage.element(i);

    // Map position to grid cell
    const cellX = pos.x.add(worldSize.div(2)).div(worldSize).mul(gridSize).floor().clamp(0, gridSize.sub(1));
    const cellY = pos.y.add(worldSize.div(2)).div(worldSize).mul(gridSize).floor().clamp(0, gridSize.sub(1));
    const cellZ = pos.z.add(worldSize.div(2)).div(worldSize).mul(gridSize).floor().clamp(0, gridSize.sub(1));

    const cellIndex = cellZ.mul(gridSize).mul(gridSize).add(cellY.mul(gridSize)).add(cellX);

    // Increment cell counter (would use atomicAdd in raw WGSL)
    // TSL atomic support varies by version
    cellCountStorage.element(cellIndex).addAssign(1);
  })().compute(PARTICLE_COUNT);

  // Execute in order
  async function updateGrid() {
    await renderer.computeAsync(clearGrid);
    await renderer.computeAsync(insertParticles);
  }
}

init();
```

## Best Practices

1. **Choose workgroup size of 64** as a default. This aligns with the warp/wavefront size of most GPUs (32 for NVIDIA, 64 for AMD). Powers of 2 between 32 and 256 are safe.
2. **Dispatch enough workgroups** to saturate the GPU. `Math.ceil(count / workgroupSize)` ensures all elements are covered, with boundary checks in the shader.
3. **Use storage buffers over textures** for compute. They support random access writes, are more memory-efficient for non-image data, and avoid the overhead of render pass setup.
4. **Await `renderer.init()`** before any compute or render calls. WebGPU initialization is asynchronous, unlike WebGL.
5. **Use `computeAsync()`** for compute dispatches. This returns a promise that resolves when the GPU completes the work, enabling proper sequencing.
6. **Prefer TSL over raw WGSL** for portability. TSL compiles to both WGSL (WebGPU) and GLSL (WebGL fallback), so your compute logic works on both backends.
7. **Minimize CPU-GPU data transfers**: Upload initial data once, then keep it on the GPU. Share storage buffers between compute and render passes rather than reading back.

## Common Pitfalls

1. **Browser support**: WebGPU is not available in all browsers yet. Always provide a WebGL fallback path. Check `navigator.gpu` availability.
2. **Workgroup size exceeding limits**: The maximum workgroup size product (x * y * z) is typically 256. `@workgroup_size(256, 1, 1)` is safe; `@workgroup_size(32, 32, 1) = 1024` exceeds the limit on many GPUs.
3. **Missing boundary checks**: If you dispatch `ceil(count / 64)` workgroups of 64 threads, some threads will have indices beyond your data. Always guard: `if (index >= count) { return; }`.
4. **Data race conditions**: Multiple threads writing to the same memory location without atomic operations produces undefined results. Use atomics or ensure each thread writes to a unique location.
5. **Forgetting barrier synchronization**: Shared workgroup memory requires `workgroupBarrier()` between writes and reads. Without it, threads may read stale values.
6. **TSL compute API changes**: Three.js compute API is evolving rapidly. Check the Three.js changelog for breaking changes when upgrading versions.

## Performance Considerations

- **Compute shaders eliminate render pass overhead**: No vertex shader, no rasterizer, no framebuffer setup. Pure computation is 2-10x faster than equivalent FBO-based GPGPU.
- **Memory coalescing**: Threads in the same workgroup accessing adjacent memory locations (sequential indices) achieve much higher throughput than scattered access patterns.
- **Occupancy**: Use enough threads per workgroup to hide memory latency. Fewer than 32 threads per workgroup wastes GPU resources. The GPU needs many warps/wavefronts in flight to stay busy.
- **Shared memory as cache**: Load frequently accessed data into workgroup shared memory once, then operate on it. This is 10-100x faster than repeated global memory reads.
- **Avoid divergent branches**: Threads in the same warp/wavefront that take different branches execute both paths (masking the unused one). Keep branching uniform within workgroups.
- **Buffer binding cost**: Changing buffer bindings between dispatches has overhead. Batch related computations into a single dispatch when possible.
- **Async pipeline**: Use `computeAsync()` to overlap compute work with CPU-side JavaScript execution. The GPU and CPU can work in parallel.

## References

- [WebGPU Compute Shader Basics (WebGPU Fundamentals)](https://webgpufundamentals.org/webgpu/lessons/webgpu-compute-shaders.html)
- [Interactive Galaxy with WebGPU Compute Shaders (Three.js Roadmap)](https://threejsroadmap.com/blog/galaxy-simulation-webgpu-compute-shaders)
- [Field Guide to TSL and WebGPU (Maxime Heckel)](https://blog.maximeheckel.com/posts/field-guide-to-tsl-and-webgpu/)
- [WebGPU API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API)
- [Get Started with GPU Compute on the Web (Chrome)](https://developer.chrome.com/docs/capabilities/web-apis/gpu-compute)
- [Three.js WebGPU Examples](https://threejs.org/examples/?q=webgpu)
- [Unlock GPU Computing with WebGPU - WWDC25](https://developer.apple.com/videos/play/wwdc2025/236/)

## Related Topics

- [FBO Ping-Pong Technique](./fbo-ping-pong-technique.md)
- [GPU Particle Systems](./gpu-particle-systems.md)
- [GPU Physics Simulation](./gpu-physics-simulation.md)
- [WebGPU Renderer](../23-webgpu-and-future/webgpu-renderer.md)
- [TSL Shaders](../23-webgpu-and-future/tsl-shaders.md)

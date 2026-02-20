# Performance Benchmarks: WebGPU vs WebGL
> Category: 23 - WebGPU and Future | Difficulty: Intermediate | Three.js r170+

## Overview

WebGPU represents the most significant leap in browser-based GPU computing since WebGL's introduction in 2011. While WebGL was a thin wrapper over OpenGL ES 2.0/3.0, WebGPU is built on modern GPU API concepts from Vulkan, Metal, and Direct3D 12, offering fundamentally lower overhead, native compute shaders, and better utilization of modern GPU hardware. The performance differences are not marginal -- in many scenarios, WebGPU delivers 5-100x improvements over WebGL.

Understanding where WebGPU excels (and where it does not) is essential for making informed decisions about when to migrate. This reference provides concrete benchmarks, architectural explanations for the performance differences, and practical guidance on identifying applications that will benefit most from WebGPU adoption.

The benchmarks presented here are derived from published research, browser vendor measurements, and community testing as of early 2026. Actual results vary by hardware, browser version, driver, and scene complexity.

## Prerequisites

- Understanding of WebGL rendering pipeline and limitations
- Familiarity with Three.js `WebGLRenderer` and `WebGPURenderer`
- Basic knowledge of GPU architecture (draw calls, state changes, memory transfers)
- Understanding of compute shaders vs fragment-shader GPGPU

## Core Concepts

### Draw Call Overhead

The most dramatic performance difference between WebGL and WebGPU is in draw call overhead -- the CPU cost of issuing each render command.

**WebGL draw call overhead:**
- Each draw call requires validation of the entire GL state
- The browser must translate OpenGL ES calls to the native API (D3D, Metal, Vulkan)
- State changes (shader binding, texture binding, uniform updates) are validated per-call
- Typical overhead: 10-50 microseconds per draw call on desktop

**WebGPU draw call overhead:**
- Render bundles pre-record and validate draw commands once
- Subsequent frames replay the bundle with near-zero CPU cost
- State validation happens at bundle creation, not per frame
- Typical overhead: 0.1-1 microsecond per draw call with bundles

**Benchmark: Draw calls per frame at 60 FPS:**

| Scenario | WebGL Max Draw Calls | WebGPU Max Draw Calls | Improvement |
|---|---|---|---|
| Simple objects (no state change) | ~5,000-10,000 | ~100,000+ | 10-20x |
| With material changes | ~2,000-5,000 | ~50,000+ | 10-25x |
| With texture changes | ~1,000-3,000 | ~30,000+ | 10-30x |
| Complex scene (mixed state) | ~500-2,000 | ~20,000+ | 10-40x |

These numbers represent the maximum draw calls achievable while maintaining 60 FPS, measured on a mid-range desktop GPU (2024 hardware).

### Render Bundle Performance

Render bundles are a key WebGPU feature with no WebGL equivalent. They pre-record sequences of draw commands that can be replayed each frame without CPU re-validation:

```
WebGL per-frame cost:
  For each object:
    Validate shader program     (~2μs)
    Validate vertex buffers     (~1μs)
    Validate uniform bindings   (~1μs)
    Validate texture bindings   (~2μs)
    Issue draw call             (~1μs)
    Total: ~7μs per object
  1000 objects = ~7ms CPU time

WebGPU with render bundles:
  First frame: Record bundle    (~7ms, one-time)
  Each subsequent frame:
    Execute bundle              (~0.1ms)
  1000 objects = ~0.1ms CPU time

Speedup: ~70x CPU reduction after first frame
```

Babylon.js reported that their Snapshot Rendering (using render bundles) renders scenes approximately 10x faster in total frame time (not just CPU time).

### Compute Shader Performance

WebGPU compute shaders vs WebGL fragment-shader GPGPU:

**Particle system benchmark (updating position + velocity):**

| Particle Count | WebGL FBO (ms) | WebGPU Compute (ms) | Speedup |
|---|---|---|---|
| 10,000 | 0.3 | 0.1 | 3x |
| 100,000 | 2.5 | 0.4 | 6x |
| 1,000,000 | 18.0 | 2.1 | 9x |
| 10,000,000 | N/A (OOM) | 15.0 | - |

The speedup increases with particle count because:
1. Compute shaders eliminate render pass setup overhead (no vertex shader, no rasterizer)
2. Storage buffers have lower access latency than texture reads
3. Shared workgroup memory enables efficient neighbor lookups
4. No texture size limitations (storage buffers can be much larger)

**Maximum particles at 60 FPS (high-end desktop GPU):**

| Particle Type | WebGL (FBO) | WebGPU (Compute) | Improvement |
|---|---|---|---|
| Simple (position only) | ~2.7M | ~37M | 14x |
| Physics (pos + vel + forces) | ~800K | ~12M | 15x |
| Complex (with noise, interactions) | ~200K | ~3M | 15x |

On lower-end hardware, the difference is even more dramatic proportionally:

| Particle Type | WebGL (low-end) | WebGPU (low-end) | Improvement |
|---|---|---|---|
| Simple | ~374K | ~2.1M | 6x |
| Physics | ~120K | ~700K | 6x |

### Memory and Bandwidth

WebGPU provides more efficient memory management:

```
WebGL texture-based data:
  - Data stored as RGBA textures (4 channels, even if only 1 needed)
  - Texture reads have format conversion overhead
  - Maximum dimensions limited (typically 4096x4096 = 16M elements)
  - Ping-pong requires 2 copies of all data

WebGPU storage buffers:
  - Data stored in arbitrary struct layouts (no wasted channels)
  - Direct memory access (no format conversion)
  - Size limited by GPU memory (~128MB+), not texture dimensions
  - In-place reads and writes (no ping-pong needed)
```

**Memory usage comparison for 1M particles with position + velocity:**

| Approach | Memory Required | Notes |
|---|---|---|
| WebGL FBO (float32 RGBA x2) | 32 MB | 2 textures, 16 bytes/texel, only 6 of 8 channels used |
| WebGL FBO (float16 RGBA x2) | 16 MB | Half precision, 2 textures |
| WebGPU storage buffer | 24 MB | Struct{vec3 pos, vec3 vel} = 24 bytes, no waste |
| WebGPU storage (float16) | 12 MB | Half precision struct |

### Shader Compilation

WebGPU shader compilation is more predictable:

```
WebGL shader compilation:
  - Synchronous on first use (blocks rendering)
  - Translation pipeline: GLSL -> ANGLE -> D3D HLSL / Metal MSL
  - Can cause multi-second stalls on complex shaders
  - Caching is implementation-dependent

WebGPU shader compilation:
  - Asynchronous with explicit pipeline creation
  - WGSL -> native GPU bytecode (shorter pipeline)
  - Predictable compilation time
  - Explicit caching API available
  - Pipeline creation can be pipelined with other work
```

**Shader compilation benchmark (complex PBR material):**

| Metric | WebGL | WebGPU | Notes |
|---|---|---|---|
| First compile (cold) | ~200-500ms | ~100-300ms | WebGPU has shorter translation path |
| Cached compile | ~5-50ms | ~1-10ms | Browser shader cache |
| Compile stall visibility | Blocks frame | Non-blocking | WebGPU uses async pipelines |

### Real-World Application Performance

Published real-world performance comparisons:

**Google Meet (background blur/segmentation):**
- WebGL: Background blur consumed significant CPU resources
- WebGPU: Moved segmentation to GPU compute, reduced CPU load by 50-70%

**Figma (design tool rendering):**
- Migrated entire rendering pipeline from WebGL to WebGPU
- Achieved smoother frame rates on complex documents
- Reduced power consumption on laptops

**Three.js scenes (community benchmarks):**

| Scene Type | WebGL FPS | WebGPU FPS | Notes |
|---|---|---|---|
| 100 objects, simple materials | 60 | 60 | No difference (GPU-bound) |
| 10,000 objects, mixed materials | 24 | 58 | CPU-bound in WebGL |
| 50,000 instanced objects | 55 | 60 | Instance batching helps both |
| Complex post-processing (5 passes) | 45 | 58 | Reduced pass overhead |
| GPGPU particles (500K) | 35 | 60 | Compute shader wins |
| Ray marching (fullscreen) | 30 | 32 | GPU-bound, minimal difference |

Key insight: **WebGPU shines most in CPU-bound scenarios** (many objects, many draw calls, many state changes). For GPU-bound scenarios (single fullscreen shader, heavy fragment computation), the difference is minimal.

### When to Use WebGPU

**High impact (5-100x improvement):**
- Applications with many draw calls (>1000 objects with different materials)
- Large-scale particle systems (>100K particles)
- GPU physics simulations
- Applications that do heavy CPU work alongside rendering (games, simulations)
- Scenes with frequent state changes (material/texture swaps)

**Moderate impact (2-5x improvement):**
- Complex post-processing chains
- Instanced rendering with per-instance variation
- Real-time shadows with many light sources
- Multi-pass rendering

**Low impact (0-2x improvement):**
- Simple scenes (<100 objects)
- Single fullscreen shader effects (ray marching, SDFs)
- Texture-heavy scenes with few draw calls
- Applications that are already GPU-bound

### When NOT to Switch

WebGPU migration may not be worthwhile when:
- Your application runs at 60 FPS on target hardware with WebGL
- You have significant investment in GLSL shaders that work well
- Your target audience includes older browsers without WebGPU support
- The application is a simple visualization with few objects
- Development time is better spent on other optimizations

## Complete Code Examples

### Example 1: Performance Measurement Framework

```javascript
import * as THREE from 'three/webgpu';

class PerformanceMonitor {
  constructor() {
    this.frames = 0;
    this.lastTime = performance.now();
    this.fps = 0;
    this.cpuTime = 0;
    this.frameTimes = [];
    this.maxSamples = 120;
  }

  beginFrame() {
    this._frameStart = performance.now();
  }

  endFrame() {
    const now = performance.now();
    const frameTime = now - this._frameStart;
    this.frameTimes.push(frameTime);
    if (this.frameTimes.length > this.maxSamples) {
      this.frameTimes.shift();
    }

    this.frames++;
    const elapsed = now - this.lastTime;
    if (elapsed >= 1000) {
      this.fps = Math.round((this.frames * 1000) / elapsed);
      this.cpuTime = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
      this.frames = 0;
      this.lastTime = now;
    }
  }

  getStats() {
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    return {
      fps: this.fps,
      avgFrameTime: this.cpuTime.toFixed(2) + 'ms',
      p95FrameTime: sorted[Math.floor(sorted.length * 0.95)]?.toFixed(2) + 'ms',
      p99FrameTime: sorted[Math.floor(sorted.length * 0.99)]?.toFixed(2) + 'ms',
    };
  }
}

// Usage in animation loop:
const monitor = new PerformanceMonitor();

function animate() {
  monitor.beginFrame();

  // Your render code
  renderer.render(scene, camera);

  monitor.endFrame();

  // Log every second
  if (monitor.frames === 0) {
    console.log(monitor.getStats());
  }

  requestAnimationFrame(animate);
}
```

### Example 2: Draw Call Stress Test

```javascript
import * as THREE from 'three/webgpu';

async function drawCallBenchmark() {
  const renderer = new THREE.WebGPURenderer({ antialias: false });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);
  await renderer.init();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.z = 50;

  // Create N objects with different materials (worst case for draw calls)
  const OBJECT_COUNT = 10000;
  const geometries = [
    new THREE.BoxGeometry(0.5, 0.5, 0.5),
    new THREE.SphereGeometry(0.3, 8, 8),
    new THREE.ConeGeometry(0.3, 0.5, 8),
  ];

  for (let i = 0; i < OBJECT_COUNT; i++) {
    const geometry = geometries[i % geometries.length];
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(Math.random(), 0.8, 0.5),
      roughness: Math.random(),
      metalness: Math.random(),
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(
      (Math.random() - 0.5) * 80,
      (Math.random() - 0.5) * 80,
      (Math.random() - 0.5) * 80
    );
    mesh.rotation.set(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI
    );
    scene.add(mesh);
  }

  // Add light
  scene.add(new THREE.AmbientLight(0x404040));
  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(10, 20, 10);
  scene.add(light);

  // Benchmark
  const monitor = new PerformanceMonitor();
  let frameCount = 0;

  function animate() {
    monitor.beginFrame();
    camera.rotation.y += 0.002;
    renderer.render(scene, camera);
    monitor.endFrame();

    frameCount++;
    if (frameCount % 60 === 0) {
      const stats = monitor.getStats();
      const backend = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL';
      console.log(`[${backend}] ${OBJECT_COUNT} objects:`, stats);
    }

    requestAnimationFrame(animate);
  }
  animate();
}

drawCallBenchmark();
```

### Example 3: Compute vs FBO Performance Comparison

```javascript
import * as THREE from 'three/webgpu';
import { Fn, instanceIndex, storage, float, vec3, sin, time, length, normalize, max } from 'three/tsl';

async function computeBenchmark() {
  const renderer = new THREE.WebGPURenderer();
  renderer.setSize(800, 600);
  document.body.appendChild(renderer.domElement);
  await renderer.init();

  const isWebGPU = renderer.backend.isWebGPUBackend;
  console.log(`Backend: ${isWebGPU ? 'WebGPU' : 'WebGL'}`);

  const COUNT = 1000000;
  console.log(`Particle count: ${COUNT.toLocaleString()}`);

  if (isWebGPU) {
    // WebGPU compute path
    const posBuffer = new THREE.StorageBufferAttribute(new Float32Array(COUNT * 4), 4);
    const velBuffer = new THREE.StorageBufferAttribute(new Float32Array(COUNT * 4), 4);

    // Initialize
    for (let i = 0; i < COUNT; i++) {
      posBuffer.array[i * 4] = (Math.random() - 0.5) * 20;
      posBuffer.array[i * 4 + 1] = (Math.random() - 0.5) * 20;
      posBuffer.array[i * 4 + 2] = (Math.random() - 0.5) * 20;
      posBuffer.array[i * 4 + 3] = 1.0;
    }

    const posStorage = storage(posBuffer, 'vec4', COUNT);
    const velStorage = storage(velBuffer, 'vec4', COUNT);
    const dt = float(0.016);

    const computeUpdate = Fn(() => {
      const i = instanceIndex;
      const pos = posStorage.element(i);
      const vel = velStorage.element(i);

      // Simple gravity toward origin
      const p = vec3(pos.x, pos.y, pos.z);
      const dist = max(length(p), float(0.1));
      const force = normalize(p.negate()).mul(float(1.0).div(dist.mul(dist)));

      vel.x.addAssign(force.x.mul(dt));
      vel.y.addAssign(force.y.mul(dt));
      vel.z.addAssign(force.z.mul(dt));
      vel.x.mulAssign(0.999);
      vel.y.mulAssign(0.999);
      vel.z.mulAssign(0.999);

      pos.x.addAssign(vel.x.mul(dt));
      pos.y.addAssign(vel.y.mul(dt));
      pos.z.addAssign(vel.z.mul(dt));
    })().compute(COUNT);

    // Benchmark compute
    const iterations = 100;
    const start = performance.now();
    for (let i = 0; i < iterations; i++) {
      await renderer.computeAsync(computeUpdate);
    }
    const elapsed = performance.now() - start;
    console.log(`WebGPU Compute: ${(elapsed / iterations).toFixed(2)}ms per update`);
    console.log(`Total for ${iterations} iterations: ${elapsed.toFixed(0)}ms`);
  } else {
    console.log('WebGL backend: use GPUComputationRenderer for comparison');
    // FBO-based GPGPU would go here
  }
}

computeBenchmark();
```

## Best Practices

1. **Profile before migrating**: Measure your current WebGL performance to establish a baseline. Identify whether you are CPU-bound (many objects) or GPU-bound (complex shaders).
2. **Focus on CPU-bound bottlenecks**: WebGPU's biggest wins are in reducing CPU overhead. If your application is GPU-bound, the improvement will be modest.
3. **Use render bundles for static scenes**: If most of your scene does not change between frames, render bundles provide the largest performance gain.
4. **Benchmark on target hardware**: Performance differences vary significantly between GPU vendors (NVIDIA, AMD, Intel, Apple), browsers (Chrome, Firefox, Safari), and operating systems.
5. **Monitor P95/P99 frame times**: Average FPS can mask frame time spikes. WebGPU generally provides more consistent frame times than WebGL.
6. **Profile GPU time separately**: Use browser performance tools that separate CPU and GPU time. WebGPU reduces CPU time; GPU time depends on shader complexity.
7. **Test on mobile**: Mobile is where WebGPU's performance advantage is most extreme, but also where support is most variable.

## Common Pitfalls

1. **Benchmarking on first frame**: WebGPU shader compilation is async but can cause first-frame stalls. Warm up the renderer with a few frames before measuring.
2. **Comparing different scenes**: Ensure benchmarks use identical geometry, materials, and camera angles. Small differences in triangle count or overdraw can skew results.
3. **Ignoring the WebGL fallback**: Your WebGPU application uses WebGL on ~5% of browsers. Profile the WebGL fallback path too.
4. **Expecting GPU-bound improvement**: Ray marching, heavy post-processing, and other GPU-bound effects will not be faster in WebGPU. The GPU does the same work regardless of API.
5. **Over-optimizing for benchmarks**: Real applications have mixed workloads. Focus on overall frame time, not isolated micro-benchmarks.
6. **Not accounting for async overhead**: `computeAsync()` returns a promise. Improperly awaiting compute results can introduce CPU idle time. Use `renderer.compute()` (non-async) when you do not need to wait for results.

## Performance Considerations

- **Draw calls are the #1 CPU bottleneck in WebGL**: If your scene has >500 objects with unique materials, WebGPU will likely help significantly.
- **Instancing bridges the gap**: `InstancedMesh` reduces draw calls in both WebGL and WebGPU. If you already use instancing heavily, the WebGPU improvement is smaller.
- **Texture state changes are expensive**: In WebGL, binding a new texture costs ~2-5 microseconds. In WebGPU with bind groups, this cost is amortized. Use texture atlases in WebGL to minimize binds.
- **Uniform buffer objects**: WebGPU uses UBOs natively, sharing uniform data across draw calls. WebGL 2 supports UBOs but Three.js does not expose them through the standard API.
- **Power consumption**: WebGPU's reduced CPU overhead means the CPU can enter lower power states more often, improving battery life on laptops and mobile devices.
- **Memory bandwidth**: WebGPU's explicit memory management and storage buffers can reduce unnecessary data copies, especially for GPGPU workloads that previously required texture read-back.

### Summary Decision Matrix

| Your Situation | Recommendation |
|---|---|
| Simple scene, <100 objects, runs at 60 FPS | Stay with WebGL |
| Complex scene, >1000 objects, CPU-bound | Migrate to WebGPU |
| Heavy particle/physics simulation | Migrate for compute shaders |
| GLSL ShaderMaterial, GPU-bound | Low priority; migrate when convenient |
| Targeting older browsers | Keep WebGL; use WebGPU with fallback |
| New project, greenfield | Start with WebGPU directly |
| Production app, limited testing budget | Gradual migration with `three/webgpu` |

## References

- [GPU Acceleration in Browsers: WebGPU Performance Benchmarks (MayhemCode)](https://www.mayhemcode.com/2025/12/gpu-acceleration-in-browsers-webgpu.html)
- [WebGPU/WebGL Performance Comparison Best Practices (Toji.dev)](https://toji.dev/webgpu-best-practices/webgl-performance-comparison.html)
- [WebGPU vs WebGL Performance Comparison (FSJS)](https://fsjs.dev/webgpu-vs-webgl-performance-comparison/)
- [WebGPU vs WebGL: Core Architecture Comparison (VolumeshaderBM)](https://volumeshaderbm.org/blog/webgpu-vs-webgl-architecture-comparison)
- [GL2GPU: Dynamic API Translation to WebGPU (ACM 2025)](https://dl.acm.org/doi/10.1145/3696410.3714785)
- [From WebGL to WebGPU: A Reality Check (ACM IMC 2025)](https://dl.acm.org/doi/10.1145/3730567.3764504)
- [WebGPU vs WebGL: Graphics Revolution (MashBlog)](https://mashblog.com/posts/webgpu-vs-webgl)

## Related Topics

- [WebGPU Renderer](./webgpu-renderer.md)
- [TSL Shaders](./tsl-shaders.md)
- [Migration Guide: WebGL to WebGPU](./migration-guide-webgl-to-webgpu.md)
- [Compute Shaders WebGPU](../15-gpgpu-and-compute/compute-shaders-webgpu.md)
- [GPU Particle Systems](../15-gpgpu-and-compute/gpu-particle-systems.md)

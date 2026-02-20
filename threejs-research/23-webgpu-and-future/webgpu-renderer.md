# WebGPU Renderer
> Category: 23 - WebGPU and Future | Difficulty: Intermediate | Three.js r170+

## Overview

Three.js `WebGPURenderer` is the next-generation renderer that leverages the WebGPU API for significantly improved performance, compute shader support, and a more efficient rendering pipeline compared to the legacy `WebGLRenderer`. Starting with Three.js r170, the WebGPU renderer has reached a level of maturity where it can serve as a drop-in replacement for many applications, with automatic fallback to WebGL 2 when WebGPU is not available.

The WebGPU renderer is not just a WebGL-to-WebGPU port -- it represents a fundamental architectural shift. It introduces the node-based material system (TSL - Three.js Shading Language), compute shader integration, render bundles for reduced CPU overhead, and a universal backend architecture that compiles shaders to either WGSL (for WebGPU) or GLSL (for WebGL) from a single TSL source. This means developers can write code once and have it work across both rendering backends.

As of early 2026, approximately 95% of users have WebGPU-capable browsers (Chrome, Edge, Firefox, Safari 18+), with the remaining 5% receiving automatic WebGL 2 fallback. Three.js is actively moving toward making `WebGPURenderer` the default renderer, with plans to eventually rename it to simply `Renderer`.

## Prerequisites

- Familiarity with Three.js scene setup using `WebGLRenderer`
- Basic understanding of async/await patterns in JavaScript
- Knowledge of ES module imports from 'three'
- Understanding of materials and the rendering pipeline

## Core Concepts

### Basic Setup

The core setup change is minimal -- swap the renderer import and add async initialization:

```javascript
// Before (WebGL)
import * as THREE from 'three';
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// After (WebGPU)
import * as THREE from 'three/webgpu';

const renderer = new THREE.WebGPURenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// IMPORTANT: WebGPU requires async initialization
await renderer.init();
```

### Import Pattern

Three.js provides a separate entry point for WebGPU:

```javascript
// Standard Three.js (WebGL)
import * as THREE from 'three';

// WebGPU-enabled Three.js
import * as THREE from 'three/webgpu';

// TSL (Three.js Shading Language) imports
import { float, vec3, color, Fn, uniform } from 'three/tsl';
```

The `three/webgpu` entry point re-exports all of Three.js but swaps `WebGLRenderer` with `WebGPURenderer` and includes the node material system.

### Automatic WebGL Fallback

The `WebGPURenderer` automatically detects browser capabilities and falls back:

```javascript
import * as THREE from 'three/webgpu';

const renderer = new THREE.WebGPURenderer({
  antialias: true,
  // forceWebGL: true, // Force WebGL backend for testing
});
await renderer.init();

// Check which backend is active
console.log(renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL');
```

### Async Initialization

Unlike `WebGLRenderer` which initializes synchronously, `WebGPURenderer` requires awaiting `init()`:

```javascript
async function init() {
  const renderer = new THREE.WebGPURenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  document.body.appendChild(renderer.domElement);

  // Must await init before any render calls
  await renderer.init();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    75, window.innerWidth / window.innerHeight, 0.1, 1000
  );

  // Standard Three.js materials work unchanged
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial({ color: 0x00ff00 })
  );
  scene.add(mesh);

  // Render loop works the same
  function animate() {
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();
}

init();
```

### Renderer Configuration

Most `WebGLRenderer` options are supported:

```javascript
const renderer = new THREE.WebGPURenderer({
  canvas: existingCanvas,       // optional canvas element
  antialias: true,              // MSAA
  alpha: true,                  // transparent background
  powerPreference: 'high-performance', // GPU selection hint
  // forceWebGL: false,         // force WebGL backend
});

await renderer.init();

// Standard configuration
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
```

### Feature Comparison with WebGLRenderer

| Feature | WebGLRenderer | WebGPURenderer |
|---|---|---|
| Browser support | ~100% | ~95% (with WebGL fallback) |
| Initialization | Synchronous | Async (`await init()`) |
| Shader language | GLSL only | TSL -> WGSL/GLSL |
| Compute shaders | No (FBO workaround) | Native compute |
| Storage buffers | No | Yes |
| Draw call overhead | High | Low (render bundles) |
| Material system | Standard + ShaderMaterial | Node materials + TSL |
| Standard materials | All supported | All supported (via nodes) |
| Post-processing | EffectComposer | PostProcessing (node-based) |
| Instancing | InstancedMesh | InstancedMesh + compute |
| Maximum texture size | Device-dependent | Device-dependent |
| Render-to-texture | WebGLRenderTarget | Same API |

### Compute Shader Integration

One of the most significant additions is native compute shader support:

```javascript
import * as THREE from 'three/webgpu';
import { Fn, instanceIndex, storage, float, vec3 } from 'three/tsl';

const count = 100000;
const posBuffer = new THREE.StorageBufferAttribute(
  new Float32Array(count * 3), 3
);

const positions = storage(posBuffer, 'vec3', count);
const time = uniform(float(0));

const computeShader = Fn(() => {
  const i = instanceIndex;
  const pos = positions.element(i);
  // Update particle position
  pos.y.addAssign(float(0.01));
})().compute(count);

// In render loop:
await renderer.computeAsync(computeShader);
renderer.render(scene, camera);
```

### Node Materials

The WebGPU renderer uses a node-based material system where material properties are defined as shader node graphs:

```javascript
import * as THREE from 'three/webgpu';
import { color, positionLocal, normalLocal, Fn, time, sin, float } from 'three/tsl';

const material = new THREE.MeshStandardNodeMaterial();

// Override color with procedural pattern
material.colorNode = Fn(() => {
  const pos = positionLocal;
  const pattern = sin(pos.x.mul(10).add(time)).mul(0.5).add(0.5);
  return color(pattern, 0.2, 0.8);
})();

// Vertex displacement
material.positionNode = Fn(() => {
  const pos = positionLocal;
  const displaced = pos.clone();
  displaced.y.addAssign(sin(pos.x.mul(5).add(time)).mul(0.2));
  return displaced;
})();
```

### Post-Processing with Node System

The new post-processing system replaces `EffectComposer`:

```javascript
import * as THREE from 'three/webgpu';
import { pass, bloom, fxaa } from 'three/tsl';

const postProcessing = new THREE.PostProcessing(renderer);

// Create render pass
const scenePass = pass(scene, camera);

// Chain effects
const bloomPass = bloom(scenePass, {
  threshold: 0.5,
  strength: 1.5,
  radius: 0.8,
});

// Apply FXAA
const output = fxaa(bloomPass);

postProcessing.outputNode = output;

// In render loop:
postProcessing.render();
```

## Complete Code Examples

### Example 1: Complete WebGPU Scene with Node Materials

```javascript
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  color, positionLocal, normalLocal, normalWorld,
  Fn, time, sin, cos, float, vec3, mix, dot, normalize,
  cameraPosition, modelWorldMatrix
} from 'three/tsl';

async function init() {
  // Renderer
  const renderer = new THREE.WebGPURenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  document.body.appendChild(renderer.domElement);
  await renderer.init();

  console.log('Backend:', renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL');

  // Scene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x111122);

  // Camera
  const camera = new THREE.PerspectiveCamera(
    60, window.innerWidth / window.innerHeight, 0.1, 100
  );
  camera.position.set(0, 2, 5);
  const controls = new OrbitControls(camera, renderer.domElement);

  // Lighting
  const ambientLight = new THREE.AmbientLight(0x404060, 0.5);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 2);
  directionalLight.position.set(5, 10, 5);
  directionalLight.castShadow = true;
  scene.add(directionalLight);

  // Custom node material
  const customMaterial = new THREE.MeshPhysicalNodeMaterial();
  customMaterial.roughness = 0.3;
  customMaterial.metalness = 0.8;

  // Animated color based on position and time
  customMaterial.colorNode = Fn(() => {
    const pos = positionLocal;
    const t = time.mul(0.5);
    const r = sin(pos.x.mul(3.0).add(t)).mul(0.5).add(0.5);
    const g = sin(pos.y.mul(3.0).add(t.mul(1.3))).mul(0.5).add(0.5);
    const b = sin(pos.z.mul(3.0).add(t.mul(0.7))).mul(0.5).add(0.5);
    return vec3(r, g, b);
  })();

  // Vertex displacement
  customMaterial.positionNode = Fn(() => {
    const pos = positionLocal;
    const normal = normalLocal;
    const t = time.mul(2.0);
    const displacement = sin(pos.x.mul(5.0).add(t))
      .mul(sin(pos.z.mul(5.0).add(t.mul(0.7))))
      .mul(0.1);
    return pos.add(normal.mul(displacement));
  })();

  // Sphere with custom material
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 64),
    customMaterial
  );
  sphere.position.y = 1;
  sphere.castShadow = true;
  scene.add(sphere);

  // Floor with standard material
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: 0x333344 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Torus with fresnel effect
  const fresnelMaterial = new THREE.MeshPhysicalNodeMaterial();
  fresnelMaterial.colorNode = Fn(() => {
    const worldNormal = normalWorld;
    const viewDir = normalize(cameraPosition.sub(
      modelWorldMatrix.mul(positionLocal.toVec4()).xyz
    ));
    const fresnel = float(1.0).sub(dot(viewDir, worldNormal).max(0.0));
    const rim = fresnel.pow(3.0);
    return mix(vec3(0.05, 0.1, 0.2), vec3(0.2, 0.5, 1.0), rim);
  })();
  fresnelMaterial.roughness = 0.1;
  fresnelMaterial.metalness = 1.0;

  const torus = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.7, 0.2, 128, 32),
    fresnelMaterial
  );
  torus.position.set(3, 1, 0);
  torus.castShadow = true;
  scene.add(torus);

  // Animation
  function animate() {
    controls.update();
    torus.rotation.y += 0.005;
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();

  // Resize handler
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

init();
```

### Example 2: WebGPU with Compute Shader Particles

```javascript
import * as THREE from 'three/webgpu';
import {
  Fn, instanceIndex, storage, uniform,
  float, vec3, vec4, sin, cos, time, length, normalize, max
} from 'three/tsl';

async function init() {
  const renderer = new THREE.WebGPURenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);
  await renderer.init();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 15;

  // Create particle buffers
  const COUNT = 50000;
  const posBuffer = new THREE.StorageBufferAttribute(new Float32Array(COUNT * 4), 4);
  const velBuffer = new THREE.StorageBufferAttribute(new Float32Array(COUNT * 4), 4);

  // Initialize
  for (let i = 0; i < COUNT; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * 5;
    posBuffer.array[i * 4] = Math.cos(angle) * r;
    posBuffer.array[i * 4 + 1] = (Math.random() - 0.5) * 5;
    posBuffer.array[i * 4 + 2] = Math.sin(angle) * r;
    posBuffer.array[i * 4 + 3] = 1.0;
    velBuffer.array[i * 4 + 3] = 1.0;
  }

  const posStorage = storage(posBuffer, 'vec4', COUNT);
  const velStorage = storage(velBuffer, 'vec4', COUNT);
  const dt = uniform(float(0.016));

  // Compute shader: update velocities
  const computeVel = Fn(() => {
    const i = instanceIndex;
    const pos = posStorage.element(i);
    const vel = velStorage.element(i);

    const p = vec3(pos.x, pos.y, pos.z);
    const dist = max(length(p), float(0.5));
    const attract = normalize(p.negate()).mul(float(2.0).div(dist));

    // Orbit force
    const tangent = normalize(vec3(p.z.negate(), float(0), p.x));
    const orbit = tangent.mul(float(3.0).div(dist));

    vel.x.addAssign(attract.x.add(orbit.x).mul(dt));
    vel.y.addAssign(attract.y.mul(dt));
    vel.z.addAssign(attract.z.add(orbit.z).mul(dt));

    vel.x.mulAssign(0.998);
    vel.y.mulAssign(0.998);
    vel.z.mulAssign(0.998);
  })().compute(COUNT);

  // Compute shader: update positions
  const computePos = Fn(() => {
    const i = instanceIndex;
    const pos = posStorage.element(i);
    const vel = velStorage.element(i);
    pos.x.addAssign(vel.x.mul(dt));
    pos.y.addAssign(vel.y.mul(dt));
    pos.z.addAssign(vel.z.mul(dt));
  })().compute(COUNT);

  // Render particles using SpriteNodeMaterial
  const particleMaterial = new THREE.SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  particleMaterial.positionNode = Fn(() => {
    const data = posStorage.element(instanceIndex);
    return vec3(data.x, data.y, data.z);
  })();

  particleMaterial.scaleNode = float(0.05);
  particleMaterial.colorNode = vec3(0.2, 0.5, 1.0);

  const particles = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    particleMaterial,
    COUNT
  );
  scene.add(particles);

  // Render loop
  function animate() {
    renderer.computeAsync(computeVel);
    renderer.computeAsync(computePos);
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();
}

init();
```

### Example 3: Feature Detection and Graceful Fallback

```javascript
import * as THREE from 'three/webgpu';

async function createRenderer() {
  const renderer = new THREE.WebGPURenderer({
    antialias: true,
    // The renderer will automatically fall back to WebGL
    // if WebGPU is not available
  });

  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  document.body.appendChild(renderer.domElement);

  try {
    await renderer.init();
  } catch (error) {
    console.error('Renderer initialization failed:', error);
    // Handle gracefully
    document.body.innerHTML = '<p>WebGPU/WebGL initialization failed.</p>';
    return null;
  }

  // Log backend info
  const isWebGPU = renderer.backend.isWebGPUBackend;
  console.log(`Rendering with: ${isWebGPU ? 'WebGPU' : 'WebGL 2'}`);

  // Adjust features based on backend
  if (isWebGPU) {
    // Enable compute-based features
    console.log('Compute shaders available');
  } else {
    // Fall back to non-compute approaches
    console.log('Using FBO-based GPGPU or CPU fallback');
  }

  return renderer;
}

async function init() {
  const renderer = await createRenderer();
  if (!renderer) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    75, window.innerWidth / window.innerHeight, 0.1, 1000
  );
  camera.position.z = 5;

  // Standard materials work on both backends
  const material = new THREE.MeshStandardMaterial({
    color: 0x4488ff,
    roughness: 0.5,
    metalness: 0.5,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 32), material);
  scene.add(mesh);

  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(5, 5, 5);
  scene.add(light);
  scene.add(new THREE.AmbientLight(0x404040));

  function animate() {
    mesh.rotation.y += 0.01;
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();
}

init();
```

## Best Practices

1. **Always await `renderer.init()`** before rendering. Calling `render()` before `init()` completes will fail silently or throw errors.
2. **Use `three/webgpu` import path** to get the WebGPU-enabled build. The standard `three` import does not include the WebGPU renderer or node material system.
3. **Test with both backends**: Set `forceWebGL: true` during development to verify your application works on the WebGL fallback path.
4. **Use node materials for new projects**: `MeshStandardNodeMaterial` and `MeshPhysicalNodeMaterial` are the future-proof versions that support TSL customization.
5. **Wrap initialization in try/catch**: Browser-specific issues can cause `init()` to fail. Handle this gracefully with a fallback UI.
6. **Set `powerPreference: 'high-performance'`** for GPU-intensive applications to request the discrete GPU on laptops with multiple GPUs.
7. **Profile on target hardware**: WebGPU performance varies significantly between browser implementations and GPU vendors. Test on Chrome, Firefox, and Safari.

## Common Pitfalls

1. **Forgetting `await renderer.init()`**: The most common mistake. Without awaiting, all subsequent render calls fail because the GPU context is not yet created.
2. **Using `WebGLRenderTarget` features not yet ported**: Some advanced render target features may behave differently. Check the Three.js release notes for current compatibility.
3. **GLSL shaders in WebGPU mode**: `ShaderMaterial` with raw GLSL strings does not work with the WebGPU backend. Use `RawShaderMaterial` with WGSL or use TSL node materials instead.
4. **EffectComposer incompatibility**: The old `EffectComposer` and its passes (BloomPass, etc.) do not work with `WebGPURenderer`. Use the new `PostProcessing` system with node-based passes.
5. **Missing `three/tsl` imports**: TSL functions like `Fn`, `float`, `vec3` must be imported from `'three/tsl'`, not from `'three'` or `'three/webgpu'`.
6. **Synchronous rendering assumptions**: Code that assumes `render()` completes synchronously may break. WebGPU command submission is inherently asynchronous.

## Performance Considerations

- **Draw call reduction**: WebGPU's render bundles pre-record draw commands, reducing per-frame CPU overhead by 50-90% for complex scenes with many objects.
- **Compute shader advantage**: Tasks like particle updates, physics, and spatial data structures run natively on the GPU without FBO overhead.
- **Shader compilation caching**: WebGPU caches compiled shaders aggressively. First-frame hitches may occur, but subsequent renders are faster.
- **Memory management**: WebGPU provides more explicit control over GPU memory. Three.js handles this internally, but be aware that buffer creation/destruction patterns affect performance.
- **Batch rendering**: The node material system can batch objects with identical node graphs, reducing draw calls further.
- **Async rendering pipeline**: WebGPU allows overlapping CPU and GPU work more efficiently than WebGL, improving frame times in CPU-bound scenarios.

## References

- [Three.js WebGPU Renderer Tutorial (sbcode)](https://sbcode.net/threejs/webgpu-renderer/)
- [Three.js WebGPU Examples](https://threejs.org/examples/?q=webgpu)
- [WebGPURenderer Documentation Issue #28957](https://github.com/mrdoob/three.js/issues/28957)
- [Rename WebGPURenderer to Renderer #31381](https://github.com/mrdoob/three.js/issues/31381)
- [Migrate Three.js to WebGPU - Complete Checklist (Utsubo)](https://www.utsubo.com/blog/webgpu-threejs-migration-guide)
- [Upgrading from WebGL to WebGPU (Sude Cevik)](https://medium.com/@sudenurcevik/upgrading-performance-moving-from-webgl-to-webgpu-in-three-js-4356e84e4702)
- [WebGPU API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API)

## Related Topics

- [TSL Shaders](./tsl-shaders.md)
- [Migration Guide: WebGL to WebGPU](./migration-guide-webgl-to-webgpu.md)
- [Performance Benchmarks](./performance-benchmarks.md)
- [Compute Shaders WebGPU](../15-gpgpu-and-compute/compute-shaders-webgpu.md)

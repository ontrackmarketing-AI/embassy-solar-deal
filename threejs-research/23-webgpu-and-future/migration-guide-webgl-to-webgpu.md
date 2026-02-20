# Migration Guide: WebGL to WebGPU
> Category: 23 - WebGPU and Future | Difficulty: Intermediate | Three.js r170+

## Overview

Migrating a Three.js application from `WebGLRenderer` to `WebGPURenderer` ranges from trivial (a one-line renderer swap for simple scenes) to substantial (rewriting custom shaders from GLSL to TSL and replacing EffectComposer with node-based post-processing). The good news is that Three.js has designed the migration path to be incremental -- you can start with the renderer swap and gradually adopt new features like TSL materials and compute shaders over time.

The `WebGPURenderer` includes automatic WebGL 2 fallback, meaning your application will continue to work on browsers without WebGPU support. This makes migration low-risk: you gain WebGPU performance where available while maintaining backward compatibility. The renderer detects capabilities at initialization and selects the appropriate backend transparently.

This guide walks through the migration process step by step, from the simplest swap to full adoption of the modern node-based architecture, covering API differences, shader migration, feature parity status, and strategies for maintaining both code paths during a gradual transition.

## Prerequisites

- Working Three.js application using `WebGLRenderer`
- Understanding of Three.js materials, textures, and rendering pipeline
- Familiarity with async JavaScript patterns
- Knowledge of GLSL (for shader migration sections)

## Core Concepts

### Step 1: Renderer Swap (Minimal Migration)

The simplest migration changes three things:

```javascript
// BEFORE: WebGL
import * as THREE from 'three';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Scene setup and render loop
function animate() {
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
```

```javascript
// AFTER: WebGPU (with fallback)
import * as THREE from 'three/webgpu';

const renderer = new THREE.WebGPURenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// CHANGE 1: Async initialization required
async function init() {
  await renderer.init();

  // Scene setup...

  function animate() {
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();
}
init();
```

**What works immediately after this swap:**
- `MeshBasicMaterial`, `MeshStandardMaterial`, `MeshPhysicalMaterial` (all standard materials)
- Textures, environment maps, light maps
- All geometry types
- `InstancedMesh`
- Shadow mapping
- Tone mapping
- Most renderer settings

### Step 2: Import Path Changes

```javascript
// BEFORE
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';

// AFTER
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'; // unchanged
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; // unchanged
// EffectComposer is replaced -- see Step 5
```

Most helper classes (controls, loaders, math utilities) work unchanged. The main import change is `'three'` to `'three/webgpu'`.

### Step 3: Async Initialization Pattern

The biggest structural change is wrapping your initialization in an async function:

```javascript
// BEFORE: Synchronous
const renderer = new THREE.WebGLRenderer();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 1000);
// Ready to render immediately
renderer.render(scene, camera);

// AFTER: Async
async function main() {
  const renderer = new THREE.WebGPURenderer();
  await renderer.init(); // Must await before rendering

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 1000);
  renderer.render(scene, camera);
}
main();
```

If your application uses a framework or has a loading screen, the async init fits naturally into the loading phase.

### Step 4: Material Migration

Standard materials work as-is, but you can optionally migrate to node materials for TSL support:

```javascript
// BEFORE: Standard material
const material = new THREE.MeshStandardMaterial({
  color: 0x4488ff,
  roughness: 0.5,
  metalness: 0.8,
  map: diffuseTexture,
  normalMap: normalTexture,
});

// AFTER: Node material (optional, enables TSL customization)
import { texture, uv } from 'three/tsl';

const material = new THREE.MeshStandardNodeMaterial({
  color: 0x4488ff,
  roughness: 0.5,
  metalness: 0.8,
  map: diffuseTexture,
  normalMap: normalTexture,
});

// Node materials also accept traditional property assignment:
material.color.set(0x4488ff); // works the same as before
```

| Old Material | Node Material Equivalent |
|---|---|
| `MeshBasicMaterial` | `MeshBasicNodeMaterial` |
| `MeshLambertMaterial` | `MeshLambertNodeMaterial` |
| `MeshPhongMaterial` | `MeshPhongNodeMaterial` |
| `MeshStandardMaterial` | `MeshStandardNodeMaterial` |
| `MeshPhysicalMaterial` | `MeshPhysicalNodeMaterial` |
| `PointsMaterial` | `PointsNodeMaterial` |
| `SpriteMaterial` | `SpriteNodeMaterial` |
| `LineBasicMaterial` | `LineBasicNodeMaterial` |
| `ShaderMaterial` (GLSL) | TSL with `Fn()` |

### Step 5: Custom Shader Migration (GLSL to TSL)

This is the most significant migration effort. Raw GLSL shaders must be rewritten:

```javascript
// BEFORE: ShaderMaterial with GLSL
const material = new THREE.ShaderMaterial({
  vertexShader: `
    varying vec2 vUv;
    uniform float uTime;
    void main() {
      vUv = uv;
      vec3 pos = position;
      pos.y += sin(pos.x * 5.0 + uTime) * 0.2;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    uniform vec3 uColor;
    void main() {
      float gradient = vUv.y;
      vec3 color = uColor * gradient;
      gl_FragColor = vec4(color, 1.0);
    }
  `,
  uniforms: {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color('#ff6600') },
  },
});

// Update in loop:
material.uniforms.uTime.value = elapsed;
```

```javascript
// AFTER: TSL node material
import {
  Fn, float, vec3, sin, positionLocal, uv, time,
  mix, uniform, color
} from 'three/tsl';

const uColor = uniform(color('#ff6600'));

const material = new THREE.MeshBasicNodeMaterial();

// Vertex displacement (replaces vertex shader)
material.positionNode = Fn(() => {
  const pos = positionLocal.toVar();
  pos.y.addAssign(sin(pos.x.mul(5.0).add(time)).mul(0.2));
  return pos;
})();

// Fragment color (replaces fragment shader)
material.colorNode = Fn(() => {
  const gradient = uv().y;
  return uColor.mul(gradient);
})();

// Update in loop (no change needed -- time is built-in):
// uColor.value.set(1.0, 0.5, 0.0); // if you need to change color
```

### Step 6: Post-Processing Migration

The old `EffectComposer` system is replaced with node-based post-processing:

```javascript
// BEFORE: EffectComposer
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(resolution, 1.5, 0.4, 0.85));
composer.addPass(new SMAAPass(width, height));

// In render loop:
composer.render();
```

```javascript
// AFTER: Node-based PostProcessing
import * as THREE from 'three/webgpu';
import { pass, bloom, fxaa } from 'three/tsl';

const postProcessing = new THREE.PostProcessing(renderer);

const scenePass = pass(scene, camera);
const bloomPass = bloom(scenePass, {
  threshold: 0.5,
  strength: 1.5,
  radius: 0.4,
});
const output = fxaa(bloomPass);

postProcessing.outputNode = output;

// In render loop:
postProcessing.render();
```

### Step 7: GPGPU Migration

FBO-based GPGPU can be migrated to compute shaders:

```javascript
// BEFORE: GPUComputationRenderer (FBO ping-pong)
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js';

const gpuCompute = new GPUComputationRenderer(256, 256, renderer);
const posTexture = gpuCompute.createTexture();
const posVar = gpuCompute.addVariable('texturePosition', shaderString, posTexture);
gpuCompute.init();

// In loop:
gpuCompute.compute();
const tex = gpuCompute.getCurrentRenderTarget(posVar).texture;
```

```javascript
// AFTER: Compute shaders
import * as THREE from 'three/webgpu';
import { Fn, instanceIndex, storage, float, vec3 } from 'three/tsl';

const count = 256 * 256;
const posBuffer = new THREE.StorageBufferAttribute(new Float32Array(count * 3), 3);
const posStorage = storage(posBuffer, 'vec3', count);

const computeUpdate = Fn(() => {
  const i = instanceIndex;
  const pos = posStorage.element(i);
  // Update logic
  pos.y.addAssign(float(0.01));
})().compute(count);

// In loop:
await renderer.computeAsync(computeUpdate);
// posBuffer is directly available for rendering
```

### Feature Parity Status (as of Three.js r170+)

| Feature | Status | Notes |
|---|---|---|
| Standard materials | Full parity | Works identically |
| PBR materials | Full parity | MeshPhysicalMaterial supported |
| Shadow maps | Full parity | All shadow types |
| Tone mapping | Full parity | All modes |
| Environment maps | Full parity | HDR, cube maps |
| glTF loading | Full parity | All features |
| Instancing | Full parity | InstancedMesh works |
| Morph targets | Full parity | Animation supported |
| Skinned meshes | Full parity | Skeleton animation works |
| Render targets | Full parity | Same API |
| MSAA | Full parity | Built-in |
| `ShaderMaterial` (GLSL) | WebGL only | Use TSL for WebGPU |
| `EffectComposer` | WebGL only | Use PostProcessing |
| `GPUComputationRenderer` | WebGL only | Use compute shaders |
| Compute shaders | WebGPU only | No WebGL equivalent |
| Storage buffers | WebGPU only | No WebGL equivalent |

### Gradual Migration Strategy

A recommended approach for large applications:

```javascript
// Phase 1: Swap renderer, test standard materials
// Change: import path, async init
// Test: All standard materials, textures, lighting, shadows

// Phase 2: Identify custom shaders
// List all ShaderMaterial instances
// Prioritize by complexity (simple ones first)

// Phase 3: Migrate simple custom shaders to TSL
// Convert uniform declarations to TSL uniform()
// Convert vertex displacement to positionNode
// Convert fragment color to colorNode

// Phase 4: Migrate post-processing
// Replace EffectComposer with PostProcessing
// Convert each pass to node-based equivalent

// Phase 5: Adopt compute shaders (optional)
// Replace GPUComputationRenderer with compute shaders
// Add new compute-based features

// Phase 6: Remove WebGL-only dependencies
// Remove EffectComposer imports
// Remove GPUComputationRenderer imports
// Clean up old GLSL shader strings
```

### Maintaining Dual Renderer Support

For applications that need to support both renderers during transition:

```javascript
async function createApp(useWebGPU = true) {
  let renderer;

  if (useWebGPU) {
    const THREE_GPU = await import('three/webgpu');
    renderer = new THREE_GPU.WebGPURenderer({ antialias: true });
    await renderer.init();
  } else {
    const THREE = await import('three');
    renderer = new THREE.WebGLRenderer({ antialias: true });
  }

  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);

  // Standard materials work with both renderers
  const material = new THREE.MeshStandardMaterial({ color: 0x4488ff });

  // ... rest of application using standard API
}
```

## Complete Code Examples

### Example 1: Before and After -- Complete Application Migration

```javascript
// ==================== BEFORE (WebGL) ====================
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

// Synchronous init
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 5);
const controls = new OrbitControls(camera, renderer.domElement);

scene.add(new THREE.AmbientLight(0x404040));
const light = new THREE.DirectionalLight(0xffffff, 2);
light.position.set(5, 10, 5);
scene.add(light);

// Custom shader
const glowMaterial = new THREE.ShaderMaterial({
  vertexShader: `
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vViewPosition = -mvPos.xyz;
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    uniform float uTime;
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    void main() {
      vec3 viewDir = normalize(vViewPosition);
      float fresnel = pow(1.0 - max(dot(viewDir, vNormal), 0.0), 3.0);
      float pulse = sin(uTime * 2.0) * 0.3 + 0.7;
      vec3 color = uColor * fresnel * pulse;
      gl_FragColor = vec4(color, 1.0);
    }
  `,
  uniforms: {
    uColor: { value: new THREE.Color('#00aaff') },
    uTime: { value: 0 },
  },
});

const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 64), glowMaterial);
scene.add(sphere);

// Post-processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85
));

const clock = new THREE.Clock();
function animate() {
  glowMaterial.uniforms.uTime.value = clock.getElapsedTime();
  controls.update();
  composer.render();
  requestAnimationFrame(animate);
}
animate();
```

```javascript
// ==================== AFTER (WebGPU) ====================
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Fn, float, vec3, sin, time, pow, max, dot,
  normalize, normalView, positionLocal,
  uniform, color, pass, bloom
} from 'three/tsl';

async function init() {
  const renderer = new THREE.WebGPURenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.appendChild(renderer.domElement);
  await renderer.init();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 2, 5);
  const controls = new OrbitControls(camera, renderer.domElement);

  scene.add(new THREE.AmbientLight(0x404040));
  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(5, 10, 5);
  scene.add(light);

  // TSL equivalent of the custom shader
  const uColor = uniform(color('#00aaff'));

  const glowMaterial = new THREE.MeshBasicNodeMaterial();

  glowMaterial.colorNode = Fn(() => {
    const normal = normalView;
    // viewDir in view space: camera is at origin
    const viewDir = normalize(positionLocal.negate());
    const NdotV = max(dot(viewDir, normal), float(0.0));
    const fresnel = pow(float(1.0).sub(NdotV), float(3.0));
    const pulse = sin(time.mul(2.0)).mul(0.3).add(0.7);
    return uColor.mul(fresnel).mul(pulse);
  })();

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 64), glowMaterial);
  scene.add(sphere);

  // Node-based post-processing
  const postProcessing = new THREE.PostProcessing(renderer);
  const scenePass = pass(scene, camera);
  const bloomPass = bloom(scenePass, {
    threshold: 0.85,
    strength: 1.5,
    radius: 0.4,
  });
  postProcessing.outputNode = bloomPass;

  function animate() {
    controls.update();
    postProcessing.render();
    requestAnimationFrame(animate);
  }
  animate();
}

init();
```

## Best Practices

1. **Start with the renderer swap alone** and verify everything works before migrating shaders. Most applications will work with just the import change and async init.
2. **Keep your GLSL shaders as comments** during TSL migration for reference. Delete them only after the TSL version is verified.
3. **Test with `forceWebGL: true`** to verify the WebGL fallback path works. Your deployed application should gracefully handle users without WebGPU.
4. **Migrate one material at a time** to node materials. You can mix standard and node materials in the same scene during transition.
5. **Use feature detection** to enable WebGPU-only features conditionally: check `renderer.backend.isWebGPUBackend` before using compute shaders.
6. **Update Three.js version carefully**: The WebGPU and TSL APIs are evolving rapidly. Read the changelog before upgrading and test thoroughly.
7. **Profile before and after**: Use browser developer tools to compare WebGL and WebGPU performance. WebGPU should show reduced CPU time and better frame consistency.

## Common Pitfalls

1. **Not awaiting `init()`**: The most common migration bug. Everything fails silently or throws if you render before `init()` resolves.
2. **Using EffectComposer with WebGPURenderer**: The old post-processing system is incompatible. You must migrate to `PostProcessing` with node-based passes.
3. **GLSL ShaderMaterial in WebGPU mode**: Raw GLSL shaders do not work on the WebGPU backend. They only work on the WebGL fallback. Migrate to TSL for cross-backend support.
4. **Assuming synchronous texture loading**: While unrelated to WebGPU specifically, the async init pattern often reveals timing bugs in texture loading that were previously hidden.
5. **Forgetting to update bundler config**: Some bundlers need configuration changes to handle the `three/webgpu` and `three/tsl` import paths. Check that tree-shaking and module resolution work correctly.
6. **onBeforeCompile no longer works**: The `onBeforeCompile` callback used to inject GLSL into built-in materials does not work with node materials. Use node hooks (`colorNode`, `positionNode`) instead.

## Performance Considerations

- **First-frame cost**: WebGPU shader compilation can cause a noticeable hitch on the first frame with new materials. Consider a loading screen or progressive material loading.
- **Batch benefit**: Scenes with many small objects benefit most from WebGPU's reduced per-draw-call overhead. A scene with 1000+ objects may see 2-5x CPU time reduction.
- **Compute shader migration**: Moving from FBO-based GPGPU to native compute shaders typically yields 2-10x speedup for particle systems and physics simulations.
- **Memory alignment**: WebGPU's explicit memory model may use slightly more VRAM than WebGL due to alignment requirements. This is rarely significant.
- **Shader compilation**: TSL node compilation adds a small overhead compared to raw GLSL strings, but this is amortized across frames and offset by runtime optimizations.
- **Fallback performance**: When running on the WebGL backend, performance is comparable to `WebGLRenderer`. The overhead of the node system is minimal.

## References

- [Migrate Three.js to WebGPU -- Complete Checklist (Utsubo, 2026)](https://www.utsubo.com/blog/webgpu-threejs-migration-guide)
- [WebGL vs WebGPU Explained (Three.js Roadmap)](https://threejsroadmap.com/blog/webgl-vs-webgpu-explained)
- [Upgrading from WebGL to WebGPU (Sude Cevik)](https://medium.com/@sudenurcevik/upgrading-performance-moving-from-webgl-to-webgpu-in-three-js-4356e84e4702)
- [Three.js WebGPU Renderer Tutorial (sbcode)](https://sbcode.net/threejs/webgpu-renderer/)
- [Three.js Shading Language Wiki](https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language)
- [Field Guide to TSL and WebGPU (Maxime Heckel)](https://blog.maximeheckel.com/posts/field-guide-to-tsl-and-webgpu/)

## Related Topics

- [WebGPU Renderer](./webgpu-renderer.md)
- [TSL Shaders](./tsl-shaders.md)
- [Performance Benchmarks](./performance-benchmarks.md)
- [GLSL Language Reference](../06-custom-shaders-and-glsl/glsl-language-reference.md)
- [Compute Shaders WebGPU](../15-gpgpu-and-compute/compute-shaders-webgpu.md)

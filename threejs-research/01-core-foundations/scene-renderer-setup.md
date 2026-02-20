# Scene & Renderer Setup
> Category: 01 - Core Foundations | Difficulty: Beginner | Three.js r170+

## Overview

The `THREE.Scene` and `THREE.WebGLRenderer` form the backbone of every Three.js application. The scene acts as a container for all 3D objects, lights, and cameras, while the renderer translates the scene graph into pixels on screen using the WebGL API.

Proper renderer configuration is critical for visual quality and performance. Choices around pixel ratio, antialiasing, tone mapping, and color space affect the final look of your application. Meanwhile, the render loop pattern you choose determines how smoothly animations run and how efficiently resources are used.

This guide covers everything from creating a minimal renderer to advanced configuration options like physically correct lighting, HDR tone mapping, and responsive resize handling.

## Prerequisites

- Basic JavaScript and ES module syntax
- Understanding of the HTML Canvas element
- Familiarity with the browser's `requestAnimationFrame` API
- Node.js and npm/yarn for project setup (optional)

## Core Concepts

### Creating a Scene

The scene is the root of the Three.js object graph. Every mesh, light, and helper must be added to the scene (or to a child of the scene) to be rendered.

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

// Optional: add fog for depth cues
scene.fog = new THREE.Fog(0x1a1a2e, 10, 50);
// Or exponential fog for more natural falloff
// scene.fog = new THREE.FogExp2(0x1a1a2e, 0.05);
```

### Creating a WebGLRenderer

The renderer is the engine that draws the scene to a canvas element. Key constructor options include:

| Option | Default | Description |
|--------|---------|-------------|
| `antialias` | `false` | Enables MSAA antialiasing |
| `alpha` | `false` | Transparent canvas background |
| `powerPreference` | `"default"` | GPU hint: `"high-performance"` or `"low-power"` |
| `preserveDrawingBuffer` | `false` | Required for `canvas.toDataURL()` screenshots |
| `stencil` | `true` | Stencil buffer (disable if unused) |
| `depth` | `true` | Depth buffer |
| `logarithmicDepthBuffer` | `false` | Fixes z-fighting in large scenes |

```js
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});

renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);
```

### Pixel Ratio

High-DPI screens (Retina, 4K) have a `devicePixelRatio` greater than 1. Setting the pixel ratio too high wastes GPU resources; capping at 2 provides sharp visuals without excessive cost:

```js
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
```

### Color Space and Output Encoding

As of Three.js r152+, the old `renderer.outputEncoding` property was replaced by `renderer.outputColorSpace`. Use `THREE.SRGBColorSpace` for correct sRGB output (the standard for web displays):

```js
renderer.outputColorSpace = THREE.SRGBColorSpace;
```

All color textures loaded from images should also declare their color space:

```js
texture.colorSpace = THREE.SRGBColorSpace;
```

Data textures (normal maps, roughness maps) should remain in `THREE.LinearSRGBColorSpace` (the default).

### Tone Mapping

Tone mapping compresses HDR lighting values into the displayable LDR range. This is essential when using environment maps, physically based lighting, or any HDR workflow.

| Tone Mapping | Description |
|-------------|-------------|
| `THREE.NoToneMapping` | No compression (default) |
| `THREE.LinearToneMapping` | Simple linear scaling |
| `THREE.ReinhardToneMapping` | Soft highlight rolloff |
| `THREE.CineonToneMapping` | Film-like response curve |
| `THREE.ACESFilmicToneMapping` | Industry standard filmic look |
| `THREE.AgXToneMapping` | Modern alternative to ACES (r160+) |
| `THREE.NeutralToneMapping` | Minimal color shift (r162+) |

```js
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0; // Adjust brightness
```

### Shadow Configuration

Shadows require explicit opt-in at three levels: the renderer, each light, and each mesh:

```js
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap; // Soft edges
```

### Physically Correct Lighting

Deprecated in r155 (now always on), but for older versions:

```js
// r154 and below:
renderer.useLegacyLights = false;
```

## Complete Code Examples

### Example 1: Minimal Renderer Setup

```js
import * as THREE from 'three';

// Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);

// Camera
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.z = 5;

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// Mesh
const geometry = new THREE.BoxGeometry(1, 1, 1);
const material = new THREE.MeshStandardMaterial({ color: 0x00ff88 });
const cube = new THREE.Mesh(geometry, material);
scene.add(cube);

// Light
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 5, 5);
scene.add(light);
scene.add(new THREE.AmbientLight(0xffffff, 0.3));

// Render loop
const clock = new THREE.Clock();

function animate() {
  const delta = clock.getDelta();
  cube.rotation.x += 0.5 * delta;
  cube.rotation.y += 0.8 * delta;
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
```

### Example 2: Production-Ready Renderer Configuration

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a0f);
scene.fog = new THREE.FogExp2(0x0a0a0f, 0.02);

// Camera
const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  200
);
camera.position.set(3, 2, 5);

// Renderer with full configuration
const canvas = document.querySelector('#webgl-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  alpha: false,
  stencil: false,
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2;

// Resize handler
function onResize() {
  const width = window.innerWidth;
  const height = window.innerHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
}

window.addEventListener('resize', onResize);

// Animation loop
const clock = new THREE.Clock();

function animate() {
  const delta = clock.getDelta();
  controls.update(); // Required when damping is enabled
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
```

### Example 3: Multi-Scene Rendering (Inset View)

```js
import * as THREE from 'three';

// Main scene
const mainScene = new THREE.Scene();
mainScene.background = new THREE.Color(0x222233);

// Inset scene (e.g., axis helper view)
const insetScene = new THREE.Scene();
insetScene.background = new THREE.Color(0x333344);
const axesHelper = new THREE.AxesHelper(1);
insetScene.add(axesHelper);

// Cameras
const mainCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
mainCamera.position.set(0, 2, 5);

const insetCamera = new THREE.PerspectiveCamera(50, 1, 0.1, 10);
insetCamera.position.set(2, 2, 2);
insetCamera.lookAt(0, 0, 0);

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.autoClear = false; // Important: prevent auto-clearing between renders
document.body.appendChild(renderer.domElement);

function animate() {
  renderer.clear();

  // Render main scene (full viewport)
  renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
  renderer.render(mainScene, mainCamera);

  // Render inset scene (bottom-right corner)
  const insetSize = 150;
  renderer.clearDepth(); // Clear depth so inset renders on top
  renderer.setScissorTest(true);
  renderer.setScissor(
    window.innerWidth - insetSize - 10,
    10,
    insetSize,
    insetSize
  );
  renderer.setViewport(
    window.innerWidth - insetSize - 10,
    10,
    insetSize,
    insetSize
  );
  renderer.render(insetScene, insetCamera);
  renderer.setScissorTest(false);
}

renderer.setAnimationLoop(animate);
```

## Best Practices

1. **Always cap pixel ratio** at 2 using `Math.min(window.devicePixelRatio, 2)`. Ratios above 2 rarely produce visible improvements but quadruple fill rate.

2. **Use `renderer.setAnimationLoop()`** instead of manual `requestAnimationFrame` calls. It integrates with WebXR and provides cleaner start/stop control.

3. **Set `outputColorSpace` to `SRGBColorSpace`** for correct color rendering on standard displays.

4. **Choose tone mapping based on content**: `ACESFilmicToneMapping` for cinematic looks, `NeutralToneMapping` for product visualization, `AgXToneMapping` for natural color preservation.

5. **Disable unused buffers**: set `stencil: false` and `alpha: false` in the constructor when not needed to save memory.

6. **Debounce resize handlers** or at minimum avoid expensive operations inside them beyond updating projection and size.

7. **Dispose of the renderer** when removing the canvas from the DOM to free GPU resources: `renderer.dispose()`.

## Common Pitfalls

1. **Forgetting `camera.updateProjectionMatrix()`** after changing aspect ratio, fov, or near/far planes. The camera will continue using the old projection until this is called.

2. **Calling `clock.getDelta()` multiple times per frame**. Each call resets the internal timer. Only call it once at the start of your animation function.

3. **Not handling resize events**. The canvas stretches or squishes when the window size changes without a resize handler.

4. **Using `outputEncoding` instead of `outputColorSpace`**. The encoding property was removed in r152+. Use `renderer.outputColorSpace = THREE.SRGBColorSpace`.

5. **Setting `preserveDrawingBuffer: true` unnecessarily**. This prevents the browser from optimizing buffer swaps and costs performance. Only enable it if you need `canvas.toDataURL()`.

6. **Creating the renderer before the DOM is ready**. If using a canvas selector, ensure the element exists. Use `DOMContentLoaded` or place scripts at the end of the body.

7. **Expecting tone mapping to work with EffectComposer**. When using post-processing, tone mapping only applies to the final output. Use `OutputPass` as the last pass instead.

## Performance Considerations

- **Antialias** uses MSAA and has a significant cost on mobile GPUs. Consider disabling it on low-end devices or using FXAA/SMAA post-processing instead.
- **Pixel ratio** is the single biggest performance lever. A pixel ratio of 3 renders 9x more pixels than 1.
- **Shadow maps** consume GPU memory and render time. Use `THREE.BasicShadowMap` for performance-critical scenes.
- **`logarithmicDepthBuffer`** fixes z-fighting but has a performance cost due to per-fragment depth calculation. Only enable it for scenes with extreme scale differences.
- **`powerPreference: 'high-performance'`** hints the browser to use the discrete GPU on laptops with dual GPUs.
- Consider using `renderer.info` to monitor draw calls, triangles, and texture memory during development.

```js
// Debug render stats
console.log('Draw calls:', renderer.info.render.calls);
console.log('Triangles:', renderer.info.render.triangles);
console.log('Textures:', renderer.info.memory.textures);
console.log('Geometries:', renderer.info.memory.geometries);
```

## References

- [Three.js WebGLRenderer Documentation](https://threejs.org/docs/#api/en/renderers/WebGLRenderer)
- [Three.js Scene Documentation](https://threejs.org/docs/#api/en/scenes/Scene)
- [Three.js Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- [Discover three.js - Animation Loop](https://discoverthreejs.com/book/first-steps/animation-loop/)
- [Three.js Journey - Realistic Render](https://threejs-journey.com/lessons/realistic-render)
- [Three.js Render Loop Tutorial](https://sbcode.net/threejs/render-loop/)

## Related Topics

- [Cameras and Projections](./cameras-and-projections.md)
- [Transforms and Math](./transforms-and-math.md)
- [Coordinate Systems](./coordinate-systems.md)
- [Depth of Field and Motion Blur](../09-camera-systems/depth-of-field-and-motion-blur.md)

# EffectComposer Architecture
> Category: 10 - Post-Processing | Difficulty: Intermediate | Three.js r170+

## Overview

Post-processing in Three.js transforms the rendered image through a pipeline of shader effects before displaying it on screen. The `EffectComposer` class manages this pipeline, orchestrating a sequence of render passes that read from and write to off-screen render targets (frame buffers). Each pass receives the output of the previous pass as input, applies its transformation, and writes to the next buffer.

The standard workflow begins with a `RenderPass` that renders the 3D scene into the first buffer, followed by one or more `ShaderPass` instances that apply effects like bloom, color correction, or FXAA. The final pass writes directly to the screen. This architecture enables complex visual effects that would be impossible or impractical to achieve within the standard rendering pipeline.

Two major implementations exist: the built-in `three/addons/postprocessing/EffectComposer` bundled with Three.js examples, and the `pmndrs/postprocessing` npm library which offers better performance through effect merging. This reference covers both approaches, their architectures, and when to use each.

## Prerequisites

- Solid understanding of the Three.js rendering pipeline (`WebGLRenderer`)
- Familiarity with `WebGLRenderTarget` (off-screen rendering)
- Basic understanding of GLSL shaders (fragment shaders)
- Knowledge of how textures and frame buffers work in WebGL

## Core Concepts

### The Render Pipeline with Post-Processing

Without post-processing:
```
Scene + Camera -> WebGLRenderer -> Screen
```

With post-processing:
```
Scene + Camera -> RenderPass -> ShaderPass A -> ShaderPass B -> Screen
                  (buffer 0)     (buffer 1)     (buffer 0)
```

The EffectComposer uses a **ping-pong buffer** strategy: two render targets are swapped after each pass. Pass A reads from buffer 0 and writes to buffer 1. Pass B reads from buffer 1 and writes to buffer 0. This avoids reading from and writing to the same texture simultaneously, which is undefined behavior in WebGL.

### Basic Setup

```js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Standard renderer setup
const renderer = new THREE.WebGLRenderer({ antialias: false }); // AA handled by post-processing
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);

// Create the composer
const composer = new EffectComposer(renderer);

// First pass: render the 3D scene
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

// Add effect passes (e.g., a built-in shader)
import { GammaCorrectionShader } from 'three/addons/shaders/GammaCorrectionShader.js';
const gammaPass = new ShaderPass(GammaCorrectionShader);
composer.addPass(gammaPass);

// In the render loop, call composer.render() instead of renderer.render()
function animate() {
  requestAnimationFrame(animate);
  composer.render();  // NOT renderer.render(scene, camera)
}
animate();
```

### EffectComposer API

```js
const composer = new EffectComposer(renderer, renderTarget?);

// Core methods
composer.addPass(pass);           // Append a pass to the pipeline
composer.insertPass(pass, index); // Insert at a specific position
composer.removePass(pass);        // Remove a pass
composer.render(deltaTime?);      // Execute all passes
composer.setSize(width, height);  // Resize all render targets
composer.setPixelRatio(ratio);    // Set pixel ratio for render targets

// Properties
composer.passes;                  // Array of passes
composer.readBuffer;              // Current read render target
composer.writeBuffer;             // Current write render target
composer.renderToScreen;          // Whether last pass renders to screen
```

### Pass Types

#### RenderPass

Renders the 3D scene into the composer's buffer. Always the first pass.

```js
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';

const renderPass = new RenderPass(scene, camera);
renderPass.clearColor = new THREE.Color(0x000000);
renderPass.clearAlpha = 0;
renderPass.clear = true;   // Clear buffer before rendering
renderPass.clearDepth = true;
composer.addPass(renderPass);
```

#### ShaderPass

Applies a custom or built-in fragment shader to the full-screen image.

```js
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SepiaShader } from 'three/addons/shaders/SepiaShader.js';

const sepiaPass = new ShaderPass(SepiaShader);
sepiaPass.uniforms['amount'].value = 0.8;
composer.addPass(sepiaPass);
```

The shader must have a `tDiffuse` uniform (the input texture from the previous pass):

```js
const CustomShader = {
  uniforms: {
    tDiffuse: { value: null },  // Required: input from previous pass
    amount: { value: 1.0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float amount;
    varying vec2 vUv;
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      // Apply effect here
      gl_FragColor = color;
    }
  `
};
```

#### OutputPass

Applies tone mapping and color space conversion. Should be the last pass when using physically-based rendering.

```js
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const outputPass = new OutputPass();
composer.addPass(outputPass);
```

#### ClearPass

Clears the buffer with a specified color.

```js
import { ClearPass } from 'three/addons/postprocessing/ClearPass.js';

const clearPass = new ClearPass(0x000000, 1.0); // color, alpha
composer.addPass(clearPass);
```

### Pass Ordering

Pass order matters. The standard pipeline is:

```
1. RenderPass          - Render the 3D scene
2. Effect passes       - Bloom, SSAO, DOF, etc. (operate in linear space)
3. Color grading       - LUT, contrast, saturation (operate in linear space)
4. OutputPass          - Tone mapping + sRGB conversion (MUST be last)
5. AA pass (optional)  - FXAA/SMAA (operates on final output)
```

**Important:** When using the EffectComposer, the renderer's built-in antialiasing (`antialias: true`) is bypassed because rendering goes to a render target, not the screen. Add an antialiasing pass instead:

```js
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

const smaaPass = new SMAAPass(
  window.innerWidth * renderer.getPixelRatio(),
  window.innerHeight * renderer.getPixelRatio()
);
composer.addPass(smaaPass);
```

### Pass Properties

All passes share these common properties:

```js
pass.enabled = true;          // Toggle the pass on/off
pass.needsSwap = true;        // Whether to swap read/write buffers after
pass.clear = false;           // Whether to clear before rendering
pass.renderToScreen = false;  // Force render to screen (auto-set on last pass)
```

### Handling Window Resize

```js
window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
  composer.setSize(width, height);  // Resize all internal render targets
});
```

### pmndrs/postprocessing Library

The `postprocessing` npm package by pmndrs offers significant advantages over the built-in Three.js EffectComposer:

**Key differences:**
- **Effect merging**: Multiple effects are merged into a single shader pass, reducing the number of full-screen draw calls and texture reads
- **Better performance**: Fewer render target switches and less GPU memory
- **More effects**: Larger library of built-in effects
- **Better defaults**: Handles color space and tone mapping more consistently

```js
import { EffectComposer, RenderPass, EffectPass, BloomEffect } from 'postprocessing';

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

// Multiple effects merged into a single EffectPass
const bloomEffect = new BloomEffect({
  intensity: 1.5,
  luminanceThreshold: 0.9,
  luminanceSmoothing: 0.025
});

const effectPass = new EffectPass(camera, bloomEffect);
composer.addPass(effectPass);
```

**When to use which:**
| Feature | Three.js EffectComposer | pmndrs postprocessing |
|---------|------------------------|----------------------|
| Setup complexity | Lower (no npm install) | Requires npm |
| Performance | Lower (separate passes) | Higher (merged effects) |
| Effect library | ~20 built-in shaders | 40+ built-in effects |
| Custom effects | ShaderPass with GLSL | Effect class with GLSL |
| R3F integration | Manual | react-postprocessing |
| CDN usage | Yes (via addons) | Yes (via esm.sh/unpkg) |

## Complete Code Examples

### Example 1: Multi-Pass Pipeline

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Renderer (no built-in AA -- handled by FXAA pass)
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.toneMapping = THREE.NoToneMapping; // OutputPass handles this
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);
const controls = new OrbitControls(camera, renderer.domElement);

// Scene content
const torusKnot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1, 0.3, 128, 32),
  new THREE.MeshStandardMaterial({ color: 0x4488ff, emissive: 0x112244, roughness: 0.3 })
);
torusKnot.position.y = 2;
scene.add(torusKnot);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

scene.add(new THREE.DirectionalLight(0xffffff, 1.5).position.set(5, 10, 5));
scene.add(new THREE.AmbientLight(0x222233, 0.3));

// ---- Post-processing pipeline ----

const composer = new EffectComposer(renderer);

// Pass 1: Render the scene
composer.addPass(new RenderPass(scene, camera));

// Pass 2: Bloom
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.5,   // strength
  0.4,   // radius
  0.85   // threshold
);
composer.addPass(bloomPass);

// Pass 3: Tone mapping + color space
const outputPass = new OutputPass();
composer.addPass(outputPass);

// Pass 4: FXAA (after tone mapping, on the final image)
const fxaaPass = new ShaderPass(FXAAShader);
const pixelRatio = renderer.getPixelRatio();
fxaaPass.uniforms['resolution'].value.set(
  1 / (window.innerWidth * pixelRatio),
  1 / (window.innerHeight * pixelRatio)
);
composer.addPass(fxaaPass);

// Resize handler
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);

  const pr = renderer.getPixelRatio();
  fxaaPass.uniforms['resolution'].value.set(1 / (w * pr), 1 / (h * pr));
});

function animate() {
  requestAnimationFrame(animate);
  torusKnot.rotation.y += 0.005;
  controls.update();
  composer.render();
}
animate();
```

### Example 2: Toggle Passes with GUI

```js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FilmPass } from 'three/addons/postprocessing/FilmPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DotScreenShader } from 'three/addons/shaders/DotScreenShader.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222222);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 5);

// Scene content
const group = new THREE.Group();
for (let i = 0; i < 20; i++) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.5, 0.5),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(Math.random(), 0.8, 0.5),
      roughness: 0.3 + Math.random() * 0.5
    })
  );
  mesh.position.set(
    (Math.random() - 0.5) * 6,
    Math.random() * 3,
    (Math.random() - 0.5) * 6
  );
  mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
  group.add(mesh);
}
scene.add(group);

scene.add(new THREE.DirectionalLight(0xffffff, 1.5).position.set(3, 8, 5));
scene.add(new THREE.AmbientLight(0x333344, 0.4));

// Composer
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight), 0.3, 0.5, 0.9
);
composer.addPass(bloomPass);

const dotScreenPass = new ShaderPass(DotScreenShader);
dotScreenPass.uniforms['scale'].value = 4;
dotScreenPass.enabled = false;
composer.addPass(dotScreenPass);

const filmPass = new FilmPass(0.2);
filmPass.enabled = false;
composer.addPass(filmPass);

composer.addPass(new OutputPass());

// GUI
const gui = new GUI();

const bloomFolder = gui.addFolder('Bloom');
bloomFolder.add(bloomPass, 'enabled');
bloomFolder.add(bloomPass, 'strength', 0, 3, 0.1);
bloomFolder.add(bloomPass, 'radius', 0, 1, 0.05);
bloomFolder.add(bloomPass, 'threshold', 0, 1, 0.05);

const dotFolder = gui.addFolder('Dot Screen');
dotFolder.add(dotScreenPass, 'enabled');
dotFolder.add(dotScreenPass.uniforms['scale'], 'value', 1, 10, 0.5).name('scale');

const filmFolder = gui.addFolder('Film Grain');
filmFolder.add(filmPass, 'enabled');

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  group.rotation.y += 0.003;
  composer.render(clock.getDelta());
}
animate();
```

### Example 3: Multiple Render Passes (Layered Rendering)

```js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ClearPass } from 'three/addons/postprocessing/ClearPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.autoClear = false;
document.body.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);

// Background scene (no bloom)
const bgScene = new THREE.Scene();
bgScene.background = new THREE.Color(0x111122);

const grid = new THREE.GridHelper(20, 20, 0x333333, 0x222222);
bgScene.add(grid);
bgScene.add(new THREE.AmbientLight(0x444466, 0.5));

// Foreground scene (with bloom)
const fgScene = new THREE.Scene();

const emissiveSphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 32, 32),
  new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: 0x4488ff,
    emissiveIntensity: 2.0
  })
);
emissiveSphere.position.y = 2;
fgScene.add(emissiveSphere);

fgScene.add(new THREE.DirectionalLight(0xffffff, 0.5).position.set(3, 5, 3));

// Composer
const composer = new EffectComposer(renderer);

// Render background first
const bgPass = new RenderPass(bgScene, camera);
composer.addPass(bgPass);

// Render foreground on top (no clear, so background shows through)
const fgPass = new RenderPass(fgScene, camera);
fgPass.clear = false;         // Do not clear the buffer
fgPass.clearDepth = true;     // But do clear depth to render on top
composer.addPass(fgPass);

// Bloom only affects what was rendered
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  1.0, 0.5, 0.1
);
composer.addPass(bloom);

composer.addPass(new OutputPass());

function animate() {
  requestAnimationFrame(animate);
  emissiveSphere.rotation.y += 0.01;
  composer.render();
}
animate();
```

## Best Practices

1. **Always use `OutputPass` as the last effect pass** (before AA). It handles tone mapping and sRGB conversion, which are essential for correct color output with PBR materials.

2. **Set `renderer.toneMapping = THREE.NoToneMapping`** when using `OutputPass` to avoid double tone mapping.

3. **Add FXAA or SMAA as the final pass.** Built-in `antialias: true` does not work with EffectComposer since rendering goes to a render target. SMAA generally produces better results than FXAA.

4. **Disable passes with `pass.enabled = false`** instead of removing them. This preserves the pipeline structure and makes toggling effects trivial.

5. **Match render target size to display size.** Always call `composer.setSize()` in the resize handler alongside `renderer.setSize()`.

6. **Prefer the pmndrs `postprocessing` library** for production applications with multiple effects. Effect merging significantly reduces draw calls.

7. **Order effects correctly:** Scene render -> spatial effects (SSAO, bloom) -> color effects (LUT, contrast) -> output (tone mapping) -> AA.

## Common Pitfalls

1. **Calling `renderer.render()` instead of `composer.render()`.** When using post-processing, all rendering must go through the composer. The renderer should never render directly to the screen.

2. **Double tone mapping.** If the renderer has tone mapping enabled AND an OutputPass or tone mapping ShaderPass is in the pipeline, colors will be processed twice, producing washed-out or overly dark images.

3. **Forgetting `composer.setSize()` on resize.** The internal render targets will remain at the original size, causing blurry or misaligned post-processing effects.

4. **Using `antialias: true` with EffectComposer.** MSAA antialiasing only applies when rendering directly to the default framebuffer (the screen). When rendering to a render target, MSAA is not applied. Use FXAA or SMAA passes instead.

5. **Incorrect `needsSwap` on custom passes.** If a custom pass renders to `this.renderToScreen` or modifies the buffer, `needsSwap` must be set correctly to avoid corrupting the ping-pong buffer chain.

6. **Not handling pixel ratio.** Render targets should account for `devicePixelRatio`. The EffectComposer constructor handles this, but custom render targets may not.

## Performance Considerations

- **Each pass is a full-screen draw call.** Minimize the number of passes. The pmndrs `postprocessing` library merges multiple effects into single passes, reducing overhead.

- **Render target memory**: Each render target in the ping-pong chain uses `width * height * 4 bytes` (RGBA8) or `* 8 bytes` (HalfFloat). At 1920x1080, each buffer is ~8MB (RGBA8) or ~16MB (HalfFloat).

- **Half-float precision** (`THREE.HalfFloatType`) is recommended for render targets when effects operate in linear/HDR space. The default Uint8 (RGBA8) clips values above 1.0 and introduces banding.

- **Pixel ratio matters.** At 2x pixel ratio, render targets are 4x the pixel count. Consider using a lower pixel ratio for post-processing-heavy scenes.

- **Disable unused passes** rather than removing them. Setting `pass.enabled = false` skips the pass entirely with no performance cost.

- **Effect-specific costs:** Bloom requires multiple downscale/upscale passes internally. SSAO samples the depth buffer many times per pixel. FXAA is relatively cheap. Profile your specific combination.

## References

- [Three.js Docs - EffectComposer](https://threejs.org/docs/#examples/en/postprocessing/EffectComposer)
- [Three.js Docs - RenderPass](https://threejs.org/docs/#examples/en/postprocessing/RenderPass)
- [Three.js Docs - ShaderPass](https://threejs.org/docs/#examples/en/postprocessing/ShaderPass)
- [Three.js Examples - Postprocessing](https://threejs.org/examples/?q=postprocessing)
- [pmndrs postprocessing GitHub](https://github.com/pmndrs/postprocessing)
- [pmndrs postprocessing docs](https://pmndrs.github.io/postprocessing/public/docs/)
- [Post-Processing with Three.js - Wael Yasmina](https://waelyasmina.net/articles/post-processing-with-three-js-the-what-and-how/)
- [Post-Processing - sangillee.com](https://sangillee.com/2025-01-15-post-processing/)

## Related Topics

- [Bloom, SSAO, and DOF](./bloom-ssao-dof.md)
- [Color Grading and LUTs](./color-grading-and-luts.md)
- [Custom Render Passes](./custom-render-passes.md)
- [Custom Shaders and GLSL](../06-custom-shaders-and-glsl/)
- [Performance Optimization](../14-performance-optimization/)

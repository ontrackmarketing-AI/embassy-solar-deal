# Depth of Field and Motion Blur
> Category: 09 - Camera Systems | Difficulty: Advanced | Three.js r170+

## Overview

Depth of field (DOF) and motion blur are post-processing effects that simulate the physical behavior of camera lenses. DOF blurs objects that are outside the focal plane, drawing attention to in-focus subjects and creating a photographic feel. Motion blur smears fast-moving objects across the frame, conveying speed and reducing temporal aliasing.

In Three.js, these effects are implemented as post-processing passes using the `EffectComposer` pipeline. The built-in `BokehPass` provides a depth-of-field effect, while motion blur can be achieved through accumulation buffers or velocity-based approaches. Third-party libraries like `postprocessing` (by vanruesc/pmndrs) offer higher-quality alternatives with better performance characteristics.

These effects transform a clinical CG render into something that feels cinematic and physical. They are particularly effective in product visualization, architectural walkthroughs, and artistic 3D experiences.

## Prerequisites

- Post-processing pipeline basics (EffectComposer, RenderPass, ShaderPass)
- Scene and renderer setup (see [Scene & Renderer Setup](../01-core-foundations/scene-renderer-setup.md))
- Understanding of near/far planes and depth buffers
- Familiarity with shader concepts (helpful but not required)

## Core Concepts

### Post-Processing Pipeline

All camera effects in Three.js use the `EffectComposer`, which renders the scene to an offscreen buffer and applies shader passes sequentially:

```js
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const composer = new EffectComposer(renderer);

// First pass: render the scene
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

// ... add effect passes here ...

// Last pass: apply tone mapping and color space conversion
const outputPass = new OutputPass();
composer.addPass(outputPass);

// In animation loop, use composer instead of renderer
function animate() {
  composer.render();
}
```

### BokehPass (Built-in DOF)

`BokehPass` simulates depth-of-field using a bokeh shader that reads from the depth buffer:

```js
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';

const bokehPass = new BokehPass(scene, camera, {
  focus: 10.0,       // Focus distance (world units from camera)
  aperture: 0.005,   // Aperture size (smaller = more DOF effect)
  maxblur: 0.01,     // Maximum blur intensity (0 to 1)
});

composer.addPass(bokehPass);
```

**Parameters explained**:
- `focus`: The distance from the camera where objects are perfectly sharp. Objects closer or farther than this distance become blurry.
- `aperture`: Controls the size of the blur. Smaller values create a wider depth of field (more in focus); larger values create shallow DOF (more blur).
- `maxblur`: Caps the maximum blur to prevent artifacts. Values above 0.02 can look noisy.

### Dynamic Focus

Adjust focus in real-time to follow a subject:

```js
const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0); // Screen center

function updateFocus() {
  raycaster.setFromCamera(center, camera);
  const intersects = raycaster.intersectObjects(scene.children, true);

  if (intersects.length > 0) {
    // Set focus to the distance of the center object
    bokehPass.uniforms['focus'].value = intersects[0].distance;
  }
}
```

### Click-to-Focus

```js
const mouse = new THREE.Vector2();

renderer.domElement.addEventListener('click', (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObjects(scene.children, true);

  if (intersects.length > 0) {
    // Animate focus transition
    const targetFocus = intersects[0].distance;
    gsap.to(bokehPass.uniforms['focus'], {
      value: targetFocus,
      duration: 0.5,
      ease: 'power2.out',
    });
  }
});
```

### pmndrs/postprocessing Library (Recommended)

The `postprocessing` library provides higher quality effects with better performance through effect merging (multiple effects in a single shader pass):

```js
import {
  EffectComposer,
  EffectPass,
  RenderPass,
  DepthOfFieldEffect,
  ToneMappingEffect,
  BloomEffect,
} from 'postprocessing';

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const dofEffect = new DepthOfFieldEffect(camera, {
  focusDistance: 0.0,    // 0 to 1 (normalized)
  focalLength: 0.05,     // Lens focal length
  bokehScale: 3.0,       // Bokeh disk size
  resolutionScale: 0.5,  // Half-res for performance
});

// Set focus distance in world units
dofEffect.target = new THREE.Vector3(0, 1, 0); // Auto-focus on this point

const effectPass = new EffectPass(camera, dofEffect, new ToneMappingEffect());
composer.addPass(effectPass);
```

### Motion Blur: Accumulation Method

The simplest motion blur approach accumulates multiple frames:

```js
// Accumulation buffer motion blur
// Renders the scene to a texture and blends with previous frames

import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const accumulationShader = {
  uniforms: {
    tDiffuse: { value: null },
    tOld: { value: null },
    blendFactor: { value: 0.85 }, // Higher = more blur (0-1)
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
    uniform sampler2D tOld;
    uniform float blendFactor;
    varying vec2 vUv;

    void main() {
      vec4 current = texture2D(tDiffuse, vUv);
      vec4 old = texture2D(tOld, vUv);
      gl_FragColor = mix(current, old, blendFactor);
    }
  `,
};

const accPass = new ShaderPass(accumulationShader);
composer.addPass(accPass);

// Store previous frame
const savePass = new SavePass(); // Custom pass that copies to tOld
```

### Motion Blur: Velocity Buffer Method

A more physically accurate approach uses per-pixel velocity vectors derived from the difference between current and previous frame transforms:

```js
// Concept: Velocity-based motion blur
// 1. Render velocity buffer (per-pixel screen-space velocity)
// 2. Blur along velocity direction

// This requires storing previous frame's MVP matrix for each object
// and computing the screen-space displacement in a shader:

/*
Fragment shader pseudocode:
  vec4 currentClip = projectionMatrix * viewMatrix * worldMatrix * position;
  vec4 previousClip = prevProjection * prevView * prevWorld * position;

  vec2 currentScreen = currentClip.xy / currentClip.w;
  vec2 previousScreen = previousClip.xy / previousClip.w;

  vec2 velocity = (currentScreen - previousScreen) * 0.5;

  // Sample along velocity direction
  vec4 color = vec4(0.0);
  int samples = 16;
  for (int i = 0; i < samples; i++) {
    float t = float(i) / float(samples - 1) - 0.5;
    vec2 offset = velocity * t;
    color += texture2D(tDiffuse, vUv + offset);
  }
  color /= float(samples);
*/
```

In practice, use the `postprocessing` library's `MotionBlurEffect` or gkjohnson's `threejs-sandbox` motion blur pass for production-ready implementations.

## Complete Code Examples

### Example 1: BokehPass Depth of Field Scene

```js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.5, 6);

const renderer = new THREE.WebGLRenderer({ antialias: false }); // Disable AA when using post-processing
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// Create objects at varying distances to showcase DOF
const objects = [];
for (let i = 0; i < 30; i++) {
  const z = -i * 2 + 5;
  const x = Math.sin(i * 0.7) * 3;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 24, 24),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(i / 30, 0.8, 0.5),
      metalness: 0.5,
      roughness: 0.3,
    })
  );
  mesh.position.set(x, 0.5 + Math.sin(i) * 0.3, z);
  scene.add(mesh);
  objects.push(mesh);
}

// Ground plane
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 100),
  new THREE.MeshStandardMaterial({ color: 0x333344 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Lighting
scene.add(new THREE.AmbientLight(0xffffff, 0.4));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(5, 10, 5);
scene.add(dirLight);

// Post-processing setup
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bokehPass = new BokehPass(scene, camera, {
  focus: 5.0,
  aperture: 0.003,
  maxblur: 0.01,
});
composer.addPass(bokehPass);
composer.addPass(new OutputPass());

// GUI controls (using dat.gui or lil-gui)
const params = { focus: 5.0, aperture: 0.003, maxblur: 0.01 };

// Optional: add GUI
// const gui = new GUI();
// gui.add(params, 'focus', 0.1, 30).onChange(v => bokehPass.uniforms['focus'].value = v);
// gui.add(params, 'aperture', 0.0001, 0.01).onChange(v => bokehPass.uniforms['aperture'].value = v);
// gui.add(params, 'maxblur', 0, 0.05).onChange(v => bokehPass.uniforms['maxblur'].value = v);

const clock = new THREE.Clock();

function animate() {
  const elapsed = clock.getElapsedTime();

  // Animate focus distance (rack focus effect)
  bokehPass.uniforms['focus'].value = 5 + Math.sin(elapsed * 0.3) * 8;

  // Gentle object animation
  objects.forEach((obj, i) => {
    obj.position.y = 0.5 + Math.sin(elapsed + i * 0.3) * 0.2;
  });

  composer.render();
}

renderer.setAnimationLoop(animate);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
```

### Example 2: Custom DOF with Controllable Focal Region

```js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Custom DOF shader with near/far blur range control
const CustomDOFShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    cameraNear: { value: 0.1 },
    cameraFar: { value: 100.0 },
    focusNear: { value: 3.0 },   // Start of in-focus region
    focusFar: { value: 8.0 },    // End of in-focus region
    blurAmount: { value: 3.0 },   // Blur kernel size
    resolution: { value: new THREE.Vector2() },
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
    uniform sampler2D tDepth;
    uniform float cameraNear;
    uniform float cameraFar;
    uniform float focusNear;
    uniform float focusFar;
    uniform float blurAmount;
    uniform vec2 resolution;
    varying vec2 vUv;

    float readDepth(sampler2D depthSampler, vec2 coord) {
      float fragCoordZ = texture2D(depthSampler, coord).x;
      float viewZ = perspectiveDepthToViewZ(fragCoordZ, cameraNear, cameraFar);
      return viewZToOrthographicDepth(viewZ, cameraNear, cameraFar);
    }

    void main() {
      float depth = readDepth(tDepth, vUv);
      float linearDepth = cameraNear + depth * (cameraFar - cameraNear);

      // Calculate blur factor based on distance from focal region
      float blur = 0.0;
      if (linearDepth < focusNear) {
        blur = smoothstep(focusNear, focusNear - 3.0, linearDepth);
      } else if (linearDepth > focusFar) {
        blur = smoothstep(focusFar, focusFar + 5.0, linearDepth);
      }

      blur *= blurAmount;

      // Simple box blur with varying kernel
      vec2 texelSize = 1.0 / resolution;
      vec4 color = vec4(0.0);
      float total = 0.0;
      int samples = 8;

      for (int x = -4; x <= 4; x++) {
        for (int y = -4; y <= 4; y++) {
          float weight = 1.0 - length(vec2(x, y)) / 6.0;
          if (weight > 0.0) {
            vec2 offset = vec2(float(x), float(y)) * texelSize * blur;
            color += texture2D(tDiffuse, vUv + offset) * weight;
            total += weight;
          }
        }
      }

      gl_FragColor = color / total;
    }
  `,
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111122);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 10);

const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Create depth render target
const depthTarget = new THREE.WebGLRenderTarget(
  window.innerWidth, window.innerHeight,
  { depthTexture: new THREE.DepthTexture() }
);

// Objects at different distances
for (let z = -20; z <= 5; z += 2) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL((z + 20) / 25, 0.7, 0.5),
    })
  );
  mesh.position.set(Math.sin(z) * 2, 0.5, z);
  scene.add(mesh);
}

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));
scene.add(new THREE.GridHelper(30, 30));

// Post-processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const dofPass = new ShaderPass(CustomDOFShader);
dofPass.uniforms.cameraNear.value = camera.near;
dofPass.uniforms.cameraFar.value = camera.far;
dofPass.uniforms.focusNear.value = 4.0;
dofPass.uniforms.focusFar.value = 8.0;
dofPass.uniforms.resolution.value.set(window.innerWidth, window.innerHeight);
composer.addPass(dofPass);

composer.addPass(new OutputPass());

function animate() {
  // Render depth to a separate target
  renderer.setRenderTarget(depthTarget);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);

  dofPass.uniforms.tDepth.value = depthTarget.depthTexture;

  composer.render();
}

renderer.setAnimationLoop(animate);
```

### Example 3: Frame Accumulation Motion Blur

```js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a1a);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Spinning objects
const group = new THREE.Group();
for (let i = 0; i < 8; i++) {
  const angle = (i / 8) * Math.PI * 2;
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.5, 0.5),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(i / 8, 0.8, 0.5),
    })
  );
  box.position.set(Math.cos(angle) * 3, 0, Math.sin(angle) * 3);
  group.add(box);
}
scene.add(group);

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

// Motion blur via frame blending
const blendShader = {
  uniforms: {
    tDiffuse: { value: null },
    tAccum: { value: null },
    decay: { value: 0.8 }, // 0 = no blur, 0.95 = heavy blur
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
    uniform sampler2D tAccum;
    uniform float decay;
    varying vec2 vUv;

    void main() {
      vec4 current = texture2D(tDiffuse, vUv);
      vec4 accumulated = texture2D(tAccum, vUv);
      gl_FragColor = mix(current, accumulated, decay);
    }
  `,
};

// Two render targets for ping-pong accumulation
const rtA = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight);
const rtB = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight);
let currentRT = rtA;
let previousRT = rtB;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const blendPass = new ShaderPass(blendShader);
composer.addPass(blendPass);
composer.addPass(new OutputPass());

const clock = new THREE.Clock();

function animate() {
  const elapsed = clock.getElapsedTime();

  // Spin the group
  group.rotation.y = elapsed * 2;

  // Also make individual boxes spin
  group.children.forEach((child, i) => {
    child.rotation.x = elapsed * (1 + i * 0.5);
    child.rotation.z = elapsed * 0.3;
  });

  // Set the previous frame texture
  blendPass.uniforms.tAccum.value = previousRT.texture;

  // Render to current target through composer
  composer.renderToScreen = false;
  composer.render();

  // Copy result to current render target
  renderer.setRenderTarget(currentRT);
  const copyPass = new ShaderPass(CopyShader);
  // (In practice, use a simpler copy mechanism or full-screen quad)
  renderer.setRenderTarget(null);

  // Swap targets
  [currentRT, previousRT] = [previousRT, currentRT];

  // Final render to screen
  composer.renderToScreen = true;
  composer.render();
}

renderer.setAnimationLoop(animate);
```

## Best Practices

1. **Disable renderer antialiasing** when using post-processing. MSAA conflicts with render targets. Use FXAA or SMAA as a post-processing pass instead.

2. **Place `OutputPass` last** in the composer chain. It handles tone mapping and color space conversion that the renderer normally does.

3. **Use the `postprocessing` library** (pmndrs) for production. It merges compatible effects into single passes, dramatically reducing draw calls and bandwidth.

4. **Animate focus transitions smoothly** using GSAP or lerp. Instant focus changes feel unnatural.

5. **Start with subtle values** for DOF aperture (0.001-0.005). Heavy blur is distracting and can obscure important scene elements.

6. **Resize the composer** when the window resizes: `composer.setSize(width, height)`.

7. **Test on mobile devices** early. Post-processing is expensive on mobile GPUs. Provide fallbacks or reduced quality settings.

## Common Pitfalls

1. **Missing `OutputPass`**: Without it, tone mapping and sRGB conversion do not apply, resulting in washed-out or overly dark renders.

2. **Depth buffer precision**: BokehPass reads the depth buffer, which has limited precision. Very large `far/near` ratios cause banding in the DOF effect.

3. **Render target size mismatch**: If you resize the renderer but not the composer, effects render at the wrong resolution. Always call `composer.setSize()`.

4. **Accumulation blur persistence**: Frame accumulation creates ghosting that persists when motion stops. Reset the accumulation buffer when the scene is static.

5. **Post-processing with transparency**: EffectComposer does not support transparent backgrounds by default. Use `alpha: true` in the render target configuration.

6. **Performance cliff on mobile**: A single full-screen DOF pass can halve the frame rate on mobile. Use half-resolution render targets (`resolutionScale: 0.5`) for DOF computation.

## Performance Considerations

- **BokehPass** runs a full-screen shader every frame. On 4K displays, this means processing 8+ million fragments per pass.
- **Half-resolution DOF** looks nearly identical to full resolution when combined with upscaling. Use `new THREE.WebGLRenderTarget(width/2, height/2)` for the DOF pass.
- **Accumulation motion blur** is cheap (one blend per frame) but produces artifacts with camera rotation and does not properly handle per-object velocity.
- **Velocity-based motion blur** is physically accurate but requires rendering an additional velocity buffer, nearly doubling the geometry processing cost.
- **Effect merging** (pmndrs/postprocessing) can combine DOF, bloom, and tone mapping into 1-2 passes instead of 3-4 separate passes.
- **On mobile**, consider disabling DOF entirely or using a simple distance fog as an alternative depth cue.

## References

- [Three.js BokehPass Source](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/postprocessing/BokehPass.js)
- [Three.js Post-Processing Examples](https://threejs.org/examples/?q=postprocessing)
- [pmndrs/postprocessing Library](https://github.com/pmndrs/postprocessing)
- [Three.js Journey - Post-Processing Lesson](https://threejs-journey.com/lessons/post-processing)
- [Motion Blur Pass - gkjohnson/threejs-sandbox](https://github.com/gkjohnson/threejs-sandbox)
- [Depth of Field Focus Demo](https://threejsdemos.com/demos/postfx/dof)
- [Post-Processing Tutorial - sangillee.com](https://sangillee.com/2025-01-15-post-processing/)

## Related Topics

- [Camera Types and Controls](./camera-types-and-controls.md)
- [Cinematic Camera Paths](./cinematic-camera-paths.md)
- [Scene & Renderer Setup](../01-core-foundations/scene-renderer-setup.md)

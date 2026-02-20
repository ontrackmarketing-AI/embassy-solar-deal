# Bloom, SSAO, and Depth of Field
> Category: 10 - Post-Processing | Difficulty: Intermediate | Three.js r170+

## Overview

Bloom, Screen-Space Ambient Occlusion (SSAO), and Depth of Field (DOF) are three of the most widely used post-processing effects in Three.js. Each simulates a physical phenomenon: bloom mimics the light bleed seen in cameras and the human eye when viewing bright light sources; SSAO approximates the soft shadows that form in creases, corners, and areas where geometry occludes ambient light; DOF simulates the focal blur of a camera lens, keeping a target distance in focus while blurring foreground and background objects.

These effects can be combined in a single post-processing pipeline using the `EffectComposer`. However, they must be ordered carefully and configured with an understanding of their computational costs. Bloom in particular has a well-known selective bloom technique that allows only certain objects to glow, avoiding the common problem of everything in the scene blooming.

This reference provides complete configuration guides, parameter explanations, and production-ready code for all three effects.

## Prerequisites

- Understanding of [EffectComposer Architecture](./effect-composer-architecture.md)
- Basic familiarity with `RenderPass` and `ShaderPass`
- Knowledge of depth buffers and normal buffers
- Understanding of camera near/far planes

## Core Concepts

### UnrealBloomPass

`UnrealBloomPass` implements a physically-inspired bloom effect derived from Unreal Engine's approach. It extracts bright pixels above a luminance threshold, progressively downscales and blurs them, then composites the result back onto the original image.

```js
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight), // resolution
  1.5,   // strength - intensity of the bloom glow
  0.4,   // radius - how far the bloom spreads
  0.85   // threshold - minimum brightness to bloom (0 = everything blooms)
);
composer.addPass(bloomPass);
```

**Parameters:**

| Parameter | Range | Default | Description |
|-----------|-------|---------|-------------|
| `resolution` | Vector2 | window size | Internal resolution for bloom buffers |
| `strength` | 0-3+ | 1 | Overall bloom intensity |
| `radius` | 0-1 | 0 | Spread/blur radius of the bloom |
| `threshold` | 0-1 | 0 | Minimum luminance to trigger bloom |

**How it works internally:**
1. Extract pixels brighter than `threshold`
2. Progressively downscale the bright image (5 levels)
3. Apply Gaussian blur at each level
4. Upscale and composite all levels back
5. Blend result with original image using `strength`

### Selective Bloom

The default `UnrealBloomPass` applies bloom to all bright pixels globally. To make only specific objects glow (e.g., neon lights, emissive materials), use the **layer-based selective bloom** technique:

```js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Define a bloom layer
const BLOOM_LAYER = 1;
const bloomLayer = new THREE.Layers();
bloomLayer.set(BLOOM_LAYER);

// Mark objects that should bloom
const glowingSphere = new THREE.Mesh(
  new THREE.SphereGeometry(0.5),
  new THREE.MeshStandardMaterial({ emissive: 0xff4400, emissiveIntensity: 2 })
);
glowingSphere.layers.enable(BLOOM_LAYER);  // This object will bloom
scene.add(glowingSphere);

// Non-blooming objects stay on the default layer only
const normalCube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0xffffff })
);
scene.add(normalCube);  // Default layer only - will not bloom

// Materials cache for toggling
const darkMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
const materialCache = new Map();

function darkenNonBloomed(obj) {
  if (obj.isMesh && !bloomLayer.test(obj.layers)) {
    materialCache.set(obj.uuid, obj.material);
    obj.material = darkMaterial;
  }
}

function restoreMaterial(obj) {
  if (materialCache.has(obj.uuid)) {
    obj.material = materialCache.get(obj.uuid);
    materialCache.delete(obj.uuid);
  }
}

// Bloom composer (renders only blooming objects)
const bloomComposer = new EffectComposer(renderer);
bloomComposer.renderToScreen = false;
bloomComposer.addPass(new RenderPass(scene, camera));
bloomComposer.addPass(new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  1.5, 0.4, 0.0
));

// Final composite shader
const compositeShader = {
  uniforms: {
    tDiffuse: { value: null },
    bloomTexture: { value: bloomComposer.renderTarget2.texture }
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
    uniform sampler2D bloomTexture;
    varying vec2 vUv;
    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec4 bloom = texture2D(bloomTexture, vUv);
      gl_FragColor = base + bloom;
    }
  `
};

// Final composer
const finalComposer = new EffectComposer(renderer);
finalComposer.addPass(new RenderPass(scene, camera));
finalComposer.addPass(new ShaderPass(compositeShader));
finalComposer.addPass(new OutputPass());

// Render loop
function animate() {
  requestAnimationFrame(animate);

  // Render bloom pass: darken non-blooming objects
  scene.traverse(darkenNonBloomed);
  bloomComposer.render();
  scene.traverse(restoreMaterial);

  // Render final composite
  finalComposer.render();
}
animate();
```

### SSAOPass

`SSAOPass` computes ambient occlusion in screen space by sampling the depth buffer around each pixel. Areas where surrounding geometry is close (corners, crevices) appear darker.

```js
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';

const ssaoPass = new SSAOPass(scene, camera, window.innerWidth, window.innerHeight);

// Configuration
ssaoPass.kernelRadius = 8;        // Sampling radius in pixels
ssaoPass.minDistance = 0.005;     // Min depth distance to count as occlusion
ssaoPass.maxDistance = 0.1;       // Max depth distance to count as occlusion
ssaoPass.intensity = 1.0;        // AO darkness intensity

// Output mode for debugging
ssaoPass.output = SSAOPass.OUTPUT.Default;  // Combined result
// SSAOPass.OUTPUT.SSAO          - AO only (white = lit, black = occluded)
// SSAOPass.OUTPUT.Blur          - Blurred AO
// SSAOPass.OUTPUT.Depth         - Depth buffer visualization
// SSAOPass.OUTPUT.Normal        - Normal buffer visualization

composer.addPass(ssaoPass);
```

**Parameters:**

| Parameter | Range | Description |
|-----------|-------|-------------|
| `kernelRadius` | 1-64 | Sampling radius -- larger = wider AO but noisier |
| `minDistance` | 0.001-0.01 | Minimum depth diff to trigger occlusion |
| `maxDistance` | 0.01-1.0 | Maximum depth diff to count (prevents halos) |
| `intensity` | 0-3 | Darkening strength of the occlusion |
| `kernelSize` | 8-64 | Number of depth samples per pixel |

**Tuning strategy:**
1. Start with `output = SSAOPass.OUTPUT.SSAO` to see the raw AO
2. Adjust `kernelRadius` until occlusion covers the right area
3. Tune `minDistance` and `maxDistance` to remove artifacts
4. Switch back to `Default` and adjust `intensity`

### BokehPass (Depth of Field)

`BokehPass` simulates the focal blur of a physical camera lens, based on the depth buffer.

```js
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';

const bokehPass = new BokehPass(scene, camera, {
  focus: 5.0,       // Focus distance from camera (world units)
  aperture: 0.025,  // Aperture size (smaller = more DOF blur)
  maxblur: 0.01     // Maximum blur amount (0-1, clamped)
});
composer.addPass(bokehPass);

// Update focus dynamically (e.g., based on raycasted distance)
bokehPass.uniforms['focus'].value = 3.0;
bokehPass.uniforms['aperture'].value = 0.01;
bokehPass.uniforms['maxblur'].value = 0.005;
```

**Parameters:**

| Parameter | Range | Description |
|-----------|-------|-------------|
| `focus` | 0.1-far | Distance from camera that is in sharp focus |
| `aperture` | 0.0001-0.1 | Lens aperture -- larger = more blur |
| `maxblur` | 0.0-1.0 | Maximum allowed blur radius |

**Auto-focus based on raycasting:**

```js
const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0); // Screen center

function updateAutoFocus() {
  raycaster.setFromCamera(center, camera);
  const intersects = raycaster.intersectObjects(scene.children, true);
  if (intersects.length > 0) {
    bokehPass.uniforms['focus'].value = intersects[0].distance;
  }
}
```

## Complete Code Examples

### Example 1: Combined Bloom + SSAO Pipeline

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222222);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(4, 4, 8);
const controls = new OrbitControls(camera, renderer.domElement);

// Complex geometry that benefits from SSAO
const group = new THREE.Group();

// Interlocking boxes
for (let x = -3; x <= 3; x += 1.5) {
  for (let z = -3; z <= 3; z += 1.5) {
    const height = 0.5 + Math.random() * 3;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1, height, 1),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(Math.random() * 0.1 + 0.55, 0.5, 0.5),
        roughness: 0.7,
        metalness: 0.1
      })
    );
    box.position.set(x, height / 2, z);
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
  }
}
scene.add(group);

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Emissive light source (will bloom)
const lightSphere = new THREE.Mesh(
  new THREE.SphereGeometry(0.3, 32, 32),
  new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: 0xffaa44,
    emissiveIntensity: 3
  })
);
lightSphere.position.set(0, 5, 0);
scene.add(lightSphere);

scene.add(new THREE.DirectionalLight(0xffffff, 1.5).position.set(5, 10, 5));
scene.add(new THREE.AmbientLight(0x333344, 0.3));

// Post-processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

// SSAO - adds contact shadows
const ssao = new SSAOPass(scene, camera, window.innerWidth, window.innerHeight);
ssao.kernelRadius = 8;
ssao.minDistance = 0.005;
ssao.maxDistance = 0.1;
ssao.intensity = 1.0;
composer.addPass(ssao);

// Bloom - adds glow to emissive objects
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.8, 0.3, 0.9
);
composer.addPass(bloom);

composer.addPass(new OutputPass());

// GUI
const gui = new GUI();

const ssaoFolder = gui.addFolder('SSAO');
ssaoFolder.add(ssao, 'intensity', 0, 3, 0.1);
ssaoFolder.add(ssao, 'kernelRadius', 1, 32, 1);
ssaoFolder.add(ssao, 'minDistance', 0.001, 0.02, 0.001);
ssaoFolder.add(ssao, 'maxDistance', 0.01, 0.5, 0.01);
ssaoFolder.add(ssao, 'output', {
  Default: SSAOPass.OUTPUT.Default,
  SSAO: SSAOPass.OUTPUT.SSAO,
  Blur: SSAOPass.OUTPUT.Blur,
  Depth: SSAOPass.OUTPUT.Depth,
  Normal: SSAOPass.OUTPUT.Normal
}).onChange((v) => { ssao.output = parseInt(v); });

const bloomFolder = gui.addFolder('Bloom');
bloomFolder.add(bloom, 'strength', 0, 3, 0.1);
bloomFolder.add(bloom, 'radius', 0, 1, 0.05);
bloomFolder.add(bloom, 'threshold', 0, 1, 0.05);

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  composer.render();
}
animate();
```

### Example 2: Depth of Field with Auto-Focus

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x181818);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 8);
const controls = new OrbitControls(camera, renderer.domElement);

// Create objects at various depths to demonstrate DOF
const materials = [
  new THREE.MeshStandardMaterial({ color: 0xff4444, roughness: 0.4 }),
  new THREE.MeshStandardMaterial({ color: 0x44ff44, roughness: 0.4 }),
  new THREE.MeshStandardMaterial({ color: 0x4444ff, roughness: 0.4 }),
  new THREE.MeshStandardMaterial({ color: 0xffff44, roughness: 0.4 }),
  new THREE.MeshStandardMaterial({ color: 0xff44ff, roughness: 0.4 }),
];

for (let i = 0; i < 30; i++) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.3 + Math.random() * 0.3, 32, 32),
    materials[i % materials.length]
  );
  mesh.position.set(
    (Math.random() - 0.5) * 10,
    0.5 + Math.random() * 2,
    (Math.random() - 0.5) * 20
  );
  scene.add(mesh);
}

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

scene.add(new THREE.DirectionalLight(0xffffff, 1.5).position.set(5, 10, 5));
scene.add(new THREE.AmbientLight(0x333344, 0.4));

// Post-processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bokehPass = new BokehPass(scene, camera, {
  focus: 5.0,
  aperture: 0.02,
  maxblur: 0.01
});
composer.addPass(bokehPass);

composer.addPass(new OutputPass());

// Auto-focus via raycasting
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2(0, 0);

window.addEventListener('mousemove', (e) => {
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

// GUI
const gui = new GUI();
const params = {
  focus: 5.0,
  aperture: 0.02,
  maxblur: 0.01,
  autoFocus: true
};

gui.add(params, 'autoFocus');
gui.add(params, 'focus', 0.1, 30, 0.1).listen().onChange((v) => {
  bokehPass.uniforms['focus'].value = v;
});
gui.add(params, 'aperture', 0.0001, 0.1, 0.001).onChange((v) => {
  bokehPass.uniforms['aperture'].value = v;
});
gui.add(params, 'maxblur', 0, 0.05, 0.001).onChange((v) => {
  bokehPass.uniforms['maxblur'].value = v;
});

function animate() {
  requestAnimationFrame(animate);

  if (params.autoFocus) {
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(scene.children, true);
    if (intersects.length > 0) {
      const targetFocus = intersects[0].distance;
      // Smooth interpolation toward the target focus distance
      params.focus += (targetFocus - params.focus) * 0.1;
      bokehPass.uniforms['focus'].value = params.focus;
    }
  }

  controls.update();
  composer.render();
}
animate();
```

### Example 3: All Three Effects Combined

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Limit for performance
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(5, 5, 10);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0);
controls.update();

// Architecture scene
const pillarGeo = new THREE.CylinderGeometry(0.3, 0.3, 4, 16);
const pillarMat = new THREE.MeshStandardMaterial({ color: 0x997755, roughness: 0.8 });
for (let i = 0; i < 8; i++) {
  const angle = (i / 8) * Math.PI * 2;
  const pillar = new THREE.Mesh(pillarGeo, pillarMat);
  pillar.position.set(Math.cos(angle) * 4, 2, Math.sin(angle) * 4);
  scene.add(pillar);
}

// Emissive center piece
const crystal = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.8, 2),
  new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: 0x4488ff,
    emissiveIntensity: 3,
    roughness: 0.1,
    metalness: 0.8
  })
);
crystal.position.y = 2;
scene.add(crystal);

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Lighting
const dirLight = new THREE.DirectionalLight(0xffeedd, 1.5);
dirLight.position.set(5, 10, 5);
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0x222233, 0.3));

// Post-processing pipeline (order matters!)
const composer = new EffectComposer(renderer);

// 1. Render the scene
composer.addPass(new RenderPass(scene, camera));

// 2. SSAO - contact shadows (operates on depth/normals)
const ssao = new SSAOPass(scene, camera, window.innerWidth, window.innerHeight);
ssao.kernelRadius = 8;
ssao.minDistance = 0.005;
ssao.maxDistance = 0.1;
ssao.intensity = 1.0;
composer.addPass(ssao);

// 3. Bloom - glow on emissive objects
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.6, 0.4, 0.9
);
composer.addPass(bloom);

// 4. DOF - focal blur
const bokeh = new BokehPass(scene, camera, {
  focus: 10.0,
  aperture: 0.005,
  maxblur: 0.005
});
composer.addPass(bokeh);

// 5. Output - tone mapping and color space
composer.addPass(new OutputPass());

// Resize
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  crystal.rotation.y = t * 0.5;
  crystal.position.y = 2 + Math.sin(t) * 0.3;
  controls.update();
  composer.render();
}
animate();
```

## Best Practices

1. **Order effects correctly.** SSAO should come before bloom (so AO does not darken the bloom), and DOF should come after bloom (so bloom areas blur naturally with distance).

2. **Use `OutputPass` after spatial effects but before AA.** This ensures tone mapping is applied correctly to the composited image.

3. **Limit bloom threshold carefully.** Setting `threshold = 0` makes everything bloom proportionally to brightness, which can wash out the scene. Start with 0.8-0.9 and adjust down.

4. **Use selective bloom for controlled glow.** The layer-based technique adds complexity but provides much better artistic control over which objects glow.

5. **Debug SSAO with output modes.** Switch `ssao.output` to `SSAOPass.OUTPUT.SSAO` during development to see the raw occlusion and tune parameters before combining.

6. **Use auto-focus for DOF** in interactive scenes. Raycasting from the mouse position or screen center provides natural-feeling focal behavior.

7. **Clamp pixel ratio to 2** when using multiple post-processing effects. Higher pixel ratios quadruple the fill rate cost of every pass.

## Common Pitfalls

1. **Bloom makes everything glow.** If the entire scene appears to bloom, the threshold is too low or the scene has many surfaces with brightness above the threshold. Reduce `strength` or increase `threshold`.

2. **SSAO halos around objects.** Caused by `maxDistance` being too large. Reduce it so the AO sampling only considers nearby geometry.

3. **SSAO noise/graininess.** Increase `kernelSize` (more samples) or ensure the pass has access to a properly sized depth buffer.

4. **DOF is too blurry everywhere.** The `aperture` value is too large. Start with very small values (0.001-0.01) and increase gradually.

5. **DOF focus distance does not match visible objects.** The `focus` parameter is in world units from the camera, not absolute world position. Calculate it as the distance from `camera.position` to the target point.

6. **Performance drops with all three effects.** Each effect adds full-screen passes. SSAOPass alone adds 3-4 internal passes. Consider using the pmndrs `postprocessing` library which merges effects for better performance.

7. **Bloom on transparent objects.** Objects with `transparent: true` and bright colors may bloom unexpectedly. Set their `renderOrder` or use selective bloom to control this.

## Performance Considerations

| Effect | Internal Passes | Cost | Notes |
|--------|----------------|------|-------|
| UnrealBloomPass | ~11 | High | 5 downscale + 5 blur + 1 composite |
| SSAOPass | 3-4 | High | Depth + normal + AO + blur |
| BokehPass | 1 | Low | Single full-screen pass |

- **Total pipeline cost** with all three effects: ~16 full-screen passes. This is manageable on desktop GPUs but can be expensive on mobile.
- **Reduce bloom resolution** by passing a smaller `Vector2` to `UnrealBloomPass`. Half-resolution bloom (e.g., 960x540 for a 1920x1080 display) is often visually acceptable.
- **SSAO kernel size** directly impacts cost. 32 samples is a good balance; 64 is expensive; 16 may be noisy.
- **DOF is cheap** compared to the other two effects. Use it freely without major performance concerns.
- **Consider the pmndrs `postprocessing` library** which merges compatible effects into fewer passes.

## References

- [Three.js Examples - Unreal Bloom](https://threejs.org/examples/?q=bloom)
- [Three.js Examples - SSAO](https://threejs.org/examples/?q=ssao)
- [Three.js Examples - Bokeh](https://threejs.org/examples/?q=bokeh)
- [Selective Bloom - Wael Yasmina](https://waelyasmina.net/articles/unreal-bloom-selective-threejs-post-processing/)
- [Selective Bloom Pass - GitHub](https://github.com/VisualSource/selectiveUnrealBloomPass)
- [Post Processing Overview - sangillee.com](https://sangillee.com/2025-01-15-post-processing/)
- [pmndrs postprocessing](https://github.com/pmndrs/postprocessing)

## Related Topics

- [EffectComposer Architecture](./effect-composer-architecture.md)
- [Color Grading and LUTs](./color-grading-and-luts.md)
- [Custom Render Passes](./custom-render-passes.md)
- [Light Types Reference](../05-lighting-and-shadows/light-types-reference.md)
- [Performance Optimization](../14-performance-optimization/)

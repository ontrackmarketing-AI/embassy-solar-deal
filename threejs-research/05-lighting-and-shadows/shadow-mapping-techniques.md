# Shadow Mapping Techniques
> Category: 05 - Lighting and Shadows | Difficulty: Intermediate | Three.js r170+

## Overview

Shadow mapping is the primary technique Three.js uses to render real-time shadows. The concept is straightforward: the scene is first rendered from the light's perspective into a depth texture (the shadow map), and then during the main render, each fragment checks whether it is occluded by comparing its light-space depth against the stored shadow map value. If the fragment is farther from the light than the shadow map records, it is in shadow.

Three.js provides four shadow map algorithms: `BasicShadowMap`, `PCFShadowMap`, `PCFSoftShadowMap`, and `VSMShadowMap`. Each trades quality for performance differently. Beyond choosing an algorithm, getting good shadows requires careful configuration of shadow camera frustums, map resolution, bias values, and filtering parameters. Incorrect settings produce visual artifacts like shadow acne, peter-panning, or visible shadow map boundaries.

This reference covers every shadow map type, complete shadow camera setup for each light type, bias tuning, cascaded shadow maps for large scenes, and optimization strategies for maintaining high frame rates.

## Prerequisites

- Understanding of Three.js light types (especially DirectionalLight, SpotLight, PointLight)
- Basic knowledge of camera frustums (orthographic and perspective)
- Familiarity with `WebGLRenderer` configuration
- Understanding of depth buffers and render targets

## Core Concepts

### Enabling Shadows

Shadows require three things to be enabled:

```js
// 1. Enable shadow maps on the renderer
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// 2. Enable shadow casting on the light
directionalLight.castShadow = true;

// 3. Enable cast/receive on meshes
mesh.castShadow = true;
groundPlane.receiveShadow = true;
```

### Shadow Map Types

#### BasicShadowMap

The simplest and fastest shadow map. Produces hard-edged, aliased shadows with no filtering. Each texel in the shadow map produces a binary in/out-of-shadow result.

```js
renderer.shadowMap.type = THREE.BasicShadowMap;
```

- **Quality:** Low -- hard pixelated edges
- **Performance:** Fastest
- **Use Case:** Stylized scenes, retro aesthetics, or performance-critical mobile apps

#### PCFShadowMap (Default)

Percentage Closer Filtering samples a small neighborhood of shadow map texels and averages the binary results, producing slightly softer shadow edges.

```js
renderer.shadowMap.type = THREE.PCFShadowMap;
```

- **Quality:** Medium -- some edge softening
- **Performance:** Moderate
- **Use Case:** Default choice for most scenes

#### PCFSoftShadowMap

A higher-quality PCF variant that uses a larger filter kernel with Poisson disk sampling. Produces visibly softer shadow edges. The `shadow.radius` property controls the blur amount.

```js
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
light.shadow.radius = 4; // Blur radius (only works with PCFSoftShadowMap)
```

- **Quality:** High -- smooth, soft edges
- **Performance:** Slower than PCF due to more texture samples
- **Use Case:** Realistic scenes where shadow quality matters

#### VSMShadowMap

Variance Shadow Mapping stores both depth and depth-squared, allowing mathematical blurring of the shadow map itself. This enables true soft shadows that blur with distance from the shadow caster, but can produce light bleeding artifacts in some configurations.

```js
renderer.shadowMap.type = THREE.VSMShadowMap;
light.shadow.blurSamples = 25; // Number of blur samples
light.shadow.radius = 4;       // Blur radius
```

- **Quality:** High with distance-based softening
- **Performance:** Moderate (blurred in screen space)
- **Artifacts:** Light bleeding where shadows overlap
- **Use Case:** Outdoor scenes with distant, soft shadows

### Shadow Camera Configuration

Each shadow-casting light type uses a different camera to capture its shadow map.

#### DirectionalLight Shadow Camera (Orthographic)

DirectionalLight uses an orthographic shadow camera. The frustum bounds must be set to encompass the area where shadows should appear.

```js
const dirLight = new THREE.DirectionalLight(0xffffff, 1);
dirLight.position.set(10, 20, 10);
dirLight.castShadow = true;

// Shadow map resolution
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;

// Orthographic frustum bounds
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 50;
dirLight.shadow.camera.left = -20;
dirLight.shadow.camera.right = 20;
dirLight.shadow.camera.top = 20;
dirLight.shadow.camera.bottom = -20;

// Visualize the shadow frustum during development
const shadowCamHelper = new THREE.CameraHelper(dirLight.shadow.camera);
scene.add(shadowCamHelper);
```

**Sizing the frustum:** Make it as tight as possible around your scene. A shadow camera that covers a 100-unit area with a 1024x1024 map gives ~10 texels per unit. The same map covering a 10-unit area gives ~100 texels per unit -- dramatically sharper shadows.

#### SpotLight Shadow Camera (Perspective)

SpotLight uses a perspective shadow camera. The `fov` is automatically derived from `spotLight.angle`, and `aspect` is always 1 (square shadow map).

```js
const spotLight = new THREE.SpotLight(0xffffff, 1);
spotLight.position.set(0, 10, 0);
spotLight.angle = Math.PI / 6;
spotLight.castShadow = true;

spotLight.shadow.mapSize.width = 1024;
spotLight.shadow.mapSize.height = 1024;
spotLight.shadow.camera.near = 0.5;
spotLight.shadow.camera.far = 30;
// fov is auto-set from spotLight.angle
```

#### PointLight Shadow Camera (Cube Map)

PointLight renders 6 shadow maps (one per face of a cube map). This is the most expensive shadow type.

```js
const pointLight = new THREE.PointLight(0xffffff, 1, 50);
pointLight.castShadow = true;

pointLight.shadow.mapSize.width = 512;  // Per-face resolution
pointLight.shadow.mapSize.height = 512;
pointLight.shadow.camera.near = 0.5;
pointLight.shadow.camera.far = 50;
```

### Shadow Bias

Shadow bias prevents shadow acne (self-shadowing artifacts that appear as striped patterns on surfaces). Two bias values are available:

```js
light.shadow.bias = -0.0005;       // Depth bias (offset along light direction)
light.shadow.normalBias = 0.02;    // Normal bias (offset along surface normal)
```

- **`bias`** (depth bias): Shifts the shadow comparison depth. Negative values push the shadow comparison closer to the light, reducing acne. Too much negative bias causes peter-panning (shadows detach from objects).
- **`normalBias`**: Offsets the shadow lookup position along the surface normal. Often more effective than depth bias for reducing acne without peter-panning. Values between 0.01 and 0.05 work well.

**Tuning strategy:**
1. Start with `bias = 0` and `normalBias = 0`
2. If you see shadow acne, increase `normalBias` first (try 0.02)
3. If acne persists, add a small negative `bias` (try -0.0001)
4. If shadows detach from objects, reduce bias magnitude

### Cascaded Shadow Maps (CSM)

For large outdoor scenes, a single shadow map cannot provide sufficient resolution everywhere. Cascaded Shadow Maps split the view frustum into multiple segments (cascades), each with its own shadow map at appropriate resolution.

Three.js does not include CSM natively, but the `three-csm` library provides an implementation:

```js
import { CSM } from 'three-csm';

const csm = new CSM({
  maxFar: camera.far,
  cascades: 4,
  mode: 'practical',  // 'uniform', 'logarithmic', or 'practical'
  parent: scene,
  shadowMapSize: 2048,
  lightDirection: new THREE.Vector3(-1, -1, -1).normalize(),
  camera: camera
});

// In render loop
csm.update();

// Materials must use csm.setupMaterial()
const material = new THREE.MeshStandardMaterial({ color: 0x888888 });
csm.setupMaterial(material);
```

## Complete Code Examples

### Example 1: Shadow Map Type Comparison

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222222);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(5, 8, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.8 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Shadow casters -- various shapes
const shapes = [
  { geo: new THREE.BoxGeometry(1, 2, 1), pos: [0, 1, 0] },
  { geo: new THREE.SphereGeometry(0.7, 32, 32), pos: [3, 0.7, 0] },
  { geo: new THREE.TorusKnotGeometry(0.5, 0.15, 100, 16), pos: [-3, 1.2, 0] },
  { geo: new THREE.ConeGeometry(0.6, 1.5, 32), pos: [0, 0.75, 3] }
];

const material = new THREE.MeshStandardMaterial({ color: 0xcc6633, roughness: 0.5 });
shapes.forEach(({ geo, pos }) => {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(...pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
});

// Directional light with shadows
const dirLight = new THREE.DirectionalLight(0xffffff, 2);
dirLight.position.set(5, 10, 7);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 30;
dirLight.shadow.camera.left = -10;
dirLight.shadow.camera.right = 10;
dirLight.shadow.camera.top = 10;
dirLight.shadow.camera.bottom = -10;
dirLight.shadow.bias = -0.0001;
dirLight.shadow.normalBias = 0.02;
dirLight.shadow.radius = 4;
scene.add(dirLight);

// Ambient fill
scene.add(new THREE.AmbientLight(0x404040, 0.4));

// Shadow camera helper (toggle)
const shadowHelper = new THREE.CameraHelper(dirLight.shadow.camera);
shadowHelper.visible = false;
scene.add(shadowHelper);

// GUI controls
const gui = new GUI();
const params = {
  shadowType: 'PCFSoftShadowMap',
  mapSize: 2048,
  bias: -0.0001,
  normalBias: 0.02,
  radius: 4,
  showHelper: false
};

gui.add(params, 'shadowType', ['BasicShadowMap', 'PCFShadowMap', 'PCFSoftShadowMap', 'VSMShadowMap'])
  .onChange((v) => {
    renderer.shadowMap.type = THREE[v];
    // Shadow map type change requires material recompilation
    scene.traverse((obj) => {
      if (obj.material) obj.material.needsUpdate = true;
    });
  });

gui.add(params, 'mapSize', [256, 512, 1024, 2048, 4096]).onChange((v) => {
  dirLight.shadow.mapSize.set(v, v);
  dirLight.shadow.map?.dispose();
  dirLight.shadow.map = null;
});

gui.add(params, 'bias', -0.01, 0.01, 0.0001).onChange((v) => { dirLight.shadow.bias = v; });
gui.add(params, 'normalBias', 0, 0.1, 0.005).onChange((v) => { dirLight.shadow.normalBias = v; });
gui.add(params, 'radius', 0, 10, 0.5).onChange((v) => { dirLight.shadow.radius = v; });
gui.add(params, 'showHelper').onChange((v) => { shadowHelper.visible = v; });

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: SpotLight Cookie Shadow with Moving Target

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 8, 12);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Moving objects
const cubes = [];
for (let i = 0; i < 5; i++) {
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.8, 0.8),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(i / 5, 0.7, 0.5),
      roughness: 0.4
    })
  );
  cube.position.set(Math.cos(i * 1.2) * 3, 0.4, Math.sin(i * 1.2) * 3);
  cube.castShadow = true;
  cube.receiveShadow = true;
  scene.add(cube);
  cubes.push(cube);
}

// Spotlight following a circular path
const spotLight = new THREE.SpotLight(0xffeedd, 5);
spotLight.position.set(0, 8, 0);
spotLight.angle = Math.PI / 5;
spotLight.penumbra = 0.4;
spotLight.decay = 2;
spotLight.distance = 20;
spotLight.castShadow = true;
spotLight.shadow.mapSize.set(1024, 1024);
spotLight.shadow.camera.near = 1;
spotLight.shadow.camera.far = 20;
spotLight.shadow.bias = -0.0002;
spotLight.shadow.radius = 3;
scene.add(spotLight);

// Spotlight target (will be animated)
const target = new THREE.Object3D();
scene.add(target);
spotLight.target = target;

// Dim ambient
scene.add(new THREE.AmbientLight(0x222233, 0.2));

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Move spotlight target in a circle
  target.position.set(Math.cos(t * 0.5) * 4, 0, Math.sin(t * 0.5) * 4);

  // Rotate cubes
  cubes.forEach((cube, i) => {
    cube.rotation.y = t + i;
    cube.position.y = 0.4 + Math.sin(t * 2 + i) * 0.3;
  });

  renderer.render(scene, camera);
}
animate();
```

### Example 3: Contact Shadows (Fake Soft Shadows)

```js
import * as THREE from 'three';

// Contact shadows render a top-down depth pass onto a plane
// for ultra-soft, ground-contact shadows without shadowMap

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 5, 8);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

// Shadow render target
const shadowRT = new THREE.WebGLRenderTarget(512, 512);
const shadowCamera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0, 8);
shadowCamera.position.set(0, 6, 0);
shadowCamera.lookAt(0, 0, 0);

// Shadow material (renders depth to texture)
const shadowDepthMaterial = new THREE.MeshDepthMaterial({
  depthPacking: THREE.RGBADepthPacking
});

// Shadow plane with blurred depth texture
const shadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.MeshBasicMaterial({
    map: shadowRT.texture,
    transparent: true,
    opacity: 0.4,
    blending: THREE.MultiplyBlending,
    depthWrite: false
  })
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = 0.01; // Just above ground
scene.add(shadowPlane);

// Ground plane
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0xcccccc })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Object
const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 32, 32),
  new THREE.MeshStandardMaterial({ color: 0x4488ff, roughness: 0.3 })
);
sphere.position.y = 1.5;
scene.add(sphere);

// Lighting (no shadow map)
scene.add(new THREE.DirectionalLight(0xffffff, 1.5));
scene.add(new THREE.AmbientLight(0x404040, 0.5));

function animate() {
  requestAnimationFrame(animate);

  // Render shadow pass
  scene.overrideMaterial = shadowDepthMaterial;
  shadowPlane.visible = false;
  renderer.setRenderTarget(shadowRT);
  renderer.render(scene, shadowCamera);
  renderer.setRenderTarget(null);
  scene.overrideMaterial = null;
  shadowPlane.visible = true;

  // Main render
  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Size shadow camera frustums tightly around the visible scene area.** Wasted frustum space means wasted shadow map resolution. Use `CameraHelper` to visualize and tune.

2. **Use `normalBias` before `bias`.** Normal bias is less likely to cause peter-panning and handles curved surfaces better than depth bias alone.

3. **Match shadow map resolution to visual importance.** Primary light: 2048x2048. Secondary lights: 1024x1024 or 512x512. Background lights: consider disabling shadows entirely.

4. **Prefer `PCFSoftShadowMap` for most production scenes.** It provides the best quality-to-cost ratio. Reserve `VSMShadowMap` for cases where distance-based softening is required.

5. **Use `autoUpdate = false` for static scenes.** If nothing in your scene moves, set `renderer.shadowMap.autoUpdate = false` and call `renderer.shadowMap.needsUpdate = true` only when something changes.

6. **Dispose shadow maps when changing resolution.** After changing `shadow.mapSize`, set `shadow.map = null` and the disposal will happen automatically when Three.js allocates a new one.

7. **Consider contact shadows for grounding objects.** A simple depth-rendered plane can provide soft contact shadows at minimal cost, complementing or replacing shadow maps.

## Common Pitfalls

1. **Shadow acne (striped pattern on lit surfaces).** Caused by self-shadowing due to shadow map precision limits. Fix with `normalBias` (0.01-0.05) and small negative `bias` (-0.0001 to -0.001).

2. **Peter-panning (shadow detached from object).** Caused by too much bias pushing the shadow away from the caster. Reduce bias values or switch to `normalBias` only.

3. **Shadow map clipping.** If shadows appear cut off, the shadow camera frustum is too small. Expand `left/right/top/bottom` for DirectionalLight or increase `far` for SpotLight/PointLight.

4. **Shadows look blocky/pixelated.** Shadow map resolution is too low for the area covered. Either increase `mapSize` or reduce the shadow camera frustum to cover a smaller area.

5. **Changing `shadowMap.type` at runtime without material updates.** After changing the shadow map type, set `material.needsUpdate = true` on all materials that receive shadows to trigger shader recompilation.

6. **VSM light bleeding.** Variance Shadow Mapping can produce bright spots where multiple shadows overlap. Mitigate by increasing `blurSamples` or switching to PCFSoftShadowMap.

7. **PointLight shadow rendering 6 faces.** If performance drops with PointLight shadows, consider replacing with a SpotLight pointed downward, which only renders 1 shadow map.

## Performance Considerations

- **Shadow map render passes** are the primary cost. Each shadow-casting light triggers additional scene renders:
  - DirectionalLight: 1 pass
  - SpotLight: 1 pass
  - PointLight: 6 passes (cube map faces)

- **Shadow map resolution** directly impacts GPU memory and fill rate. A 4096x4096 shadow map uses 64MB of VRAM. Use 1024x1024 or 2048x2048 unless you need extreme close-up shadow detail.

- **Frustum culling** applies to shadow passes. Objects outside the shadow camera frustum are not rendered into the shadow map.

- **`castShadow` granularity** matters. Only enable `castShadow` on meshes that actually need to cast shadows. Small decorative objects or objects that are always in the background can safely skip shadow casting.

- **Static shadow maps** (`renderer.shadowMap.autoUpdate = false`) eliminate shadow pass overhead entirely for scenes with no moving shadow casters.

- **Cascaded Shadow Maps** provide better resolution distribution across large scenes but add complexity and multiple shadow passes per cascade level.

## References

- [Three.js Docs - DirectionalLightShadow](https://threejs.org/docs/#api/en/lights/shadows/DirectionalLightShadow)
- [Three.js Docs - SpotLightShadow](https://threejs.org/docs/#api/en/lights/shadows/SpotLightShadow)
- [Three.js Docs - PointLightShadow](https://threejs.org/docs/#api/en/lights/shadows/PointLightShadow)
- [Three.js Docs - WebGLRenderer (shadowMap)](https://threejs.org/docs/#api/en/renderers/WebGLRenderer.shadowMap)
- [Three.js Examples - Shadows](https://threejs.org/examples/?q=shadow)
- [three-csm - Cascaded Shadow Maps](https://github.com/StrandedKitty/three-csm)
- [Shadows Tutorial - sbcode.net](https://sbcode.net/threejs/shadows/)

## Related Topics

- [Light Types Reference](./light-types-reference.md)
- [Image-Based Lighting](./image-based-lighting.md)
- [Light Probes and Baking](./light-probes-and-baking.md)
- [Performance Optimization](../14-performance-optimization/)
- [Custom Shaders and GLSL](../06-custom-shaders-and-glsl/)

# Image-Based Lighting (IBL)
> Category: 05 - Lighting and Shadows | Difficulty: Intermediate | Three.js r170+

## Overview

Image-Based Lighting (IBL) uses high-dynamic-range (HDR) environment maps to illuminate a 3D scene, providing realistic ambient light and reflections derived from real-world or studio-captured light data. Rather than placing individual lights manually, IBL captures the complete light environment in a single texture, producing natural-looking illumination with minimal setup.

IBL is central to physically-based rendering (PBR) workflows. When combined with `MeshStandardMaterial` or `MeshPhysicalMaterial`, environment maps provide both diffuse irradiance (soft ambient light from all directions) and specular reflections (sharp or blurred mirror-like reflections depending on roughness). The `PMREMGenerator` pre-filters the environment map into multiple mip levels optimized for different roughness values, enabling efficient real-time lookups.

Three.js supports multiple HDR formats including `.hdr` (Radiance RGBE), `.exr` (OpenEXR), and KTX2 compressed textures. This reference covers the complete IBL workflow from loading HDR maps to configuring PBR materials, studio lighting setups, and performance optimization.

## Prerequisites

- Understanding of Three.js materials (`MeshStandardMaterial`, `MeshPhysicalMaterial`)
- Basic knowledge of texture loading and formats
- Familiarity with PBR concepts (roughness, metalness, reflections)
- Understanding of linear vs sRGB color spaces

## Core Concepts

### How IBL Works with PBR

PBR materials in Three.js sample the environment map for two distinct lighting contributions:

1. **Diffuse Irradiance**: A heavily blurred version of the environment map provides soft ambient illumination to all surfaces, similar to what `AmbientLight` or `HemisphereLight` approximates.

2. **Specular Reflections**: Higher-frequency versions of the environment map provide mirror-like reflections. The mip level sampled depends on the material's `roughness` -- smooth surfaces get sharp reflections, rough surfaces get blurry ones.

The `PMREMGenerator` pre-computes these filtered versions in a single operation, producing a texture atlas that the shader samples at runtime.

### Loading HDR Environment Maps

#### Using RGBELoader (.hdr files)

```js
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const pmremGenerator = new THREE.PMREMGenerator(renderer);
pmremGenerator.compileEquirectangularShader();

const rgbeLoader = new RGBELoader();
rgbeLoader.load('environment.hdr', (hdrTexture) => {
  hdrTexture.mapping = THREE.EquirectangularReflectionMapping;

  // Use as scene environment (lighting + reflections)
  scene.environment = hdrTexture;

  // Optionally also use as background
  scene.background = hdrTexture;

  // Or generate PMREM manually for more control
  const envMap = pmremGenerator.fromEquirectangular(hdrTexture).texture;
  scene.environment = envMap;
  hdrTexture.dispose();
  pmremGenerator.dispose();
});
```

#### Using EXRLoader (.exr files)

```js
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';

const exrLoader = new EXRLoader();
exrLoader.load('studio.exr', (exrTexture) => {
  exrTexture.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = exrTexture;
  scene.background = exrTexture;
});
```

#### Using CubeTextureLoader (6-face cube maps)

```js
const cubeTextureLoader = new THREE.CubeTextureLoader();
cubeTextureLoader.setPath('textures/cube/');

const cubeTexture = cubeTextureLoader.load([
  'px.jpg', 'nx.jpg',  // positive-x, negative-x
  'py.jpg', 'ny.jpg',  // positive-y, negative-y
  'pz.jpg', 'nz.jpg'   // positive-z, negative-z
]);

scene.environment = cubeTexture;
scene.background = cubeTexture;
```

### PMREMGenerator Deep Dive

The `PMREMGenerator` (Pre-filtered Mipmapped Radiance Environment Map Generator) converts an equirectangular or cube texture into a pre-filtered cubemap suitable for PBR rendering.

```js
const pmremGenerator = new THREE.PMREMGenerator(renderer);

// Pre-compile the shader (optional, avoids first-frame stutter)
pmremGenerator.compileEquirectangularShader();

// From equirectangular HDR
const envMap = pmremGenerator.fromEquirectangular(hdrTexture).texture;

// From cube texture
const envMapFromCube = pmremGenerator.fromCubemap(cubeTexture).texture;

// From a scene (e.g., procedural sky)
const envMapFromScene = pmremGenerator.fromScene(skyScene, 0.04).texture;

// Clean up GPU resources when done
pmremGenerator.dispose();
```

**`fromScene` for procedural environments:**

```js
import { Sky } from 'three/addons/objects/Sky.js';

const sky = new Sky();
sky.scale.setScalar(450000);

const sun = new THREE.Vector3();
const phi = THREE.MathUtils.degToRad(90 - 2);  // elevation
const theta = THREE.MathUtils.degToRad(180);     // azimuth
sun.setFromSphericalCoords(1, phi, theta);

sky.material.uniforms['sunPosition'].value.copy(sun);

// Generate environment map from the sky
const pmrem = new THREE.PMREMGenerator(renderer);
const skyScene = new THREE.Scene();
skyScene.add(sky);

const envMap = pmrem.fromScene(skyScene, 0, 0.1, 100).texture;
scene.environment = envMap;
scene.background = envMap;

pmrem.dispose();
```

### scene.environment vs Material envMap

There are two ways to apply environment maps:

```js
// Option 1: Set globally on the scene (recommended)
// Applies to ALL PBR materials that don't have their own envMap
scene.environment = envMap;

// Option 2: Set per-material (for selective control)
material.envMap = envMap;
material.envMapIntensity = 1.0;
```

`scene.environment` is the preferred approach -- it applies to all PBR materials automatically and keeps your code clean. Use per-material `envMap` only when specific objects need different environment maps.

### Background vs Environment

```js
// Environment map for lighting only (no visible background)
scene.environment = envMap;
scene.background = new THREE.Color(0x111111);

// Same map for both lighting and visible background
scene.environment = envMap;
scene.background = envMap;

// Blurred background with sharp lighting
scene.environment = envMap;
scene.backgroundBlurriness = 0.5;  // Blur the background (0 to 1)
scene.backgroundIntensity = 0.8;   // Dim the background
scene.environmentIntensity = 1.0;  // Keep lighting at full strength
```

### envMapIntensity and environmentIntensity

```js
// Per-material control over environment reflection strength
material.envMapIntensity = 1.5;  // Boost reflections on this material

// Global scene-level environment intensity (r163+)
scene.environmentIntensity = 0.8;  // Scale all environment lighting
scene.environmentRotation.y = Math.PI;  // Rotate the environment (r165+)
```

## Complete Code Examples

### Example 1: HDR IBL with PBR Material Showcase

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

// Renderer setup
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 8);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.5, 0);
controls.update();

// Load HDR environment
new RGBELoader().load('studio_small_03_1k.hdr', (hdrTexture) => {
  hdrTexture.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = hdrTexture;
  scene.background = hdrTexture;
  scene.backgroundBlurriness = 0.3;
  scene.backgroundIntensity = 0.5;
});

// Material variations across a grid
const rows = 5;
const cols = 5;
const spacing = 2;

for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    const roughness = c / (cols - 1);
    const metalness = r / (rows - 1);

    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 64, 64),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: roughness,
        metalness: metalness
      })
    );

    sphere.position.set(
      (c - (cols - 1) / 2) * spacing,
      (r - (rows - 1) / 2) * spacing + 2,
      0
    );
    scene.add(sphere);
  }
}

// GUI for environment controls
const gui = new GUI();
const params = {
  exposure: 1.0,
  backgroundBlurriness: 0.3,
  backgroundIntensity: 0.5,
  environmentIntensity: 1.0,
  toneMapping: 'ACESFilmic'
};

gui.add(params, 'exposure', 0, 3).onChange((v) => {
  renderer.toneMappingExposure = v;
});
gui.add(params, 'backgroundBlurriness', 0, 1).onChange((v) => {
  scene.backgroundBlurriness = v;
});
gui.add(params, 'backgroundIntensity', 0, 2).onChange((v) => {
  scene.backgroundIntensity = v;
});
gui.add(params, 'environmentIntensity', 0, 3).onChange((v) => {
  scene.environmentIntensity = v;
});
gui.add(params, 'toneMapping', [
  'NoToneMapping', 'LinearToneMapping', 'ReinhardToneMapping',
  'CineonToneMapping', 'ACESFilmic', 'AgXToneMapping', 'NeutralToneMapping'
]).onChange((v) => {
  const map = {
    'NoToneMapping': THREE.NoToneMapping,
    'LinearToneMapping': THREE.LinearToneMapping,
    'ReinhardToneMapping': THREE.ReinhardToneMapping,
    'CineonToneMapping': THREE.CineonToneMapping,
    'ACESFilmic': THREE.ACESFilmicToneMapping,
    'AgXToneMapping': THREE.AgXToneMapping,
    'NeutralToneMapping': THREE.NeutralToneMapping
  };
  renderer.toneMapping = map[v];
  // Materials need update when tone mapping changes
  scene.traverse((obj) => {
    if (obj.material) obj.material.needsUpdate = true;
  });
});

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Dynamic Environment Capture with CubeCamera

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222222);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Colored walls to reflect
const wallGeo = new THREE.PlaneGeometry(10, 6);
const walls = [
  { color: 0xff0000, pos: [-5, 3, 0], rot: [0, Math.PI / 2, 0] },   // Left - red
  { color: 0x0000ff, pos: [5, 3, 0], rot: [0, -Math.PI / 2, 0] },   // Right - blue
  { color: 0x00ff00, pos: [0, 3, -5], rot: [0, 0, 0] },              // Back - green
  { color: 0xffff00, pos: [0, 6, 0], rot: [Math.PI / 2, 0, 0] },    // Ceiling - yellow
];

walls.forEach(({ color, pos, rot }) => {
  const wall = new THREE.Mesh(
    wallGeo,
    new THREE.MeshStandardMaterial({ color, roughness: 0.5 })
  );
  wall.position.set(...pos);
  wall.rotation.set(...rot);
  scene.add(wall);
});

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.5 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// CubeCamera for dynamic reflections
const cubeRenderTarget = new THREE.WebGLCubeRenderTarget(256, {
  type: THREE.HalfFloatType
});
const cubeCamera = new THREE.CubeCamera(0.1, 100, cubeRenderTarget);
scene.add(cubeCamera);

// Reflective sphere using CubeCamera
const reflectiveSphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 64),
  new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 1.0,
    roughness: 0.05,
    envMap: cubeRenderTarget.texture
  })
);
reflectiveSphere.position.set(0, 1.5, 0);
scene.add(reflectiveSphere);

// Orbiting colored sphere
const orbiter = new THREE.Mesh(
  new THREE.SphereGeometry(0.5, 32, 32),
  new THREE.MeshStandardMaterial({ color: 0xff6600, roughness: 0.3 })
);
scene.add(orbiter);

// Lights
scene.add(new THREE.DirectionalLight(0xffffff, 1));
scene.add(new THREE.AmbientLight(0x404040, 0.5));

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Animate orbiter
  orbiter.position.set(
    Math.cos(t) * 3,
    1.5 + Math.sin(t * 2) * 0.5,
    Math.sin(t) * 3
  );

  // Update cube camera (hide the reflective sphere first)
  cubeCamera.position.copy(reflectiveSphere.position);
  reflectiveSphere.visible = false;
  cubeCamera.update(renderer, scene);
  reflectiveSphere.visible = true;

  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Studio Lighting Setup with HDR

```js
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.5, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.8;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.5, 0);
controls.update();

// Load studio HDR for realistic product lighting
new RGBELoader().load('studio_small_03_1k.hdr', (texture) => {
  texture.mapping = THREE.EquirectangularReflectionMapping;

  // Use HDR for lighting only, not as visible background
  scene.environment = texture;
  scene.environmentIntensity = 1.2;

  // Neutral studio backdrop instead
  scene.background = new THREE.Color(0xf0f0f0);
});

// Product showcase - shiny car paint material
const carBody = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.8, 0.3, 200, 32),
  new THREE.MeshPhysicalMaterial({
    color: 0x001144,
    metalness: 0.9,
    roughness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.5
  })
);
carBody.position.y = 1;
scene.add(carBody);

// Reflective floor
const floorMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.1,
  metalness: 0.3
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), floorMaterial);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Additional rim light to define edges
const rimLight = new THREE.DirectionalLight(0xffffff, 0.5);
rimLight.position.set(-3, 3, -5);
scene.add(rimLight);

function animate() {
  requestAnimationFrame(animate);
  carBody.rotation.y += 0.003;
  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Use `scene.environment` over per-material `envMap`.** It automatically applies to all PBR materials and keeps material setup simple.

2. **Always enable tone mapping with HDR environments.** Without tone mapping, HDR values above 1.0 will clip to white. `ACESFilmicToneMapping` or `AgXToneMapping` are good defaults.

3. **Use `backgroundBlurriness` to separate environment from background.** Setting `scene.backgroundBlurriness = 0.3-0.5` prevents the background from competing visually with your 3D content.

4. **Pre-compile the PMREM shader** with `pmremGenerator.compileEquirectangularShader()` before loading textures to avoid frame drops during the first environment map generation.

5. **Dispose of intermediate textures.** After generating the PMREM, dispose the original HDR texture (`hdrTexture.dispose()`) to free GPU memory.

6. **Use 1K resolution HDR maps for most scenes.** A 1024x512 equirectangular HDR is sufficient for lighting. Only use 2K or 4K when the environment map is visible as a background.

7. **Rotate the environment** with `scene.environmentRotation` (r165+) to position the main light source where you want it without re-exporting the HDR file.

## Common Pitfalls

1. **Not setting tone mapping.** Scenes lit by HDR environments look washed out or blown out without tone mapping. Always set `renderer.toneMapping` when using HDR.

2. **Using LDR images for IBL.** Standard JPEG/PNG images lack the dynamic range needed for realistic lighting. Bright lights and dark shadows are compressed into 0-255, producing flat illumination. Always use `.hdr` or `.exr` format.

3. **Forgetting `mapping = THREE.EquirectangularReflectionMapping`.** Without setting the mapping type, the environment map will not be projected correctly on materials.

4. **GPU memory from large HDR textures.** A 4K HDR equirectangular map plus its PMREM derivative can use 100MB+ of VRAM. Use the smallest resolution that produces acceptable results.

5. **Double tone mapping.** If your post-processing pipeline includes a tone mapping pass AND the renderer has tone mapping enabled, colors will be tone-mapped twice. Set `renderer.toneMapping = THREE.NoToneMapping` when using a post-processing tone mapping pass.

6. **CubeCamera performance.** Updating a CubeCamera every frame renders the scene 6 additional times. Only update when the surrounding environment changes, or update at reduced frequency (every N frames).

## Performance Considerations

- **HDR texture size** directly impacts GPU memory and PMREM generation time. Use 1K (1024x512) for lighting-only scenarios, 2K for visible backgrounds.

- **KTX2 compressed HDR** (UASTC HDR format) can reduce GPU memory usage by ~60% compared to raw float textures while maintaining visual quality. Use `KTX2Loader` with `BasisTextureLoader` for this.

- **PMREM generation** is a one-time GPU cost that typically takes 10-50ms for a 1K environment map. Pre-generate during loading screens or level transitions.

- **`envMapIntensity = 0`** on materials that do not need reflections (e.g., rough walls) eliminates the specular IBL lookup for those surfaces.

- **CubeCamera resolution** can be low (128 or 256) for environment reflections on curved surfaces where detail is naturally blurred by the geometry.

- **Avoid multiple PMREM generations per frame.** If switching environments dynamically, cache the pre-filtered results.

## References

- [Three.js Docs - PMREMGenerator](https://threejs.org/docs/#api/en/extras/PMREMGenerator)
- [Three.js Docs - Scene (environment)](https://threejs.org/docs/#api/en/scenes/Scene.environment)
- [Three.js Examples - HDR Environment](https://threejs.org/examples/?q=hdr)
- [Environment Maps - sbcode.net](https://sbcode.net/threejs/environment-maps/)
- [FastHDR - Needle Engine](https://cloud.needle.tools/articles/fasthdr-environment-maps)
- [Color Management in Three.js](https://www.donmccurdy.com/2020/06/17/color-management-in-threejs/)
- [Poly Haven - Free HDR Environment Maps](https://polyhaven.com/hdris)

## Related Topics

- [Light Types Reference](./light-types-reference.md)
- [Light Probes and Baking](./light-probes-and-baking.md)
- [Materials and PBR](../04-materials-and-pbr/)
- [Color Grading and LUTs](../10-post-processing/color-grading-and-luts.md)
- [Environment and Atmosphere](../08-environment-and-atmosphere/)

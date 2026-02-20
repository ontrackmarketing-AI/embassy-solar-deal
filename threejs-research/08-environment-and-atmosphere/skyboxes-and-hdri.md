# Skyboxes and HDRI
> Category: 08 - Environment and Atmosphere | Difficulty: Intermediate | Three.js r170+

## Overview

Environment maps define what surrounds a 3D scene -- the sky, distant scenery, and ambient light. In Three.js, they serve two purposes: providing a visual background (skybox) and supplying image-based lighting (IBL) for PBR materials. When an HDRI (High Dynamic Range Image) environment map is loaded, it simultaneously illuminates the scene with realistic, complex lighting and provides reflections for metallic and glossy surfaces.

Three.js supports two primary formats for environment maps: cubemaps (six square images forming a cube) and equirectangular panoramas (a single wide image wrapped around a sphere). The modern workflow centers on loading HDR equirectangular images using RGBELoader or EXRLoader, then processing them with PMREMGenerator to create prefiltered environment maps suitable for PBR materials.

Understanding how to load, process, and apply environment maps is fundamental to achieving photorealistic rendering in Three.js. A scene with good environment lighting often looks more realistic than one with carefully placed point and directional lights.

## Prerequisites

- Understanding of PBR materials (MeshStandardMaterial, MeshPhysicalMaterial)
- Familiarity with Three.js scene setup and rendering
- Basic knowledge of HDR imaging concepts
- Understanding of texture loading patterns

## Core Concepts

### Cubemaps (CubeTextureLoader)

A cubemap consists of six square images representing the six faces of a cube -- positive X, negative X, positive Y, negative Y, positive Z, and negative Z. When the camera is placed at the center of this cube, the images form a seamless 360-degree environment.

```javascript
import * as THREE from 'three';

const cubeLoader = new THREE.CubeTextureLoader();
cubeLoader.setPath('textures/cubemap/');

const cubeTexture = cubeLoader.load([
  'px.jpg', // positive X (right)
  'nx.jpg', // negative X (left)
  'py.jpg', // positive Y (top)
  'ny.jpg', // negative Y (bottom)
  'pz.jpg', // positive Z (front)
  'nz.jpg', // negative Z (back)
]);

// Use as background
scene.background = cubeTexture;

// Use as environment for reflections
scene.environment = cubeTexture;

// Or apply to specific material
const material = new THREE.MeshStandardMaterial({
  envMap: cubeTexture,
  metalness: 1.0,
  roughness: 0.1
});
```

### HDR Environment Maps with RGBELoader

HDR images contain light intensity values greater than 1.0, which is essential for realistic PBR lighting. The Radiance HDR format (.hdr) is the most common format for environment maps. RGBELoader decodes this format into Three.js textures.

```javascript
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const pmremGenerator = new THREE.PMREMGenerator(renderer);

new RGBELoader().load('environment.hdr', (hdrTexture) => {
  // Set the mapping type for equirectangular images
  hdrTexture.mapping = THREE.EquirectangularReflectionMapping;

  // Option 1: Use directly (lower quality reflections)
  scene.background = hdrTexture;
  scene.environment = hdrTexture;

  // Option 2: Process with PMREM for proper PBR reflections (recommended)
  const envMap = pmremGenerator.fromEquirectangular(hdrTexture).texture;
  scene.background = envMap;
  scene.environment = envMap;

  // Dispose the raw HDR texture after processing
  hdrTexture.dispose();
  pmremGenerator.dispose();
});
```

### EXR Environment Maps (EXRLoader)

OpenEXR (.exr) is another HDR format with higher precision and more features than Radiance HDR. It supports 16-bit and 32-bit floating point data per channel.

```javascript
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';

const exrLoader = new EXRLoader();
const pmremGenerator = new THREE.PMREMGenerator(renderer);

exrLoader.load('environment.exr', (exrTexture) => {
  exrTexture.mapping = THREE.EquirectangularReflectionMapping;

  const envMap = pmremGenerator.fromEquirectangular(exrTexture).texture;
  scene.environment = envMap;
  scene.background = envMap;

  exrTexture.dispose();
  pmremGenerator.dispose();
});
```

### PMREMGenerator Explained

PMREMGenerator (Prefiltered Mipmapped Radiance Environment Map Generator) is essential for correct PBR reflections. It processes an environment map into multiple mipmap levels, each with increasing blur. This allows Three.js to:

- Use sharp reflections for smooth surfaces (low roughness)
- Use blurred reflections for rough surfaces (high roughness)
- Provide accurate ambient lighting from all directions

```javascript
const pmremGenerator = new THREE.PMREMGenerator(renderer);

// Option 1: From equirectangular texture
const envMap1 = pmremGenerator.fromEquirectangular(hdrTexture).texture;

// Option 2: From cubemap texture
const envMap2 = pmremGenerator.fromCubemap(cubeTexture).texture;

// Option 3: From a Three.js scene (render a sky scene into an env map)
const skyScene = new THREE.Scene();
// ... add sky objects to skyScene ...
const envMap3 = pmremGenerator.fromScene(skyScene).texture;

// Always dispose after use
pmremGenerator.dispose();
```

### scene.background vs scene.environment

These are separate properties with distinct purposes:

```javascript
// scene.background: What the camera sees behind all objects
// Can be a Color, Texture, or CubeTexture
scene.background = new THREE.Color(0x222222);       // Solid color
scene.background = equirectTexture;                  // Panorama
scene.background = cubeTexture;                      // Cubemap

// scene.environment: What PBR materials reflect and use for IBL
// Applied to ALL MeshStandardMaterial and MeshPhysicalMaterial in the scene
scene.environment = envMap;

// You can use different values for background and environment
scene.background = new THREE.Color(0x000000);  // Black background
scene.environment = studioEnvMap;               // Studio lighting for objects
```

### Background Intensity and Blur

Three.js provides controls over how the background environment map is displayed:

```javascript
// Background intensity (brightness)
scene.backgroundIntensity = 0.5;  // Dim the background

// Background blur (depth of field effect)
scene.backgroundBlurriness = 0.1;  // Slightly blur the background

// Environment intensity (affects lighting, not background)
scene.environmentIntensity = 1.5;  // Brighten the IBL lighting

// Environment rotation
scene.environmentRotation.y = Math.PI / 4;  // Rotate lighting 45 degrees
```

### Equirectangular to Cubemap Conversion

Equirectangular images are the most common format for HDR panoramas. PMREMGenerator handles the conversion internally, but understanding the process is useful:

```javascript
// Equirectangular: single panoramic image
// Resolution: 2:1 aspect ratio (e.g., 4096x2048)
// Maps: longitude (0-360) to X, latitude (-90 to 90) to Y
// Distortion: poles are stretched, equator is accurate

// Cubemap: six square images
// Each face: 1:1 aspect ratio (e.g., 1024x1024)
// No distortion, but discontinuities at edges

// PMREMGenerator converts equirectangular to cubemap internally
// and generates prefiltered mipmap chain for PBR
const envMap = pmremGenerator.fromEquirectangular(equirectTexture).texture;
```

### Creating Environments from Scenes

You can generate environment maps from Three.js scenes, useful for procedural skies or dynamically lit environments:

```javascript
import * as THREE from 'three';

const pmremGenerator = new THREE.PMREMGenerator(renderer);

// Create a sky scene with gradient and sun
const skyScene = new THREE.Scene();

// Simple gradient sky using a large sphere
const skyGeometry = new THREE.SphereGeometry(500, 32, 32);
const skyMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: {
    topColor: { value: new THREE.Color(0x0077ff) },
    bottomColor: { value: new THREE.Color(0xffffff) },
    offset: { value: 20 },
    exponent: { value: 0.6 }
  },
  vertexShader: `
    varying vec3 vWorldPosition;
    void main() {
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPos.xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    uniform float offset;
    uniform float exponent;
    varying vec3 vWorldPosition;
    void main() {
      float h = normalize(vWorldPosition + offset).y;
      gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
    }
  `
});

const skySphere = new THREE.Mesh(skyGeometry, skyMaterial);
skyScene.add(skySphere);

// Generate environment map from the sky scene
const skyEnvMap = pmremGenerator.fromScene(skyScene).texture;
scene.environment = skyEnvMap;
scene.background = skyEnvMap;

pmremGenerator.dispose();
```

## Complete Code Examples

### Example 1: HDRI Studio Lighting Setup

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Load HDRI environment
const pmrem = new THREE.PMREMGenerator(renderer);
const rgbeLoader = new RGBELoader();

rgbeLoader.load('studio_small_08_1k.hdr', (texture) => {
  const envMap = pmrem.fromEquirectangular(texture).texture;

  // Use HDRI for both background and environment
  scene.environment = envMap;
  scene.background = envMap;

  // Optional: dim the background but keep full lighting
  scene.backgroundIntensity = 0.3;
  scene.environmentIntensity = 1.0;

  // Optional: blur the background for a studio look
  scene.backgroundBlurriness = 0.05;

  texture.dispose();
  pmrem.dispose();
});

// Create objects to showcase environment reflections
const geometry = new THREE.SphereGeometry(0.8, 64, 64);

// Chrome sphere (fully metallic, perfectly smooth)
const chrome = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
  color: 0xffffff,
  metalness: 1.0,
  roughness: 0.0
}));
chrome.position.set(-2, 0, 0);

// Brushed metal
const brushed = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
  color: 0xaaaaaa,
  metalness: 1.0,
  roughness: 0.4
}));
brushed.position.set(0, 0, 0);

// Glossy plastic
const plastic = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
  color: 0xff3333,
  metalness: 0.0,
  roughness: 0.2
}));
plastic.position.set(2, 0, 0);

scene.add(chrome, brushed, plastic);

// Ground plane
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -1;
scene.add(ground);

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Dynamic Sky with Time of Day

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 5, 15);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);

// Time of day presets
const skyPresets = {
  dawn: { top: 0xff6600, bottom: 0xffeebb, sun: 0xff8800, exposure: 0.6 },
  day: { top: 0x0077ff, bottom: 0xaaddff, sun: 0xffffcc, exposure: 1.0 },
  sunset: { top: 0x001144, bottom: 0xff4400, sun: 0xff6600, exposure: 0.5 },
  night: { top: 0x000011, bottom: 0x000033, sun: 0x222244, exposure: 0.15 },
};

// Sky sphere for environment generation
const skyScene = new THREE.Scene();
const skyMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: {
    topColor: { value: new THREE.Color() },
    bottomColor: { value: new THREE.Color() },
    sunColor: { value: new THREE.Color() },
    sunDirection: { value: new THREE.Vector3(0, 1, 0) },
    sunSize: { value: 0.05 }
  },
  vertexShader: `
    varying vec3 vWorldPosition;
    void main() {
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPos.xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    uniform vec3 sunColor;
    uniform vec3 sunDirection;
    uniform float sunSize;
    varying vec3 vWorldPosition;

    void main() {
      vec3 dir = normalize(vWorldPosition);
      float h = dir.y * 0.5 + 0.5;
      vec3 sky = mix(bottomColor, topColor, pow(h, 0.5));

      // Sun disc
      float sunDot = dot(dir, sunDirection);
      float sun = smoothstep(1.0 - sunSize, 1.0, sunDot);
      sky += sunColor * sun * 3.0;

      // Sun glow
      float glow = pow(max(sunDot, 0.0), 8.0);
      sky += sunColor * glow * 0.3;

      gl_FragColor = vec4(sky, 1.0);
    }
  `
});

const skySphere = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 32), skyMaterial);
skyScene.add(skySphere);

let currentEnvMap = null;

function updateSky(preset, sunAngle) {
  const config = skyPresets[preset];
  skyMaterial.uniforms.topColor.value.set(config.top);
  skyMaterial.uniforms.bottomColor.value.set(config.bottom);
  skyMaterial.uniforms.sunColor.value.set(config.sun);
  skyMaterial.uniforms.sunDirection.value.set(
    Math.cos(sunAngle), Math.sin(sunAngle) * 0.5 + 0.3, Math.sin(sunAngle)
  ).normalize();

  renderer.toneMappingExposure = config.exposure;

  // Regenerate environment map
  if (currentEnvMap) currentEnvMap.dispose();
  currentEnvMap = pmrem.fromScene(skyScene).texture;
  scene.environment = currentEnvMap;
  scene.background = currentEnvMap;
}

// Initial sky
updateSky('day', Math.PI / 4);

// Scene objects
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(50, 50),
  new THREE.MeshStandardMaterial({ color: 0x336633, roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 64),
  new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.8, roughness: 0.2 })
);
sphere.position.y = 1;
scene.add(sphere);

// Keyboard controls
const presetKeys = { '1': 'dawn', '2': 'day', '3': 'sunset', '4': 'night' };
let sunAngle = Math.PI / 4;
let currentPreset = 'day';

window.addEventListener('keydown', (e) => {
  if (presetKeys[e.key]) {
    currentPreset = presetKeys[e.key];
    updateSky(currentPreset, sunAngle);
  }
  if (e.key === 'ArrowLeft') { sunAngle -= 0.1; updateSky(currentPreset, sunAngle); }
  if (e.key === 'ArrowRight') { sunAngle += 0.1; updateSky(currentPreset, sunAngle); }
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Multiple HDRI with Smooth Transition

```javascript
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

// Pre-load multiple HDRI environments
const environments = {};
const rgbeLoader = new RGBELoader();
const pmrem = new THREE.PMREMGenerator(renderer);

async function loadEnvironment(name, url) {
  const texture = await rgbeLoader.loadAsync(url);
  const envMap = pmrem.fromEquirectangular(texture).texture;
  texture.dispose();
  environments[name] = envMap;
  return envMap;
}

// Load all environments
await Promise.all([
  loadEnvironment('studio', 'studio.hdr'),
  loadEnvironment('outdoor', 'outdoor.hdr'),
  loadEnvironment('warehouse', 'warehouse.hdr'),
]);

pmrem.dispose();

// Apply environment
let currentEnv = 'studio';
scene.environment = environments[currentEnv];
scene.background = environments[currentEnv];

// Switch environments (instant)
function switchEnvironment(name) {
  if (environments[name]) {
    currentEnv = name;
    scene.environment = environments[name];
    scene.background = environments[name];
  }
}

// Crossfade between environments using background intensity
let targetIntensity = 1.0;
let fadingTo = null;

function fadeToEnvironment(name, duration = 1.0) {
  fadingTo = name;
  targetIntensity = 0;
  const startTime = performance.now();

  function update() {
    const elapsed = (performance.now() - startTime) / 1000;
    const t = Math.min(elapsed / (duration / 2), 1);

    if (t < 1) {
      // Fading out
      scene.backgroundIntensity = 1 - t;
      scene.environmentIntensity = 1 - t * 0.5;
      requestAnimationFrame(update);
    } else if (fadingTo) {
      // Switch at midpoint, then fade in
      scene.environment = environments[fadingTo];
      scene.background = environments[fadingTo];
      currentEnv = fadingTo;
      fadingTo = null;

      const fadeInStart = performance.now();
      function fadeIn() {
        const e2 = (performance.now() - fadeInStart) / 1000;
        const t2 = Math.min(e2 / (duration / 2), 1);
        scene.backgroundIntensity = t2;
        scene.environmentIntensity = 0.5 + t2 * 0.5;
        if (t2 < 1) requestAnimationFrame(fadeIn);
      }
      fadeIn();
    }
  }
  update();
}

// Switch on key press
window.addEventListener('keydown', (e) => {
  if (e.key === '1') fadeToEnvironment('studio');
  if (e.key === '2') fadeToEnvironment('outdoor');
  if (e.key === '3') fadeToEnvironment('warehouse');
});
```

## Best Practices

1. **Always use PMREMGenerator for PBR materials.** Raw equirectangular or cubemap textures produce incorrect reflections at different roughness levels. PMREM preprocessing is required for physically correct results.

2. **Use scene.environment for global IBL.** Setting `scene.environment` applies the environment map to all PBR materials automatically, eliminating the need to set `envMap` on each material individually.

3. **Set tone mapping for HDR.** HDR environment maps produce values above 1.0. Without tone mapping (`renderer.toneMapping = THREE.ACESFilmicToneMapping`), bright areas clip to white.

4. **Dispose textures after PMREM processing.** The raw HDR texture is no longer needed after PMREMGenerator creates the prefiltered map. Call `.dispose()` on the raw texture and the PMREMGenerator.

5. **Use 1K-2K resolution for environment maps.** Higher resolutions waste memory with minimal visual improvement for reflections. 1024x512 equirectangular is sufficient for most cases. Only use 4K+ for backgrounds visible up close.

6. **Separate background and environment.** You can use an HDRI for lighting (`scene.environment`) while setting a different or dimmed background (`scene.background`). This gives you artistic control over the visual backdrop without affecting lighting.

7. **Pre-compile the PMREM shader.** Call `pmremGenerator.compileEquirectangularShader()` during loading to avoid a frame drop when the first environment map is processed.

## Common Pitfalls

1. **Not disposing PMREMGenerator.** Each call to `pmremGenerator.fromEquirectangular()` or `pmremGenerator.fromScene()` allocates GPU resources. Always call `pmremGenerator.dispose()` when done loading.

2. **Setting environment without tone mapping.** HDR environments with values > 1.0 appear blown out without tone mapping. Always enable tone mapping when using HDR.

3. **Using equirectangular texture directly as envMap.** While this works for background, it produces incorrect roughness-dependent reflections. Use PMREM to create a proper prefiltered cubemap.

4. **Expecting environment rotation to affect background.** `scene.environmentRotation` affects lighting but not the visual background. To rotate the background, you need a separate approach.

5. **Loading large HDR files on mobile.** A 4K HDR equirectangular image can be 20-50MB. On mobile, use 1K (or even 512px) resolution and download larger versions only on desktop.

6. **Forgetting to set mapping type.** When loading equirectangular textures directly (without PMREM), set `texture.mapping = THREE.EquirectangularReflectionMapping`. Without this, the texture will not map correctly.

## Performance Considerations

- PMREM processing takes 20-100ms on desktop, 100-500ms on mobile. Process during loading, not during gameplay.
- A prefiltered environment map (PMREM output) uses approximately 3-5x the memory of the input texture due to the mipmap chain with blurred versions.
- Using `scene.environment` (global) is more efficient than setting `material.envMap` on each material individually, because the renderer can batch the uniform updates.
- For dynamic environments (procedural sky, time of day), regenerate the environment map only when the sky changes, not every frame. Cache the last generated map.
- Consider using low-resolution environment maps (256x128) for IBL lighting and a separate higher-resolution image for the background. The lighting is diffuse and does not benefit much from high resolution.
- KTX2-compressed environment maps (using ETC1S or UASTC) can reduce download size and GPU memory for static environments.

## References

- [Three.js Scene Background and Environment](https://threejs.org/docs/#api/en/scenes/Scene)
- [RGBELoader Documentation](https://threejs.org/docs/#examples/en/loaders/RGBELoader)
- [PMREMGenerator Documentation](https://threejs.org/docs/#api/en/extras/PMREMGenerator)
- [HDRI with Three.js - The Front Dev](https://www.thefrontdev.co.uk/mastering-skybox-realism-loading-and-applying-hdri-with-three-and-r3f/)
- [Skybox in Three.js - Arashtad](https://medium.com/@arashtad/how-to-make-a-skybox-in-three-js-a-perfect-guide-23af0ecfaa4e)
- [Three.js Transmission Example - Medium](https://medium.com/geekculture/understanding-the-three-js-transmission-example-13e952a8ab55)
- [Creating Skyboxes in Blender for Three.js - VR Me Up](https://vrmeup.com/devlog/devlog_13_creating_blender_sky_boxes.html)

## Related Topics

- [Standard and Physical Materials](../04-materials-and-pbr/standard-and-physical-materials.md)
- [Fog and Volumetrics](./fog-and-volumetrics.md)
- [Volumetric Lighting](./volumetric-lighting.md)
- [Texture Types Complete](../07-textures-and-uv-mapping/texture-types-complete.md)

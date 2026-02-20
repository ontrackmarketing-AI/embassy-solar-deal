# Light Probes and Baking
> Category: 05 - Lighting and Shadows | Difficulty: Advanced | Three.js r170+

## Overview

Light probes and light baking are techniques for capturing and reusing pre-computed lighting information, eliminating the need for expensive real-time light calculations. A `LightProbe` in Three.js stores ambient illumination as spherical harmonics (SH) coefficients -- a compact mathematical representation of light coming from all directions at a specific point in space. This makes LightProbe a more accurate replacement for `AmbientLight` or `HemisphereLight`, since the illumination is derived from the actual environment rather than manually tuned.

Light baking takes pre-computation further by rendering the complete lighting solution (including global illumination, shadows, and indirect bounces) into textures called lightmaps. These lightmaps are applied to static geometry as a second UV channel, providing photorealistic illumination at near-zero runtime cost. While baking is typically done in external tools like Blender, several libraries enable in-browser baking for Three.js scenes.

The combination of baked lightmaps for static geometry and light probes for dynamic objects creates a powerful hybrid lighting system: static objects benefit from full GI quality, while dynamic objects receive convincing ambient illumination from probes placed throughout the scene.

## Prerequisites

- Understanding of Three.js light types and environment maps
- Familiarity with `MeshStandardMaterial` and `MeshPhysicalMaterial`
- Basic knowledge of UV mapping and texture coordinates
- Understanding of IBL and `PMREMGenerator` concepts
- Experience with Blender (for external baking workflows)

## Core Concepts

### LightProbe

`THREE.LightProbe` extends `THREE.Light` and stores light environment data as order-2 spherical harmonics (9 coefficients). At runtime, the shader evaluates the SH function using the surface normal to determine the incoming irradiance at each fragment.

```js
import * as THREE from 'three';
import { LightProbeGenerator } from 'three/addons/lights/LightProbeGenerator.js';

// Create a light probe from an existing cube texture
const lightProbe = LightProbeGenerator.fromCubeTexture(cubeTexture);
lightProbe.intensity = 1.0;
scene.add(lightProbe);
```

**How LightProbe differs from AmbientLight:**
- `AmbientLight`: Single color applied uniformly to all surfaces
- `HemisphereLight`: Two colors (sky/ground) blended by surface normal Y component
- `LightProbe`: Full directional variation encoded in 9 SH coefficients, capturing colored light from all directions

### SphericalHarmonics3

`THREE.SphericalHarmonics3` is the mathematical backbone of light probes. It represents a low-frequency spherical function using 9 `Vector3` coefficients (3 color channels x 9 bands = 27 float values total).

```js
const sh = new THREE.SphericalHarmonics3();

// Access the 9 coefficients (each is a Vector3 for RGB)
console.log(sh.coefficients); // Array of 9 Vector3

// Manually set coefficients (e.g., from pre-computed data)
sh.coefficients[0].set(0.59, 0.59, 0.59); // DC term (overall brightness)
sh.coefficients[1].set(0.09, 0.09, 0.09); // Y component
sh.coefficients[2].set(0.02, 0.02, 0.02); // Z component
sh.coefficients[3].set(-0.01, -0.01, -0.01); // X component
// ... coefficients 4-8 for higher-order detail

// Evaluate the SH at a given direction
const normal = new THREE.Vector3(0, 1, 0);
const color = new THREE.Vector3();
sh.getAt(normal, color);
// 'color' now contains the irradiance in that direction

// Scale all coefficients
sh.scale(1.5);

// Add two SH environments together
sh.add(otherSH);
```

### Creating Light Probes from Textures

#### From a CubeTexture (static environment)

```js
import { LightProbeGenerator } from 'three/addons/lights/LightProbeGenerator.js';

const cubeTextureLoader = new THREE.CubeTextureLoader();
const cubeTexture = cubeTextureLoader.load([
  'px.jpg', 'nx.jpg', 'py.jpg', 'ny.jpg', 'pz.jpg', 'nz.jpg'
]);

const probe = LightProbeGenerator.fromCubeTexture(cubeTexture);
probe.intensity = 1.0;
scene.add(probe);
```

#### From a CubeRenderTarget (dynamic environment)

```js
const cubeRenderTarget = new THREE.WebGLCubeRenderTarget(256, {
  type: THREE.HalfFloatType
});
const cubeCamera = new THREE.CubeCamera(0.1, 100, cubeRenderTarget);
cubeCamera.position.set(0, 1, 0);

// Render the environment at the probe location
cubeCamera.update(renderer, scene);

// Generate light probe from the rendered cubemap
const probe = LightProbeGenerator.fromCubeRenderTarget(renderer, cubeRenderTarget);
probe.position.set(0, 1, 0);
probe.intensity = 1.0;
scene.add(probe);
```

### Light Probe Interpolation

For large scenes, multiple light probes can be placed at different locations. Dynamic objects should blend between the nearest probes based on their position. Three.js does not provide automatic probe interpolation, so you must implement it manually:

```js
const probes = [
  { position: new THREE.Vector3(0, 1, 0), sh: shA },
  { position: new THREE.Vector3(5, 1, 0), sh: shB },
  { position: new THREE.Vector3(0, 1, 5), sh: shC }
];

function getInterpolatedProbe(worldPosition) {
  // Find the two closest probes
  const sorted = probes
    .map(p => ({ ...p, dist: p.position.distanceTo(worldPosition) }))
    .sort((a, b) => a.dist - b.dist);

  const closest = sorted[0];
  const next = sorted[1];

  // Inverse distance weighting
  const totalDist = closest.dist + next.dist;
  const weight = closest.dist / totalDist;

  // Blend SH coefficients
  const blended = new THREE.SphericalHarmonics3();
  blended.copy(closest.sh);
  blended.scale(1 - weight);

  const temp = new THREE.SphericalHarmonics3();
  temp.copy(next.sh);
  temp.scale(weight);

  blended.add(temp);

  return blended;
}
```

### Light Baking Concepts

Light baking renders the lighting solution offline and stores it in textures (lightmaps). The key concepts are:

1. **Lightmaps**: 2D textures that store pre-computed illumination for each surface point. Applied to geometry using a second UV channel (UV2).

2. **UV2 (Lightmap UVs)**: A separate set of texture coordinates where each face has a unique, non-overlapping region. This differs from UV1 which may tile or overlap for diffuse textures.

3. **Global Illumination (GI)**: Lightmaps can capture indirect light bounces, color bleeding, and soft shadows -- effects that are extremely expensive to compute in real-time.

4. **Static vs Dynamic**: Only static (non-moving) geometry should use baked lightmaps. Moving objects require dynamic lighting or light probes.

### Baking in Blender for Three.js

The most common workflow for high-quality lightmaps:

```
1. Model and UV-unwrap geometry in Blender
2. Create a second UV channel for lightmaps (UV2)
3. Set up lights and materials in Blender
4. Bake to texture (Cycles render engine)
5. Export as glTF/GLB with lightmap textures
6. Load in Three.js and apply lightmaps to UV2
```

**Blender Bake Settings:**
- Render Engine: Cycles
- Bake Type: Diffuse (or Combined for full GI)
- UV Map: Select the lightmap UV channel
- Resolution: 1024x1024 to 4096x4096 depending on scene size
- Samples: 256-1024 for clean results

### Applying Lightmaps in Three.js

```js
import * as THREE from 'three';

const textureLoader = new THREE.TextureLoader();
const lightMap = textureLoader.load('baked_lightmap.jpg');
lightMap.flipY = false; // glTF textures are already flipped
lightMap.colorSpace = THREE.SRGBColorSpace;

const material = new THREE.MeshStandardMaterial({
  map: diffuseTexture,       // UV1 - diffuse/albedo
  lightMap: lightMap,         // UV2 - baked lighting
  lightMapIntensity: 1.0,     // Scale baked light contribution
  roughness: 0.8,
  metalness: 0.0
});

// The geometry must have a UV2 attribute
// If loading from glTF, it may already be present
// Otherwise, you can copy UV1 or create UV2:
geometry.setAttribute('uv2', geometry.getAttribute('uv'));
```

### In-Browser Light Baking

Several libraries provide in-browser lightmap baking for Three.js:

#### @react-three/lightmap

```js
// Works with react-three-fiber
import { Lightmap } from '@react-three/lightmap';

function Scene() {
  return (
    <Lightmap>
      <mesh>
        <boxGeometry />
        <meshStandardMaterial />
      </mesh>
    </Lightmap>
  );
}
```

#### Manual Approach: Render-to-Texture Baking

```js
// Simplified concept: render from each texel's perspective
function bakeTexel(position, normal, scene, renderer) {
  // Create a tiny hemisphere camera at this point
  const cubeRT = new THREE.WebGLCubeRenderTarget(16);
  const cubeCamera = new THREE.CubeCamera(0.01, 100, cubeRT);
  cubeCamera.position.copy(position);
  cubeCamera.update(renderer, scene);

  // Average the cubemap to get incoming irradiance
  // This is essentially what LightProbeGenerator does
  const probe = LightProbeGenerator.fromCubeRenderTarget(renderer, cubeRT);
  const color = new THREE.Vector3();
  probe.sh.getAt(normal, color);

  cubeRT.dispose();
  return new THREE.Color(color.x, color.y, color.z);
}
```

## Complete Code Examples

### Example 1: Light Probe from HDR Environment

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { LightProbeGenerator } from 'three/addons/lights/LightProbeGenerator.js';
import { LightProbeHelper } from 'three/addons/helpers/LightProbeHelper.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 6);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Load HDR and generate light probe
const pmremGenerator = new THREE.PMREMGenerator(renderer);
pmremGenerator.compileEquirectangularShader();

new RGBELoader().load('park_1k.hdr', (hdrTexture) => {
  hdrTexture.mapping = THREE.EquirectangularReflectionMapping;

  // Use HDR as background
  scene.background = hdrTexture;
  scene.backgroundBlurriness = 0.3;

  // Generate PMREM for reflections
  const envMap = pmremGenerator.fromEquirectangular(hdrTexture).texture;
  scene.environment = envMap;

  // Also create a CubeTexture to generate light probe
  // (LightProbeGenerator.fromCubeTexture needs a CubeTexture)
  // Alternatively, use a CubeCamera approach:
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, {
    type: THREE.HalfFloatType
  });
  const cubeCamera = new THREE.CubeCamera(0.1, 1000, cubeRT);
  cubeCamera.update(renderer, scene);

  const lightProbe = LightProbeGenerator.fromCubeRenderTarget(renderer, cubeRT);
  lightProbe.intensity = 1.0;
  scene.add(lightProbe);

  // Visualize the probe
  const probeHelper = new LightProbeHelper(lightProbe, 1);
  scene.add(probeHelper);

  pmremGenerator.dispose();
  hdrTexture.dispose();
});

// Objects lit by the probe
const material = new THREE.MeshStandardMaterial({
  color: 0xcccccc,
  roughness: 0.6,
  metalness: 0.1
});

const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.6, 64, 64), material);
sphere.position.set(0, 1, 0);
scene.add(sphere);

const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), material.clone());
box.material.color.set(0xff6644);
box.position.set(2, 0.4, 0);
scene.add(box);

const torus = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.15, 32, 64), material.clone());
torus.material.color.set(0x4488ff);
torus.position.set(-2, 0.8, 0);
scene.add(torus);

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Lightmapped Scene from glTF

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222222);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(5, 5, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Load lightmap texture
const textureLoader = new THREE.TextureLoader();
const lightMap = textureLoader.load('room_lightmap.jpg');
lightMap.flipY = false;
lightMap.colorSpace = THREE.SRGBColorSpace;

// Load the model
const gltfLoader = new GLTFLoader();
gltfLoader.load('room.glb', (gltf) => {
  const model = gltf.scene;

  model.traverse((child) => {
    if (child.isMesh) {
      // Ensure UV2 exists for lightmap
      if (!child.geometry.hasAttribute('uv2')) {
        // If no UV2, duplicate UV1 (only works if UV1 is non-overlapping)
        const uv1 = child.geometry.getAttribute('uv');
        child.geometry.setAttribute('uv2', uv1.clone());
      }

      // Apply lightmap to the material
      if (child.material.isMeshStandardMaterial) {
        child.material.lightMap = lightMap;
        child.material.lightMapIntensity = 1.5;
        child.material.needsUpdate = true;
      }
    }
  });

  scene.add(model);
});

// Minimal dynamic lighting for moving objects
const ambientLight = new THREE.AmbientLight(0x404040, 0.3);
scene.add(ambientLight);

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Multiple Light Probes with Interpolation

```js
import * as THREE from 'three';
import { LightProbeGenerator } from 'three/addons/lights/LightProbeGenerator.js';
import { LightProbeHelper } from 'three/addons/helpers/LightProbeHelper.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 5, 15);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

// Create two distinct lighting environments by rendering colored walls
function captureProbe(position, wallColor) {
  const tempScene = new THREE.Scene();

  // Colored environment to capture
  const wall = new THREE.Mesh(
    new THREE.SphereGeometry(20, 32, 32),
    new THREE.MeshBasicMaterial({ color: wallColor, side: THREE.BackSide })
  );
  tempScene.add(wall);

  // Add some bright spots
  const light = new THREE.PointLight(wallColor, 10, 30);
  light.position.copy(position).add(new THREE.Vector3(0, 5, 0));
  tempScene.add(light);

  // Capture with cube camera
  const cubeRT = new THREE.WebGLCubeRenderTarget(128, {
    type: THREE.HalfFloatType
  });
  const cubeCamera = new THREE.CubeCamera(0.1, 50, cubeRT);
  cubeCamera.position.copy(position);
  cubeCamera.update(renderer, tempScene);

  const probe = LightProbeGenerator.fromCubeRenderTarget(renderer, cubeRT);
  probe.position.copy(position);

  cubeRT.dispose();
  return probe;
}

// Create probes at different positions with different lighting
const probeA = captureProbe(new THREE.Vector3(-5, 1, 0), 0xff4400); // Warm
const probeB = captureProbe(new THREE.Vector3(5, 1, 0), 0x0044ff);  // Cool

scene.add(probeA);
scene.add(probeB);

// Visualize probes
scene.add(new LightProbeHelper(probeA, 0.5));
scene.add(new LightProbeHelper(probeB, 0.5));

// Dynamic object that moves between probes
const dynamicSphere = new THREE.Mesh(
  new THREE.SphereGeometry(0.5, 64, 64),
  new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.4, metalness: 0.1 })
);
dynamicSphere.position.y = 1;
scene.add(dynamicSphere);

// A light probe for the dynamic object (will be interpolated)
const dynamicProbe = new THREE.LightProbe();
dynamicProbe.intensity = 1.0;
scene.add(dynamicProbe);

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.8 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Static lights for visual context
scene.add(new THREE.PointLight(0xff4400, 5, 15).position.set(-5, 3, 0));
scene.add(new THREE.PointLight(0x0044ff, 5, 15).position.set(5, 3, 0));

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Move sphere between probes
  dynamicSphere.position.x = Math.sin(t * 0.5) * 5;

  // Interpolate light probe based on position
  const distA = dynamicSphere.position.distanceTo(probeA.position);
  const distB = dynamicSphere.position.distanceTo(probeB.position);
  const totalDist = distA + distB;
  const weightA = 1 - (distA / totalDist);
  const weightB = 1 - (distB / totalDist);

  // Blend SH coefficients
  for (let i = 0; i < 9; i++) {
    dynamicProbe.sh.coefficients[i]
      .copy(probeA.sh.coefficients[i]).multiplyScalar(weightA)
      .addScaledVector(probeB.sh.coefficients[i], weightB);
  }

  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Use light probes as a replacement for AmbientLight/HemisphereLight** when you have environment maps available. They provide more accurate and nuanced ambient illumination.

2. **Place light probes at key positions** in your scene -- near doors, windows, and lighting transitions where ambient light changes significantly.

3. **Bake lightmaps in Blender with Cycles** for the highest quality. The Cycles path tracer captures global illumination, caustics, and color bleeding that real-time lighting cannot match.

4. **Always create non-overlapping UV2** for lightmaps. Overlapping UVs cause baking artifacts because multiple surface points map to the same texel.

5. **Combine baked and dynamic lighting** for the best results: bake static geometry, use light probes for dynamic objects, and add a few real-time lights for interactive elements.

6. **Keep lightmap resolution proportional to surface visibility.** Large visible surfaces need higher resolution; small or hidden surfaces can use much less.

7. **Store SH coefficients as JSON** for pre-computed probes so they can be loaded without re-rendering cube maps at runtime.

## Common Pitfalls

1. **Missing UV2 on lightmapped geometry.** The `lightMap` property requires a `uv2` attribute on the geometry. If it is missing, the lightmap will not appear or will use UV1 instead.

2. **Incorrect color space for lightmaps.** Lightmap textures should use `THREE.SRGBColorSpace` if they contain color information. Grayscale AO maps should remain in linear space.

3. **Baked lightmap looks different in Three.js vs Blender.** This is usually caused by different tone mapping or gamma settings. Match the tone mapping operator and exposure between the two tools.

4. **Light probes are too bright or dark.** Adjust `lightProbe.intensity` and ensure the source cube texture uses the correct color space and dynamic range.

5. **Forgetting to update light probes when the environment changes.** If using `CubeCamera` for dynamic probes, you must call `cubeCamera.update()` and regenerate the probe when the lighting changes.

6. **Using lightmaps on moving objects.** Lightmaps encode lighting for a specific position and orientation. If the object moves, the baked lighting will be wrong. Use light probes or real-time lights for dynamic objects.

## Performance Considerations

- **LightProbe runtime cost** is minimal: 9 dot products per fragment (same cost as a HemisphereLight).

- **SphericalHarmonics3 storage** is extremely compact: 9 Vector3 values (27 floats, ~108 bytes) encodes an entire lighting environment.

- **Lightmaps eliminate per-light calculations** for baked geometry. A lightmapped scene with no dynamic lights is essentially a textured scene with no lighting overhead.

- **Multiple light probes** add cost linearly. The shader must evaluate SH for each probe and blend. Keep the number of active probes per object to 2-4.

- **In-browser baking** can be slow (seconds to minutes) due to the many cube map renders required. Pre-bake in Blender for production and use in-browser baking only for dynamic or procedural content.

- **Lightmap texture resolution** impacts both VRAM and visual quality. A 2048x2048 lightmap uses ~16MB of VRAM (RGBA8). Use texture atlases to share a single lightmap across multiple objects.

## References

- [Three.js Docs - LightProbe](https://threejs.org/docs/#api/en/lights/LightProbe)
- [Three.js Docs - SphericalHarmonics3](https://threejs.org/docs/#api/en/math/SphericalHarmonics3)
- [Three.js Docs - LightProbeGenerator](https://threejs.org/docs/#examples/en/lights/LightProbeGenerator)
- [Three.js Examples - Light Probe](https://threejs.org/examples/?q=lightprobe)
- [Baked Lighting in r3f - tchayen](https://tchayen.github.io/posts/baked-lighting-in-r3f)
- [Lightmap Baking in Blender - PixelCapture](https://pixel-capture.com/tutorials/lightmap-baking-in-blender)
- [react-three-lightmap - pmndrs](https://github.com/pmndrs/react-three-lightmap)
- [three-lightmap-baker](https://github.com/lucas-jones/three-lightmap-baker)

## Related Topics

- [Light Types Reference](./light-types-reference.md)
- [Shadow Mapping Techniques](./shadow-mapping-techniques.md)
- [Image-Based Lighting](./image-based-lighting.md)
- [Materials and PBR](../04-materials-and-pbr/)
- [Textures and UV Mapping](../07-textures-and-uv-mapping/)

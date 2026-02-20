# Toon and Specialty Materials
> Category: 04 - Materials and PBR | Difficulty: Intermediate | Three.js r170+

## Overview

Three.js provides several non-PBR materials for stylized rendering, debugging, and specialized visual effects. These materials range from the cartoon-like MeshToonMaterial to the environment-driven MeshMatcapMaterial, and include utility materials like MeshNormalMaterial for debugging geometry.

Unlike MeshStandardMaterial and MeshPhysicalMaterial, which aim for physical accuracy, specialty materials prioritize artistic control, specific visual styles, or performance optimization. MeshLambertMaterial and MeshPhongMaterial are older lighting models that remain useful for performance-critical scenes. MeshToonMaterial enables cel-shaded aesthetics, while MeshMatcapMaterial bakes complex lighting into a single texture lookup.

Understanding when and why to choose each material type is crucial for achieving the right visual style at the right performance cost.

## Prerequisites

- Basic understanding of Three.js scenes, meshes, and rendering
- Familiarity with texture loading
- Understanding of the difference between vertex and fragment shading
- Knowledge of basic lighting concepts

## Core Concepts

### MeshToonMaterial

MeshToonMaterial implements cel shading (also called toon shading), a non-photorealistic rendering technique that produces discrete bands of color rather than smooth gradients. This creates a cartoon or comic book aesthetic.

The key to toon shading is the **gradientMap** -- a 1D texture that defines how many discrete lighting bands to use and their transitions.

```javascript
import * as THREE from 'three';

// Simple 3-tone toon material (dark, mid, light)
const toonMaterial = new THREE.MeshToonMaterial({
  color: 0x44aa88
});

// Custom gradient for 5 distinct tones
const gradientTexture = new THREE.DataTexture(
  new Uint8Array([0, 64, 128, 192, 255]),
  5, 1,
  THREE.RedFormat
);
gradientTexture.minFilter = THREE.NearestFilter;
gradientTexture.magFilter = THREE.NearestFilter;
gradientTexture.needsUpdate = true;

const customToon = new THREE.MeshToonMaterial({
  color: 0xff6633,
  gradientMap: gradientTexture
});
```

**Important:** The gradient texture must use `NearestFilter` for minFilter and magFilter to maintain hard edges between tones. Using linear filtering blends the steps together, defeating the toon effect.

**Properties:**
- `color`: Base color
- `map`: Color texture
- `gradientMap`: 1D gradient texture for tone steps (null uses default 3-tone)
- `normalMap`: Surface detail mapping
- `emissive` / `emissiveMap`: Self-illumination
- `alphaMap` / `transparent`: Transparency support

### MeshMatcapMaterial

MeshMatcapMaterial (Material Capture) uses a single spherical texture to define both the surface material appearance and lighting. The texture is sampled using the surface normal in view space, which means lighting is fixed relative to the camera and never changes as the camera moves.

This produces complex, realistic-looking lighting with zero actual light objects in the scene. It is popular for sculpting previews, model viewers, and stylized rendering.

```javascript
import * as THREE from 'three';

const loader = new THREE.TextureLoader();

// Load a matcap texture (spherical image of a lit material)
const matcapTexture = loader.load('matcap-gold.png');
matcapTexture.colorSpace = THREE.SRGBColorSpace;

const matcapMaterial = new THREE.MeshMatcapMaterial({
  matcap: matcapTexture
});

// Matcap does not require any lights in the scene
const mesh = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1, 0.4, 128, 32),
  matcapMaterial
);
scene.add(mesh);
// No lights needed
```

**Advantages:**
- No lights required in the scene
- Very fast rendering (single texture lookup per fragment)
- Rich, complex visual appearance from a single texture
- Thousands of free matcap textures available online

**Limitations:**
- Lighting is view-dependent and camera-locked
- Cannot cast or receive shadows
- No environment reflections
- Limited to the visual complexity captured in the matcap texture

### MeshNormalMaterial

MeshNormalMaterial maps the surface normal direction to RGB colors, creating a rainbow-like visualization. It is primarily used for debugging geometry -- verifying normal directions, checking UV unwrapping, and spotting mesh artifacts.

```javascript
import * as THREE from 'three';

const normalMaterial = new THREE.MeshNormalMaterial({
  flatShading: false,  // true to see face normals, false for vertex normals
  wireframe: false
});

// Useful for debugging imported models
const debugMesh = new THREE.Mesh(importedGeometry, normalMaterial);
scene.add(debugMesh);
```

The color mapping follows the convention:
- **Red** channel = X normal component (left/right)
- **Green** channel = Y normal component (up/down)
- **Blue** channel = Z normal component (forward/backward)

### MeshLambertMaterial

MeshLambertMaterial implements the Lambertian reflectance model, computing lighting per vertex rather than per pixel. This makes it significantly faster than MeshStandardMaterial but less visually accurate, especially on low-polygon geometry.

```javascript
import * as THREE from 'three';

// Fast, basic lit material
const lambert = new THREE.MeshLambertMaterial({
  color: 0x88aacc,
  emissive: 0x000000,
  map: colorTexture
});

// With environment reflection (cube map)
const reflectiveLambert = new THREE.MeshLambertMaterial({
  color: 0xffffff,
  envMap: cubeTexture,
  reflectivity: 0.8,
  combine: THREE.MixOperation
});
```

**Use cases:**
- Large scenes with many objects where per-pixel lighting is too expensive
- Mobile or low-power devices
- Objects far from the camera where lighting quality is less noticeable
- Backgrounds or secondary objects

### MeshPhongMaterial

MeshPhongMaterial extends the Lambert model with specular highlights using the Blinn-Phong shading model. It computes lighting per pixel, producing smoother highlights than Lambert but at higher cost. It is still faster than MeshStandardMaterial.

```javascript
import * as THREE from 'three';

const phong = new THREE.MeshPhongMaterial({
  color: 0x44aa88,
  specular: 0xffffff,   // Specular highlight color
  shininess: 100,        // Sharpness of the highlight (higher = sharper)
  flatShading: false
});

// Glossy plastic look
const glossyPlastic = new THREE.MeshPhongMaterial({
  color: 0xcc0000,
  specular: 0x333333,
  shininess: 50,
  map: colorTexture
});
```

**Phong vs Standard comparison:**
- Phong uses `shininess` (0-1000), Standard uses `roughness` (0-1)
- Phong uses `specular` color, Standard uses environment-based reflections
- Phong does not conserve energy (highlights can add brightness), Standard does
- Phong is 2-3x faster per pixel than Standard

### MeshBasicMaterial

MeshBasicMaterial renders flat colors with no lighting calculations at all. It is the fastest material and is useful for UI overlays, wireframes, billboards, and any surface that should not be affected by lights.

```javascript
import * as THREE from 'three';

// Flat unlit color
const basic = new THREE.MeshBasicMaterial({
  color: 0x00ff00
});

// Textured without lighting
const texturedBasic = new THREE.MeshBasicMaterial({
  map: texture,
  transparent: true,
  alphaMap: alphaTexture,
  side: THREE.DoubleSide
});

// Wireframe mode
const wireframe = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  wireframe: true
});
```

### LineBasicMaterial and LineDashedMaterial

Materials for rendering `THREE.Line`, `THREE.LineSegments`, and `THREE.LineLoop` objects.

```javascript
import * as THREE from 'three';

// Solid line
const lineMaterial = new THREE.LineBasicMaterial({
  color: 0x00ff00,
  linewidth: 1   // Note: linewidth > 1 only works on some platforms
});

// Dashed line
const dashedMaterial = new THREE.LineDashedMaterial({
  color: 0xff0000,
  dashSize: 0.3,
  gapSize: 0.1,
  scale: 1
});

const points = [
  new THREE.Vector3(-2, 0, 0),
  new THREE.Vector3(0, 2, 0),
  new THREE.Vector3(2, 0, 0)
];
const geometry = new THREE.BufferGeometry().setFromPoints(points);

const solidLine = new THREE.Line(geometry, lineMaterial);
const dashedLine = new THREE.Line(geometry.clone(), dashedMaterial);
dashedLine.computeLineDistances(); // Required for dashes to work
```

### PointsMaterial

Material for rendering `THREE.Points` (particle systems).

```javascript
import * as THREE from 'three';

const pointsMaterial = new THREE.PointsMaterial({
  color: 0xffaa00,
  size: 0.1,
  sizeAttenuation: true,     // Size decreases with distance
  map: particleTexture,
  transparent: true,
  alphaMap: alphaTexture,
  depthWrite: false,         // Prevents z-fighting artifacts
  blending: THREE.AdditiveBlending
});

const particleGeometry = new THREE.BufferGeometry();
const positions = new Float32Array(1000 * 3);
for (let i = 0; i < positions.length; i++) {
  positions[i] = (Math.random() - 0.5) * 10;
}
particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

const particles = new THREE.Points(particleGeometry, pointsMaterial);
scene.add(particles);
```

### SpriteMaterial

Material for `THREE.Sprite` objects, which are camera-facing quads. Useful for labels, billboards, lens flares, and 2D elements in 3D space.

```javascript
import * as THREE from 'three';

const spriteMaterial = new THREE.SpriteMaterial({
  map: iconTexture,
  color: 0xffffff,
  transparent: true,
  sizeAttenuation: true  // false for screen-space fixed size
});

const sprite = new THREE.Sprite(spriteMaterial);
sprite.position.set(0, 3, 0);
sprite.scale.set(1, 1, 1);
scene.add(sprite);
```

## Complete Code Examples

### Example 1: Material Comparison Gallery

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222222);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 4, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Lights for lit materials
const dirLight = new THREE.DirectionalLight(0xffffff, 2);
dirLight.position.set(5, 5, 5);
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0x404040, 1));

const geometry = new THREE.TorusKnotGeometry(0.7, 0.25, 100, 16);

// Row of different material types
const materials = [
  { name: 'Basic', mat: new THREE.MeshBasicMaterial({ color: 0x44aa88 }) },
  { name: 'Lambert', mat: new THREE.MeshLambertMaterial({ color: 0x44aa88 }) },
  { name: 'Phong', mat: new THREE.MeshPhongMaterial({ color: 0x44aa88, shininess: 80 }) },
  { name: 'Standard', mat: new THREE.MeshStandardMaterial({ color: 0x44aa88, roughness: 0.3 }) },
  { name: 'Toon', mat: new THREE.MeshToonMaterial({ color: 0x44aa88 }) },
  { name: 'Normal', mat: new THREE.MeshNormalMaterial() },
];

materials.forEach((item, i) => {
  const mesh = new THREE.Mesh(geometry, item.mat);
  mesh.position.x = (i - 2.5) * 2.5;
  scene.add(mesh);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Cel-Shaded Character Style

```javascript
import * as THREE from 'three';

// Create custom gradient textures for different toon looks
function createGradient(steps) {
  const data = new Uint8Array(steps);
  for (let i = 0; i < steps; i++) {
    data[i] = Math.round((i / (steps - 1)) * 255);
  }
  const texture = new THREE.DataTexture(data, steps, 1, THREE.RedFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

const twoTone = createGradient(2);    // Hard shadow / lit split
const threeTone = createGradient(3);  // Shadow / mid / highlight
const fiveTone = createGradient(5);   // Smooth-ish cel shading

// Skin toon material
const skinMat = new THREE.MeshToonMaterial({
  color: 0xeebb99,
  gradientMap: threeTone
});

// Cloth toon material
const clothMat = new THREE.MeshToonMaterial({
  color: 0x3355aa,
  gradientMap: twoTone
});

// Hair toon material (with emissive rim)
const hairMat = new THREE.MeshToonMaterial({
  color: 0x332211,
  gradientMap: threeTone,
  emissive: 0x111100,
  emissiveIntensity: 0.3
});

// Outline effect using inverted hull method
function createOutline(mesh, thickness = 0.03) {
  const outlineMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    side: THREE.BackSide
  });
  const outlineMesh = new THREE.Mesh(mesh.geometry.clone(), outlineMat);

  // Scale normals outward for outline thickness
  const posAttr = outlineMesh.geometry.attributes.position;
  const normalAttr = outlineMesh.geometry.attributes.normal;
  for (let i = 0; i < posAttr.count; i++) {
    posAttr.setX(i, posAttr.getX(i) + normalAttr.getX(i) * thickness);
    posAttr.setY(i, posAttr.getY(i) + normalAttr.getY(i) * thickness);
    posAttr.setZ(i, posAttr.getZ(i) + normalAttr.getZ(i) * thickness);
  }

  mesh.add(outlineMesh);
  return outlineMesh;
}

const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 32), skinMat);
createOutline(sphere, 0.03);
scene.add(sphere);
```

### Example 3: Matcap Model Viewer

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x333333);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1, 3);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

const loader = new THREE.TextureLoader();

// Load multiple matcap textures for switching
const matcapTextures = {
  gold: loader.load('matcap-gold.png'),
  silver: loader.load('matcap-silver.png'),
  clay: loader.load('matcap-clay.png'),
  red: loader.load('matcap-red.png'),
};

Object.values(matcapTextures).forEach(tex => {
  tex.colorSpace = THREE.SRGBColorSpace;
});

let currentMatcap = 'gold';
const matcapMaterial = new THREE.MeshMatcapMaterial({
  matcap: matcapTextures[currentMatcap]
});

// Load a 3D model and apply matcap material
const gltfLoader = new GLTFLoader();
gltfLoader.load('model.glb', (gltf) => {
  gltf.scene.traverse((child) => {
    if (child.isMesh) {
      child.material = matcapMaterial;
    }
  });
  scene.add(gltf.scene);
});

// Switch matcap on keypress
window.addEventListener('keydown', (e) => {
  const keys = { '1': 'gold', '2': 'silver', '3': 'clay', '4': 'red' };
  if (keys[e.key]) {
    currentMatcap = keys[e.key];
    matcapMaterial.matcap = matcapTextures[currentMatcap];
    matcapMaterial.needsUpdate = true;
  }
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Choose materials based on visual target, not feature set.** If your scene is stylized, use MeshToonMaterial or MeshMatcapMaterial. Do not default to MeshStandardMaterial for everything.

2. **Use MeshMatcapMaterial when lights are not needed.** For model viewers, sculpting previews, or fixed-lighting scenarios, matcap provides rich visuals with zero lighting cost.

3. **Create gradient textures at appropriate resolution.** Toon materials only need tiny gradient textures (2-8 pixels wide). Larger textures waste memory with no visual benefit.

4. **Always use NearestFilter for toon gradients.** Linear filtering destroys the discrete banding effect that makes toon shading distinctive.

5. **Use MeshLambertMaterial for massive scene counts.** When rendering thousands of objects (city buildings, vegetation), per-vertex Lambert shading provides acceptable quality at a fraction of the cost.

6. **Consider MeshNormalMaterial for debugging.** Before applying final materials, render with MeshNormalMaterial to verify normals, check for flipped faces, and validate geometry quality.

7. **Combine toon materials with outline effects.** Cel-shaded visuals look best with visible outlines. The inverted hull method (rendering back faces slightly scaled up) is a common approach.

## Common Pitfalls

1. **Using linear filtering on toon gradient maps.** This blends the color steps into a smooth gradient, making the toon material look identical to Lambert. Always set both filters to `NearestFilter`.

2. **Expecting matcap lighting to change.** Matcap lighting is baked into the texture and fixed relative to the camera. Rotating the scene does not change the lighting direction. This is by design.

3. **Assuming linewidth works cross-platform.** `LineBasicMaterial.linewidth` only works on some WebGL implementations. For thick lines, use libraries like `THREE.Line2` from the examples.

4. **Forgetting computeLineDistances() for dashed lines.** LineDashedMaterial requires calling `line.computeLineDistances()` on the line object. Without this call, dashes do not render.

5. **Using MeshPhongMaterial for realistic rendering.** Phong highlights are not energy-conserving and do not interact correctly with environment maps. Use MeshStandardMaterial for physically plausible results.

6. **Setting depthWrite true on additive particle materials.** Particles with additive blending should have `depthWrite: false` to prevent visual artifacts where particles occlude each other.

## Performance Considerations

- Material render cost ranking (fastest to slowest): MeshBasicMaterial > MeshLambertMaterial > MeshToonMaterial > MeshPhongMaterial > MeshMatcapMaterial > MeshNormalMaterial > MeshStandardMaterial > MeshPhysicalMaterial.
- MeshLambertMaterial computes lighting per vertex, which means it scales with vertex count rather than pixel count. For distant objects with many pixels but few vertices, it is dramatically faster than per-pixel materials.
- MeshMatcapMaterial requires no lights in the scene, eliminating all light calculation overhead. However, it still performs a texture lookup per fragment.
- MeshToonMaterial has similar cost to MeshPhongMaterial since it uses the same Phong lighting model with an additional gradient map lookup.
- PointsMaterial with `sizeAttenuation: false` is faster since it skips distance-based size calculations.
- For very large scenes with mixed detail levels, consider LOD systems that switch from MeshStandardMaterial (close) to MeshLambertMaterial (medium) to MeshBasicMaterial (far).

## References

- [Three.js Materials Guide - Three.js Journey](https://threejs-journey.com/lessons/materials)
- [Comprehensive Materials Guide - ChrisCourses](https://chriscourses.com/blog/a-comprehensive-guide-to-materials-in-threejs)
- [MeshToonMaterial Tutorial - SBCode](https://sbcode.net/threejs/meshtoonmaterial/)
- [MeshMatcapMaterial Tutorial - SBCode](https://sbcode.net/threejs/meshmatcapmaterial/)
- [Matcap Material - Dustin Pfister](https://dustinpfister.github.io/2023/08/10/threejs-matcap-material/)
- [Custom Toon Shader - Maya NDLJK](https://www.maya-ndljk.com/blog/threejs-basic-toon-shader)
- [Materials Overview - Medium](https://medium.com/@526482943/an-article-to-understand-the-materials-in-three-js-41af75e22fa0)

## Related Topics

- [Standard and Physical Materials](./standard-and-physical-materials.md)
- [Material Performance](./material-performance.md)
- [Texture Types Complete](../07-textures-and-uv-mapping/texture-types-complete.md)
- [Procedural Textures](../07-textures-and-uv-mapping/procedural-textures.md)

# Standard and Physical Materials
> Category: 04 - Materials and PBR | Difficulty: Intermediate | Three.js r170+

## Overview

MeshStandardMaterial and MeshPhysicalMaterial are the two primary physically-based rendering (PBR) materials in Three.js. PBR is a rendering approach that attempts to simulate how light interacts with surfaces in the real world, producing more realistic results than older shading models like Phong or Lambert.

MeshStandardMaterial implements the core metallic-roughness PBR workflow, providing a good balance between visual quality and performance. MeshPhysicalMaterial extends it with additional advanced properties like clearcoat, transmission, and sheen, at the cost of higher shader complexity.

Understanding when to use each material -- and how to configure their properties -- is essential for creating realistic 3D scenes. Most production applications use MeshStandardMaterial as the default and only switch to MeshPhysicalMaterial when specific advanced effects are needed.

## Prerequisites

- Basic understanding of Three.js scenes, cameras, and renderers
- Familiarity with mesh creation and geometry
- Understanding of basic lighting concepts (directional, point, ambient lights)
- Knowledge of how textures are loaded with TextureLoader

## Core Concepts

### The Metallic-Roughness Workflow

PBR in Three.js uses the metallic-roughness model, which classifies surfaces along two primary axes:

**Metalness** (0.0 to 1.0): Determines whether a surface behaves like a dielectric (non-metal, 0.0) or a conductor (metal, 1.0). Metals reflect light differently -- they tint reflections with their base color and have no diffuse component.

**Roughness** (0.0 to 1.0): Controls micro-surface detail. A roughness of 0.0 produces a perfect mirror reflection, while 1.0 creates a completely diffuse surface with no visible reflections.

```javascript
import * as THREE from 'three';

// Smooth gold metal
const gold = new THREE.MeshStandardMaterial({
  color: 0xffd700,
  metalness: 1.0,
  roughness: 0.2
});

// Rough plastic
const plastic = new THREE.MeshStandardMaterial({
  color: 0xcc3333,
  metalness: 0.0,
  roughness: 0.7
});

// Polished wood
const wood = new THREE.MeshStandardMaterial({
  color: 0x8b4513,
  metalness: 0.0,
  roughness: 0.4
});
```

### MeshStandardMaterial Properties

MeshStandardMaterial provides the full set of standard PBR properties:

```javascript
const material = new THREE.MeshStandardMaterial({
  // Base properties
  color: 0xffffff,           // Base color (albedo)
  map: colorTexture,         // Color/albedo texture map

  // PBR core
  metalness: 0.0,            // 0 = dielectric, 1 = metal
  metalnessMap: metalTex,    // Per-pixel metalness
  roughness: 0.5,            // 0 = smooth, 1 = rough
  roughnessMap: roughTex,    // Per-pixel roughness

  // Normal mapping
  normalMap: normalTex,      // Surface detail without geometry
  normalMapType: THREE.TangentSpaceNormalMap,
  normalScale: new THREE.Vector2(1, 1),

  // Displacement
  displacementMap: dispTex,  // Actual vertex displacement
  displacementScale: 0.1,
  displacementBias: 0.0,

  // Ambient occlusion
  aoMap: aoTex,              // Pre-baked ambient shadows
  aoMapIntensity: 1.0,       // Requires UV2 channel

  // Emissive
  emissive: 0x000000,        // Self-illumination color
  emissiveMap: emissiveTex,
  emissiveIntensity: 1.0,

  // Alpha
  alphaMap: alphaTex,        // Per-pixel opacity
  transparent: true,

  // Environment
  envMap: envTexture,        // Reflection environment map
  envMapIntensity: 1.0,      // Reflection strength

  // Light map
  lightMap: lightTex,        // Pre-baked lighting (requires UV2)
  lightMapIntensity: 1.0,

  // Other
  flatShading: false,        // Flat vs smooth normals
  wireframe: false,
  side: THREE.FrontSide,     // FrontSide, BackSide, DoubleSide
  fog: true                  // Whether fog affects this material
});
```

### MeshPhysicalMaterial Properties

MeshPhysicalMaterial inherits all MeshStandardMaterial properties and adds:

```javascript
const material = new THREE.MeshPhysicalMaterial({
  // All MeshStandardMaterial properties, plus:

  // Clearcoat - additional reflective layer
  clearcoat: 0.0,            // 0 = none, 1 = full clearcoat
  clearcoatRoughness: 0.0,
  clearcoatMap: null,
  clearcoatRoughnessMap: null,
  clearcoatNormalMap: null,
  clearcoatNormalScale: new THREE.Vector2(1, 1),

  // Sheen - soft surface highlights (velvet, fabric)
  sheen: 0.0,
  sheenRoughness: 1.0,
  sheenColor: new THREE.Color(0x000000),
  sheenColorMap: null,
  sheenRoughnessMap: null,

  // Transmission - transparency with refraction (glass)
  transmission: 0.0,         // 0 = opaque, 1 = fully transmissive
  transmissionMap: null,
  thickness: 0.0,            // Volume thickness for refraction
  thicknessMap: null,
  attenuationColor: new THREE.Color(0xffffff),
  attenuationDistance: Infinity,

  // IOR - index of refraction
  ior: 1.5,                  // 1.0 to 2.333

  // Iridescence - rainbow thin-film effect
  iridescence: 0.0,
  iridescenceIOR: 1.3,
  iridescenceThicknessRange: [100, 400],
  iridescenceMap: null,
  iridescenceThicknessMap: null,

  // Anisotropy - directional roughness
  anisotropy: 0.0,
  anisotropyRotation: 0.0,
  anisotropyMap: null,

  // Specular
  specularIntensity: 1.0,
  specularIntensityMap: null,
  specularColor: new THREE.Color(0xffffff),
  specularColorMap: null,

  // Reflectivity (non-metallic surfaces)
  reflectivity: 0.5          // 0 to 1, maps to IOR range
});
```

### Environment Maps for Reflections

Both materials benefit significantly from environment maps. Without an environment map, reflective surfaces appear black since there is nothing to reflect:

```javascript
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const pmremGenerator = new THREE.PMREMGenerator(renderer);
pmremGenerator.compileEquirectangularShader();

new RGBELoader().load('environment.hdr', (hdrTexture) => {
  const envMap = pmremGenerator.fromEquirectangular(hdrTexture).texture;
  scene.environment = envMap; // Apply to all PBR materials
  scene.background = envMap;  // Optional: use as background
  hdrTexture.dispose();
  pmremGenerator.dispose();
});
```

### Material Comparison Table

| Feature | MeshStandardMaterial | MeshPhysicalMaterial |
|---------|---------------------|---------------------|
| Metalness/Roughness | Yes | Yes |
| Normal Maps | Yes | Yes |
| Displacement Maps | Yes | Yes |
| AO Maps | Yes | Yes |
| Emissive Maps | Yes | Yes |
| Environment Maps | Yes | Yes |
| Clearcoat | No | Yes |
| Sheen | No | Yes |
| Transmission | No | Yes |
| Iridescence | No | Yes |
| Anisotropy | No | Yes |
| Specular Control | No | Yes |
| Relative GPU Cost | 1x | 1.5x - 2x |

## Complete Code Examples

### Example 1: PBR Material Gallery

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Load environment map
const pmrem = new THREE.PMREMGenerator(renderer);
new RGBELoader().load('studio_small.hdr', (texture) => {
  const envMap = pmrem.fromEquirectangular(texture).texture;
  scene.environment = envMap;
  scene.background = new THREE.Color(0x111111);
  texture.dispose();
  pmrem.dispose();
});

// Create material samples
const materials = [
  { name: 'Chrome', props: { color: 0xcccccc, metalness: 1.0, roughness: 0.05 } },
  { name: 'Brushed Steel', props: { color: 0x888888, metalness: 1.0, roughness: 0.4 } },
  { name: 'Rubber', props: { color: 0x222222, metalness: 0.0, roughness: 0.9 } },
  { name: 'Ceramic', props: { color: 0xffeedd, metalness: 0.0, roughness: 0.2 } },
  { name: 'Copper', props: { color: 0xb87333, metalness: 1.0, roughness: 0.3 } },
];

const geometry = new THREE.SphereGeometry(0.8, 64, 64);
materials.forEach((mat, i) => {
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial(mat.props)
  );
  mesh.position.x = (i - 2) * 2;
  scene.add(mesh);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Car Paint with Clearcoat

```javascript
import * as THREE from 'three';

// Car paint: colored base with clearcoat on top
const carPaint = new THREE.MeshPhysicalMaterial({
  color: 0x0033aa,
  metalness: 0.9,
  roughness: 0.5,
  clearcoat: 1.0,
  clearcoatRoughness: 0.03,
  envMapIntensity: 1.2
});

// Carbon fiber: anisotropic reflections
const carbonFiber = new THREE.MeshPhysicalMaterial({
  color: 0x111111,
  metalness: 0.0,
  roughness: 0.4,
  clearcoat: 1.0,
  clearcoatRoughness: 0.1,
  anisotropy: 0.8,
  anisotropyRotation: Math.PI / 4
});

// Headlight lens: transmissive with IOR
const headlightLens = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  metalness: 0.0,
  roughness: 0.0,
  transmission: 1.0,
  thickness: 0.5,
  ior: 1.52,
  envMapIntensity: 1.0
});

const body = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 64), carPaint);
const detail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), carbonFiber);
const lens = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 32), headlightLens);

detail.position.set(2, 0, 0);
lens.position.set(-2, 0, 0);

scene.add(body, detail, lens);
```

### Example 3: Textured PBR Material with All Maps

```javascript
import * as THREE from 'three';

const loader = new THREE.TextureLoader();

// Load PBR texture set (e.g., from ambientcg.com)
const colorMap = loader.load('textures/brick/color.jpg');
const normalMap = loader.load('textures/brick/normal.jpg');
const roughnessMap = loader.load('textures/brick/roughness.jpg');
const aoMap = loader.load('textures/brick/ao.jpg');
const displacementMap = loader.load('textures/brick/displacement.jpg');

// Set texture properties
[colorMap, normalMap, roughnessMap, aoMap, displacementMap].forEach(tex => {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
});
colorMap.colorSpace = THREE.SRGBColorSpace;

// Create material with full texture set
const brickMaterial = new THREE.MeshStandardMaterial({
  map: colorMap,
  normalMap: normalMap,
  normalScale: new THREE.Vector2(1.0, 1.0),
  roughnessMap: roughnessMap,
  aoMap: aoMap,
  aoMapIntensity: 1.5,
  displacementMap: displacementMap,
  displacementScale: 0.05
});

// Geometry needs enough subdivisions for displacement
const geometry = new THREE.PlaneGeometry(4, 4, 256, 256);

// AO map requires UV2 channel -- copy UV1 to UV2
geometry.setAttribute('uv2',
  new THREE.BufferAttribute(geometry.attributes.uv.array, 2)
);

const wall = new THREE.Mesh(geometry, brickMaterial);
scene.add(wall);
```

## Best Practices

1. **Start with MeshStandardMaterial.** Only upgrade to MeshPhysicalMaterial when you need clearcoat, transmission, sheen, iridescence, or anisotropy. The simpler material compiles faster and renders faster.

2. **Always provide an environment map.** PBR materials without environment maps look flat and unrealistic. Use `scene.environment` to apply an env map globally.

3. **Use texture maps instead of uniform values.** A roughnessMap with varying values looks far more realistic than a single roughness float across an entire surface.

4. **Set colorSpace correctly.** Color/albedo maps and emissive maps should use `THREE.SRGBColorSpace`. Normal maps, roughness maps, metalness maps, and AO maps should use the default linear color space.

5. **Keep metalness binary when possible.** Real-world materials are usually either metal (1.0) or non-metal (0.0). Values between 0 and 1 are mainly useful for transitions or rust effects on metalness maps.

6. **Use tone mapping.** Enable `renderer.toneMapping = THREE.ACESFilmicToneMapping` for realistic HDR-to-LDR conversion. PBR materials are designed for HDR rendering pipelines.

7. **Provide UV2 for AO and light maps.** These texture channels require a second UV set. Copy UV1 to UV2 for simple geometries, or create custom UV2 for complex models.

## Common Pitfalls

1. **Forgetting environment maps.** Without an environment map, metallic surfaces appear pure black because there is nothing to reflect. This is the most common mistake with PBR materials.

2. **Wrong color space on textures.** Loading a normal map with `SRGBColorSpace` (or a color map without it) produces incorrect results. Only color and emissive maps should be sRGB.

3. **Using transparency instead of transmission.** For glass-like materials, use `transmission` on MeshPhysicalMaterial instead of `transparent: true` with low `opacity`. Transmission produces physically correct refraction.

4. **Setting metalness to 0.5.** Intermediate metalness values do not represent "semi-metallic" surfaces. They produce unrealistic results. Use a metalness map for transitions between metal and non-metal regions.

5. **Missing UV2 for AO maps.** If you set an `aoMap` but do not provide a `uv2` attribute on the geometry, the AO map will not be applied and no error is shown.

6. **Displacement without sufficient geometry.** Displacement maps move vertices. A `PlaneGeometry(1, 1, 1, 1)` has only 4 vertices and cannot show displacement detail. Use high subdivision counts (128+).

7. **Not disposing materials.** When removing meshes from the scene, call `material.dispose()` to free GPU memory. This also applies to all texture maps assigned to the material.

## Performance Considerations

- MeshStandardMaterial compiles approximately 1.5x faster than MeshPhysicalMaterial and renders faster per fragment.
- Share materials between meshes when they have identical properties. Three.js caches shader programs, so identical materials reuse the same compiled program.
- Use `material.needsUpdate = false` after initial setup. Setting it to `true` forces recompilation.
- Reduce texture resolution for properties that do not require fine detail (roughness, metalness, AO can often be 1/4 resolution of the color map).
- The material performance hierarchy from fastest to slowest: MeshBasicMaterial > MeshLambertMaterial > MeshPhongMaterial > MeshStandardMaterial > MeshPhysicalMaterial.
- Consider using `renderer.compile(scene, camera)` to pre-compile all materials before the first render, avoiding frame drops during initial display.

## References

- [Three.js MeshStandardMaterial Documentation](https://threejs.org/docs/#api/en/materials/MeshStandardMaterial)
- [Three.js MeshPhysicalMaterial Documentation](https://threejs.org/docs/#api/en/materials/MeshPhysicalMaterial)
- [MeshStandardMaterial Tutorial - SBCode](https://sbcode.net/threejs/meshstandardmaterial/)
- [MeshPhysicalMaterial Tutorial - TutorialsPoint](https://www.tutorialspoint.com/threejs/threejs_meshphysicalmaterial.htm)
- [PBR Textures with Three.js - Medium](https://medium.com/@Makoto_29712/experimenting-with-pbr-textures-usingthree-js-a25aad28ed65)
- [Comprehensive Guide to Materials - ChrisCourses](https://chriscourses.com/blog/a-comprehensive-guide-to-materials-in-threejs)

## Related Topics

- [Advanced PBR Properties](./advanced-pbr-properties.md)
- [Material Performance](./material-performance.md)
- [Toon and Specialty Materials](./toon-and-specialty-materials.md)
- [Texture Types Complete](../07-textures-and-uv-mapping/texture-types-complete.md)
- [Skyboxes and HDRI](../08-environment-and-atmosphere/skyboxes-and-hdri.md)

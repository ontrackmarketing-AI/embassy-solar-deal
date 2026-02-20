# Advanced PBR Properties
> Category: 04 - Materials and PBR | Difficulty: Advanced | Three.js r170+

## Overview

MeshPhysicalMaterial extends MeshStandardMaterial with a suite of advanced physically-based rendering properties that simulate complex real-world surface phenomena. These include clearcoat for lacquered surfaces, sheen for fabrics, transmission for glass and liquids, iridescence for soap bubbles and oil films, and anisotropy for brushed metals and hair.

Each of these properties adds additional shader complexity, so they should be enabled selectively. Three.js is designed so that unused physical properties incur minimal overhead -- the shader compiler strips out branches that are not active. However, enabling multiple advanced properties simultaneously increases fragment shader cost significantly.

This reference covers every advanced property on MeshPhysicalMaterial with practical examples showing how to create realistic materials for common use cases like automotive paint, glass, fabric, gemstones, and CD/DVD surfaces.

## Prerequisites

- Understanding of MeshStandardMaterial (metalness, roughness, environment maps)
- Familiarity with texture loading and UV mapping
- Basic knowledge of how light interacts with surfaces (reflection, refraction, absorption)
- A scene with an HDR environment map for realistic reflections

## Core Concepts

### Clearcoat

Clearcoat simulates a transparent, reflective layer on top of the base material -- like a layer of lacquer, varnish, or automotive clear coat. It adds a second specular lobe to the material with its own roughness value.

The clearcoat layer interacts with light independently from the base layer, producing a subtle dual-reflection effect that is essential for realistic car paint, polished wood, and coated surfaces.

```javascript
import * as THREE from 'three';

// Automotive red paint with clearcoat
const carPaint = new THREE.MeshPhysicalMaterial({
  color: 0xcc0000,
  metalness: 0.9,
  roughness: 0.5,
  clearcoat: 1.0,              // Full clearcoat layer
  clearcoatRoughness: 0.03,    // Very smooth top layer
});

// With clearcoat normal map for orange-peel texture
const detailedCarPaint = new THREE.MeshPhysicalMaterial({
  color: 0x0044aa,
  metalness: 0.9,
  roughness: 0.4,
  clearcoat: 1.0,
  clearcoatRoughness: 0.1,
  clearcoatNormalMap: orangePeelNormal,
  clearcoatNormalScale: new THREE.Vector2(0.3, 0.3)
});
```

**Properties:**
- `clearcoat` (0-1): Intensity of the clearcoat layer
- `clearcoatRoughness` (0-1): Roughness of the clearcoat layer
- `clearcoatMap`: Per-pixel clearcoat intensity texture
- `clearcoatRoughnessMap`: Per-pixel clearcoat roughness texture
- `clearcoatNormalMap`: Normal map for the clearcoat layer only (independent of base normal)
- `clearcoatNormalScale`: Scale of the clearcoat normal map

### Sheen

Sheen simulates the soft, grazing-angle highlight seen on fabrics like velvet, silk, and satin. Unlike specular highlights, sheen is strongest at glancing angles and gives surfaces a soft, luminous quality.

```javascript
// Velvet fabric
const velvet = new THREE.MeshPhysicalMaterial({
  color: 0x440022,
  metalness: 0.0,
  roughness: 1.0,
  sheen: 1.0,
  sheenRoughness: 0.4,
  sheenColor: new THREE.Color(0xff4488)
});

// Silk fabric
const silk = new THREE.MeshPhysicalMaterial({
  color: 0xeeddcc,
  metalness: 0.0,
  roughness: 0.6,
  sheen: 0.8,
  sheenRoughness: 0.2,
  sheenColor: new THREE.Color(0xffffff)
});
```

**Properties:**
- `sheen` (0-1): Intensity of the sheen layer
- `sheenRoughness` (0-1): Roughness of the sheen highlight
- `sheenColor`: Color tint of the sheen highlight
- `sheenColorMap`: Per-pixel sheen color texture
- `sheenRoughnessMap`: Per-pixel sheen roughness texture

### Transmission

Transmission enables physically-correct transparency with refraction. Unlike simple opacity (`transparent: true, opacity: 0.5`), transmission bends light through the surface according to the index of refraction (IOR), producing realistic glass, water, and crystal effects.

```javascript
// Clear glass
const glass = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  metalness: 0.0,
  roughness: 0.0,
  transmission: 1.0,
  thickness: 0.5,
  ior: 1.52,        // Standard glass IOR
  envMapIntensity: 1.0
});

// Frosted glass
const frostedGlass = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  metalness: 0.0,
  roughness: 0.3,      // Roughness blurs the refraction
  transmission: 1.0,
  thickness: 0.5,
  ior: 1.52
});

// Colored liquid (amber/whiskey)
const amber = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  metalness: 0.0,
  roughness: 0.0,
  transmission: 1.0,
  thickness: 2.0,
  ior: 1.36,
  attenuationColor: new THREE.Color(0xcc8833),
  attenuationDistance: 0.5    // Color absorption over distance
});
```

**Properties:**
- `transmission` (0-1): How much light passes through the surface
- `transmissionMap`: Per-pixel transmission texture
- `thickness` (0+): Assumed thickness of the volume (uniform for the whole mesh)
- `thicknessMap`: Per-pixel thickness texture
- `ior` (1.0-2.333): Index of refraction
- `attenuationColor`: Color that light absorbs as it travels through the volume
- `attenuationDistance`: Distance at which the attenuation color takes full effect

**Common IOR Values:**
| Material | IOR |
|----------|-----|
| Air | 1.0 |
| Water | 1.33 |
| Glass | 1.52 |
| Diamond | 2.42 |
| Crystal | 2.0 |
| Ice | 1.31 |
| Plastic | 1.46 |

### Iridescence

Iridescence simulates the rainbow-like color shifts seen on soap bubbles, oil films, beetle shells, and CDs/DVDs. This thin-film interference effect produces colors that change based on the viewing angle.

```javascript
// Soap bubble
const soapBubble = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  metalness: 0.0,
  roughness: 0.0,
  transmission: 0.95,
  thickness: 0.01,
  ior: 1.33,
  iridescence: 1.0,
  iridescenceIOR: 1.3,
  iridescenceThicknessRange: [200, 600]   // nm range
});

// CD/DVD surface
const cdSurface = new THREE.MeshPhysicalMaterial({
  color: 0xaaaaaa,
  metalness: 1.0,
  roughness: 0.15,
  iridescence: 1.0,
  iridescenceIOR: 2.0,
  iridescenceThicknessRange: [300, 500]
});

// Beetle shell
const beetleShell = new THREE.MeshPhysicalMaterial({
  color: 0x003300,
  metalness: 0.0,
  roughness: 0.3,
  clearcoat: 1.0,
  clearcoatRoughness: 0.05,
  iridescence: 0.8,
  iridescenceIOR: 1.8,
  iridescenceThicknessRange: [100, 500]
});
```

**Properties:**
- `iridescence` (0-1): Intensity of the iridescence effect
- `iridescenceIOR` (1.0-2.333): IOR of the thin-film layer
- `iridescenceThicknessRange` ([min, max]): Thickness range of the thin film in nanometers
- `iridescenceMap`: Per-pixel iridescence intensity texture
- `iridescenceThicknessMap`: Per-pixel thickness within the range

### Anisotropy

Anisotropy creates directional roughness, where reflections are stretched along one axis. This is essential for brushed metal, hair, carbon fiber, and vinyl records.

```javascript
// Brushed stainless steel
const brushedSteel = new THREE.MeshPhysicalMaterial({
  color: 0xaaaaaa,
  metalness: 1.0,
  roughness: 0.4,
  anisotropy: 1.0,
  anisotropyRotation: 0.0    // Aligned with tangent direction
});

// Vinyl record grooves
const vinyl = new THREE.MeshPhysicalMaterial({
  color: 0x111111,
  metalness: 0.0,
  roughness: 0.3,
  anisotropy: 0.8,
  anisotropyRotation: Math.PI / 2
});

// With anisotropy direction map
const hairMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x553311,
  metalness: 0.0,
  roughness: 0.5,
  anisotropy: 0.6,
  anisotropyMap: flowDirectionTexture  // RG channels encode direction
});
```

**Properties:**
- `anisotropy` (0-1): Strength of the anisotropic effect
- `anisotropyRotation` (radians): Rotation of the anisotropy direction
- `anisotropyMap`: Texture encoding anisotropy direction (RG channels)

### Specular Control

MeshPhysicalMaterial provides explicit control over specular reflections for non-metallic surfaces, beyond what the base `reflectivity` property offers:

```javascript
// Gem with high specular
const gem = new THREE.MeshPhysicalMaterial({
  color: 0x2244ff,
  metalness: 0.0,
  roughness: 0.0,
  transmission: 0.9,
  thickness: 1.0,
  ior: 2.4,
  specularIntensity: 1.0,
  specularColor: new THREE.Color(0xffffff)
});

// Skin with colored specular
const skin = new THREE.MeshPhysicalMaterial({
  color: 0xddaa88,
  metalness: 0.0,
  roughness: 0.7,
  specularIntensity: 0.3,
  specularColor: new THREE.Color(0xffccaa),
  sheen: 0.2,
  sheenRoughness: 0.8,
  sheenColor: new THREE.Color(0xffddbb)
});
```

**Properties:**
- `specularIntensity` (0-1): Strength of specular reflections
- `specularIntensityMap`: Per-pixel specular intensity
- `specularColor`: Color tint for specular reflections
- `specularColorMap`: Per-pixel specular color

## Complete Code Examples

### Example 1: Material Showcase Scene

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Load HDR environment
const pmrem = new THREE.PMREMGenerator(renderer);
new RGBELoader().load('studio.hdr', (texture) => {
  const envMap = pmrem.fromEquirectangular(texture).texture;
  scene.environment = envMap;
  scene.background = new THREE.Color(0x1a1a2e);
  texture.dispose();
  pmrem.dispose();
});

const geometry = new THREE.SphereGeometry(1, 128, 128);

// Row 1: Clearcoat variations
const clearcoatMaterials = [
  { clearcoat: 0.0, clearcoatRoughness: 0.0 },
  { clearcoat: 0.5, clearcoatRoughness: 0.0 },
  { clearcoat: 1.0, clearcoatRoughness: 0.0 },
  { clearcoat: 1.0, clearcoatRoughness: 0.3 },
  { clearcoat: 1.0, clearcoatRoughness: 0.8 },
];

clearcoatMaterials.forEach((props, i) => {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x0055aa,
    metalness: 0.8,
    roughness: 0.5,
    ...props
  });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set((i - 2) * 2.5, 3, 0);
  scene.add(mesh);
});

// Row 2: Transmission with varying IOR
const iorValues = [1.0, 1.2, 1.5, 1.8, 2.3];
iorValues.forEach((ior, i) => {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.0,
    roughness: 0.0,
    transmission: 1.0,
    thickness: 0.8,
    ior: ior
  });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set((i - 2) * 2.5, 0, 0);
  scene.add(mesh);
});

// Row 3: Iridescence variations
const iridMaterials = [
  { iridescence: 0.2 },
  { iridescence: 0.5 },
  { iridescence: 1.0 },
  { iridescence: 1.0, iridescenceIOR: 2.0 },
  { iridescence: 1.0, iridescenceThicknessRange: [50, 200] },
];

iridMaterials.forEach((props, i) => {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xcccccc,
    metalness: 0.5,
    roughness: 0.1,
    iridescenceIOR: 1.5,
    iridescenceThicknessRange: [200, 600],
    ...props
  });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set((i - 2) * 2.5, -3, 0);
  scene.add(mesh);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Glass Bottle with Colored Liquid

```javascript
import * as THREE from 'three';

// Outer glass bottle
const bottleGlass = new THREE.MeshPhysicalMaterial({
  color: 0xeeffee,
  metalness: 0.0,
  roughness: 0.05,
  transmission: 0.95,
  thickness: 0.3,
  ior: 1.52,
  specularIntensity: 1.0,
  specularColor: new THREE.Color(0xffffff),
  side: THREE.DoubleSide
});

// Liquid inside (wine)
const wine = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  metalness: 0.0,
  roughness: 0.0,
  transmission: 0.9,
  thickness: 3.0,
  ior: 1.34,
  attenuationColor: new THREE.Color(0x880022),
  attenuationDistance: 0.3,
  side: THREE.DoubleSide
});

// Cork stopper with sheen
const cork = new THREE.MeshPhysicalMaterial({
  color: 0xc4a663,
  metalness: 0.0,
  roughness: 0.9,
  sheen: 0.3,
  sheenRoughness: 0.8,
  sheenColor: new THREE.Color(0xddc088)
});

// Gold foil label
const goldFoil = new THREE.MeshPhysicalMaterial({
  color: 0xffd700,
  metalness: 1.0,
  roughness: 0.15,
  clearcoat: 0.5,
  clearcoatRoughness: 0.1
});
```

### Example 3: Animated Material Properties

```javascript
import * as THREE from 'three';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

const material = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  metalness: 0.0,
  roughness: 0.0
});

// GUI for real-time tweaking
const gui = new GUI();
const params = {
  color: '#ffffff',
  metalness: 0.0,
  roughness: 0.0,
  clearcoat: 0.0,
  clearcoatRoughness: 0.0,
  sheen: 0.0,
  sheenRoughness: 0.5,
  sheenColor: '#ffffff',
  transmission: 0.0,
  thickness: 1.0,
  ior: 1.5,
  iridescence: 0.0,
  iridescenceIOR: 1.5,
  anisotropy: 0.0,
  anisotropyRotation: 0.0
};

const base = gui.addFolder('Base');
base.addColor(params, 'color').onChange(v => material.color.set(v));
base.add(params, 'metalness', 0, 1).onChange(v => material.metalness = v);
base.add(params, 'roughness', 0, 1).onChange(v => material.roughness = v);

const cc = gui.addFolder('Clearcoat');
cc.add(params, 'clearcoat', 0, 1).onChange(v => material.clearcoat = v);
cc.add(params, 'clearcoatRoughness', 0, 1).onChange(v => material.clearcoatRoughness = v);

const sh = gui.addFolder('Sheen');
sh.add(params, 'sheen', 0, 1).onChange(v => material.sheen = v);
sh.add(params, 'sheenRoughness', 0, 1).onChange(v => material.sheenRoughness = v);
sh.addColor(params, 'sheenColor').onChange(v => material.sheenColor.set(v));

const tr = gui.addFolder('Transmission');
tr.add(params, 'transmission', 0, 1).onChange(v => material.transmission = v);
tr.add(params, 'thickness', 0, 5).onChange(v => material.thickness = v);
tr.add(params, 'ior', 1.0, 2.333).onChange(v => material.ior = v);

const ir = gui.addFolder('Iridescence');
ir.add(params, 'iridescence', 0, 1).onChange(v => material.iridescence = v);
ir.add(params, 'iridescenceIOR', 1.0, 2.333).onChange(v => material.iridescenceIOR = v);

const an = gui.addFolder('Anisotropy');
an.add(params, 'anisotropy', 0, 1).onChange(v => material.anisotropy = v);
an.add(params, 'anisotropyRotation', 0, Math.PI * 2).onChange(v => material.anisotropyRotation = v);

const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.5, 128, 128), material);
scene.add(mesh);
```

## Best Practices

1. **Enable only the properties you need.** Each advanced property (clearcoat, sheen, transmission, iridescence, anisotropy) adds shader instructions. The compiler prunes unused branches, but setting a property to a non-zero value activates it.

2. **Use clearcoat for layered surfaces.** Car paint, varnished wood, and coated plastics all benefit from clearcoat. It is computationally cheaper than faking the effect with post-processing.

3. **Prefer transmission over opacity for glass.** Transmission produces proper refraction and energy conservation. Setting `transparent: true` with low opacity just blends colors without any physical basis.

4. **Set thickness appropriately for transmission.** The thickness property controls how much the refraction offset is. For thin objects like windows, use small values (0.1-0.5). For solid objects like glass balls, use larger values.

5. **Use attenuation for colored volumes.** For colored glass, whiskey, or gemstones, set `attenuationColor` and `attenuationDistance` instead of tinting the base `color`. This produces physically correct volume absorption.

6. **Combine clearcoat with iridescence for realistic coatings.** Many real-world iridescent surfaces (beetle shells, oil-coated metals) also have a clear, reflective top layer.

7. **Pair anisotropy with appropriate normal maps.** For brushed metal, use a flow-direction normal map alongside the anisotropy property for maximum realism.

## Common Pitfalls

1. **Using transmission without an environment map.** Transmission requires something to refract. Without background geometry or an environment map, transmissive surfaces appear nearly invisible.

2. **Setting iridescenceThicknessRange too narrow.** A very narrow range (e.g., [300, 310]) produces a single dominant color instead of a rainbow effect. Use wider ranges for more color variation.

3. **Anisotropy artifacts on low-poly geometry.** Anisotropy requires smooth, well-defined tangent vectors. Low-polygon spheres or irregular geometry produces visual artifacts.

4. **Forgetting DoubleSide for transmissive objects.** Glass and liquid materials often need `side: THREE.DoubleSide` to render correctly, since both front and back faces contribute to the visual.

5. **Stacking too many properties.** Combining clearcoat + sheen + transmission + iridescence + anisotropy on a single material is expensive and rarely physically meaningful. Real materials typically exhibit only one or two of these properties.

6. **Not setting tone mapping.** Advanced PBR properties produce HDR values that need tone mapping. Without `renderer.toneMapping`, bright highlights clip to white.

## Performance Considerations

- Each active physical property adds approximately 10-30 additional shader instructions per fragment. The cost is cumulative.
- Transmission is the most expensive advanced property because it renders the scene behind the object into a separate buffer and samples it for refraction.
- Clearcoat is relatively cheap -- it adds a second specular lobe computation but does not require additional render passes.
- Sheen has moderate cost -- it adds the Charlie distribution evaluation.
- Iridescence has low-moderate cost -- it modifies the Fresnel calculation with thin-film interference lookup.
- Anisotropy has moderate cost -- it replaces the isotropic GGX distribution with the anisotropic variant.
- Use `renderer.info.programs.length` to monitor the number of compiled shader programs. Each unique material configuration compiles a separate program.

## References

- [Three.js MeshPhysicalMaterial Docs](https://threejs.org/docs/#api/en/materials/MeshPhysicalMaterial)
- [MeshPhysicalMaterial Tutorial - SBCode](https://sbcode.net/threejs/meshphysicalmaterial/)
- [Glass Effect in Three.js - Codrops](https://tympanus.net/codrops/2021/10/27/creating-the-effect-of-transparent-glass-and-plastic-in-three-js/)
- [MeshPhysicalMaterial - TutorialsPoint](https://www.tutorialspoint.com/threejs/threejs_meshphysicalmaterial.htm)
- [Physical Material Docs - ThreePipe](https://threepipe.org/docs/classes/PhysicalMaterial.html)

## Related Topics

- [Standard and Physical Materials](./standard-and-physical-materials.md)
- [Material Performance](./material-performance.md)
- [Texture Types Complete](../07-textures-and-uv-mapping/texture-types-complete.md)
- [Skyboxes and HDRI](../08-environment-and-atmosphere/skyboxes-and-hdri.md)

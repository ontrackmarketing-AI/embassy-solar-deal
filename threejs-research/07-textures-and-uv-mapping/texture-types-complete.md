# Texture Types Complete Guide
> Category: 07 - Textures and UV Mapping | Difficulty: Intermediate | Three.js r170+

## Overview

Textures are 2D images mapped onto 3D surfaces to add visual detail without increasing geometric complexity. In a PBR (Physically Based Rendering) workflow, multiple texture types work together to define how a surface looks and interacts with light. Each texture type encodes a different physical property of the surface -- color, surface detail, reflectivity, shadowing, and more.

Three.js supports a comprehensive set of texture types through its material system. A fully textured PBR material may use 8 or more individual textures, each contributing a specific aspect of the surface's appearance. Understanding what each texture type does and how to use it correctly is essential for creating realistic 3D content.

This guide covers every texture type supported by Three.js materials, including proper color space settings, UV requirements, and practical usage patterns.

## Prerequisites

- Basic understanding of Three.js materials (MeshStandardMaterial, MeshPhysicalMaterial)
- Familiarity with TextureLoader
- Understanding of UV coordinates
- Knowledge of PBR concepts (metalness, roughness, normal mapping)

## Core Concepts

### Color / Diffuse Map (map)

The color map (also called diffuse, albedo, or base color map) defines the base color of the surface. In a PBR workflow, this should contain only the surface color without any baked lighting, shadows, or ambient occlusion.

```javascript
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const colorMap = loader.load('textures/brick_color.jpg');
colorMap.colorSpace = THREE.SRGBColorSpace; // Required for color maps

const material = new THREE.MeshStandardMaterial({
  map: colorMap
});
```

**Color space:** Color maps must be set to `THREE.SRGBColorSpace`. This is because the human eye perceives brightness non-linearly, and sRGB encoding compensates for this. The renderer converts from sRGB to linear space internally for correct lighting calculations.

### Normal Map (normalMap)

Normal maps encode surface detail as directional vectors stored in the RGB channels. They create the illusion of bumps, grooves, and surface detail without adding geometry. The red channel encodes the X-axis deviation, green encodes Y-axis, and blue encodes Z-axis (pointing outward from the surface).

```javascript
const normalMap = loader.load('textures/brick_normal.jpg');
// Normal maps stay in LINEAR color space (default) -- do NOT set SRGBColorSpace

const material = new THREE.MeshStandardMaterial({
  map: colorMap,
  normalMap: normalMap,
  normalMapType: THREE.TangentSpaceNormalMap, // Default, most common
  normalScale: new THREE.Vector2(1.0, 1.0)   // Intensity control
});
```

**Types:**
- `THREE.TangentSpaceNormalMap` (default): Normals relative to the surface. Works with animated/deforming meshes. Purple/blue appearance.
- `THREE.ObjectSpaceNormalMap`: Normals in object space. Rainbow-colored appearance. Works only on static geometry but produces fewer artifacts.

**normalScale:** A `Vector2` that controls the intensity of the normal map. Values greater than 1 exaggerate the effect; values less than 1 reduce it. Setting to `(0, 0)` disables the normal map.

### Roughness Map (roughnessMap)

Roughness maps define per-pixel surface smoothness. White (255) = fully rough (diffuse), black (0) = perfectly smooth (mirror-like). These are grayscale textures.

```javascript
const roughnessMap = loader.load('textures/brick_roughness.jpg');
// Roughness maps stay in LINEAR color space

const material = new THREE.MeshStandardMaterial({
  map: colorMap,
  roughnessMap: roughnessMap,
  roughness: 1.0   // Multiplier applied to roughnessMap values
});
```

The `roughness` property acts as a multiplier for the texture values. Setting `roughness: 0.5` with a roughness map halves all texture values.

### Metalness Map (metalnessMap)

Metalness maps define which parts of a surface are metallic (white) and which are dielectric/non-metal (black). In reality, surfaces are either metal or non-metal with little in between. Intermediate values are used mainly at transitions (e.g., paint chipping off metal).

```javascript
const metalnessMap = loader.load('textures/surface_metalness.jpg');

const material = new THREE.MeshStandardMaterial({
  map: colorMap,
  metalnessMap: metalnessMap,
  metalness: 1.0    // Multiplier
});
```

### Ambient Occlusion Map (aoMap)

AO maps encode pre-calculated soft shadows in creases, corners, and tight spaces. They add depth and realism by darkening areas where ambient light would be occluded. AO maps are always grayscale -- white means fully lit, black means fully occluded.

**Important:** AO maps require a second UV channel (`uv2`).

```javascript
const aoMap = loader.load('textures/brick_ao.jpg');

// Geometry needs UV2 channel
const geometry = new THREE.PlaneGeometry(4, 4);
geometry.setAttribute('uv2',
  new THREE.BufferAttribute(geometry.attributes.uv.array, 2)
);

const material = new THREE.MeshStandardMaterial({
  map: colorMap,
  aoMap: aoMap,
  aoMapIntensity: 1.5   // Increase for darker shadows
});
```

### Displacement Map (displacementMap)

Displacement maps actually move vertex positions along the surface normal, creating real geometric detail. Unlike normal maps, displacement affects silhouettes and can cast shadows. It requires high-polygon geometry to work well.

```javascript
const displacementMap = loader.load('textures/brick_height.jpg');

// High subdivision is required for displacement
const geometry = new THREE.PlaneGeometry(4, 4, 512, 512);

const material = new THREE.MeshStandardMaterial({
  map: colorMap,
  displacementMap: displacementMap,
  displacementScale: 0.1,   // Height multiplier
  displacementBias: -0.05   // Offset (center the displacement)
});
```

**Performance note:** Displacement requires many vertices, which increases geometry size significantly. Use displacement only for close-up surfaces where the silhouette matters.

### Emissive Map (emissiveMap)

Emissive maps define areas that glow or emit light. The emissive color is unaffected by scene lighting -- it appears the same brightness regardless of lights. This is useful for screens, LEDs, lava, neon signs, and glowing elements.

```javascript
const emissiveMap = loader.load('textures/screen_emissive.jpg');
emissiveMap.colorSpace = THREE.SRGBColorSpace; // Emissive maps use sRGB

const material = new THREE.MeshStandardMaterial({
  map: colorMap,
  emissive: 0xffffff,         // Tint color for emissive
  emissiveMap: emissiveMap,
  emissiveIntensity: 2.0      // HDR glow strength
});
```

Emissive materials do not actually illuminate other objects. To create real light-emitting effects, pair emissive materials with actual light sources or use bloom post-processing.

### Alpha Map (alphaMap)

Alpha maps define per-pixel opacity. White = fully opaque, black = fully transparent. Useful for cutout effects (leaves, fences, particles) without modeling complex geometry.

```javascript
const alphaMap = loader.load('textures/leaf_alpha.jpg');

const material = new THREE.MeshStandardMaterial({
  map: colorMap,
  alphaMap: alphaMap,
  transparent: true,        // Required for alpha to work
  side: THREE.DoubleSide,   // Render both faces for thin objects
  alphaTest: 0.5            // Discard pixels below this alpha
});
```

**alphaTest vs transparent:** Setting `alphaTest: 0.5` discards fragments with alpha below 0.5, creating hard cutouts without sorting issues. Full `transparent: true` without alphaTest enables smooth alpha blending but requires proper depth sorting.

### Environment Map (envMap)

Environment maps define what a reflective surface reflects. They can be cubemaps (6 images) or equirectangular panoramas. When set on `scene.environment`, they apply to all PBR materials automatically.

```javascript
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

// Equirectangular HDR environment map
const pmrem = new THREE.PMREMGenerator(renderer);
new RGBELoader().load('environment.hdr', (texture) => {
  const envMap = pmrem.fromEquirectangular(texture).texture;
  scene.environment = envMap;   // Apply to all PBR materials
  texture.dispose();
  pmrem.dispose();
});

// Or set per-material
const material = new THREE.MeshStandardMaterial({
  envMap: envTexture,
  envMapIntensity: 1.5   // Reflection strength
});
```

### Light Map (lightMap)

Light maps store pre-baked direct and indirect lighting. They are commonly used for static environments where real-time lighting is too expensive. Like AO maps, light maps require UV2.

```javascript
const lightMap = loader.load('textures/room_lightmap.jpg');
lightMap.colorSpace = THREE.SRGBColorSpace;

// Light maps require UV2 (usually non-overlapping unwrap)
const geometry = importedGeometry;
geometry.setAttribute('uv2',
  new THREE.BufferAttribute(geometry.attributes.uv.array, 2)
);

const material = new THREE.MeshStandardMaterial({
  map: colorMap,
  lightMap: lightMap,
  lightMapIntensity: 1.0
});
```

### Bump Map (bumpMap)

Bump maps are an older alternative to normal maps. They use a single grayscale channel to define height, which Three.js converts to surface normal perturbations. Normal maps are preferred for most use cases as they encode more directional information.

```javascript
const bumpMap = loader.load('textures/surface_bump.jpg');

const material = new THREE.MeshStandardMaterial({
  map: colorMap,
  bumpMap: bumpMap,
  bumpScale: 0.05   // Intensity
});
```

### Matcap Texture

Matcap (Material Capture) textures encode both lighting and material appearance in a single spherical image. Used exclusively with MeshMatcapMaterial.

```javascript
const matcapTexture = loader.load('matcap_gold.png');
matcapTexture.colorSpace = THREE.SRGBColorSpace;

const material = new THREE.MeshMatcapMaterial({
  matcap: matcapTexture
});
```

### Gradient Map (gradientMap)

Used with MeshToonMaterial to define discrete shading steps for cel-shading effects.

```javascript
const gradientData = new Uint8Array([0, 128, 255]);
const gradientMap = new THREE.DataTexture(gradientData, 3, 1, THREE.RedFormat);
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.needsUpdate = true;

const material = new THREE.MeshToonMaterial({
  color: 0x44aa88,
  gradientMap: gradientMap
});
```

## Complete Code Examples

### Example 1: Full PBR Texture Setup

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 3);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Load environment
const pmrem = new THREE.PMREMGenerator(renderer);
new RGBELoader().load('studio.hdr', (tex) => {
  scene.environment = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
});

// Load full PBR texture set
const loader = new THREE.TextureLoader();
const textures = {
  color: loader.load('textures/metal_panel/color.jpg'),
  normal: loader.load('textures/metal_panel/normal.jpg'),
  roughness: loader.load('textures/metal_panel/roughness.jpg'),
  metalness: loader.load('textures/metal_panel/metalness.jpg'),
  ao: loader.load('textures/metal_panel/ao.jpg'),
  displacement: loader.load('textures/metal_panel/displacement.jpg'),
  emissive: loader.load('textures/metal_panel/emissive.jpg'),
};

// Set color spaces (only color and emissive maps are sRGB)
textures.color.colorSpace = THREE.SRGBColorSpace;
textures.emissive.colorSpace = THREE.SRGBColorSpace;

// Set wrapping for tiling
Object.values(textures).forEach(tex => {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
});

// Create geometry with UV2 for AO
const geometry = new THREE.PlaneGeometry(3, 3, 256, 256);
geometry.setAttribute('uv2',
  new THREE.BufferAttribute(geometry.attributes.uv.array, 2)
);

const material = new THREE.MeshStandardMaterial({
  map: textures.color,
  normalMap: textures.normal,
  normalScale: new THREE.Vector2(1.0, 1.0),
  roughnessMap: textures.roughness,
  metalnessMap: textures.metalness,
  aoMap: textures.ao,
  aoMapIntensity: 1.5,
  displacementMap: textures.displacement,
  displacementScale: 0.05,
  emissiveMap: textures.emissive,
  emissive: 0x00ffaa,
  emissiveIntensity: 1.5
});

const mesh = new THREE.Mesh(geometry, material);
scene.add(mesh);

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Texture Color Space Reference

```javascript
import * as THREE from 'three';

const loader = new THREE.TextureLoader();

// sRGB color space textures (contain visible color data)
const srgbTextures = {
  map: loader.load('color.jpg'),
  emissiveMap: loader.load('emissive.jpg'),
  lightMap: loader.load('lightmap.jpg'),
  // matcap textures are also sRGB
};
Object.values(srgbTextures).forEach(t => {
  t.colorSpace = THREE.SRGBColorSpace;
});

// Linear color space textures (contain data values, not colors)
const linearTextures = {
  normalMap: loader.load('normal.jpg'),
  roughnessMap: loader.load('roughness.jpg'),
  metalnessMap: loader.load('metalness.jpg'),
  aoMap: loader.load('ao.jpg'),
  displacementMap: loader.load('displacement.jpg'),
  alphaMap: loader.load('alpha.jpg'),
  bumpMap: loader.load('bump.jpg'),
  // environment maps loaded via RGBELoader handle their own color space
};
// Linear is the default -- no explicit setting needed
```

### Example 3: Transparent Foliage with Alpha

```javascript
import * as THREE from 'three';

const loader = new THREE.TextureLoader();

const leafColor = loader.load('leaf_color.png');
leafColor.colorSpace = THREE.SRGBColorSpace;

const leafAlpha = loader.load('leaf_alpha.png');
const leafNormal = loader.load('leaf_normal.png');

const foliageMaterial = new THREE.MeshStandardMaterial({
  map: leafColor,
  alphaMap: leafAlpha,
  normalMap: leafNormal,
  transparent: true,
  alphaTest: 0.5,          // Hard cutout - avoids depth sorting issues
  side: THREE.DoubleSide,  // Visible from both sides
  depthWrite: true,        // Keep depth writing for proper occlusion
  shadowSide: THREE.DoubleSide
});

// Alternative: soft transparency (requires sorting)
const softFoliage = new THREE.MeshStandardMaterial({
  map: leafColor,
  alphaMap: leafAlpha,
  normalMap: leafNormal,
  transparent: true,
  alphaTest: 0.0,          // Allow partial transparency
  side: THREE.DoubleSide,
  depthWrite: false         // Disable for correct blending
});
```

## Best Practices

1. **Always set colorSpace on color and emissive maps.** Forgetting `SRGBColorSpace` on color maps produces washed-out, overly bright results. Accidentally setting it on data maps (normal, roughness) produces incorrect values.

2. **Use UV2 for AO and light maps.** These maps require a second UV channel. Copy UV1 to UV2 for simple cases, or use a proper non-overlapping unwrap for lightmaps.

3. **Compress textures with KTX2/Basis.** Uncompressed PNG/JPEG textures decompress to full RGBA in GPU memory. KTX2 compressed textures (BC7, ASTC, ETC2) stay compressed on the GPU, using 4-8x less memory.

4. **Match texture resolution to screen coverage.** A wall that covers half the screen needs high resolution (2048-4096). A distant object might only need 256-512. Over-resolution wastes GPU memory.

5. **Use mipmaps for textures that vary in screen size.** `texture.generateMipmaps = true` (default) creates downscaled versions that prevent aliasing at distance. Disable only for UI textures at fixed size.

6. **Combine grayscale maps into channels.** Pack roughness (R), metalness (G), and AO (B) into a single RGB texture to reduce texture fetches. Requires a custom shader or channel swizzling.

## Common Pitfalls

1. **Setting SRGBColorSpace on normal maps.** This warps the normal vectors, producing incorrect lighting. Normal maps must stay in linear space (the default).

2. **Forgetting to create UV2 for AO maps.** The AO map silently fails without UV2. No error is shown, but the AO effect is missing.

3. **Displacement with low-poly geometry.** Displacement maps move vertices. A plane with 4 vertices cannot show displacement detail. Use 128+ subdivisions per axis.

4. **Not setting wrapS/wrapT for tiled textures.** The default wrapping mode is `ClampToEdgeWrapping`. For repeating textures, set both to `RepeatWrapping`.

5. **Using JPEG for alpha maps.** JPEG does not support alpha channels. Use PNG for textures with transparency.

6. **Loading huge textures for subtle effects.** Roughness and metalness maps often contain simple gradients or near-solid values. A 256x256 texture is often sufficient for these.

## Performance Considerations

- Each texture uses GPU memory: a 2048x2048 RGBA texture = 16MB uncompressed. A full PBR set (8 maps) at 2K = ~128MB.
- Texture sampling is one of the main fragment shader costs. Fewer maps = faster rendering.
- Use `texture.anisotropy = renderer.capabilities.getMaxAnisotropy()` for surfaces viewed at oblique angles (floors, roads). This improves quality but costs some performance.
- Set `texture.generateMipmaps = false` for textures that are always viewed at the same size (UI, data textures) to save memory.
- Use `THREE.NearestFilter` for pixel-art or data textures to avoid blurring.
- Consider packing multiple grayscale maps (roughness, metalness, AO) into a single RGB texture to reduce texture lookups per fragment.

## References

- [Three.js Texture Documentation](https://threejs.org/docs/#api/en/textures/Texture)
- [Texture Introduction - Discover Three.js](https://discoverthreejs.com/book/first-steps/textures-intro/)
- [Advanced Texture Mapping - Medium](https://medium.com/@sohail_saifi/advanced-texture-mapping-in-three-js-make-your-3d-models-stand-out-18577bb3322b)
- [PBR Textures with Three.js - Medium](https://medium.com/@Makoto_29712/experimenting-with-pbr-textures-usingthree-js-a25aad28ed65)
- [Roughness and Metalness Maps - SBCode](https://sbcode.net/threejs/roughness-metalness/)
- [Normal Maps - SBCode](https://sbcode.net/threejs/normalmap/)
- [Three.js Textures - TutorialsPoint](https://www.tutorialspoint.com/threejs/threejs_textures.htm)

## Related Topics

- [UV Mapping and Atlasing](./uv-mapping-and-atlasing.md)
- [Texture Compression Formats](./texture-compression-formats.md)
- [Procedural Textures](./procedural-textures.md)
- [Standard and Physical Materials](../04-materials-and-pbr/standard-and-physical-materials.md)
- [Skyboxes and HDRI](../08-environment-and-atmosphere/skyboxes-and-hdri.md)

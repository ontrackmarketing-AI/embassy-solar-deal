# Light Types Reference
> Category: 05 - Lighting and Shadows | Difficulty: Beginner | Three.js r170+

## Overview

Lighting is foundational to any Three.js scene. Without lights, most materials render as solid black because the default MeshStandardMaterial and MeshPhysicalMaterial are physically-based and require illumination to produce visible output. Three.js provides seven distinct light types, each modeling a different real-world lighting scenario -- from uniform ambient fill to precisely shaped rectangular emitters.

Choosing the right combination of lights is critical for both visual quality and performance. Each light type has different computational costs: ambient and hemisphere lights are essentially free, directional lights are moderate, and point/spot lights with shadows can be expensive. RectAreaLight uses a specialized LTC (Linearly Transformed Cosines) approximation and only works with PBR materials. Understanding these trade-offs lets you build scenes that look great and run smoothly.

This reference covers every built-in light type with complete property listings, usage patterns, performance characteristics, and production-ready code examples.

## Prerequisites

- Basic Three.js scene setup (renderer, scene, camera)
- Understanding of `MeshStandardMaterial` or `MeshPhysicalMaterial`
- Familiarity with the `Object3D` transform system (position, rotation)
- Basic understanding of color in Three.js (`THREE.Color`, hex values)

## Core Concepts

### Light Base Class

All lights extend `THREE.Light`, which itself extends `Object3D`. Every light shares these common properties:

```js
light.color = new THREE.Color(0xffffff); // Light color
light.intensity = 1.0;                   // Brightness multiplier
light.visible = true;                    // Toggle on/off
```

Since lights are `Object3D` instances, they can be added to the scene graph, parented to other objects, and transformed with `position`, `rotation`, and `scale` (though scale has no effect on light emission).

### 1. AmbientLight

AmbientLight applies uniform illumination to every object in the scene regardless of geometry or position. It has no direction, casts no shadows, and cannot be positioned meaningfully.

```js
import * as THREE from 'three';

const ambientLight = new THREE.AmbientLight(
  0x404040, // color
  0.5       // intensity
);
scene.add(ambientLight);
```

**Properties:**
| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `color` | `Color` | `0xffffff` | Light color |
| `intensity` | `Number` | 1 | Brightness multiplier |
| `isAmbientLight` | `Boolean` | `true` | Read-only type flag |

**Use Cases:**
- Fill light to prevent completely black shadows
- Base illumination for stylized or flat-shaded scenes
- Simulating indirect/bounced light cheaply

**Performance:** Negligible cost. AmbientLight adds a single uniform value to every fragment; no per-light calculations occur.

### 2. DirectionalLight

DirectionalLight emits parallel rays in a single direction, simulating an infinitely distant light source like the sun. Its position defines the direction the light travels *from* (the light shines toward the origin by default or toward its `.target`).

```js
const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
dirLight.position.set(5, 10, 7.5);
dirLight.target.position.set(0, 0, 0);
scene.add(dirLight);
scene.add(dirLight.target); // target must be in the scene
```

**Properties:**
| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `color` | `Color` | `0xffffff` | Light color |
| `intensity` | `Number` | 1 | Brightness multiplier |
| `position` | `Vector3` | `(0,1,0)` | Light origin (defines direction) |
| `target` | `Object3D` | new Object3D at (0,0,0) | Light aim target |
| `castShadow` | `Boolean` | `false` | Enable shadow casting |
| `shadow` | `DirectionalLightShadow` | — | Shadow configuration object |

**Shadow Camera Properties (orthographic):**
```js
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 500;
dirLight.shadow.camera.left = -50;
dirLight.shadow.camera.right = 50;
dirLight.shadow.camera.top = 50;
dirLight.shadow.camera.bottom = -50;
dirLight.shadow.bias = -0.0001;
dirLight.shadow.normalBias = 0.02;
```

**Use Cases:**
- Sun/moon illumination in outdoor scenes
- Key light in studio-style setups
- Any scenario requiring parallel, uniform lighting

**Performance:** Moderate. One directional light with shadows requires an extra render pass for the shadow map. Without shadows, cost is proportional to the number of lit fragments.

### 3. PointLight

PointLight emits light radially from a single point in all directions, like a bare light bulb. Light intensity decreases with distance based on physically-based attenuation.

```js
const pointLight = new THREE.PointLight(0xff9900, 1.0, 100, 2);
pointLight.position.set(0, 5, 0);
scene.add(pointLight);
```

**Properties:**
| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `color` | `Color` | `0xffffff` | Light color |
| `intensity` | `Number` | 1 | Luminous intensity in candela |
| `distance` | `Number` | 0 | Maximum range (0 = unlimited) |
| `decay` | `Number` | 2 | Rate of falloff (2 = physically correct) |
| `castShadow` | `Boolean` | `false` | Enable shadow casting |
| `shadow` | `PointLightShadow` | — | Shadow config (uses cube map) |

**Shadow Note:** PointLight shadows require rendering a cube shadow map (6 faces), making them significantly more expensive than directional light shadows.

```js
pointLight.castShadow = true;
pointLight.shadow.mapSize.width = 1024;
pointLight.shadow.mapSize.height = 1024;
pointLight.shadow.camera.near = 0.5;
pointLight.shadow.camera.far = 100;
pointLight.shadow.bias = -0.005;
```

**Use Cases:**
- Indoor light bulbs, candles, torches
- Decorative lights, orbs, emissive objects
- Any omnidirectional local light source

**Performance:** Higher than DirectionalLight. Each PointLight with shadows requires 6 shadow map renders (one per cube face). Limit shadow-casting point lights to 1-2 in real-time scenes.

### 4. SpotLight

SpotLight emits a cone of light from a point in a specific direction. It supports both inner and outer cone angles for soft edge falloff, and uses a single 2D shadow map.

```js
const spotLight = new THREE.SpotLight(0xffffff, 1.0);
spotLight.position.set(0, 10, 0);
spotLight.target.position.set(0, 0, 0);
spotLight.angle = Math.PI / 6;      // Outer cone angle (30 degrees)
spotLight.penumbra = 0.3;           // Soft edge ratio (0-1)
spotLight.decay = 2;                // Physically correct falloff
spotLight.distance = 50;            // Maximum range
scene.add(spotLight);
scene.add(spotLight.target);
```

**Properties:**
| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `color` | `Color` | `0xffffff` | Light color |
| `intensity` | `Number` | 1 | Luminous intensity in candela |
| `distance` | `Number` | 0 | Max range (0 = unlimited) |
| `angle` | `Number` | `Math.PI/3` | Maximum cone angle (max PI/2) |
| `penumbra` | `Number` | 0 | Soft edge percentage (0-1) |
| `decay` | `Number` | 2 | Physically correct falloff rate |
| `target` | `Object3D` | new Object3D | Cone aim target |
| `castShadow` | `Boolean` | `false` | Enable shadow casting |
| `shadow` | `SpotLightShadow` | — | Shadow config (perspective) |
| `map` | `Texture` | `null` | Projected texture (cookie) |

```js
spotLight.castShadow = true;
spotLight.shadow.mapSize.width = 1024;
spotLight.shadow.mapSize.height = 1024;
spotLight.shadow.camera.near = 0.5;
spotLight.shadow.camera.far = 50;
spotLight.shadow.camera.fov = 30;
spotLight.shadow.bias = -0.0001;
```

**Use Cases:**
- Stage lighting, flashlights, headlights
- Architectural accent lighting
- Projector-style effects with `spotLight.map`

**Performance:** Similar to DirectionalLight for shadows (single 2D shadow map), but per-fragment cost is slightly higher due to cone angle and penumbra calculations.

### 5. HemisphereLight

HemisphereLight blends between a sky color (from above) and a ground color (from below), simulating outdoor ambient illumination with a color gradient based on surface normal direction.

```js
const hemiLight = new THREE.HemisphereLight(
  0x87ceeb, // sky color
  0x362907, // ground color
  0.6       // intensity
);
hemiLight.position.set(0, 50, 0);
scene.add(hemiLight);
```

**Properties:**
| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `color` | `Color` | `0xffffff` | Sky color |
| `groundColor` | `Color` | `0xffffff` | Ground color |
| `intensity` | `Number` | 1 | Brightness multiplier |
| `position` | `Vector3` | — | Defines "up" direction |

**Note:** HemisphereLight cannot cast shadows.

**Use Cases:**
- Outdoor ambient fill that varies by surface orientation
- Simulating sky + ground bounce light
- Natural-looking base illumination for landscapes

**Performance:** Very low. Adds a simple gradient calculation per fragment based on the surface normal. Essentially the same cost as AmbientLight.

### 6. RectAreaLight

RectAreaLight emits light uniformly across a rectangular plane, simulating window light, fluorescent tubes, or softbox studio lights. It uses a Linearly Transformed Cosines (LTC) approximation for accurate area light shading.

```js
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { RectAreaLightHelper } from 'three/addons/helpers/RectAreaLightHelper.js';

// REQUIRED: Initialize LTC lookup textures before creating RectAreaLights
RectAreaLightUniformsLib.init();

const rectLight = new THREE.RectAreaLight(0xffffff, 5, 4, 10);
rectLight.position.set(-5, 5, 5);
rectLight.lookAt(0, 0, 0);
scene.add(rectLight);

const helper = new RectAreaLightHelper(rectLight);
rectLight.add(helper);
```

**Properties:**
| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `color` | `Color` | `0xffffff` | Light color |
| `intensity` | `Number` | 1 | Brightness (nits) |
| `width` | `Number` | 10 | Rectangle width |
| `height` | `Number` | 10 | Rectangle height |

**Important Constraints:**
- Only works with `MeshStandardMaterial` and `MeshPhysicalMaterial`
- Does NOT support shadows
- Requires `RectAreaLightUniformsLib.init()` before use
- Cannot use with `MeshBasicMaterial`, `MeshLambertMaterial`, or `MeshPhongMaterial`

**Use Cases:**
- Window light, softbox studio lighting
- Fluorescent tube lights, LED panel lights
- Monitor/TV screen glow
- Architectural visualization

**Performance:** Moderate. The LTC lookup is texture-based and fairly efficient, but each RectAreaLight adds per-fragment cost. No shadow map overhead since shadows are not supported.

### 7. LightProbe

LightProbe stores pre-computed lighting information as spherical harmonics (SH) coefficients. Rather than emitting light from a point or direction, it encodes the complete light environment at a location.

```js
import { LightProbeGenerator } from 'three/addons/lights/LightProbeGenerator.js';

// From a CubeTexture (e.g., loaded via CubeTextureLoader)
const lightProbe = LightProbeGenerator.fromCubeTexture(cubeTexture);
scene.add(lightProbe);

// From a CubeRenderTarget (dynamic environment capture)
const cubeCamera = new THREE.CubeCamera(0.1, 100, cubeRenderTarget);
cubeCamera.update(renderer, scene);
const probe = LightProbeGenerator.fromCubeRenderTarget(renderer, cubeRenderTarget);
scene.add(probe);
```

**Properties:**
| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `sh` | `SphericalHarmonics3` | — | 9 SH coefficients (order 2) |
| `intensity` | `Number` | 1 | Brightness multiplier |

**Use Cases:**
- Replacing AmbientLight/HemisphereLight with environment-derived illumination
- Capturing localized ambient light at specific scene positions
- Transitioning between indoor/outdoor lighting zones

**Performance:** Very low at runtime (9 dot products per fragment). The initial SH computation from a cube texture is a one-time cost.

## Complete Code Examples

### Example 1: Three-Point Studio Lighting Setup

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { RectAreaLightHelper } from 'three/addons/helpers/RectAreaLightHelper.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Subject
const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 64),
  new THREE.MeshStandardMaterial({ color: 0xcc6633, roughness: 0.4, metalness: 0.1 })
);
sphere.castShadow = true;
sphere.position.y = 1;
scene.add(sphere);

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// KEY LIGHT - Main directional light (upper right)
const keyLight = new THREE.DirectionalLight(0xffeedd, 2.0);
keyLight.position.set(5, 8, 3);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 20;
keyLight.shadow.camera.left = -5;
keyLight.shadow.camera.right = 5;
keyLight.shadow.camera.top = 5;
keyLight.shadow.camera.bottom = -5;
keyLight.shadow.bias = -0.0001;
scene.add(keyLight);

// FILL LIGHT - Softer light from the opposite side
const fillLight = new THREE.DirectionalLight(0x8888ff, 0.5);
fillLight.position.set(-5, 3, -2);
scene.add(fillLight);

// RIM LIGHT - Backlight for edge definition
const rimLight = new THREE.SpotLight(0xffffff, 1.5);
rimLight.position.set(-2, 6, -4);
rimLight.angle = Math.PI / 8;
rimLight.penumbra = 0.5;
rimLight.target = sphere;
scene.add(rimLight);

// AMBIENT - Low fill to prevent pure black
const ambientLight = new THREE.AmbientLight(0x222233, 0.3);
scene.add(ambientLight);

// Render loop
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Interior Scene with Multiple Light Types

```js
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { RectAreaLightHelper } from 'three/addons/helpers/RectAreaLightHelper.js';

RectAreaLightUniformsLib.init();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a0a);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 4, 8);
camera.lookAt(0, 1, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.8;
document.body.appendChild(renderer.domElement);

// Room floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(12, 12),
  new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Furniture stand
const stand = new THREE.Mesh(
  new THREE.BoxGeometry(0.6, 1.2, 0.6),
  new THREE.MeshStandardMaterial({ color: 0x4a3728, roughness: 0.7 })
);
stand.position.set(2, 0.6, 0);
stand.castShadow = true;
stand.receiveShadow = true;
scene.add(stand);

// Vase on stand
const vase = new THREE.Mesh(
  new THREE.CylinderGeometry(0.15, 0.25, 0.8, 32),
  new THREE.MeshPhysicalMaterial({
    color: 0xcc3300,
    roughness: 0.2,
    metalness: 0.0,
    clearcoat: 0.8
  })
);
vase.position.set(2, 1.6, 0);
vase.castShadow = true;
scene.add(vase);

// Window light (RectAreaLight simulating daylight through a window)
const windowLight = new THREE.RectAreaLight(0xffeedd, 8, 3, 4);
windowLight.position.set(-6, 3, 0);
windowLight.lookAt(0, 1, 0);
scene.add(windowLight);
scene.add(new RectAreaLightHelper(windowLight));

// Ceiling pendant (PointLight)
const pendant = new THREE.PointLight(0xffaa66, 0.8, 15, 2);
pendant.position.set(0, 4, 0);
pendant.castShadow = true;
pendant.shadow.mapSize.set(1024, 1024);
pendant.shadow.bias = -0.005;
scene.add(pendant);

// Pendant bulb visual
const bulb = new THREE.Mesh(
  new THREE.SphereGeometry(0.1, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xffaa66 })
);
bulb.position.copy(pendant.position);
scene.add(bulb);

// Spot accent on vase
const accent = new THREE.SpotLight(0xffffff, 2.0);
accent.position.set(3, 5, 2);
accent.target = vase;
accent.angle = Math.PI / 12;
accent.penumbra = 0.6;
accent.decay = 2;
accent.distance = 15;
accent.castShadow = true;
accent.shadow.mapSize.set(1024, 1024);
scene.add(accent);

// Hemisphere for ambient fill
const hemi = new THREE.HemisphereLight(0x8888aa, 0x443322, 0.15);
scene.add(hemi);

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Light Helpers for Debugging

```js
import * as THREE from 'three';
import { RectAreaLightHelper } from 'three/addons/helpers/RectAreaLightHelper.js';

// Directional light helper
const dirLight = new THREE.DirectionalLight(0xffffff, 1);
dirLight.position.set(5, 10, 5);
dirLight.castShadow = true;
scene.add(dirLight);

const dirHelper = new THREE.DirectionalLightHelper(dirLight, 2);
scene.add(dirHelper);

// Shadow camera helper (shows the shadow frustum)
const shadowHelper = new THREE.CameraHelper(dirLight.shadow.camera);
scene.add(shadowHelper);

// Point light helper
const pointLight = new THREE.PointLight(0xff0000, 1, 20);
pointLight.position.set(-3, 4, 0);
scene.add(pointLight);

const pointHelper = new THREE.PointLightHelper(pointLight, 0.5);
scene.add(pointHelper);

// Spot light helper
const spotLight = new THREE.SpotLight(0x00ff00, 1);
spotLight.position.set(3, 6, 3);
spotLight.angle = Math.PI / 6;
scene.add(spotLight);

const spotHelper = new THREE.SpotLightHelper(spotLight);
scene.add(spotHelper);

// Hemisphere light helper
const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x362907, 0.5);
scene.add(hemiLight);

const hemiHelper = new THREE.HemisphereLightHelper(hemiLight, 2);
scene.add(hemiHelper);

// Update helpers in render loop when lights move
function animate() {
  requestAnimationFrame(animate);
  dirHelper.update();
  spotHelper.update();
  // hemiHelper and pointHelper auto-update
  renderer.render(scene, camera);
}
```

## Best Practices

1. **Start with ambient fill, then add directional lights.** Build lighting in layers: ambient/hemisphere for base, directional for key light, then point/spot for accents.

2. **Use physically correct decay.** Set `decay = 2` on PointLight and SpotLight for realistic inverse-square falloff. This is the default in recent Three.js versions.

3. **Always add the target to the scene** for DirectionalLight and SpotLight -- `scene.add(light.target)` -- otherwise the target transform will not update.

4. **Initialize RectAreaLightUniformsLib before creating RectAreaLights.** Failing to call `RectAreaLightUniformsLib.init()` will result in black surfaces.

5. **Use helpers during development.** `DirectionalLightHelper`, `SpotLightHelper`, `PointLightHelper`, and `CameraHelper` for shadow cameras are invaluable for positioning lights correctly.

6. **Match light intensity to tone mapping.** When using `ACESFilmicToneMapping`, you may need higher intensity values since the tone mapper compresses highlights.

7. **Set `renderer.useLegacyLights = false`** (the default in r155+) to use physically-based light units (candela for point/spot, lux for directional).

## Common Pitfalls

1. **Forgetting to enable shadows on the renderer.** Setting `light.castShadow = true` alone is not enough; you must also set `renderer.shadowMap.enabled = true` and `mesh.receiveShadow = true` / `mesh.castShadow = true`.

2. **RectAreaLight with unsupported materials.** RectAreaLight only works with `MeshStandardMaterial` and `MeshPhysicalMaterial`. Using it with Lambert or Phong materials produces no visible lighting.

3. **Too many shadow-casting lights.** Each shadow-casting light adds an extra render pass. PointLight shadows are especially expensive (6 passes for the cube map). Keep shadow-casting lights to a minimum.

4. **Not setting shadow camera bounds for DirectionalLight.** The default orthographic shadow camera covers a very small area. Always configure `left/right/top/bottom` to match your scene size.

5. **Ignoring distance on PointLight/SpotLight.** Setting `distance = 0` means infinite range, which prevents the renderer from culling the light and forces it to affect every object.

6. **Using AmbientLight alone.** AmbientLight provides no depth cues or shading variation. Always combine it with at least one directional source.

7. **Not calling `helper.update()` after moving lights.** DirectionalLightHelper and SpotLightHelper must be updated manually in the render loop if the light moves.

## Performance Considerations

| Light Type | Shadow Cost | Per-Fragment Cost | Max Recommended |
|-----------|-------------|-------------------|-----------------|
| AmbientLight | None | Negligible | Unlimited |
| HemisphereLight | None | Very Low | 1-2 |
| DirectionalLight | 1 render pass | Low | 2-3 with shadows |
| PointLight | 6 render passes | Moderate | 1-2 with shadows |
| SpotLight | 1 render pass | Moderate | 3-4 with shadows |
| RectAreaLight | None (no shadows) | Moderate | 3-4 |
| LightProbe | None | Very Low | Many |

- **Total shadow-casting lights** should rarely exceed 3-4 in a real-time scene.
- **Reduce shadow map resolution** for lights far from the camera or less important to the scene (512x512 instead of 2048x2048).
- **Use `light.layers`** to restrict which objects a light affects, reducing per-light fragment work.
- **Bake static lighting** into lightmaps for objects that never move, and use dynamic lights only for moving/interactive objects.

## References

- [Three.js Docs - AmbientLight](https://threejs.org/docs/#api/en/lights/AmbientLight)
- [Three.js Docs - DirectionalLight](https://threejs.org/docs/#api/en/lights/DirectionalLight)
- [Three.js Docs - PointLight](https://threejs.org/docs/#api/en/lights/PointLight)
- [Three.js Docs - SpotLight](https://threejs.org/docs/#api/en/lights/SpotLight)
- [Three.js Docs - HemisphereLight](https://threejs.org/docs/#api/en/lights/HemisphereLight)
- [Three.js Docs - RectAreaLight](https://threejs.org/docs/#api/en/lights/RectAreaLight)
- [Three.js Docs - LightProbe](https://threejs.org/docs/#api/en/lights/LightProbe)
- [Three.js Examples - Lights](https://threejs.org/examples/?q=light)
- [Discover three.js - Ambient Lighting](https://discoverthreejs.com/book/first-steps/ambient-lighting/)
- [Three.js Journey - Lights](https://threejs-journey.com/lessons/lights)

## Related Topics

- [Shadow Mapping Techniques](./shadow-mapping-techniques.md)
- [Image-Based Lighting](./image-based-lighting.md)
- [Light Probes and Baking](./light-probes-and-baking.md)
- [Materials and PBR](../04-materials-and-pbr/)
- [Performance Optimization](../14-performance-optimization/)

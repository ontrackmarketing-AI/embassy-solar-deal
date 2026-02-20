# Color Grading and LUTs
> Category: 10 - Post-Processing | Difficulty: Intermediate | Three.js r170+

## Overview

Color grading transforms the final rendered image's colors to achieve a specific artistic look or to correct color imbalances. In film and game production, color grading is the last creative step before delivery -- it sets the mood, enhances contrast, and establishes visual identity. Three.js supports color grading through multiple mechanisms: built-in tone mapping operators, custom shader passes for exposure/contrast/saturation adjustments, and Look-Up Table (LUT) textures for complex color transformations.

Tone mapping is the process of converting high-dynamic-range (HDR) pixel values to the low-dynamic-range (LDR) displayable on a standard monitor. Three.js provides seven tone mapping operators, each producing a different look. LUTs are 3D textures that remap every possible input color to an output color, enabling complex grading in a single texture lookup. Combined with film grain, vignette, and other cinematic effects, these tools provide complete control over the final image appearance.

Understanding the correct order of operations -- from linear rendering through tone mapping to sRGB output -- is essential for predictable, artifact-free results.

## Prerequisites

- Understanding of [EffectComposer Architecture](./effect-composer-architecture.md)
- Knowledge of linear vs sRGB color spaces
- Basic familiarity with HDR rendering concepts
- Understanding of how `WebGLRenderer` tone mapping works

## Core Concepts

### The Color Pipeline

The correct rendering pipeline for physically-based scenes:

```
1. Scene rendered in LINEAR color space (HDR values possible)
2. Post-processing effects (bloom, SSAO, etc.) in LINEAR space
3. Tone mapping: HDR -> LDR (compress values to 0-1 range)
4. Color grading/LUT (adjust mood, contrast, saturation)
5. sRGB conversion (gamma encoding for display)
```

Three.js handles steps 3 and 5 via `renderer.toneMapping` and `renderer.outputColorSpace`, or via `OutputPass` in a post-processing pipeline.

### Tone Mapping Operators

Three.js provides these tone mapping constants:

```js
// Set on the renderer
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

// Available operators:
THREE.NoToneMapping          // No tone mapping (raw linear values)
THREE.LinearToneMapping      // Simple linear scaling
THREE.ReinhardToneMapping    // Reinhard operator (even compression)
THREE.CineonToneMapping      // Cineon/DPX-style S-curve
THREE.ACESFilmicToneMapping  // ACES filmic (industry standard, warm)
THREE.AgXToneMapping         // AgX (Blender 4.0 default, neutral)
THREE.NeutralToneMapping     // Neutral (Khronos PBR, balanced)
THREE.CustomToneMapping      // Use a custom GLSL function
```

**Comparison of tone mapping operators:**

| Operator | Character | Best For |
|----------|-----------|----------|
| `NoToneMapping` | Raw, can clip | Non-HDR scenes, manual control |
| `LinearToneMapping` | Simple, dim | Basic exposure control |
| `ReinhardToneMapping` | Soft, even | General purpose, no clipping |
| `CineonToneMapping` | Filmic S-curve | Cinematic look |
| `ACESFilmicToneMapping` | Warm, saturated | Product viz, cinematic |
| `AgXToneMapping` | Neutral, accurate | Matching Blender output, natural |
| `NeutralToneMapping` | Balanced | glTF/Khronos standard, web |

### Exposure Control

`toneMappingExposure` multiplies all pixel values before tone mapping is applied:

```js
renderer.toneMappingExposure = 1.0;  // Default
renderer.toneMappingExposure = 2.0;  // 2x brighter (1 stop up)
renderer.toneMappingExposure = 0.5;  // Half brightness (1 stop down)
```

In a post-processing pipeline, control exposure via a custom shader:

```js
const ExposureShader = {
  uniforms: {
    tDiffuse: { value: null },
    exposure: { value: 1.0 }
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
    uniform float exposure;
    varying vec2 vUv;
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      gl_FragColor = vec4(color.rgb * exposure, color.a);
    }
  `
};
```

### Custom Color Adjustments

#### Brightness, Contrast, Saturation Shader

```js
const ColorAdjustShader = {
  uniforms: {
    tDiffuse: { value: null },
    brightness: { value: 0.0 },    // -1 to 1
    contrast: { value: 1.0 },      // 0 to 2
    saturation: { value: 1.0 }     // 0 to 2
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
    uniform float brightness;
    uniform float contrast;
    uniform float saturation;
    varying vec2 vUv;

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      vec3 rgb = color.rgb;

      // Brightness
      rgb += brightness;

      // Contrast (pivot at 0.5)
      rgb = (rgb - 0.5) * contrast + 0.5;

      // Saturation
      float luminance = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
      rgb = mix(vec3(luminance), rgb, saturation);

      gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), color.a);
    }
  `
};
```

### 3D LUT Color Grading

A Look-Up Table (LUT) is a 3D texture that maps every input RGB color to an output RGB color. LUTs are created in tools like DaVinci Resolve, Photoshop, or Hald CLUT generators.

#### Loading and Applying a 3D LUT

```js
import { LUT3DEffect } from 'postprocessing'; // pmndrs library
import { LUTCubeLoader } from 'three/addons/loaders/LUTCubeLoader.js';

// Load a .cube LUT file
const lutLoader = new LUTCubeLoader();
lutLoader.load('cinematic.cube', (result) => {
  // result.texture3D is a Data3DTexture
  // Apply via custom shader or pmndrs postprocessing
  applyLUT(result.texture3D);
});
```

#### Custom LUT Shader Pass

```js
const LUTShader = {
  uniforms: {
    tDiffuse: { value: null },
    lutMap: { value: null },
    lutSize: { value: 32 },      // LUT dimension (typically 16, 32, or 64)
    intensity: { value: 1.0 }    // Blend between original and graded
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    precision highp sampler3D;
    uniform sampler2D tDiffuse;
    uniform sampler3D lutMap;
    uniform float lutSize;
    uniform float intensity;
    varying vec2 vUv;

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);

      // Scale and offset for correct LUT sampling
      float scale = (lutSize - 1.0) / lutSize;
      float offset = 0.5 / lutSize;

      vec3 lutCoord = color.rgb * scale + offset;
      vec3 graded = texture(lutMap, lutCoord).rgb;

      gl_FragColor = vec4(mix(color.rgb, graded, intensity), color.a);
    }
  `
};
```

### Film Grain

Film grain adds random noise to simulate the texture of analog film:

```js
const FilmGrainShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0.0 },
    intensity: { value: 0.05 },
    grayscale: { value: false }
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
    uniform float time;
    uniform float intensity;
    uniform bool grayscale;
    varying vec2 vUv;

    // Simple hash function for noise
    float hash(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float noise = hash(vUv * 1000.0 + time * 100.0) - 0.5;

      if (grayscale) {
        color.rgb += noise * intensity;
      } else {
        color.r += (hash(vUv * 1000.0 + time * 100.0) - 0.5) * intensity;
        color.g += (hash(vUv * 1000.0 + time * 100.0 + 1.0) - 0.5) * intensity;
        color.b += (hash(vUv * 1000.0 + time * 100.0 + 2.0) - 0.5) * intensity;
      }

      gl_FragColor = vec4(clamp(color.rgb, 0.0, 1.0), color.a);
    }
  `
};
```

### Vignette Effect

Vignette darkens the edges of the frame, drawing the eye toward the center:

```js
const VignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    offset: { value: 1.0 },     // Vignette start distance from center
    darkness: { value: 1.0 }    // Darkening amount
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
    uniform float offset;
    uniform float darkness;
    varying vec2 vUv;

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);

      // Distance from center (0 at center, ~0.7 at corners)
      vec2 uv = (vUv - 0.5) * 2.0;
      float dist = dot(uv, uv);

      // Apply darkening
      color.rgb *= smoothstep(0.8, offset * 0.799, dist * (darkness + offset));

      gl_FragColor = color;
    }
  `
};
```

## Complete Code Examples

### Example 1: Tone Mapping Comparison

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1, 5);
const controls = new OrbitControls(camera, renderer.domElement);

// Load HDR environment
new RGBELoader().load('studio_1k.hdr', (hdr) => {
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = hdr;
  scene.background = hdr;
});

// Test objects with varying materials
const sphereGeo = new THREE.SphereGeometry(0.5, 64, 64);

const chrome = new THREE.Mesh(sphereGeo, new THREE.MeshStandardMaterial({
  color: 0xffffff, metalness: 1.0, roughness: 0.0
}));
chrome.position.set(-2, 0.5, 0);
scene.add(chrome);

const red = new THREE.Mesh(sphereGeo, new THREE.MeshStandardMaterial({
  color: 0xff0000, metalness: 0.0, roughness: 0.5
}));
red.position.set(0, 0.5, 0);
scene.add(red);

const emissive = new THREE.Mesh(sphereGeo, new THREE.MeshStandardMaterial({
  color: 0x000000, emissive: 0xffaa00, emissiveIntensity: 5.0
}));
emissive.position.set(2, 0.5, 0);
scene.add(emissive);

// Floor
scene.add(new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.8 })
).rotateX(-Math.PI / 2));

// GUI for tone mapping comparison
const gui = new GUI();

const toneMappings = {
  'None': THREE.NoToneMapping,
  'Linear': THREE.LinearToneMapping,
  'Reinhard': THREE.ReinhardToneMapping,
  'Cineon': THREE.CineonToneMapping,
  'ACES Filmic': THREE.ACESFilmicToneMapping,
  'AgX': THREE.AgXToneMapping,
  'Neutral': THREE.NeutralToneMapping
};

const params = {
  toneMapping: 'ACES Filmic',
  exposure: 1.0,
  backgroundBlurriness: 0.0,
  backgroundIntensity: 1.0
};

gui.add(params, 'toneMapping', Object.keys(toneMappings)).onChange((v) => {
  renderer.toneMapping = toneMappings[v];
  scene.traverse((obj) => {
    if (obj.material) obj.material.needsUpdate = true;
  });
});

gui.add(params, 'exposure', 0, 5, 0.01).onChange((v) => {
  renderer.toneMappingExposure = v;
});

gui.add(params, 'backgroundBlurriness', 0, 1, 0.01).onChange((v) => {
  scene.backgroundBlurriness = v;
});

gui.add(params, 'backgroundIntensity', 0, 3, 0.01).onChange((v) => {
  scene.backgroundIntensity = v;
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Complete Cinematic Color Grading Pipeline

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0);
controls.update();

// Scene content
const material = new THREE.MeshStandardMaterial({
  color: 0xcc8855, roughness: 0.4, metalness: 0.2
});

const torus = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1.2, 0.4, 128, 32), material
);
torus.position.y = 2;
torus.castShadow = true;
scene.add(torus);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.8 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const dirLight = new THREE.DirectionalLight(0xffeedd, 2);
dirLight.position.set(5, 10, 5);
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0x222244, 0.3));

// ---- Color grading shaders ----

const ColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    brightness: { value: 0.0 },
    contrast: { value: 1.0 },
    saturation: { value: 1.0 },
    temperature: { value: 0.0 },  // -1 (cool) to 1 (warm)
    tint: { value: 0.0 }          // -1 (green) to 1 (magenta)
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
    uniform float brightness;
    uniform float contrast;
    uniform float saturation;
    uniform float temperature;
    uniform float tint;
    varying vec2 vUv;

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      vec3 rgb = color.rgb;

      // Temperature (warm/cool shift)
      rgb.r += temperature * 0.1;
      rgb.b -= temperature * 0.1;

      // Tint (green/magenta shift)
      rgb.g += tint * 0.1;

      // Brightness
      rgb += brightness;

      // Contrast
      rgb = (rgb - 0.5) * contrast + 0.5;

      // Saturation
      float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
      rgb = mix(vec3(luma), rgb, saturation);

      gl_FragColor = vec4(clamp(rgb, 0.0, 1.0), color.a);
    }
  `
};

const VignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    offset: { value: 1.0 },
    darkness: { value: 1.0 }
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
    uniform float offset;
    uniform float darkness;
    varying vec2 vUv;

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      vec2 uv = (vUv - 0.5) * 2.0;
      float vignette = smoothstep(0.8, offset * 0.799, dot(uv, uv) * (darkness + offset));
      color.rgb *= vignette;
      gl_FragColor = color;
    }
  `
};

const FilmGrainShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0.0 },
    intensity: { value: 0.04 }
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
    uniform float time;
    uniform float intensity;
    varying vec2 vUv;

    float hash(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float noise = (hash(vUv * 1000.0 + time * 100.0) - 0.5) * intensity;
      color.rgb += noise;
      gl_FragColor = vec4(clamp(color.rgb, 0.0, 1.0), color.a);
    }
  `
};

// ---- Post-processing pipeline ----

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

// Subtle bloom
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.3, 0.5, 0.95
);
composer.addPass(bloom);

// Output (tone mapping + sRGB)
composer.addPass(new OutputPass());

// Color grading (after tone mapping)
const colorGrading = new ShaderPass(ColorGradingShader);
composer.addPass(colorGrading);

// Vignette
const vignette = new ShaderPass(VignetteShader);
composer.addPass(vignette);

// Film grain (last visual effect)
const filmGrain = new ShaderPass(FilmGrainShader);
composer.addPass(filmGrain);

// GUI
const gui = new GUI();

const gradeFolder = gui.addFolder('Color Grading');
gradeFolder.add(colorGrading.uniforms['brightness'], 'value', -0.3, 0.3, 0.01).name('brightness');
gradeFolder.add(colorGrading.uniforms['contrast'], 'value', 0.5, 2.0, 0.01).name('contrast');
gradeFolder.add(colorGrading.uniforms['saturation'], 'value', 0.0, 2.0, 0.01).name('saturation');
gradeFolder.add(colorGrading.uniforms['temperature'], 'value', -1.0, 1.0, 0.01).name('temperature');
gradeFolder.add(colorGrading.uniforms['tint'], 'value', -1.0, 1.0, 0.01).name('tint');

const vigFolder = gui.addFolder('Vignette');
vigFolder.add(vignette.uniforms['offset'], 'value', 0.5, 2.0, 0.1).name('offset');
vigFolder.add(vignette.uniforms['darkness'], 'value', 0.0, 3.0, 0.1).name('darkness');

const grainFolder = gui.addFolder('Film Grain');
grainFolder.add(filmGrain.uniforms['intensity'], 'value', 0.0, 0.2, 0.005).name('intensity');

const bloomFolder = gui.addFolder('Bloom');
bloomFolder.add(bloom, 'strength', 0, 2, 0.05);
bloomFolder.add(bloom, 'threshold', 0, 1, 0.05);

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
  torus.rotation.y += 0.005;
  filmGrain.uniforms['time'].value = clock.getElapsedTime();
  controls.update();
  composer.render();
}
animate();
```

### Example 3: 3D LUT from .cube File

```js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LUTCubeLoader } from 'three/addons/loaders/LUTCubeLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x333333);
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 6);
const controls = new OrbitControls(camera, renderer.domElement);

// Scene content
const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 64),
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.5 })
);
sphere.position.y = 1;
scene.add(sphere);

scene.add(new THREE.DirectionalLight(0xffeedd, 1.5).position.set(3, 8, 5));
scene.add(new THREE.AmbientLight(0x333344, 0.4));

// LUT Shader
const LUTShader = {
  uniforms: {
    tDiffuse: { value: null },
    lutMap: { value: null },
    lutSize: { value: 32.0 },
    intensity: { value: 1.0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    precision highp sampler3D;
    uniform sampler2D tDiffuse;
    uniform sampler3D lutMap;
    uniform float lutSize;
    uniform float intensity;
    varying vec2 vUv;

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float scale = (lutSize - 1.0) / lutSize;
      float offset = 0.5 / lutSize;
      vec3 lutCoord = clamp(color.rgb, 0.0, 1.0) * scale + offset;
      vec3 graded = texture(lutMap, lutCoord).rgb;
      gl_FragColor = vec4(mix(color.rgb, graded, intensity), color.a);
    }
  `
};

// Composer
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new OutputPass());

// LUT pass (after tone mapping)
const lutPass = new ShaderPass(LUTShader);
lutPass.enabled = false; // Enabled once LUT loads
composer.addPass(lutPass);

// Load LUT
const lutLoader = new LUTCubeLoader();
lutLoader.load('cinematic_warm.cube', (result) => {
  lutPass.uniforms['lutMap'].value = result.texture3D;
  lutPass.uniforms['lutSize'].value = result.size;
  lutPass.enabled = true;
  console.log(`LUT loaded: ${result.title}, size: ${result.size}`);
});

function animate() {
  requestAnimationFrame(animate);
  sphere.rotation.y += 0.005;
  controls.update();
  composer.render();
}
animate();
```

## Best Practices

1. **Apply tone mapping before color grading.** LUTs and color adjustments expect LDR (0-1) input values. If applied to HDR values, results will be unpredictable.

2. **Use `AgXToneMapping` for neutral, accurate results.** It preserves hue better than ACES Filmic across a wider range of colors, making subsequent color grading more predictable.

3. **Keep film grain subtle.** Intensity values of 0.02-0.06 provide a cinematic texture without becoming distracting. Higher values look like noise/artifacts.

4. **Animate film grain with time.** Update the `time` uniform every frame so the grain pattern changes, simulating real film stock.

5. **Use the LUT `intensity` uniform for blending.** Setting intensity to 0.5-0.8 instead of 1.0 produces a more natural grade that does not overpower the scene.

6. **Apply vignette after all color corrections.** Vignette should be the last darkening effect so it is not amplified by subsequent contrast adjustments.

7. **Match tone mapping between Blender and Three.js** when using baked textures. If Blender uses AgX and Three.js uses ACES, colors will not match. Align the tone mapping operators.

## Common Pitfalls

1. **Double tone mapping.** If `renderer.toneMapping` is set AND an `OutputPass` is in the pipeline, tone mapping is applied twice. Set `renderer.toneMapping = THREE.NoToneMapping` when using `OutputPass`.

2. **Color grading in linear space.** If you apply brightness/contrast/saturation before tone mapping and sRGB conversion, the math operates on linear values and the visual result will be wrong. Apply color grading after `OutputPass`.

3. **LUT applied to HDR values.** A standard LUT expects input values in the 0-1 range. HDR pixels (values > 1) will be clamped or sampled from the edge of the LUT, producing flat highlights. Always tone map first.

4. **Not updating film grain time.** If the `time` uniform is not updated, the grain pattern is static and looks like a fixed texture overlay rather than dynamic film grain.

5. **Vignette too strong.** Heavy vignette looks like a design template rather than a cinematic effect. Keep `darkness` at 0.5-1.5 for subtle results.

6. **Ignoring display calibration.** Color grading looks different on every monitor. Design for the average case and test on multiple displays when possible.

## Performance Considerations

- **Tone mapping** is nearly free -- a few math operations per pixel. There is no measurable performance difference between operators.

- **Color grading shader** (brightness/contrast/saturation) is a single pass with minimal ALU operations. Negligible cost.

- **3D LUT lookup** requires a single `texture()` call with trilinear interpolation. Very fast on all GPUs. The LUT texture itself is small (32x32x32 RGBA = 128KB).

- **Film grain** adds a hash function per pixel. Cheap, but can interact with compression artifacts on low-bitrate video capture.

- **Vignette** is a single pass with a smoothstep. Negligible cost.

- **Total pipeline cost** for color grading (all effects combined): 3-4 full-screen passes. This is lightweight compared to spatial effects like bloom or SSAO.

## References

- [Three.js Docs - Renderer Constants (Tone Mapping)](https://threejs.org/docs/#api/en/constants/Renderer)
- [Three.js Examples - Tone Mapping](https://threejs.org/examples/webgl_tonemapping.html)
- [Three.js Fundamentals - 3D LUT Post-Processing](https://threejsfundamentals.org/threejs/lessons/threejs-post-processing-3dlut.html)
- [Color Management in Three.js - Don McCurdy](https://www.donmccurdy.com/2020/06/17/color-management-in-threejs/)
- [AgX Tone Mapping - Three.js Issue #27362](https://github.com/mrdoob/three.js/issues/27362)
- [ACES Filmic Tone Mapping Curve](https://knarkowicz.wordpress.com/2016/01/06/aces-filmic-tone-mapping-curve/)
- [Color Grading Techniques - moldstud.com](https://moldstud.com/articles/p-an-in-depth-look-at-color-grading-techniques-in-threejs-post-processing)

## Related Topics

- [EffectComposer Architecture](./effect-composer-architecture.md)
- [Bloom, SSAO, and DOF](./bloom-ssao-dof.md)
- [Custom Render Passes](./custom-render-passes.md)
- [Image-Based Lighting](../05-lighting-and-shadows/image-based-lighting.md)
- [Materials and PBR](../04-materials-and-pbr/)

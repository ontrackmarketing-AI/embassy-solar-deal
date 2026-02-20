# Fog and Volumetrics
> Category: 08 - Environment and Atmosphere | Difficulty: Intermediate | Three.js r170+

## Overview

Fog adds atmospheric depth to 3D scenes by gradually blending distant objects with a fog color, simulating how particles in the air scatter and absorb light. In Three.js, fog is a post-lighting color blend that modifies the final fragment color based on the distance from the camera. This simple technique provides depth cues, hides the far clipping plane, and creates mood and atmosphere.

Three.js provides two built-in fog implementations: `THREE.Fog` (linear fog) and `THREE.FogExp2` (exponential fog). For more advanced effects like height-based fog, colored volumetric fog, or post-processing depth fog, custom implementations are needed.

While built-in fog is computationally inexpensive and widely supported, it has limitations -- it does not interact with shadows, does not scatter light, and applies uniformly across the scene. Volumetric fog techniques using custom shaders or post-processing overcome these limitations at higher computational cost.

## Prerequisites

- Basic understanding of Three.js scenes and rendering
- Familiarity with material types (Standard, Physical, Shader)
- Understanding of fragment shaders for custom fog effects
- Knowledge of render targets for post-processing fog

## Core Concepts

### THREE.Fog (Linear Fog)

Linear fog transitions smoothly from no fog (at the `near` distance) to full fog (at the `far` distance). Objects closer than `near` are unaffected; objects beyond `far` are completely obscured by the fog color.

```javascript
import * as THREE from 'three';

const scene = new THREE.Scene();

// Linear fog: starts at distance 10, fully opaque at distance 50
scene.fog = new THREE.Fog(
  0xcccccc,  // Fog color (should typically match scene.background)
  10,        // Near distance (fog starts)
  50         // Far distance (fully fogged)
);

// Match background color to fog color for seamless blending
scene.background = new THREE.Color(0xcccccc);
```

The fog factor for linear fog is calculated as:
```
fogFactor = (far - distance) / (far - near)
```

### THREE.FogExp2 (Exponential Fog)

Exponential fog increases density exponentially with distance. It does not have near/far boundaries -- instead, a single `density` value controls how quickly objects fade. This produces a more natural, atmospheric look.

```javascript
// Exponential fog with density 0.02
scene.fog = new THREE.FogExp2(0xaabbcc, 0.02);
scene.background = new THREE.Color(0xaabbcc);
```

The fog factor for exponential fog is calculated as:
```
fogFactor = exp(-density * density * distance * distance)
```

**Density reference values:**
- 0.001 - Very light haze (visibility ~1000 units)
- 0.01 - Light fog (visibility ~100 units)
- 0.05 - Medium fog (visibility ~20 units)
- 0.1 - Heavy fog (visibility ~10 units)
- 0.5 - Extremely dense fog (visibility ~2 units)

### Fog and Materials

Built-in Three.js fog is applied to all materials that have `fog: true` (the default). You can disable fog on specific materials:

```javascript
// Fog affects this material (default)
const material1 = new THREE.MeshStandardMaterial({
  color: 0xff0000,
  fog: true  // Default
});

// Fog does NOT affect this material
const material2 = new THREE.MeshBasicMaterial({
  color: 0x00ff00,
  fog: false  // Excluded from fog
});

// ShaderMaterial requires manual fog implementation
const shaderMaterial = new THREE.ShaderMaterial({
  fog: true,  // Adds fog uniforms, but you must implement fog in the shader
  uniforms: THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,  // Adds fogColor, fogNear, fogFar, fogDensity
    { /* your uniforms */ }
  ]),
  vertexShader: `
    varying float vFogDepth;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vFogDepth = -mvPosition.z;
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: `
    uniform vec3 fogColor;
    uniform float fogNear;
    uniform float fogFar;
    varying float vFogDepth;

    void main() {
      vec3 baseColor = vec3(1.0, 0.0, 0.0);

      // Linear fog calculation
      float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
      vec3 finalColor = mix(baseColor, fogColor, fogFactor);

      gl_FragColor = vec4(finalColor, 1.0);
    }
  `
});
```

### Animated Fog

Fog parameters can be changed at runtime for dynamic weather effects:

```javascript
// Gradual fog increase (approaching fog bank)
function animateFog(time) {
  const density = 0.01 + Math.sin(time * 0.5) * 0.005;
  scene.fog.density = density;

  // Also animate fog color for time-of-day effects
  const hour = (time * 0.1) % 24;
  if (hour < 6 || hour > 18) {
    scene.fog.color.setHex(0x111122); // Night fog
  } else if (hour < 8 || hour > 16) {
    scene.fog.color.setHex(0xffaa66); // Golden hour
  } else {
    scene.fog.color.setHex(0xccddee); // Day fog
  }
  scene.background.copy(scene.fog.color);
}
```

### Height-Based Fog (Custom Shader)

Built-in fog applies uniformly based on camera distance. Height-based fog varies with Y position, creating realistic ground-level mist while leaving the sky clear:

```javascript
import * as THREE from 'three';

// Custom fog material that blends height and distance
const heightFogMaterial = new THREE.MeshStandardMaterial({
  color: 0x44aa88,
  roughness: 0.7
});

heightFogMaterial.onBeforeCompile = (shader) => {
  // Add custom uniforms
  shader.uniforms.fogHeightMin = { value: 0.0 };
  shader.uniforms.fogHeightMax = { value: 5.0 };
  shader.uniforms.fogHeightDensity = { value: 0.5 };

  // Add varying for world position
  shader.vertexShader = shader.vertexShader.replace(
    '#include <common>',
    `
    #include <common>
    varying vec3 vWorldPos;
    `
  );

  shader.vertexShader = shader.vertexShader.replace(
    '#include <fog_vertex>',
    `
    #include <fog_vertex>
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    `
  );

  // Replace fog calculation with height-based fog
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <common>',
    `
    #include <common>
    varying vec3 vWorldPos;
    uniform float fogHeightMin;
    uniform float fogHeightMax;
    uniform float fogHeightDensity;
    `
  );

  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <fog_fragment>',
    `
    #ifdef USE_FOG
      float heightFog = 1.0 - smoothstep(fogHeightMin, fogHeightMax, vWorldPos.y);
      heightFog *= fogHeightDensity;

      // Combine with distance fog
      #ifdef FOG_EXP2
        float distFog = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      #else
        float distFog = smoothstep(fogNear, fogFar, vFogDepth);
      #endif

      float combinedFog = max(heightFog, distFog);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, combinedFog);
    #endif
    `
  );
};
```

### Colored/Gradient Fog

Standard fog uses a single color. For more atmospheric effects, you can implement multi-colored fog that varies with direction:

```javascript
// Custom fog with separate horizon and zenith colors
const gradientFogShader = new THREE.ShaderMaterial({
  fog: true,
  uniforms: {
    ...THREE.UniformsLib.fog,
    fogHorizonColor: { value: new THREE.Color(0xff8844) },
    fogZenithColor: { value: new THREE.Color(0x0044aa) },
    baseColor: { value: new THREE.Color(0x44aa88) },
  },
  vertexShader: `
    varying float vFogDepth;
    varying vec3 vWorldPosition;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vFogDepth = -mvPosition.z;
      vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: `
    uniform vec3 fogColor;
    uniform vec3 fogHorizonColor;
    uniform vec3 fogZenithColor;
    uniform float fogNear;
    uniform float fogFar;
    uniform vec3 baseColor;
    varying float vFogDepth;
    varying vec3 vWorldPosition;

    void main() {
      // Distance fog factor
      float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);

      // Directional fog color based on view direction
      vec3 viewDir = normalize(vWorldPosition - cameraPosition);
      float upness = viewDir.y * 0.5 + 0.5;
      vec3 directionalFogColor = mix(fogHorizonColor, fogZenithColor, upness);

      // Blend base color with directional fog
      vec3 finalColor = mix(baseColor, directionalFogColor, fogFactor);
      gl_FragColor = vec4(finalColor, 1.0);
    }
  `
});
```

### Post-Processing Depth Fog

For maximum control over fog appearance, use a post-processing approach that reads the depth buffer:

```javascript
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Depth-based fog post-processing shader
const DepthFogShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    cameraNear: { value: 0.1 },
    cameraFar: { value: 100 },
    fogColor: { value: new THREE.Color(0xaabbcc) },
    fogNear: { value: 5.0 },
    fogFar: { value: 50.0 },
    fogDensity: { value: 0.02 },
    fogMode: { value: 0 }, // 0 = linear, 1 = exponential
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
    uniform sampler2D tDepth;
    uniform float cameraNear;
    uniform float cameraFar;
    uniform vec3 fogColor;
    uniform float fogNear;
    uniform float fogFar;
    uniform float fogDensity;
    uniform int fogMode;
    varying vec2 vUv;

    float linearizeDepth(float depth) {
      float z = depth * 2.0 - 1.0;
      return (2.0 * cameraNear * cameraFar) / (cameraFar + cameraNear - z * (cameraFar - cameraNear));
    }

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float depth = texture2D(tDepth, vUv).x;
      float viewZ = linearizeDepth(depth);

      float fogFactor;
      if (fogMode == 0) {
        fogFactor = smoothstep(fogNear, fogFar, viewZ);
      } else {
        fogFactor = 1.0 - exp(-fogDensity * viewZ * fogDensity * viewZ);
      }

      gl_FragColor = vec4(mix(color.rgb, fogColor, fogFactor), color.a);
    }
  `
};

// Setup composer with depth fog
const renderTarget = new THREE.WebGLRenderTarget(
  window.innerWidth, window.innerHeight,
  {
    depthTexture: new THREE.DepthTexture(window.innerWidth, window.innerHeight),
    depthBuffer: true
  }
);

const composer = new EffectComposer(renderer, renderTarget);
composer.addPass(new RenderPass(scene, camera));

const fogPass = new ShaderPass(DepthFogShader);
fogPass.uniforms.tDepth.value = renderTarget.depthTexture;
fogPass.uniforms.cameraNear.value = camera.near;
fogPass.uniforms.cameraFar.value = camera.far;
composer.addPass(fogPass);

function animate() {
  requestAnimationFrame(animate);
  composer.render();
}
```

## Complete Code Examples

### Example 1: Atmospheric Forest Scene

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
const fogColor = new THREE.Color(0x8899aa);
scene.fog = new THREE.FogExp2(fogColor, 0.04);
scene.background = fogColor;

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 3, 15);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0x667788, 0.5);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffeedd, 1.5);
dirLight.position.set(10, 20, 10);
dirLight.castShadow = true;
scene.add(dirLight);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x334422, roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Simple tree function
function createTree(x, z) {
  const group = new THREE.Group();

  // Trunk
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.2, 2, 8),
    new THREE.MeshStandardMaterial({ color: 0x553311, roughness: 0.9 })
  );
  trunk.position.y = 1;
  trunk.castShadow = true;
  group.add(trunk);

  // Foliage
  const foliage = new THREE.Mesh(
    new THREE.ConeGeometry(1.2, 3, 8),
    new THREE.MeshStandardMaterial({ color: 0x225522, roughness: 0.8 })
  );
  foliage.position.y = 3.5;
  foliage.castShadow = true;
  group.add(foliage);

  group.position.set(x, 0, z);
  return group;
}

// Place trees randomly
for (let i = 0; i < 100; i++) {
  const x = (Math.random() - 0.5) * 60;
  const z = (Math.random() - 0.5) * 60;
  if (Math.abs(x) > 3 || Math.abs(z) > 3) { // Clear area near camera
    scene.add(createTree(x, z));
  }
}

// Animate fog density with a breathing effect
function animate(time) {
  requestAnimationFrame(animate);
  const t = time * 0.001;

  // Subtle fog density animation
  scene.fog.density = 0.04 + Math.sin(t * 0.3) * 0.005;

  controls.update();
  renderer.render(scene, camera);
}
animate(0);
```

### Example 2: Fog with Transparency

```javascript
import * as THREE from 'three';

// When using fog with transparent objects, special care is needed
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x000011, 5, 30);
scene.background = new THREE.Color(0x000011);

// Opaque objects work normally with fog
const opaqueBox = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({
    color: 0xff0000,
    fog: true  // Fog applies normally
  })
);
opaqueBox.position.set(-2, 0.5, -5);
scene.add(opaqueBox);

// Transparent objects: fog blends with the fog color,
// which can look wrong if the transparent object should
// show through to the background
const transparentSphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 32, 32),
  new THREE.MeshPhysicalMaterial({
    color: 0x4488ff,
    transmission: 0.9,
    thickness: 0.5,
    roughness: 0.0,
    fog: true   // Fog affects the transmissive surface
  })
);
transparentSphere.position.set(2, 1, -5);
scene.add(transparentSphere);

// Particles typically need fog disabled to avoid ugly color blending
const particleMaterial = new THREE.PointsMaterial({
  color: 0xffff00,
  size: 0.1,
  fog: false,   // Disable fog on particles
  transparent: true,
  blending: THREE.AdditiveBlending
});

// Alternatively, keep fog on particles but match particle color
// to blend naturally with fog:
const fogFriendlyParticles = new THREE.PointsMaterial({
  color: 0xffffaa,
  size: 0.1,
  fog: true,    // Fog will blend particle color with fog color
  transparent: true,
  opacity: 0.6
});
```

### Example 3: Dynamic Weather Fog System

```javascript
import * as THREE from 'three';

/**
 * Weather system that manages fog, lighting, and atmosphere
 */
class WeatherSystem {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.currentWeather = 'clear';
    this.transitionSpeed = 0.02;

    // Target values for smooth transitions
    this.targetFogDensity = 0.001;
    this.targetFogColor = new THREE.Color(0xaaccee);
    this.targetAmbientIntensity = 0.5;
    this.targetExposure = 1.0;

    // Current values
    this.currentFogDensity = 0.001;
    this.currentFogColor = new THREE.Color(0xaaccee);

    // Initialize fog
    scene.fog = new THREE.FogExp2(this.currentFogColor, this.currentFogDensity);
    scene.background = this.currentFogColor.clone();
  }

  /**
   * Weather presets
   */
  static PRESETS = {
    clear: {
      fogDensity: 0.001,
      fogColor: 0xaaddff,
      ambientIntensity: 0.6,
      exposure: 1.2
    },
    overcast: {
      fogDensity: 0.008,
      fogColor: 0x999999,
      ambientIntensity: 0.4,
      exposure: 0.8
    },
    lightFog: {
      fogDensity: 0.03,
      fogColor: 0xbbccdd,
      ambientIntensity: 0.3,
      exposure: 0.7
    },
    heavyFog: {
      fogDensity: 0.08,
      fogColor: 0x99aabb,
      ambientIntensity: 0.2,
      exposure: 0.5
    },
    night: {
      fogDensity: 0.02,
      fogColor: 0x0a0a1a,
      ambientIntensity: 0.1,
      exposure: 0.3
    },
    storm: {
      fogDensity: 0.05,
      fogColor: 0x334455,
      ambientIntensity: 0.15,
      exposure: 0.4
    }
  };

  setWeather(presetName) {
    const preset = WeatherSystem.PRESETS[presetName];
    if (!preset) return;

    this.currentWeather = presetName;
    this.targetFogDensity = preset.fogDensity;
    this.targetFogColor.set(preset.fogColor);
    this.targetAmbientIntensity = preset.ambientIntensity;
    this.targetExposure = preset.exposure;
  }

  update(deltaTime) {
    const speed = this.transitionSpeed * deltaTime * 60;

    // Smooth transition for fog density
    this.currentFogDensity += (this.targetFogDensity - this.currentFogDensity) * speed;
    this.scene.fog.density = this.currentFogDensity;

    // Smooth transition for fog color
    this.currentFogColor.lerp(this.targetFogColor, speed);
    this.scene.fog.color.copy(this.currentFogColor);
    this.scene.background.copy(this.currentFogColor);

    // Smooth transition for exposure
    const currentExposure = this.renderer.toneMappingExposure;
    this.renderer.toneMappingExposure += (this.targetExposure - currentExposure) * speed;
  }
}

// Usage
const weather = new WeatherSystem(scene, renderer);

// Cycle through weather on key press
const weatherCycle = ['clear', 'overcast', 'lightFog', 'heavyFog', 'storm', 'night'];
let weatherIndex = 0;

window.addEventListener('keydown', (e) => {
  if (e.key === 'w') {
    weatherIndex = (weatherIndex + 1) % weatherCycle.length;
    weather.setWeather(weatherCycle[weatherIndex]);
    console.log('Weather:', weatherCycle[weatherIndex]);
  }
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  weather.update(delta);
  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Match fog color to background color.** If the fog color differs from the background, objects fade to one color while the sky is another, creating an obvious visual discontinuity.

2. **Use FogExp2 for outdoor scenes.** Exponential fog produces more natural-looking atmospheric perspective than linear fog, as real-world light scattering follows an exponential curve.

3. **Use linear Fog for controlled environments.** When you need precise control over where fog starts and ends (e.g., hiding a room's far wall), linear fog with near/far parameters is easier to control.

4. **Disable fog on skyboxes and backgrounds.** Sky and background materials should have `fog: false` to prevent them from being fogged -- they represent the sky, which is the source of the fog.

5. **Transition fog smoothly.** Abrupt changes in fog density or color are jarring. Use lerp/smoothstep transitions over 1-3 seconds for weather changes.

6. **Set fog: false on additive/emissive particles.** Fog applied to additive-blended particles often produces ugly color artifacts. Disable fog on particle materials.

7. **Consider post-processing fog for precision.** Built-in fog works per-material. Post-processing depth fog gives you full control over the fog curve and allows effects like height fog and colored fog without modifying any materials.

## Common Pitfalls

1. **Fog color does not match background.** This is the most common mistake. Objects fade to the fog color but the background is a different color, creating a visible band at the fog boundary.

2. **ShaderMaterial ignoring fog.** Custom ShaderMaterials require manual fog implementation. Setting `fog: true` only adds uniforms -- you must compute and apply the fog factor in your fragment shader.

3. **Fog affecting the skybox.** If your sky material has `fog: true` (default), the sky itself will be fogged. Set `fog: false` on sky/background materials.

4. **Not accounting for fog in transparent objects.** Fog blends the fragment color toward the fog color, which can make transparent objects look opaque at distance. Consider disabling fog or using custom blending for glass and transmissive materials.

5. **Using fog near/far values smaller than the camera frustum.** If fog.far < camera.far, objects beyond the fog distance are fully fogged but still rendered, wasting GPU effort. Align fog.far with camera.far.

6. **Expecting fog to interact with shadows.** Built-in fog does not scatter light or interact with shadows. Shadowed areas receive the same fog treatment as lit areas. Volumetric lighting is needed for light-fog interaction.

## Performance Considerations

- Built-in `THREE.Fog` and `THREE.FogExp2` add negligible performance cost -- just a single mix operation per fragment in the shader.
- Post-processing depth fog adds one full-screen pass, which costs approximately 0.5-1ms on desktop and 1-3ms on mobile.
- Custom height fog via `onBeforeCompile` adds a few instructions per fragment but reuses existing shader programs (no additional draw calls).
- Volumetric fog (raymarched in shader) is expensive: 10-100 raymarching steps per pixel. Use low resolution and upscale for production.
- Fog can improve performance by hiding distant objects. Combine with `camera.far` reduction and LOD systems for maximum benefit.
- Changing fog density/color at runtime is a uniform update (virtually free). Changing fog type (Fog to FogExp2 or adding/removing fog) triggers shader recompilation.

## References

- [Three.js Fog Documentation](https://threejs.org/docs/#api/en/scenes/Fog)
- [Three.js FogExp2 Documentation](https://threejs.org/docs/#api/en/scenes/FogExp2)
- [Three.js Fog Guide - Three.js Fundamentals](https://threejsfundamentals.org/threejs/lessons/threejs-fog.html)
- [Fog Hacks - Medium (Sneha Belkhale)](https://snayss.medium.com/three-js-fog-hacks-fc0b42f63386)
- [Dynamic Fog with Backgrounds - Medium](https://medium.com/@anumberfromtheghost/fog-with-dynamic-multicolored-backgrounds-in-three-js-b76907629cb1)
- [Depth Buffer Fog Post-Processing - Adam Naili](https://blog.anaili.fr/articles/depth-buffer-fog)
- [Fog in Three.js - Dustin Pfister](https://dustinpfister.github.io/2018/04/16/threejs-fog/)
- [Volumetric Fog in Shaders - Cogs and Levers](https://tuttlem.github.io/2025/02/03/volumetric-fog-in-shaders.html)

## Related Topics

- [Skyboxes and HDRI](./skyboxes-and-hdri.md)
- [Volumetric Lighting](./volumetric-lighting.md)
- [Standard and Physical Materials](../04-materials-and-pbr/standard-and-physical-materials.md)
- [Material Performance](../04-materials-and-pbr/material-performance.md)

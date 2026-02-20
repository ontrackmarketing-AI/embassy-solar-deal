# Volumetric Lighting
> Category: 08 - Environment and Atmosphere | Difficulty: Advanced | Three.js r170+

## Overview

Volumetric lighting simulates the visual phenomenon of light becoming visible as it passes through a participating medium -- dust, smoke, fog, or humid air. These visible shafts of light are known as god rays, crepuscular rays, sunbeams, or light shafts. They occur when light-occluding objects (buildings, trees, clouds) cast volumes of shadow, and the scattered light between those shadows becomes visible.

In Three.js, volumetric lighting is not built-in and must be implemented through custom shaders or post-processing effects. The two primary approaches are: (1) screen-space radial blur post-processing, which is fast and produces good results for sunlight shafts, and (2) raymarching through a volume, which is more physically accurate but significantly more expensive.

Volumetric lighting adds dramatic atmosphere to scenes and is widely used in games, architectural visualization, and cinematic 3D experiences. The post-processing approach is suitable for real-time applications, while raymarching is used when physical accuracy is important.

## Prerequisites

- Understanding of Three.js post-processing pipeline (EffectComposer)
- Familiarity with GLSL fragment shaders
- Knowledge of render targets (WebGLRenderTarget)
- Understanding of screen-space techniques
- Basic knowledge of light scattering physics

## Core Concepts

### The Radial Blur Approach

The most common real-time god ray implementation uses a screen-space post-processing technique based on the GPU Gems 3 paper by Kenny Mitchell. The algorithm works as follows:

1. Render an occlusion mask: light sources appear white, occluders appear black
2. In a post-processing pass, sample along rays from each pixel toward the light source position in screen space
3. Accumulate light samples along each ray, applying decay and weight
4. Blend the result with the original scene image

This produces convincing god rays at relatively low cost.

**Key shader parameters:**
- **Exposure**: Overall intensity/brightness of the light shafts
- **Decay**: How quickly rays fade from the light source outward (0-1)
- **Density**: Controls sample separation along each ray
- **Weight**: Fine-grained brightness control per sample
- **Samples**: Number of samples per ray (quality vs performance tradeoff)

```javascript
// Core god ray shader uniforms and their typical values
const godRayUniforms = {
  tDiffuse: { value: null },        // Scene render
  tOcclusion: { value: null },      // Occlusion mask
  lightPositionOnScreen: { value: new THREE.Vector2(0.5, 0.5) },
  exposure: { value: 0.3 },
  decay: { value: 0.96 },
  density: { value: 0.8 },
  weight: { value: 0.5 },
  samples: { value: 100 }
};
```

### The Volumetric Scattering Shader

The radial blur fragment shader samples along a ray from each pixel to the light source:

```glsl
uniform sampler2D tOcclusion;
uniform vec2 lightPositionOnScreen;
uniform float exposure;
uniform float decay;
uniform float density;
uniform float weight;
uniform int samples;
varying vec2 vUv;

void main() {
  vec2 texCoord = vUv;
  vec2 deltaTextCoord = texCoord - lightPositionOnScreen;
  deltaTextCoord *= 1.0 / float(samples) * density;

  float illuminationDecay = 1.0;
  vec3 color = vec3(0.0);

  for (int i = 0; i < 100; i++) {
    if (i >= samples) break;
    texCoord -= deltaTextCoord;
    vec3 sampleColor = texture2D(tOcclusion, texCoord).rgb;
    sampleColor *= illuminationDecay * weight;
    color += sampleColor;
    illuminationDecay *= decay;
  }

  gl_FragColor = vec4(color * exposure, 1.0);
}
```

### Henyey-Greenstein Phase Function

For more physically accurate scattering, the Henyey-Greenstein phase function models directional scattering:

```glsl
// g: scattering coefficient
// g = 0: isotropic (uniform in all directions)
// g > 0: forward scattering (light continues mostly forward)
// g < 0: back scattering
float henyeyGreenstein(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * 3.14159 * pow(1.0 + g2 - 2.0 * g * cosTheta, 1.5));
}
```

### Raymarching Approach

Raymarching through a volume produces more physically accurate results by sampling light visibility at multiple points along each view ray:

```glsl
// Simplified volumetric raymarching
uniform vec3 lightPosition;
uniform float stepSize;
uniform int maxSteps;
uniform float scatterIntensity;

float volumetricMarch(vec3 rayOrigin, vec3 rayDir) {
  float totalLight = 0.0;
  vec3 currentPos = rayOrigin;

  for (int i = 0; i < 64; i++) {
    if (i >= maxSteps) break;
    currentPos += rayDir * stepSize;

    // Check if current position is in shadow
    // (using shadow map lookup or analytical shadow)
    float shadowFactor = getShadowAt(currentPos);

    // Accumulate scattered light
    vec3 toLight = lightPosition - currentPos;
    float dist = length(toLight);
    float attenuation = 1.0 / (1.0 + dist * dist * 0.01);

    // Phase function for directional scattering
    float cosAngle = dot(normalize(toLight), -rayDir);
    float phase = henyeyGreenstein(cosAngle, 0.7);

    totalLight += shadowFactor * attenuation * phase * scatterIntensity;
  }

  return totalLight;
}
```

## Complete Code Examples

### Example 1: Screen-Space God Rays Post-Processing

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Light source (sun)
const sunLight = new THREE.DirectionalLight(0xffddaa, 3);
sunLight.position.set(5, 10, -5);
scene.add(sunLight);
scene.add(new THREE.AmbientLight(0x222233, 0.5));

// Sun sphere (visual representation)
const sunSphere = new THREE.Mesh(
  new THREE.SphereGeometry(0.5, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xffffcc })
);
sunSphere.position.copy(sunLight.position);
scene.add(sunSphere);

// Occluders (objects that block light)
for (let i = 0; i < 10; i++) {
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(
      0.5 + Math.random() * 2,
      2 + Math.random() * 4,
      0.5 + Math.random() * 2
    ),
    new THREE.MeshStandardMaterial({
      color: 0x444444,
      roughness: 0.7
    })
  );
  box.position.set(
    (Math.random() - 0.5) * 12,
    box.geometry.parameters.height / 2,
    (Math.random() - 0.5) * 8
  );
  scene.add(box);
}

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: 0x333333 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// --- Occlusion Pass ---
// Render the scene with occluders black and sky/light white
const occlusionMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
const occlusionRenderTarget = new THREE.WebGLRenderTarget(
  window.innerWidth / 2,  // Half resolution for performance
  window.innerHeight / 2
);

// --- God Ray Shader ---
const GodRayShader = {
  uniforms: {
    tDiffuse: { value: null },
    tGodRays: { value: null },
    godRayIntensity: { value: 0.8 },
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
    uniform sampler2D tGodRays;
    uniform float godRayIntensity;
    varying vec2 vUv;
    void main() {
      vec4 scene = texture2D(tDiffuse, vUv);
      vec4 rays = texture2D(tGodRays, vUv);
      gl_FragColor = scene + rays * godRayIntensity;
    }
  `
};

const RadialBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    lightPosition: { value: new THREE.Vector2(0.5, 0.5) },
    exposure: { value: 0.25 },
    decay: { value: 0.96 },
    density: { value: 0.8 },
    weight: { value: 0.6 },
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
    uniform vec2 lightPosition;
    uniform float exposure;
    uniform float decay;
    uniform float density;
    uniform float weight;
    varying vec2 vUv;

    const int NUM_SAMPLES = 80;

    void main() {
      vec2 texCoord = vUv;
      vec2 delta = (texCoord - lightPosition) * density / float(NUM_SAMPLES);
      float illuminationDecay = 1.0;
      vec3 color = vec3(0.0);

      for (int i = 0; i < NUM_SAMPLES; i++) {
        texCoord -= delta;
        vec3 sample_color = texture2D(tDiffuse, clamp(texCoord, 0.0, 1.0)).rgb;
        sample_color *= illuminationDecay * weight;
        color += sample_color;
        illuminationDecay *= decay;
      }

      gl_FragColor = vec4(color * exposure, 1.0);
    }
  `
};

// --- Render Pipeline ---
const godRayRT = new THREE.WebGLRenderTarget(
  window.innerWidth / 2, window.innerHeight / 2
);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const combinePass = new ShaderPass(GodRayShader);
combinePass.uniforms.tGodRays.value = godRayRT.texture;
composer.addPass(combinePass);

// Temporary scene for occlusion rendering
const occlusionScene = new THREE.Scene();

function getScreenPosition(object, camera) {
  const vector = object.position.clone().project(camera);
  return new THREE.Vector2(
    (vector.x + 1) / 2,
    (vector.y + 1) / 2
  );
}

function renderGodRays() {
  // Calculate sun screen position
  const sunScreenPos = getScreenPosition(sunSphere, camera);

  // Build occlusion scene: all meshes black, sun white
  occlusionScene.background = new THREE.Color(0x000000);
  occlusionScene.children = [];

  // Add sun as white sphere
  const occSun = sunSphere.clone();
  occSun.material = new THREE.MeshBasicMaterial({ color: 0xffffff });
  occlusionScene.add(occSun);

  // Add occluders as black
  scene.traverse((child) => {
    if (child.isMesh && child !== sunSphere) {
      const occMesh = child.clone();
      occMesh.material = occlusionMaterial;
      occlusionScene.add(occMesh);
    }
  });

  // Render occlusion to target
  renderer.setRenderTarget(occlusionRenderTarget);
  renderer.render(occlusionScene, camera);

  // Render radial blur pass
  const radialBlurMaterial = new THREE.ShaderMaterial({
    uniforms: {
      ...RadialBlurShader.uniforms,
      tDiffuse: { value: occlusionRenderTarget.texture },
      lightPosition: { value: sunScreenPos }
    },
    vertexShader: RadialBlurShader.vertexShader,
    fragmentShader: RadialBlurShader.fragmentShader
  });

  const fullScreenQuad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    radialBlurMaterial
  );
  const orthoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadScene = new THREE.Scene();
  quadScene.add(fullScreenQuad);

  renderer.setRenderTarget(godRayRT);
  renderer.render(quadScene, orthoCamera);
  renderer.setRenderTarget(null);

  radialBlurMaterial.dispose();
  fullScreenQuad.geometry.dispose();
}

function animate() {
  requestAnimationFrame(animate);
  renderGodRays();
  composer.render();
  controls.update();
}
animate();
```

### Example 2: Volumetric Light Cone (Spotlight Volume)

```javascript
import * as THREE from 'three';

/**
 * Creates a visible volumetric cone for a spotlight effect.
 * Uses a transparent mesh with custom shader for light volume.
 */
function createVolumetricSpotlight(options = {}) {
  const {
    color = 0xffffff,
    intensity = 1.0,
    angle = Math.PI / 6,
    distance = 10,
    penumbra = 0.3,
    resolution = 32
  } = options;

  // Create cone geometry for the light volume
  const geometry = new THREE.CylinderGeometry(
    0.01,                          // Top radius (near zero for spotlight)
    Math.tan(angle) * distance,    // Bottom radius
    distance,                      // Height
    resolution,                    // Radial segments
    1,                             // Height segments
    true                           // Open ended
  );

  // Shift geometry so it extends from origin downward
  geometry.translate(0, -distance / 2, 0);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      lightColor: { value: new THREE.Color(color) },
      intensity: { value: intensity },
      penumbra: { value: penumbra },
      spotPosition: { value: new THREE.Vector3() },
      spotDirection: { value: new THREE.Vector3(0, -1, 0) },
      attenuation: { value: distance }
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      varying vec3 vLocalPosition;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vLocalPosition = position;
        vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 lightColor;
      uniform float intensity;
      uniform float penumbra;
      uniform vec3 spotPosition;
      uniform vec3 spotDirection;
      uniform float attenuation;

      varying vec3 vWorldPosition;
      varying vec3 vLocalPosition;
      varying vec2 vUv;

      void main() {
        // Distance from light source along cone axis
        float dist = length(vLocalPosition);
        float distFactor = 1.0 - clamp(dist / attenuation, 0.0, 1.0);
        distFactor = distFactor * distFactor; // Quadratic falloff

        // Edge softness based on UV (0 at center, 1 at edge)
        float edgeDist = length(vUv - 0.5) * 2.0;
        float edgeFactor = 1.0 - smoothstep(1.0 - penumbra, 1.0, edgeDist);

        // View-dependent opacity (cone edges should be more visible)
        vec3 viewDir = normalize(cameraPosition - vWorldPosition);
        vec3 normal = normalize(cross(dFdx(vWorldPosition), dFdy(vWorldPosition)));
        float viewFactor = 1.0 - abs(dot(viewDir, normal));
        viewFactor = pow(viewFactor, 0.5);

        float alpha = distFactor * edgeFactor * viewFactor * intensity * 0.3;
        gl_FragColor = vec4(lightColor * intensity, alpha);
      }
    `
  });

  const mesh = new THREE.Mesh(geometry, material);

  // Add actual spotlight for scene lighting
  const spotlight = new THREE.SpotLight(color, intensity * 2, distance, angle, penumbra);
  mesh.add(spotlight);
  mesh.add(spotlight.target);
  spotlight.target.position.set(0, -distance, 0);

  return mesh;
}

// Usage
const volumeLight = createVolumetricSpotlight({
  color: 0xffeedd,
  intensity: 1.5,
  angle: Math.PI / 8,
  distance: 12,
  penumbra: 0.4
});
volumeLight.position.set(0, 10, 0);
scene.add(volumeLight);
```

### Example 3: Animated Sun Rays Through Windows

```javascript
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// Scene: interior room with window
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.8;
document.body.appendChild(renderer.domElement);

// Room
const roomMat = new THREE.MeshStandardMaterial({
  color: 0x886644, roughness: 0.9, side: THREE.BackSide
});
const room = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 12), roomMat);
room.position.y = 3;
scene.add(room);

// Window opening (represented by emissive plane for god ray source)
const windowGeom = new THREE.PlaneGeometry(2, 3);
const windowMat = new THREE.MeshBasicMaterial({
  color: 0xffffcc,
  transparent: true,
  opacity: 0.9
});
const windowMesh = new THREE.Mesh(windowGeom, windowMat);
windowMesh.position.set(-5.99, 3.5, 0);
windowMesh.rotation.y = Math.PI / 2;
scene.add(windowMesh);

// Light coming through window
const windowLight = new THREE.SpotLight(0xffeedd, 5, 15, Math.PI / 5, 0.5);
windowLight.position.set(-5, 4, 0);
windowLight.target.position.set(5, 0, 0);
windowLight.castShadow = true;
windowLight.shadow.mapSize.set(1024, 1024);
scene.add(windowLight);
scene.add(windowLight.target);

scene.add(new THREE.AmbientLight(0x222233, 0.3));

// Dust particles in the light beam
const dustCount = 500;
const dustGeometry = new THREE.BufferGeometry();
const dustPositions = new Float32Array(dustCount * 3);
const dustVelocities = [];

for (let i = 0; i < dustCount; i++) {
  dustPositions[i * 3] = -4 + Math.random() * 8;
  dustPositions[i * 3 + 1] = Math.random() * 5;
  dustPositions[i * 3 + 2] = -3 + Math.random() * 6;
  dustVelocities.push(
    (Math.random() - 0.5) * 0.002,
    (Math.random() - 0.5) * 0.001,
    (Math.random() - 0.5) * 0.002
  );
}
dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));

const dustMaterial = new THREE.PointsMaterial({
  color: 0xffffdd,
  size: 0.03,
  transparent: true,
  opacity: 0.5,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  fog: false
});

const dust = new THREE.Points(dustGeometry, dustMaterial);
scene.add(dust);

// Post-processing: bloom to enhance light rays
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.5,   // Strength
  0.4,   // Radius
  0.85   // Threshold
);
composer.addPass(bloomPass);

// Animate dust particles
function animateDust(time) {
  const positions = dustGeometry.attributes.position.array;
  for (let i = 0; i < dustCount; i++) {
    const idx = i * 3;
    positions[idx] += dustVelocities[idx] + Math.sin(time + i) * 0.0005;
    positions[idx + 1] += dustVelocities[idx + 1] + Math.cos(time * 0.7 + i) * 0.0003;
    positions[idx + 2] += dustVelocities[idx + 2];

    // Wrap around room bounds
    if (positions[idx] < -5) positions[idx] = 5;
    if (positions[idx] > 5) positions[idx] = -5;
    if (positions[idx + 1] < 0) positions[idx + 1] = 5;
    if (positions[idx + 1] > 5) positions[idx + 1] = 0;
    if (positions[idx + 2] < -5) positions[idx + 2] = 5;
    if (positions[idx + 2] > 5) positions[idx + 2] = -5;
  }
  dustGeometry.attributes.position.needsUpdate = true;
}

function animate(time) {
  requestAnimationFrame(animate);
  const t = time * 0.001;

  // Animate sunlight angle
  windowLight.position.y = 3.5 + Math.sin(t * 0.2) * 1;
  windowLight.intensity = 4 + Math.sin(t * 0.5) * 1;

  animateDust(t);
  composer.render();
}
animate(0);
```

## Best Practices

1. **Use screen-space radial blur for real-time god rays.** It produces convincing results at low cost (one or two additional render passes). Raymarching is only justified when physical accuracy is required.

2. **Render the occlusion pass at half or quarter resolution.** God rays are inherently blurry/soft, so low resolution is imperceptible. This reduces the cost of the radial blur pass by 4x or 16x.

3. **Combine with bloom post-processing.** Bloom enhances the glow around light sources and makes volumetric effects feel more natural. UnrealBloomPass is a good default choice.

4. **Add dust particles in light beams.** Floating dust particles inside volumetric light cones add significant visual realism with minimal performance cost.

5. **Clamp sample counts.** 60-100 samples per ray is sufficient for most god ray implementations. Beyond 100, visual quality gains diminish while cost increases linearly.

6. **Use additive blending for light volumes.** Volumetric light mesh effects should use `THREE.AdditiveBlending` and `depthWrite: false` to blend naturally with the scene.

7. **Animate subtly.** Real-world god rays shift slowly with cloud movement and sun position. Subtle, slow animation looks more convincing than rapid changes.

## Common Pitfalls

1. **Light position behind the camera.** The radial blur approach requires the light source position in screen space. When the light is behind the camera, the screen position is invalid. Check `vector.z > 0` (in front of camera) before applying the effect.

2. **Over-exposing the god rays.** High exposure values produce blown-out, unrealistic results. Start with exposure 0.1-0.3 and increase gradually.

3. **Not clamping UV coordinates.** When sampling along rays in the radial blur shader, samples near the screen edges can go out of bounds. Clamp `texCoord` to `[0, 1]` to prevent artifacts.

4. **Missing occlusion pass.** The radial blur works by blurring the light source. Without proper occluders in the occlusion mask, the entire screen glows uniformly instead of showing distinct rays.

5. **Applying volumetric lighting without tone mapping.** Additive light effects produce values above 1.0 that need tone mapping. Without `renderer.toneMapping`, bright areas clip to pure white.

6. **Using full-resolution render targets.** The occlusion pass and radial blur do not need full resolution. Using full resolution quadruples the cost with negligible quality improvement.

7. **Forgetting to account for depth.** Simple screen-space god rays do not consider depth -- rays appear in front of objects that should block them. For correct depth handling, use a depth-aware compositing pass.

## Performance Considerations

- **Radial blur method:** 2-4ms on desktop at half resolution with 80 samples. The primary cost is texture sampling in the radial blur shader.
- **Raymarching method:** 5-30ms depending on step count and volume complexity. Each step involves a shadow map lookup, making it expensive.
- **Occlusion pass:** Rendering the scene with simple materials (black occluders, white light) is cheap -- typically 0.5-1ms at half resolution.
- **Resolution scaling:** Rendering god rays at 1/4 resolution and upscaling is barely visible and reduces cost by 4x. The blurry nature of god rays hides low-resolution artifacts.
- **Sample count:** The radial blur loop is the bottleneck. Reducing from 100 to 50 samples halves the cost with minor quality reduction at the edges.
- **Particle count for dust:** 500-2000 particles in a PointsMaterial is negligible cost. Beyond 10,000, consider using instanced meshes or GPU particles.
- **Multiple light sources:** Each volumetric light requires its own occlusion pass and radial blur. For multiple god ray sources, render all occlusion masks into one target with separate radial blurs per light, then composite.

## References

- [GPU Gems 3 - Volumetric Light Scattering - NVIDIA](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process)
- [Volumetric Light Scattering in Three.js - Medium](https://medium.com/@andrew_b_berg/volumetric-light-scattering-in-three-js-6e1850680a41)
- [Volumetric Light Rays - Codrops](https://tympanus.net/codrops/2022/06/27/volumetric-light-rays-with-three-js/)
- [three-good-godrays - GitHub](https://threejsresources.com/tool/three-good-godrays)
- [glsl-godrays - GitHub](https://github.com/Erkaman/glsl-godrays)
- [Volumetric Lighting with Raymarching - Maxime Heckel](https://blog.maximeheckel.com/posts/shaping-light-volumetric-lighting-with-post-processing-and-raymarching/)
- [God Rays Post-Processing - TresJS](https://post-processing.tresjs.org/guide/pmndrs/god-rays)

## Related Topics

- [Fog and Volumetrics](./fog-and-volumetrics.md)
- [Skyboxes and HDRI](./skyboxes-and-hdri.md)
- [Standard and Physical Materials](../04-materials-and-pbr/standard-and-physical-materials.md)
- [Material Performance](../04-materials-and-pbr/material-performance.md)

# Water and Ocean Shaders
> Category: 17 - Natural Phenomena | Difficulty: Advanced | Three.js r170+

## Overview

Realistic water rendering is one of the most sought-after effects in real-time 3D graphics. Three.js provides several approaches ranging from simple animated normal maps to physically-based ocean simulations using Fast Fourier Transform (FFT) techniques. Water shaders must handle multiple visual phenomena simultaneously: surface waves, reflections, refractions, depth-based transparency, caustics, and foam.

The Three.js examples include a `Water` and `Water2` shader implementation. The `Water` shader provides a basic reflective/refractive water plane, while `Water2` adds flow maps for directional water movement. For ocean-scale simulation, Gerstner wave models provide realistic wave shapes by displacing vertices both vertically and horizontally, creating the characteristic peaked crests and rounded troughs of real ocean waves. FFT-based approaches, used in film and AAA games, generate physically accurate wave spectra from oceanographic parameters like wind speed and direction.

Understanding water shaders requires knowledge of reflection techniques (planar reflection, environment maps), refraction via screen-space UV distortion, Fresnel equations for angle-dependent transparency, and normal map animation for small-scale wave detail.

## Prerequisites

- Strong GLSL shader programming skills
- Understanding of reflection and refraction in computer graphics
- Familiarity with Fresnel equations and light transport
- Knowledge of Three.js render targets (WebGLRenderTarget)
- Understanding of normal mapping and texture animation
- Basic understanding of FFT (Fast Fourier Transform) concepts

## Core Concepts

### Three.js Built-in Water Shader

Three.js provides a reflective water shader in its examples:

```javascript
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';

const waterGeometry = new THREE.PlaneGeometry(1000, 1000);

const water = new Water(waterGeometry, {
  textureWidth: 512,
  textureHeight: 512,
  waterNormals: new THREE.TextureLoader().load(
    'textures/waternormals.jpg',
    (texture) => {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    }
  ),
  sunDirection: new THREE.Vector3(1, 1, 0).normalize(),
  sunColor: 0xffffff,
  waterColor: 0x001e0f,
  distortionScale: 3.7,
  fog: scene.fog !== undefined,
});

water.rotation.x = -Math.PI / 2;
scene.add(water);

// Animate in render loop
function animate() {
  water.material.uniforms['time'].value += 1.0 / 60.0;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
```

### Water2 with Flow Maps

`Water2` supports directional flow via flow maps:

```javascript
import { Water as Water2 } from 'three/addons/objects/Water2.js';

const water2 = new Water2(waterGeometry, {
  color: '#ffffff',
  scale: 4,
  flowDirection: new THREE.Vector2(1, 1),
  textureWidth: 1024,
  textureHeight: 1024,
  normalMap0: new THREE.TextureLoader().load('textures/Water_1_M_Normal.jpg'),
  normalMap1: new THREE.TextureLoader().load('textures/Water_2_M_Normal.jpg'),
});

water2.position.y = 0;
water2.rotation.x = -Math.PI / 2;
scene.add(water2);
```

### Gerstner Waves

Gerstner (trochoidal) waves displace vertices both vertically and horizontally, creating realistic peaked crests:

```javascript
// Gerstner wave vertex shader
const gerstnerVertexShader = `
  uniform float uTime;
  uniform vec4 uWave1; // direction.xy, steepness, wavelength
  uniform vec4 uWave2;
  uniform vec4 uWave3;

  varying vec3 vWorldPosition;
  varying vec3 vNormal;
  varying vec2 vUv;

  vec3 gerstnerWave(vec4 wave, vec3 p, inout vec3 tangent, inout vec3 binormal) {
    float steepness = wave.z;
    float wavelength = wave.w;
    float k = 2.0 * 3.14159 / wavelength;
    float c = sqrt(9.8 / k);
    vec2 d = normalize(wave.xy);
    float f = k * (dot(d, p.xz) - c * uTime);
    float a = steepness / k;

    tangent += vec3(
      -d.x * d.x * steepness * sin(f),
      d.x * steepness * cos(f),
      -d.x * d.y * steepness * sin(f)
    );
    binormal += vec3(
      -d.x * d.y * steepness * sin(f),
      d.y * steepness * cos(f),
      -d.y * d.y * steepness * sin(f)
    );

    return vec3(
      d.x * a * cos(f),
      a * sin(f),
      d.y * a * cos(f)
    );
  }

  void main() {
    vUv = uv;
    vec3 p = position;

    vec3 tangent = vec3(1.0, 0.0, 0.0);
    vec3 binormal = vec3(0.0, 0.0, 1.0);

    p += gerstnerWave(uWave1, position, tangent, binormal);
    p += gerstnerWave(uWave2, position, tangent, binormal);
    p += gerstnerWave(uWave3, position, tangent, binormal);

    vNormal = normalize(cross(binormal, tangent));
    vWorldPosition = (modelMatrix * vec4(p, 1.0)).xyz;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const gerstnerFragmentShader = `
  uniform vec3 uSunDirection;
  uniform vec3 uWaterColor;
  uniform vec3 uSkyColor;
  uniform samplerCube uEnvironmentMap;

  varying vec3 vWorldPosition;
  varying vec3 vNormal;
  varying vec2 vUv;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPosition);
    vec3 normal = normalize(vNormal);

    // Fresnel effect
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 4.0);
    fresnel = mix(0.04, 1.0, fresnel);

    // Reflection
    vec3 reflectDir = reflect(-viewDir, normal);
    vec3 reflection = textureCube(uEnvironmentMap, reflectDir).rgb;

    // Specular highlight (sun)
    vec3 halfDir = normalize(viewDir + uSunDirection);
    float specular = pow(max(dot(normal, halfDir), 0.0), 256.0);

    // Mix water color with reflection based on Fresnel
    vec3 color = mix(uWaterColor, reflection, fresnel);
    color += vec3(1.0) * specular;

    gl_FragColor = vec4(color, 0.9);
  }
`;

// Setup
const waterMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100, 256, 256),
  new THREE.ShaderMaterial({
    vertexShader: gerstnerVertexShader,
    fragmentShader: gerstnerFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uWave1: { value: new THREE.Vector4(1, 0, 0.25, 10) },
      uWave2: { value: new THREE.Vector4(0, 1, 0.15, 8) },
      uWave3: { value: new THREE.Vector4(1, 1, 0.1, 5) },
      uSunDirection: { value: new THREE.Vector3(0.5, 0.8, 0.3).normalize() },
      uWaterColor: { value: new THREE.Color(0x006994) },
      uSkyColor: { value: new THREE.Color(0x87ceeb) },
      uEnvironmentMap: { value: null }, // set after loading
    },
    transparent: true,
    side: THREE.DoubleSide,
  })
);
waterMesh.rotation.x = -Math.PI / 2;
scene.add(waterMesh);
```

### Planar Reflections

For accurate water reflections, render the scene from a mirrored camera into a render target:

```javascript
function createPlanarReflection(renderer, camera, waterPlane, scene) {
  const reflectionRenderTarget = new THREE.WebGLRenderTarget(
    window.innerWidth, window.innerHeight,
    { format: THREE.RGBAFormat }
  );
  const reflectionCamera = camera.clone();

  function updateReflection() {
    // Mirror camera across water plane
    const waterY = waterPlane.position.y;
    reflectionCamera.position.copy(camera.position);
    reflectionCamera.position.y = 2 * waterY - camera.position.y;
    reflectionCamera.rotation.copy(camera.rotation);
    reflectionCamera.rotation.x *= -1;

    reflectionCamera.updateMatrixWorld();
    reflectionCamera.updateProjectionMatrix();

    // Render mirrored scene
    waterPlane.visible = false;
    renderer.setRenderTarget(reflectionRenderTarget);
    renderer.render(scene, reflectionCamera);
    renderer.setRenderTarget(null);
    waterPlane.visible = true;

    return reflectionRenderTarget.texture;
  }

  return { updateReflection, texture: reflectionRenderTarget.texture };
}
```

### Refraction and Underwater Effects

Screen-space refraction distorts the scene behind the water:

```javascript
const refractionFragmentShader = `
  uniform sampler2D uSceneTexture;
  uniform sampler2D uDepthTexture;
  uniform vec2 uResolution;
  uniform float uRefractionStrength;
  uniform vec3 uWaterColor;
  uniform float uWaterDepthScale;

  varying vec3 vNormal;
  varying vec2 vScreenUV;
  varying float vDepth;

  void main() {
    vec2 screenUV = gl_FragCoord.xy / uResolution;

    // Distort UV based on water normal for refraction
    vec2 distortion = vNormal.xz * uRefractionStrength;
    vec2 refractedUV = screenUV + distortion;

    // Clamp to prevent sampling outside screen
    refractedUV = clamp(refractedUV, 0.001, 0.999);

    // Sample scene through refraction
    vec3 sceneColor = texture2D(uSceneTexture, refractedUV).rgb;

    // Depth-based absorption
    float sceneDepth = texture2D(uDepthTexture, refractedUV).r;
    float waterDepth = clamp((sceneDepth - vDepth) * uWaterDepthScale, 0.0, 1.0);

    // Deep water absorbs more light, tinting toward water color
    vec3 color = mix(sceneColor, uWaterColor, waterDepth * 0.7);

    gl_FragColor = vec4(color, 1.0);
  }
`;
```

### Caustics

Caustics are the light patterns on the seafloor caused by refraction through the water surface:

```javascript
const causticsFragmentShader = `
  uniform sampler2D uCausticsTexture;
  uniform float uTime;
  uniform float uCausticsScale;
  uniform float uCausticsIntensity;

  varying vec2 vUv;
  varying float vDepth;

  void main() {
    // Animate two layers of caustics at different speeds
    vec2 uv1 = vUv * uCausticsScale + vec2(uTime * 0.05, uTime * 0.03);
    vec2 uv2 = vUv * uCausticsScale * 1.3 + vec2(-uTime * 0.04, uTime * 0.02);

    float caustic1 = texture2D(uCausticsTexture, uv1).r;
    float caustic2 = texture2D(uCausticsTexture, uv2).r;

    // Combine layers with min for sharper patterns
    float caustics = min(caustic1, caustic2);
    caustics = pow(caustics, 0.5) * uCausticsIntensity;

    // Fade caustics with depth
    caustics *= exp(-vDepth * 0.5);

    gl_FragColor = vec4(vec3(caustics), 1.0);
  }
`;
```

### Shore Foam

Foam appears where water meets land or at wave crests:

```javascript
const foamFragmentChunk = `
  // Shore foam based on depth difference
  float shoreDepth = texture2D(uDepthTexture, screenUV).r;
  float waterSurfaceDepth = gl_FragCoord.z;
  float depthDiff = abs(shoreDepth - waterSurfaceDepth);

  // Thin foam line at shore contact
  float shoreFoam = 1.0 - smoothstep(0.0, 0.02, depthDiff);

  // Secondary foam band slightly further
  float secondaryFoam = (1.0 - smoothstep(0.0, 0.05, depthDiff)) * 0.3;

  // Animated noise for foam breakup
  vec2 foamUV = vWorldPosition.xz * 2.0 + uTime * 0.3;
  float foamNoise = texture2D(uFoamTexture, foamUV).r;
  float foam = max(shoreFoam, secondaryFoam) * foamNoise;

  // Wave crest foam
  float crestFoam = smoothstep(0.8, 1.0, vWorldPosition.y / uMaxWaveHeight);
  crestFoam *= foamNoise;

  foam = max(foam, crestFoam);
  color = mix(color, vec3(1.0), foam);
`;
```

## Complete Code Examples

### Example 1: Complete Ocean Scene with Gerstner Waves

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';

// Scene setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 1, 2000);
camera.position.set(30, 30, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.5;

// Sky
const sky = new Sky();
sky.scale.setScalar(10000);
scene.add(sky);
const skyUniforms = sky.material.uniforms;
skyUniforms['turbidity'].value = 10;
skyUniforms['rayleigh'].value = 2;
skyUniforms['mie'].value = 0.005;

const sun = new THREE.Vector3();
const phi = THREE.MathUtils.degToRad(88);
const theta = THREE.MathUtils.degToRad(180);
sun.setFromSphericalCoords(1, phi, theta);
skyUniforms['sunPosition'].value.copy(sun);

// Ocean
const oceanVertexShader = `
  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec2 vUv;

  vec3 gerstner(vec2 dir, float steepness, float wavelength, vec3 pos,
                inout vec3 tangent, inout vec3 binormal) {
    float k = 6.28318 / wavelength;
    float c = sqrt(9.8 / k);
    vec2 d = normalize(dir);
    float f = k * (dot(d, pos.xz) - c * uTime);
    float a = steepness / k;

    tangent += vec3(-d.x * d.x * steepness * sin(f),
                     d.x * steepness * cos(f),
                    -d.x * d.y * steepness * sin(f));
    binormal += vec3(-d.x * d.y * steepness * sin(f),
                      d.y * steepness * cos(f),
                     -d.y * d.y * steepness * sin(f));

    return vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));
  }

  void main() {
    vUv = uv;
    vec3 p = position;
    vec3 tangent = vec3(1, 0, 0);
    vec3 binormal = vec3(0, 0, 1);

    p += gerstner(vec2(1.0, 0.0), 0.2, 15.0, position, tangent, binormal);
    p += gerstner(vec2(0.0, 1.0), 0.15, 10.0, position, tangent, binormal);
    p += gerstner(vec2(1.0, 1.0), 0.1, 7.0, position, tangent, binormal);
    p += gerstner(vec2(-0.5, 0.7), 0.08, 4.0, position, tangent, binormal);

    vNormal = normalize(cross(binormal, tangent));
    vWorldPos = (modelMatrix * vec4(p, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const oceanFragmentShader = `
  uniform vec3 uSunDir;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec2 vUv;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vNormal);

    // Fresnel
    float fresnel = pow(1.0 - max(dot(viewDir, N), 0.0), 5.0);
    fresnel = clamp(fresnel, 0.02, 0.98);

    // Sun specular
    vec3 H = normalize(viewDir + uSunDir);
    float specular = pow(max(dot(N, H), 0.0), 512.0) * 2.0;

    // Subsurface scattering approximation
    float sss = pow(max(dot(viewDir, -uSunDir), 0.0), 4.0) * 0.3;
    vec3 sssColor = vec3(0.1, 0.7, 0.4) * sss;

    // Color based on Fresnel angle
    vec3 waterColor = mix(uShallowColor, uDeepColor, fresnel);
    waterColor += sssColor;
    waterColor += vec3(1.0, 0.95, 0.9) * specular;

    gl_FragColor = vec4(waterColor, 0.85);
  }
`;

const oceanMaterial = new THREE.ShaderMaterial({
  vertexShader: oceanVertexShader,
  fragmentShader: oceanFragmentShader,
  uniforms: {
    uTime: { value: 0 },
    uSunDir: { value: sun.clone().normalize() },
    uDeepColor: { value: new THREE.Color(0x003366) },
    uShallowColor: { value: new THREE.Color(0x0099cc) },
  },
  transparent: true,
  side: THREE.DoubleSide,
});

const oceanMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(500, 500, 256, 256),
  oceanMaterial
);
oceanMesh.rotation.x = -Math.PI / 2;
scene.add(oceanMesh);

const controls = new OrbitControls(camera, renderer.domElement);
const clock = new THREE.Clock();

function animate() {
  oceanMaterial.uniforms.uTime.value = clock.getElapsedTime();
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
```

### Example 2: Stylized Water with Depth-Based Transparency

```javascript
import * as THREE from 'three';

function createStylizedWater(scene, renderer, camera) {
  // Depth pre-pass render target
  const depthTarget = new THREE.WebGLRenderTarget(
    window.innerWidth, window.innerHeight,
    { depthTexture: new THREE.DepthTexture() }
  );

  const waterVertexShader = `
    uniform float uTime;
    varying vec2 vUv;
    varying vec4 vScreenPos;

    void main() {
      vUv = uv;

      vec3 pos = position;
      // Simple sine wave animation
      pos.y += sin(pos.x * 0.5 + uTime) * 0.15;
      pos.y += sin(pos.z * 0.3 + uTime * 1.3) * 0.1;

      vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      vScreenPos = clipPos;
      gl_Position = clipPos;
    }
  `;

  const waterFragmentShader = `
    uniform sampler2D uDepthTexture;
    uniform sampler2D uNormalMap;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uNear;
    uniform float uFar;
    uniform vec3 uShallowColor;
    uniform vec3 uDeepColor;
    uniform vec3 uFoamColor;
    uniform float uFoamThreshold;

    varying vec2 vUv;
    varying vec4 vScreenPos;

    float linearizeDepth(float d) {
      return uNear * uFar / (uFar + d * (uNear - uFar));
    }

    void main() {
      vec2 screenUV = (vScreenPos.xy / vScreenPos.w) * 0.5 + 0.5;

      // Normal map animation
      vec2 uv1 = vUv * 4.0 + vec2(uTime * 0.05, uTime * 0.03);
      vec2 uv2 = vUv * 6.0 + vec2(-uTime * 0.04, uTime * 0.06);
      vec3 normal1 = texture2D(uNormalMap, uv1).rgb * 2.0 - 1.0;
      vec3 normal2 = texture2D(uNormalMap, uv2).rgb * 2.0 - 1.0;
      vec3 combinedNormal = normalize(normal1 + normal2);

      // Depth-based effects
      float sceneDepth = linearizeDepth(texture2D(uDepthTexture, screenUV).r);
      float waterDepth = linearizeDepth(gl_FragCoord.z);
      float depthDiff = sceneDepth - waterDepth;

      // Color interpolation based on depth
      float depthFactor = clamp(depthDiff * 0.5, 0.0, 1.0);
      vec3 color = mix(uShallowColor, uDeepColor, depthFactor);

      // Shore foam
      float foam = 1.0 - smoothstep(0.0, uFoamThreshold, depthDiff);
      // Animated foam pattern
      float foamPattern = sin(vUv.x * 40.0 + uTime * 2.0) * 0.5 + 0.5;
      foamPattern *= sin(vUv.y * 30.0 + uTime * 1.5) * 0.5 + 0.5;
      foam *= step(0.3, foamPattern);
      color = mix(color, uFoamColor, foam * 0.8);

      // Transparency based on depth
      float alpha = clamp(depthDiff * 2.0, 0.3, 0.9);

      gl_FragColor = vec4(color, alpha);
    }
  `;

  const normalTexture = new THREE.TextureLoader().load('textures/waternormals.jpg');
  normalTexture.wrapS = normalTexture.wrapT = THREE.RepeatWrapping;

  const waterMaterial = new THREE.ShaderMaterial({
    vertexShader: waterVertexShader,
    fragmentShader: waterFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uDepthTexture: { value: depthTarget.depthTexture },
      uNormalMap: { value: normalTexture },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uNear: { value: camera.near },
      uFar: { value: camera.far },
      uShallowColor: { value: new THREE.Color(0x00ccaa) },
      uDeepColor: { value: new THREE.Color(0x003355) },
      uFoamColor: { value: new THREE.Color(0xffffff) },
      uFoamThreshold: { value: 0.5 },
    },
    transparent: true,
    depthWrite: false,
  });

  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 50, 128, 128),
    waterMaterial
  );
  waterMesh.rotation.x = -Math.PI / 2;

  return {
    mesh: waterMesh,
    render() {
      // Depth pre-pass (render scene without water)
      waterMesh.visible = false;
      renderer.setRenderTarget(depthTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      waterMesh.visible = true;
    },
    update(elapsed) {
      waterMaterial.uniforms.uTime.value = elapsed;
    },
  };
}
```

### Example 3: Underwater Post-Processing Effect

```javascript
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const UnderwaterShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uWaterDepth: { value: 5.0 },
    uWaterColor: { value: new THREE.Color(0x004466) },
    uCausticsIntensity: { value: 0.15 },
    uDistortionAmount: { value: 0.003 },
    uFogDensity: { value: 0.02 },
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
    uniform float uTime;
    uniform float uWaterDepth;
    uniform vec3 uWaterColor;
    uniform float uCausticsIntensity;
    uniform float uDistortionAmount;
    uniform float uFogDensity;

    varying vec2 vUv;

    float causticPattern(vec2 uv, float time) {
      vec2 p = uv * 8.0;
      float t = time * 0.5;
      float c = 0.0;
      c += sin(p.x * 3.0 + t) * sin(p.y * 3.7 + t * 1.1);
      c += sin(p.x * 5.3 - t * 0.7) * sin(p.y * 4.1 + t * 0.9);
      c += sin(p.x * 7.1 + t * 1.3) * sin(p.y * 6.3 - t * 0.5);
      return c * 0.33 + 0.5;
    }

    void main() {
      // Wavy distortion
      vec2 distortion = vec2(
        sin(vUv.y * 20.0 + uTime * 2.0) * uDistortionAmount,
        cos(vUv.x * 15.0 + uTime * 1.5) * uDistortionAmount
      );

      vec2 distortedUV = vUv + distortion;
      vec3 scene = texture2D(tDiffuse, distortedUV).rgb;

      // Caustics overlay
      float caustics = causticPattern(vUv, uTime) * uCausticsIntensity;

      // Distance fog (depth-based absorption)
      float fog = 1.0 - exp(-uFogDensity * uWaterDepth);
      vec3 color = mix(scene + caustics, uWaterColor, fog);

      // Blue-green color shift
      color.r *= 0.6;
      color.b *= 1.2;

      // Vignette
      float vignette = 1.0 - length(vUv - 0.5) * 0.8;
      color *= vignette;

      gl_FragColor = vec4(color, 1.0);
    }
  `,
};

// Setup post-processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const underwaterPass = new ShaderPass(UnderwaterShader);
composer.addPass(underwaterPass);

function animate() {
  underwaterPass.uniforms.uTime.value = clock.getElapsedTime();
  composer.render();
  requestAnimationFrame(animate);
}
```

## Best Practices

1. **Use appropriate mesh resolution** for the water plane. 128x128 to 256x256 subdivisions works well for Gerstner waves. Higher counts add visual quality but impact vertex shader performance.
2. **Combine multiple wave frequencies** (at least 3-4 Gerstner waves with different directions, steepnesses, and wavelengths) for a natural appearance.
3. **Render reflections at reduced resolution** (half or quarter) to save GPU fill rate while maintaining acceptable visual quality.
4. **Use Fresnel-based blending** between reflection and refraction rather than a fixed transparency value.
5. **Animate normal maps** at different speeds and scales for the appearance of complex small-scale wave detail without additional geometry.
6. **Apply depth-based color absorption** to make shallow water appear lighter and deeper water darker/more saturated.
7. **Use screen-space techniques** for refraction rather than a second camera, as they are cheaper and produce convincing results.

## Common Pitfalls

1. **Gerstner wave steepness too high** (> 1.0/k) causes the wave to loop over itself, creating visual artifacts. Keep steepness below this threshold.
2. **Reflection camera not properly mirrored** - forgetting to negate the camera's y-position relative to the water plane produces incorrect reflections.
3. **Not using clip planes** when rendering reflections, causing geometry below the water to appear in the reflection.
4. **Seams at water edge** where depth buffer precision is insufficient. Use a gradual depth fade rather than a sharp threshold.
5. **Normal map tiling visible** at a distance. Use multi-octave normal maps at different scales to break up repetition.
6. **Performance cliff** from overly detailed water geometry combined with expensive fragment shaders for reflection/refraction.

## Performance Considerations

- Planar reflections require rendering the scene twice per frame. Use them selectively and at reduced resolution.
- Environment map reflections (cubemap or equirectangular) are much cheaper than planar reflections and work well for distant water.
- Gerstner wave computation is per-vertex. Reduce mesh subdivision for distant water using LOD.
- Normal map-based detail (fragment shader) is cheaper than geometry-based detail (vertex shader) for small-scale ripples.
- FFT-based ocean simulation is computationally expensive. Consider precomputing wave displacement textures or using GPU compute.
- Caustics via animated texture are cheap. Ray-traced caustics are expensive and rarely justified in real-time applications.
- Screen-space refraction has a fixed cost regardless of scene complexity, making it an efficient approach.

## References

- [Three.js Water Example](https://threejs.org/examples/?q=water#webgl_water)
- [Three.js Ocean Example](https://threejs.org/examples/?q=ocean#webgl_shaders_ocean)
- [Gerstner Water Shader Tutorial](https://sbcode.net/threejs/gerstnerwater/)
- [Three.js Water Pro](https://docs.threejswaterpro.com/)
- [jbouny/ocean - Realistic Water Shader](https://github.com/jbouny/ocean)
- [GPU Gems - Effective Water Simulation](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models)

## Related Topics

- [Fire, Smoke and Volumetrics](./fire-smoke-volumetrics.md)
- [Weather Effects](./weather-effects.md)
- [Clouds and Sky](./clouds-and-sky.md)
- [Custom Particle Systems](../16-particle-systems-and-vfx/custom-particle-systems.md)

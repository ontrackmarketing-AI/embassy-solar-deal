# Clouds and Sky
> Category: 17 - Natural Phenomena | Difficulty: Advanced | Three.js r170+

## Overview

Sky and cloud rendering are foundational elements that define the mood and realism of outdoor 3D scenes. Three.js includes a built-in `Sky` shader based on the Preetham analytical sky model, which simulates physically-based atmospheric scattering (Rayleigh and Mie scattering) to produce realistic sky gradients, sun halos, and horizon glow. This shader allows real-time adjustment of sun position, turbidity, and scattering parameters to simulate different times of day and atmospheric conditions.

Volumetric clouds push rendering complexity further by using ray marching to traverse 3D noise-based density fields. Each pixel covered by clouds requires stepping through the volume, sampling density, computing lighting (including self-shadowing), and applying scattering models like the Henyey-Greenstein phase function. The result is physically plausible clouds with realistic light interaction, silver linings, and volumetric depth. Libraries like `@takram/three-clouds` provide production-ready implementations for Three.js.

A complete sky system integrates the atmospheric shader with cloud layers, a day/night cycle controlling sun position and sky colors, a star field for nighttime, and optional moon rendering. This combination creates a fully dynamic environment that responds to time-of-day changes.

## Prerequisites

- Understanding of atmospheric scattering (Rayleigh and Mie)
- GLSL shader programming experience
- Knowledge of ray marching techniques
- Familiarity with Three.js render targets and cubemap generation
- Understanding of noise functions for cloud density
- Awareness of HDR rendering and tone mapping

## Core Concepts

### Three.js Sky Shader (Preetham Model)

The built-in Sky shader simulates physically-based atmospheric scattering:

```javascript
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const sky = new Sky();
sky.scale.setScalar(450000);
scene.add(sky);

const skyUniforms = sky.material.uniforms;
skyUniforms['turbidity'].value = 10;      // Atmospheric haze (2-20)
skyUniforms['rayleigh'].value = 3;        // Rayleigh scattering (0-4)
skyUniforms['mieCoefficient'].value = 0.005;  // Mie scattering amount
skyUniforms['mieDirectionalG'].value = 0.7;   // Mie scattering direction (0-1)

// Set sun position
const sun = new THREE.Vector3();
const phi = THREE.MathUtils.degToRad(90 - 20); // elevation: 20 degrees
const theta = THREE.MathUtils.degToRad(180);     // azimuth
sun.setFromSphericalCoords(1, phi, theta);
skyUniforms['sunPosition'].value.copy(sun);
```

### Sky Parameters Explained

| Parameter | Range | Effect |
|-----------|-------|--------|
| `turbidity` | 2-20 | Atmospheric haziness. Higher values = more scattered light, warmer tones |
| `rayleigh` | 0-4 | Intensity of wavelength-dependent scattering. Higher = bluer sky |
| `mieCoefficient` | 0-0.1 | Amount of large-particle (aerosol) scattering |
| `mieDirectionalG` | 0-1 | Directionality of Mie scattering. Higher = tighter sun halo |
| `sunPosition` | Vector3 | Direction to the sun (normalized or unnormalized) |

### Sun Position from Time of Day

Calculate sun position based on geographic latitude and time:

```javascript
function getSunPosition(timeOfDay, latitude = 38.9) {
  // timeOfDay: 0-24 hours
  const hourAngle = (timeOfDay - 12) * 15; // degrees
  const declination = 23.45 * Math.sin(THREE.MathUtils.degToRad(360 / 365 * (284 + 172)));

  const latRad = THREE.MathUtils.degToRad(latitude);
  const decRad = THREE.MathUtils.degToRad(declination);
  const haRad = THREE.MathUtils.degToRad(hourAngle);

  const elevation = Math.asin(
    Math.sin(latRad) * Math.sin(decRad) +
    Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad)
  );

  const azimuth = Math.atan2(
    -Math.cos(decRad) * Math.sin(haRad),
    Math.sin(elevation) * Math.sin(latRad) - Math.sin(decRad)
  ) / Math.cos(elevation);

  const sun = new THREE.Vector3();
  const phi = Math.PI / 2 - elevation;
  const theta = azimuth;
  sun.setFromSphericalCoords(1, phi, theta);

  return { sun, elevation: THREE.MathUtils.radToDeg(elevation) };
}
```

### Day/Night Cycle

A complete day/night cycle adjusts sky parameters, lighting, and background:

```javascript
class DayNightCycle {
  constructor(scene, sky, sun, directionalLight) {
    this.scene = scene;
    this.sky = sky;
    this.sun = sun;
    this.directionalLight = directionalLight;
    this.timeOfDay = 12; // noon
  }

  update(timeOfDay) {
    this.timeOfDay = timeOfDay % 24;
    const { sun, elevation } = getSunPosition(this.timeOfDay);

    // Update sky
    this.sky.material.uniforms['sunPosition'].value.copy(sun);

    // Adjust sky parameters based on time
    const isDay = elevation > 0;
    const sunsetFactor = Math.max(0, 1 - Math.abs(elevation) / 10);

    if (isDay) {
      this.sky.material.uniforms['turbidity'].value = 2 + sunsetFactor * 15;
      this.sky.material.uniforms['rayleigh'].value = 1 + (1 - sunsetFactor) * 2;
      this.sky.material.uniforms['mieCoefficient'].value = 0.005 + sunsetFactor * 0.02;
    } else {
      this.sky.material.uniforms['turbidity'].value = 2;
      this.sky.material.uniforms['rayleigh'].value = 0.1;
    }

    // Directional light (sun)
    this.directionalLight.position.copy(sun).multiplyScalar(100);

    if (elevation > 5) {
      // Full daylight
      this.directionalLight.intensity = 1.5;
      this.directionalLight.color.setHex(0xffffff);
    } else if (elevation > -5) {
      // Sunset/sunrise
      const t = (elevation + 5) / 10;
      this.directionalLight.intensity = t * 1.5;
      this.directionalLight.color.lerpColors(
        new THREE.Color(0xff6633),
        new THREE.Color(0xffffff),
        t
      );
    } else {
      // Night
      this.directionalLight.intensity = 0;
    }

    // Background color for night sky
    if (elevation < -10) {
      this.scene.background = new THREE.Color(0x000511);
    }
  }
}
```

### Star Field

Stars visible during nighttime:

```javascript
function createStarField(scene, count = 5000) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const brightnesses = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    // Distribute on a sphere
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const radius = 400;

    positions[i * 3 + 0] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(radius * Math.sin(phi) * Math.sin(theta)); // above horizon
    positions[i * 3 + 2] = radius * Math.cos(phi);

    sizes[i] = 0.5 + Math.random() * 2.0;
    brightnesses[i] = 0.3 + Math.random() * 0.7;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aBrightness', new THREE.BufferAttribute(brightnesses, 1));

  const vertexShader = `
    attribute float aSize;
    attribute float aBrightness;
    uniform float uOpacity;
    varying float vBrightness;

    void main() {
      vBrightness = aBrightness;
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * uOpacity;
      gl_Position = projectionMatrix * mvPos;
    }
  `;

  const fragmentShader = `
    uniform float uOpacity;
    uniform float uTime;
    varying float vBrightness;

    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float glow = 1.0 - d * 2.0;
      glow = pow(glow, 2.0);

      // Subtle twinkle
      float twinkle = sin(uTime * 2.0 + vBrightness * 100.0) * 0.15 + 0.85;

      float alpha = glow * vBrightness * uOpacity * twinkle;
      gl_FragColor = vec4(vec3(0.9, 0.95, 1.0), alpha);
    }
  `;

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uOpacity: { value: 0 },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const stars = new THREE.Points(geometry, material);
  scene.add(stars);

  return {
    mesh: stars,
    setVisibility(sunElevation) {
      // Fade in stars as sun goes below horizon
      const opacity = THREE.MathUtils.smoothstep(-sunElevation, 0, 15);
      material.uniforms.uOpacity.value = opacity;
    },
    update(elapsed) {
      material.uniforms.uTime.value = elapsed;
    },
  };
}
```

### Volumetric Clouds via Ray Marching

Volumetric clouds sample a 3D noise field along each camera ray:

```javascript
const cloudVertexShader = `
  varying vec3 vWorldPos;
  varying vec3 vRayDir;

  void main() {
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    vRayDir = vWorldPos - cameraPosition;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const cloudFragmentShader = `
  uniform float uTime;
  uniform vec3 uSunDirection;
  uniform vec3 uCloudColor;
  uniform float uCloudBase;     // bottom of cloud layer
  uniform float uCloudTop;      // top of cloud layer
  uniform float uDensityScale;
  uniform float uCoverage;

  varying vec3 vWorldPos;
  varying vec3 vRayDir;

  // Simplified 3D noise
  float hash(vec3 p) {
    p = fract(p * vec3(443.8975, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float noise3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x),
          mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x),
          mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float value = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 5; i++) {
      value += amp * noise3D(p);
      p *= 2.0;
      amp *= 0.5;
    }
    return value;
  }

  float sampleCloud(vec3 pos) {
    vec3 samplePos = pos * 0.002 + vec3(uTime * 0.01, 0.0, uTime * 0.005);
    float density = fbm(samplePos);

    // Height gradient within cloud layer
    float h = (pos.y - uCloudBase) / (uCloudTop - uCloudBase);
    float heightGrad = smoothstep(0.0, 0.2, h) * smoothstep(1.0, 0.7, h);

    density = density * heightGrad - (1.0 - uCoverage);
    return max(density, 0.0) * uDensityScale;
  }

  // Henyey-Greenstein phase function
  float henyeyGreenstein(float cosTheta, float g) {
    float g2 = g * g;
    return (1.0 - g2) / (4.0 * 3.14159 * pow(1.0 + g2 - 2.0 * g * cosTheta, 1.5));
  }

  float lightMarch(vec3 pos) {
    vec3 dir = uSunDirection;
    float totalDensity = 0.0;
    float stepSize = (uCloudTop - pos.y) / 6.0;

    for (int i = 0; i < 6; i++) {
      pos += dir * stepSize;
      if (pos.y > uCloudTop) break;
      totalDensity += sampleCloud(pos) * stepSize;
    }

    return exp(-totalDensity * 0.5);
  }

  void main() {
    vec3 rayDir = normalize(vRayDir);

    // Only render above horizon
    if (rayDir.y < 0.01) discard;

    // Intersect ray with cloud layer
    float tBase = (uCloudBase - cameraPosition.y) / rayDir.y;
    float tTop = (uCloudTop - cameraPosition.y) / rayDir.y;

    if (tBase < 0.0 && tTop < 0.0) discard;
    float tStart = max(min(tBase, tTop), 0.0);
    float tEnd = max(tBase, tTop);
    float thickness = tEnd - tStart;

    int steps = 32;
    float stepSize = thickness / float(steps);

    vec4 accumulated = vec4(0.0);
    float cosTheta = dot(rayDir, uSunDirection);

    // Phase function: mix forward and back scattering
    float phase = mix(
      henyeyGreenstein(cosTheta, 0.6),
      henyeyGreenstein(cosTheta, -0.3),
      0.3
    );

    for (int i = 0; i < 32; i++) {
      if (accumulated.a > 0.95) break;

      float t = tStart + (float(i) + 0.5) * stepSize;
      vec3 pos = cameraPosition + rayDir * t;

      float density = sampleCloud(pos);
      if (density < 0.01) continue;

      // Lighting
      float lightTransmittance = lightMarch(pos);

      // Beer-Lambert + powder effect
      float beer = exp(-density * stepSize * 2.0);
      float powder = 1.0 - exp(-density * stepSize * 4.0);
      float lightEnergy = lightTransmittance * mix(beer, powder * beer * 2.0, 0.5);

      // Cloud color
      vec3 color = uCloudColor * lightEnergy * phase;

      // Silver lining (rim glow)
      float silverLining = pow(max(cosTheta, 0.0), 8.0) * lightTransmittance;
      color += vec3(1.0, 0.95, 0.9) * silverLining * 0.3;

      // Ambient (sky light from above)
      float h = (pos.y - uCloudBase) / (uCloudTop - uCloudBase);
      vec3 ambient = mix(vec3(0.3, 0.35, 0.5), vec3(0.6, 0.7, 0.9), h) * 0.15;
      color += ambient;

      float alpha = 1.0 - exp(-density * stepSize * 3.0);

      accumulated.rgb += (1.0 - accumulated.a) * color * alpha;
      accumulated.a += (1.0 - accumulated.a) * alpha;
    }

    if (accumulated.a < 0.01) discard;
    gl_FragColor = accumulated;
  }
`;
```

### Moon Rendering

A simple moon as a textured sprite or shader:

```javascript
function createMoon(scene) {
  // Procedural moon texture
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Base moon color
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(230, 230, 220, 1)');
  gradient.addColorStop(0.8, 'rgba(200, 200, 190, 0.9)');
  gradient.addColorStop(1, 'rgba(180, 180, 170, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);

  // Add craters
  for (let i = 0; i < 12; i++) {
    const x = 64 + Math.random() * 128;
    const y = 64 + Math.random() * 128;
    const r = 5 + Math.random() * 15;
    const craterGrad = ctx.createRadialGradient(x, y, 0, x, y, r);
    craterGrad.addColorStop(0, 'rgba(160, 160, 150, 0.3)');
    craterGrad.addColorStop(1, 'rgba(160, 160, 150, 0)');
    ctx.fillStyle = craterGrad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);

  const moonSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  moonSprite.scale.set(20, 20, 1);
  scene.add(moonSprite);

  return {
    sprite: moonSprite,
    setPosition(sunElevation, azimuth) {
      // Moon is roughly opposite the sun
      const moonPhi = THREE.MathUtils.degToRad(90 + sunElevation);
      const moonTheta = azimuth + Math.PI;
      const r = 300;
      moonSprite.position.setFromSphericalCoords(r, moonPhi, moonTheta);

      // Only visible at night
      const opacity = THREE.MathUtils.smoothstep(-sunElevation, 0, 10);
      moonSprite.material.opacity = opacity;
    },
  };
}
```

## Complete Code Examples

### Example 1: Complete Sky System with Day/Night Cycle

```javascript
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 10000);
camera.position.set(0, 2, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.5;
document.body.appendChild(renderer.domElement);

// Sky
const sky = new Sky();
sky.scale.setScalar(450000);
scene.add(sky);

// Sun
const sun = new THREE.Vector3();
const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0x404060, 0.3));

// Stars
const stars = createStarField(scene, 3000);

// Moon
const moon = createMoon(scene);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(1000, 1000),
  new THREE.MeshStandardMaterial({ color: 0x336633, roughness: 0.8 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Day/night cycle controller
const dayNight = new DayNightCycle(scene, sky, sun, dirLight);
let timeOfDay = 6; // start at sunrise
const timeSpeed = 0.5; // hours per real second

const controls = new OrbitControls(camera, renderer.domElement);
const clock = new THREE.Clock();

function animate() {
  const dt = clock.getDelta();
  const elapsed = clock.getElapsedTime();

  // Advance time
  timeOfDay = (timeOfDay + dt * timeSpeed) % 24;
  dayNight.update(timeOfDay);

  // Update stars visibility
  const { elevation } = getSunPosition(timeOfDay);
  stars.setVisibility(elevation);
  stars.update(elapsed);

  // Update moon
  const azimuth = THREE.MathUtils.degToRad((timeOfDay - 12) * 15 + 180);
  moon.setPosition(elevation, azimuth);

  // Adjust exposure based on time
  if (elevation > 10) {
    renderer.toneMappingExposure = 0.5;
  } else if (elevation > -5) {
    renderer.toneMappingExposure = 0.3 + (elevation + 5) / 15 * 0.2;
  } else {
    renderer.toneMappingExposure = 0.3;
  }

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
```

### Example 2: Cloud Layer with Simple Billboard Approach

```javascript
import * as THREE from 'three';

function createCloudLayer(scene, options = {}) {
  const cloudCount = options.count || 50;
  const layerHeight = options.height || 30;
  const spread = options.spread || 200;

  // Generate cloud texture
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Soft cloud blob
  for (let i = 0; i < 8; i++) {
    const x = 128 + (Math.random() - 0.5) * 80;
    const y = 128 + (Math.random() - 0.5) * 40;
    const r = 40 + Math.random() * 60;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.5)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const cloudTexture = new THREE.CanvasTexture(canvas);

  const cloudGroup = new THREE.Group();
  cloudGroup.position.y = layerHeight;

  for (let i = 0; i < cloudCount; i++) {
    const spriteMat = new THREE.SpriteMaterial({
      map: cloudTexture,
      transparent: true,
      opacity: 0.4 + Math.random() * 0.3,
      depthWrite: false,
    });

    const sprite = new THREE.Sprite(spriteMat);
    const scale = 20 + Math.random() * 40;
    sprite.scale.set(scale, scale * 0.4, 1);
    sprite.position.set(
      (Math.random() - 0.5) * spread,
      (Math.random() - 0.5) * 5,
      (Math.random() - 0.5) * spread
    );
    cloudGroup.add(sprite);
  }

  scene.add(cloudGroup);

  return {
    group: cloudGroup,
    update(elapsed) {
      // Drift clouds slowly
      cloudGroup.position.x = Math.sin(elapsed * 0.01) * 10;
      cloudGroup.position.z = elapsed * 0.5;

      // Wrap clouds
      cloudGroup.children.forEach((sprite) => {
        if (sprite.position.z + cloudGroup.position.z > spread / 2) {
          sprite.position.z -= spread;
        }
      });
    },
  };
}
```

### Example 3: Environment Map from Sky

```javascript
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

function generateSkyEnvironmentMap(renderer, sky, sunPosition) {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  // Render sky to a cubemap render target
  const cubeRenderTarget = new THREE.WebGLCubeRenderTarget(256);
  const cubeCamera = new THREE.CubeCamera(0.1, 10000, cubeRenderTarget);

  // Temporarily add sky to a small scene for capture
  const tempScene = new THREE.Scene();
  const tempSky = sky.clone();
  tempScene.add(tempSky);

  cubeCamera.update(renderer, tempScene);

  // Convert to PMREM (for PBR materials)
  const envMap = pmremGenerator.fromCubemap(cubeRenderTarget.texture).texture;

  cubeRenderTarget.dispose();
  pmremGenerator.dispose();
  tempScene.remove(tempSky);

  return envMap;
}

// Usage: update environment map when sun position changes significantly
let lastEnvUpdate = 0;
function updateEnvironment(elapsed, renderer, sky, scene) {
  if (elapsed - lastEnvUpdate > 5) { // every 5 seconds
    const envMap = generateSkyEnvironmentMap(renderer, sky, sun);
    scene.environment = envMap;
    lastEnvUpdate = elapsed;
  }
}
```

## Best Practices

1. **Use the built-in Sky shader** as a starting point. It handles Rayleigh and Mie scattering correctly and is well-optimized.
2. **Generate environment maps from the sky** for PBR material reflections using `PMREMGenerator`. Update them periodically during day/night transitions, not every frame.
3. **Layer cloud approaches by distance**: volumetric ray-marched clouds for nearby formations, billboard sprites for distant cloud layers.
4. **Fade stars with sun elevation** using a smooth step function rather than an abrupt on/off transition.
5. **Adjust tone mapping exposure** based on time of day. Bright daylight and dim moonlight require different exposure settings.
6. **Use procedurallygenerated textures** for moon, stars, and cloud sprites to avoid external dependencies.
7. **Match fog color to sky horizon color** for seamless atmospheric perspective.

## Common Pitfalls

1. **Sky disappearing with fog** - `scene.fog` applies to the Sky mesh. Either disable fog for the Sky material or position the Sky mesh far beyond the fog range.
2. **Stars visible through clouds** - stars rendered with additive blending will show through opaque cloud sprites. Use depth testing or render stars before clouds.
3. **Banding in sky gradients** - low-precision framebuffers cause visible color banding in smooth gradients. Enable HDR rendering with tone mapping.
4. **Sun disc too large or too small** - the Mie scattering parameters control the apparent sun size. Adjust `mieDirectionalG` (higher = tighter halo).
5. **Volumetric clouds too expensive** - 64+ ray march steps per pixel with inner light marching can consume the entire frame budget. Reduce step count, render at lower resolution, or use temporal reprojection.
6. **Incorrect sun direction** - the Sky shader expects `sunPosition` as a direction vector, not a world-space position. Normalizing is optional but recommended.

## Performance Considerations

- The Preetham Sky shader is a single full-screen quad with an analytical formula. It is very fast (sub-millisecond).
- Billboard cloud layers (50-100 sprites) add negligible performance cost.
- Volumetric cloud ray marching is expensive. Target 32-48 steps for real-time (64+ for high quality). Render at half resolution and upscale.
- Environment map generation (cubemap capture) should be done infrequently (every few seconds or on significant light changes), not every frame.
- Star field with `THREE.Points` is a single draw call regardless of count. Thousands of stars have minimal cost.
- Pre-baking 3D noise into textures (32x32x32 or 64x64x64) significantly reduces cloud shader cost compared to procedural noise.
- Consider temporal reprojection for volumetric clouds: render fewer steps per frame and blend with the previous frame's result.

## References

- [Three.js Sky Example](https://threejs.org/examples/?q=sky#webgl_shaders_sky)
- [@takram/three-clouds npm Package](https://www.npmjs.com/package/@takram/three-clouds)
- [Procedural Clouds for Three.js (WebGPU)](https://github.com/CK42BB/procedural-clouds-threejs)
- [Real-time Cloudscapes with Volumetric Raymarching - Maxime Heckel](https://blog.maximeheckel.com/posts/real-time-cloudscapes-with-volumetric-raymarching/)
- [Cloud Raymarching Walkthrough - David Peicho](https://davidpeicho.github.io/blog/cloud-raymarching-walkthrough-part1/)
- [GPU Gems - Atmospheric Scattering](https://developer.nvidia.com/gpugems/gpugems2/part-ii-shading-lighting-and-shadows/chapter-16-accurate-atmospheric-scattering)

## Related Topics

- [Water and Ocean Shaders](./water-and-ocean-shaders.md)
- [Fire, Smoke and Volumetrics](./fire-smoke-volumetrics.md)
- [Weather Effects](./weather-effects.md)
- [Custom Particle Systems](../16-particle-systems-and-vfx/custom-particle-systems.md)

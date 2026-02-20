# Weather Effects
> Category: 17 - Natural Phenomena | Difficulty: Intermediate | Three.js r170+

## Overview

Weather effects bring life and atmosphere to 3D scenes by simulating rain, snow, wind, lightning, fog, and other meteorological phenomena. In Three.js, these effects are typically implemented using combinations of particle systems, post-processing shaders, lighting changes, and environmental adjustments. Each weather type involves distinct visual characteristics and physics simulations.

Rain requires thousands of fast-moving elongated particles with splash effects at ground level. Snow uses slower, drifting particles with sway and rotation. Wind affects particle trajectories and can also influence scene elements like trees and cloth. Lightning combines bright flash effects with procedural bolt geometry. Fog is handled natively by Three.js through `scene.fog`, but can be extended with layered volumetric effects for more realistic atmospheric depth.

The key to convincing weather is layering multiple effects together and ensuring they respond to a unified wind system. A thunderstorm is not just rain particles; it includes darkened sky, fog, wind-driven rain angles, lightning flashes with delayed thunder (audio), and puddle reflections. This holistic approach separates functional demonstrations from immersive experiences.

## Prerequisites

- Understanding of Three.js particle systems (Points, BufferGeometry)
- Familiarity with shader programming for custom particle rendering
- Knowledge of Three.js fog system (Fog, FogExp2)
- Understanding of Three.js lighting for atmospheric effects
- Basic audio integration knowledge for thunder effects
- Awareness of performance constraints for large particle counts

## Core Concepts

### Rain Particles

Rain is implemented as thousands of elongated particles falling at high speed:

```javascript
import * as THREE from 'three';

class RainSystem {
  constructor(scene, camera, options = {}) {
    this.count = options.count || 10000;
    this.area = options.area || 40;    // horizontal spread
    this.height = options.height || 20; // fall height
    this.speed = options.speed || 15;
    this.windX = options.windX || 0;
    this.windZ = options.windZ || 0;

    const positions = new Float32Array(this.count * 3);
    const velocities = new Float32Array(this.count * 3);
    const opacities = new Float32Array(this.count);

    for (let i = 0; i < this.count; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * this.area;
      positions[i * 3 + 1] = Math.random() * this.height;
      positions[i * 3 + 2] = (Math.random() - 0.5) * this.area;

      velocities[i * 3 + 0] = this.windX + (Math.random() - 0.5) * 0.5;
      velocities[i * 3 + 1] = -(this.speed + Math.random() * 5);
      velocities[i * 3 + 2] = this.windZ + (Math.random() - 0.5) * 0.5;

      opacities[i] = 0.3 + Math.random() * 0.7;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
    this.geometry.setAttribute('opacity', new THREE.BufferAttribute(opacities, 1));

    const vertexShader = `
      attribute vec3 velocity;
      attribute float opacity;

      uniform float uTime;
      uniform float uHeight;
      uniform float uArea;
      uniform vec3 uCameraPos;

      varying float vOpacity;
      varying float vSpeed;

      void main() {
        vOpacity = opacity;
        vSpeed = length(velocity);

        // Animate position (wrap around)
        vec3 pos = position;
        pos += velocity * mod(uTime, 100.0);
        pos.y = mod(pos.y, uHeight);
        pos.x = mod(pos.x + uArea * 0.5, uArea) - uArea * 0.5;
        pos.z = mod(pos.z + uArea * 0.5, uArea) - uArea * 0.5;

        // Center around camera
        pos.x += uCameraPos.x;
        pos.z += uCameraPos.z;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;

        // Elongated based on speed (streak effect)
        gl_PointSize = max(2.0, vSpeed * 0.3) * (100.0 / -mvPos.z);
      }
    `;

    const fragmentShader = `
      varying float vOpacity;
      varying float vSpeed;

      void main() {
        vec2 uv = gl_PointCoord;

        // Vertical streak shape
        float streak = 1.0 - abs(uv.x - 0.5) * 4.0;
        streak = max(streak, 0.0);
        streak *= 1.0 - pow(abs(uv.y - 0.5) * 2.0, 0.5);

        float alpha = streak * vOpacity * 0.4;
        vec3 color = vec3(0.7, 0.75, 0.85);

        gl_FragColor = vec4(color, alpha);
      }
    `;

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uHeight: { value: this.height },
        uArea: { value: this.area },
        uCameraPos: { value: camera.position },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.mesh = new THREE.Points(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  update(elapsed) {
    this.material.uniforms.uTime.value = elapsed;
  }

  setWind(x, z) {
    this.windX = x;
    this.windZ = z;
    const velocities = this.geometry.attributes.velocity.array;
    for (let i = 0; i < this.count; i++) {
      velocities[i * 3 + 0] = x + (Math.random() - 0.5) * 0.5;
      velocities[i * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
    }
    this.geometry.attributes.velocity.needsUpdate = true;
  }
}
```

### Snow Particles

Snow uses slower particles with gentle sway and rotation:

```javascript
class SnowSystem {
  constructor(scene, camera, options = {}) {
    this.count = options.count || 5000;
    this.area = options.area || 50;
    this.height = options.height || 25;

    const positions = new Float32Array(this.count * 3);
    const sizes = new Float32Array(this.count);
    const seeds = new Float32Array(this.count);

    for (let i = 0; i < this.count; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * this.area;
      positions[i * 3 + 1] = Math.random() * this.height;
      positions[i * 3 + 2] = (Math.random() - 0.5) * this.area;
      sizes[i] = 2 + Math.random() * 4;
      seeds[i] = Math.random() * Math.PI * 2;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    const vertexShader = `
      attribute float aSize;
      attribute float aSeed;

      uniform float uTime;
      uniform float uHeight;
      uniform float uArea;
      uniform float uFallSpeed;
      uniform float uSwayAmount;
      uniform float uWindStrength;
      uniform vec3 uCameraPos;

      varying float vAlpha;

      void main() {
        vec3 pos = position;

        // Falling motion (wrap)
        float fallTime = uTime * uFallSpeed + aSeed * 10.0;
        pos.y = mod(pos.y - fallTime, uHeight);

        // Horizontal sway
        float swayTime = uTime * 1.5 + aSeed * 6.28;
        pos.x += sin(swayTime) * uSwayAmount;
        pos.z += cos(swayTime * 0.7) * uSwayAmount * 0.5;

        // Wind
        pos.x += uTime * uWindStrength;

        // Wrap horizontal
        pos.x = mod(pos.x + uArea * 0.5, uArea) - uArea * 0.5;
        pos.z = mod(pos.z + uArea * 0.5, uArea) - uArea * 0.5;

        // Center on camera
        pos.x += uCameraPos.x;
        pos.z += uCameraPos.z;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = aSize * (150.0 / -mvPos.z);

        // Fade based on distance
        vAlpha = smoothstep(uArea * 0.5, uArea * 0.2, length(pos.xz - uCameraPos.xz));
      }
    `;

    const fragmentShader = `
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;

        // Soft snowflake with bright center
        float alpha = (1.0 - smoothstep(0.1, 0.5, d)) * vAlpha * 0.8;
        vec3 color = vec3(0.95, 0.97, 1.0);

        gl_FragColor = vec4(color, alpha);
      }
    `;

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uHeight: { value: this.height },
        uArea: { value: this.area },
        uFallSpeed: { value: options.fallSpeed || 1.0 },
        uSwayAmount: { value: options.swayAmount || 1.0 },
        uWindStrength: { value: options.windStrength || 0.3 },
        uCameraPos: { value: camera.position },
      },
      transparent: true,
      depthWrite: false,
    });

    this.mesh = new THREE.Points(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  update(elapsed) {
    this.material.uniforms.uTime.value = elapsed;
  }
}
```

### Lightning Bolts

Procedural lightning bolt geometry with flash effects:

```javascript
class LightningBolt {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.flashLight = new THREE.PointLight(0x8888ff, 0, 500);
    this.flashLight.position.set(0, 50, 0);
    scene.add(this.flashLight);

    this.boltMaterial = new THREE.LineBasicMaterial({
      color: 0xccccff,
      transparent: true,
      opacity: 1,
      linewidth: 1,
    });

    this.boltMesh = null;
    this.timer = 0;
    this.flashDuration = 0.15;
  }

  _generateBolt(start, end, generations = 5) {
    const points = [start.clone(), end.clone()];

    for (let gen = 0; gen < generations; gen++) {
      const newPoints = [points[0]];
      const offset = 5 / Math.pow(2, gen); // decreasing randomness

      for (let i = 0; i < points.length - 1; i++) {
        const mid = new THREE.Vector3().lerpVectors(points[i], points[i + 1], 0.5);
        // Perpendicular displacement
        mid.x += (Math.random() - 0.5) * offset;
        mid.z += (Math.random() - 0.5) * offset;
        mid.y += (Math.random() - 0.5) * offset * 0.5;

        newPoints.push(mid);
        newPoints.push(points[i + 1]);
      }
      points.length = 0;
      points.push(...newPoints);
    }

    return points;
  }

  strike(startPos, endPos) {
    // Remove previous bolt
    if (this.boltMesh) {
      this.scene.remove(this.boltMesh);
      this.boltMesh.geometry.dispose();
    }

    const start = startPos || new THREE.Vector3(
      (Math.random() - 0.5) * 40, 30, (Math.random() - 0.5) * 40
    );
    const end = endPos || new THREE.Vector3(
      start.x + (Math.random() - 0.5) * 10, 0, start.z + (Math.random() - 0.5) * 10
    );

    // Main bolt
    const mainPoints = this._generateBolt(start, end, 6);
    const geometry = new THREE.BufferGeometry().setFromPoints(mainPoints);
    this.boltMesh = new THREE.Line(geometry, this.boltMaterial.clone());
    this.scene.add(this.boltMesh);

    // Add branches
    for (let i = 0; i < 3; i++) {
      const branchStart = mainPoints[Math.floor(Math.random() * mainPoints.length * 0.5)];
      const branchEnd = branchStart.clone().add(
        new THREE.Vector3(
          (Math.random() - 0.5) * 8,
          -Math.random() * 8,
          (Math.random() - 0.5) * 8
        )
      );
      const branchPoints = this._generateBolt(branchStart, branchEnd, 4);
      const branchGeo = new THREE.BufferGeometry().setFromPoints(branchPoints);
      const branchLine = new THREE.Line(branchGeo, this.boltMaterial.clone());
      branchLine.material.opacity = 0.5;
      this.boltMesh.add(branchLine);
    }

    // Flash
    this.flashLight.position.copy(start);
    this.flashLight.intensity = 50;
    this.active = true;
    this.timer = 0;
  }

  update(dt) {
    if (!this.active) return;

    this.timer += dt;

    if (this.timer < this.flashDuration) {
      // Flickering flash
      const flicker = Math.random() > 0.3 ? 1 : 0.2;
      this.flashLight.intensity = 50 * (1 - this.timer / this.flashDuration) * flicker;
      if (this.boltMesh) {
        this.boltMesh.material.opacity = flicker;
      }
    } else {
      this.flashLight.intensity = 0;
      if (this.boltMesh) {
        this.scene.remove(this.boltMesh);
        this.boltMesh.geometry.dispose();
        this.boltMesh = null;
      }
      this.active = false;
    }
  }
}
```

### Fog Layers

Three.js provides basic fog, but layered fog adds depth:

```javascript
// Standard Three.js fog
scene.fog = new THREE.Fog(0xcccccc, 10, 100);
// or exponential fog
scene.fog = new THREE.FogExp2(0xcccccc, 0.02);

// Volumetric ground fog shader (applied as a ground plane)
const fogVertexShader = `
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fogFragmentShader = `
  uniform float uTime;
  uniform float uFogHeight;
  uniform float uFogDensity;
  uniform vec3 uFogColor;

  varying vec3 vWorldPos;
  varying vec2 vUv;

  float noise(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float smoothNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = noise(i);
    float b = noise(i + vec2(1, 0));
    float c = noise(i + vec2(0, 1));
    float d = noise(i + vec2(1, 1));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amp * smoothNoise(p);
      p *= 2.0;
      amp *= 0.5;
    }
    return value;
  }

  void main() {
    // Animated fog density
    vec2 fogUV = vWorldPos.xz * 0.1 + uTime * 0.05;
    float fogPattern = fbm(fogUV);

    // Height-based density
    float heightFade = 1.0 - smoothstep(0.0, uFogHeight, vWorldPos.y);

    float density = fogPattern * heightFade * uFogDensity;
    float alpha = 1.0 - exp(-density * 2.0);

    gl_FragColor = vec4(uFogColor, alpha * 0.6);
  }
`;
```

### Weather Transitions

Smooth transitions between weather states:

```javascript
class WeatherController {
  constructor() {
    this.currentState = { rain: 0, snow: 0, fog: 0, wind: 0, lightning: 0 };
    this.targetState = { ...this.currentState };
    this.transitionSpeed = 0.3; // per second
  }

  setWeather(type) {
    switch (type) {
      case 'clear':
        this.targetState = { rain: 0, snow: 0, fog: 0, wind: 0, lightning: 0 };
        break;
      case 'rain':
        this.targetState = { rain: 1, snow: 0, fog: 0.3, wind: 0.2, lightning: 0 };
        break;
      case 'storm':
        this.targetState = { rain: 1, snow: 0, fog: 0.5, wind: 0.8, lightning: 0.7 };
        break;
      case 'snow':
        this.targetState = { rain: 0, snow: 1, fog: 0.4, wind: 0.1, lightning: 0 };
        break;
      case 'foggy':
        this.targetState = { rain: 0, snow: 0, fog: 1, wind: 0.05, lightning: 0 };
        break;
    }
  }

  update(dt) {
    for (const key in this.currentState) {
      const diff = this.targetState[key] - this.currentState[key];
      this.currentState[key] += Math.sign(diff)
        * Math.min(Math.abs(diff), this.transitionSpeed * dt);
    }
    return this.currentState;
  }
}
```

## Complete Code Examples

### Example 1: Complete Thunderstorm Scene

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111122);
scene.fog = new THREE.FogExp2(0x111122, 0.015);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 5, 20);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Ambient light (dim for storm)
const ambient = new THREE.AmbientLight(0x222244, 0.3);
scene.add(ambient);

// Rain system
const rain = new RainSystem(scene, camera, {
  count: 15000,
  area: 60,
  height: 30,
  speed: 20,
  windX: 3,
  windZ: 1,
});

// Lightning
const lightning = new LightningBolt(scene);

// Random lightning strikes
let nextStrike = 2;
function scheduleLightning(elapsed) {
  if (elapsed > nextStrike) {
    lightning.strike();
    nextStrike = elapsed + 2 + Math.random() * 8;
  }
}

// Cloud layer (dark planes above)
const cloudGeo = new THREE.PlaneGeometry(200, 200);
const cloudMat = new THREE.MeshBasicMaterial({
  color: 0x0a0a15,
  transparent: true,
  opacity: 0.8,
  side: THREE.DoubleSide,
});
const clouds = new THREE.Mesh(cloudGeo, cloudMat);
clouds.position.y = 28;
clouds.rotation.x = Math.PI / 2;
scene.add(clouds);

const controls = new OrbitControls(camera, renderer.domElement);
const clock = new THREE.Clock();

function animate() {
  const dt = clock.getDelta();
  const elapsed = clock.getElapsedTime();

  rain.update(elapsed);
  lightning.update(dt);
  scheduleLightning(elapsed);

  // Adjust fog density with lightning
  if (lightning.active) {
    scene.fog.density = 0.005;
    scene.background.setHex(0x333355);
  } else {
    scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, 0.015, dt * 5);
    scene.background.lerp(new THREE.Color(0x111122), dt * 3);
  }

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
```

### Example 2: Winter Snow Scene

```javascript
import * as THREE from 'three';

// Setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc8d8e8);
scene.fog = new THREE.Fog(0xc8d8e8, 20, 80);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 5, 15);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

// Lighting
const dirLight = new THREE.DirectionalLight(0xffeedd, 0.5);
dirLight.position.set(5, 10, 5);
dirLight.castShadow = true;
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0x8899bb, 0.6));

// Snow-covered ground
const groundMat = new THREE.MeshStandardMaterial({
  color: 0xeeeeee,
  roughness: 0.9,
  metalness: 0.0,
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Snow particles using canvas-generated snowflake texture
function createSnowflakeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  gradient.addColorStop(0.3, 'rgba(240, 245, 255, 0.8)');
  gradient.addColorStop(0.6, 'rgba(220, 230, 245, 0.4)');
  gradient.addColorStop(1, 'rgba(200, 220, 240, 0.0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);

  return new THREE.CanvasTexture(canvas);
}

const snow = new SnowSystem(scene, camera, {
  count: 8000,
  area: 60,
  height: 25,
  fallSpeed: 0.8,
  swayAmount: 1.5,
  windStrength: 0.2,
});

// Falling snow accumulation (subtle ground height increase over time)
let snowAccumulation = 0;

const clock = new THREE.Clock();
function animate() {
  const dt = clock.getDelta();
  const elapsed = clock.getElapsedTime();

  snow.update(elapsed);

  // Gentle wind variation
  const windVariation = Math.sin(elapsed * 0.1) * 0.5;
  snow.material.uniforms.uWindStrength.value = 0.2 + windVariation;

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
```

### Example 3: Puddle Reflections (Screen-Space)

```javascript
import * as THREE from 'three';

const PuddleShader = {
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vWorldPos;

    void main() {
      vUv = uv;
      vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uSceneTexture;
    uniform sampler2D uNoiseTexture;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uWetness;

    varying vec2 vUv;
    varying vec3 vWorldPos;

    void main() {
      vec2 screenUV = gl_FragCoord.xy / uResolution;

      // Puddle mask from noise
      float noise = texture2D(uNoiseTexture, vUv * 2.0).r;
      float puddleMask = smoothstep(1.0 - uWetness, 1.0 - uWetness + 0.1, noise);

      // Ripple distortion from rain
      float ripple1 = sin(length(vWorldPos.xz * 3.0 - vec2(uTime * 1.5, 0.0)) * 20.0) * 0.003;
      float ripple2 = sin(length(vWorldPos.xz * 2.5 - vec2(0.0, uTime * 1.2)) * 15.0) * 0.002;

      // Reflected UV (flip vertically + distort)
      vec2 reflectedUV = vec2(screenUV.x, 1.0 - screenUV.y);
      reflectedUV += vec2(ripple1, ripple2) * puddleMask;

      vec3 reflection = texture2D(uSceneTexture, reflectedUV).rgb;
      vec3 groundColor = vec3(0.15, 0.15, 0.17); // wet ground

      // Fresnel-like effect
      float fresnel = 0.3 + puddleMask * 0.5;
      vec3 color = mix(groundColor, reflection * 0.6, puddleMask * fresnel);

      // Darken ground near puddles (wet surface)
      float wetEdge = smoothstep(1.0 - uWetness - 0.2, 1.0 - uWetness, noise);
      color = mix(color, color * 0.7, wetEdge * (1.0 - puddleMask));

      gl_FragColor = vec4(color, 1.0);
    }
  `,
};
```

## Best Practices

1. **Center weather particles around the camera** using modular arithmetic to create the illusion of an infinite weather volume without needing particles across the entire scene.
2. **Layer multiple effects** for convincing weather. Rain alone is unconvincing; combine it with fog, darkened lighting, wet surface shaders, and ambient audio.
3. **Use wind as a shared parameter** that affects all weather elements consistently: rain angle, snow drift, particle trajectories.
4. **Implement smooth transitions** between weather states rather than abrupt switches. Gradually adjust particle emission rates, fog density, and lighting.
5. **Match scene lighting to weather**: storms should darken ambient light, snow should brighten it (high albedo ground), fog should desaturate the palette.
6. **Use `frustumCulled = false`** on weather particle meshes since the wrap-around positioning can confuse bounding box calculations.
7. **Generate particle textures procedurally** using Canvas2D (soft circles, snowflakes) to avoid external texture dependencies.

## Common Pitfalls

1. **Rain particles moving too slowly** looks like slow-motion. Real rain falls at 5-10 m/s. Use high fall speeds and elongated point sprites.
2. **Snow with no sway** looks like white rain. Add sinusoidal horizontal drift with per-particle random phase offsets.
3. **Lightning without flash** is just a white line. The environmental light flash (illuminating the entire scene for a fraction of a second) is what makes lightning convincing.
4. **Weather particles visible at spawn/despawn** boundaries. Use soft alpha fade at the top and bottom of the particle volume.
5. **Fog not matching scene background** creates a visible boundary between the fog volume and the skybox. Ensure `scene.fog.color` matches `scene.background`.
6. **Too few particles** for rain (needs 5,000-20,000) or too many for snow (2,000-8,000 is sufficient). Rain requires higher density because individual drops are less visible.

## Performance Considerations

- Weather particles can use a single draw call via `THREE.Points`, making even 20,000+ particles efficient.
- Vertex shader animation (modular wrapping) is free compared to CPU-side position updates with `needsUpdate`.
- Lightning bolt geometry is created infrequently (every few seconds) so generation cost is negligible.
- Fog is essentially free with `scene.fog` (per-fragment distance calculation built into Three.js materials).
- Volumetric ground fog requires a separate shader pass but covers limited screen area and is moderately expensive.
- Puddle reflections using screen-space techniques require a render target copy but avoid re-rendering the scene.
- For mobile, reduce rain particle count to 3,000-5,000 and snow to 1,000-2,000.

## References

- [Codrops - Immersive 3D Weather Visualization](https://tympanus.net/codrops/2025/09/18/creating-an-immersive-3d-weather-visualization-with-react-three-fiber/)
- [Three.js Realistic Rain Tutorial](https://redstapler.co/three-js-realistic-rain-tutorial/)
- [Three.js Snowfall Demo](https://threejsdemos.com/demos/particles/snow)
- [3D Realistic Snow & Wind Effects](https://www.cssscript.com/3d-realistic-snow-wind-effects/)
- [Three.js Fog Documentation](https://threejs.org/docs/#api/en/scenes/Fog)
- [Three.js Weather Simulator](https://github.com/nyashafrank/ThreeJS-Weather-Simulator)

## Related Topics

- [Water and Ocean Shaders](./water-and-ocean-shaders.md)
- [Fire, Smoke and Volumetrics](./fire-smoke-volumetrics.md)
- [Clouds and Sky](./clouds-and-sky.md)
- [Custom Particle Systems](../16-particle-systems-and-vfx/custom-particle-systems.md)

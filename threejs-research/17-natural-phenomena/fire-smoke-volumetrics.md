# Fire, Smoke and Volumetrics
> Category: 17 - Natural Phenomena | Difficulty: Advanced | Three.js r170+

## Overview

Fire and smoke are challenging visual effects because they involve complex light transport through semi-transparent, luminous, and constantly evolving media. In Three.js, these effects can be achieved through several approaches: particle-based systems that composite many small sprites, noise-driven shader effects that procedurally generate flame shapes, and volumetric ray marching that simulates light traveling through density fields.

Particle-based fire and smoke are the most common approach for real-time applications due to their relatively low computational cost and good visual results. Billboard particles with animated textures and color/opacity gradients can convincingly represent flames and rising smoke. For higher quality, procedural noise-based shaders generate fire shapes using fractal Brownian motion (fBm) applied to a flame silhouette, creating organic, continuously varying flame surfaces.

Volumetric techniques use ray marching to step through a 3D density field, accumulating color and opacity along each ray. This produces the most physically plausible results, including self-shadowing, light scattering, and proper occlusion, but at significantly higher computational cost. Libraries like `THREE.Fire` by mattatz provide ready-made implementations of volumetric fire for Three.js.

## Prerequisites

- Understanding of noise functions (Perlin, Simplex, Worley)
- GLSL shader programming skills
- Familiarity with ray marching concepts
- Knowledge of Three.js particle systems (Points, BufferGeometry)
- Understanding of blending modes and transparency
- Basic knowledge of light transport (absorption, emission, scattering)

## Core Concepts

### Noise-Based Fire Shader

Procedural fire uses layered noise to create organic flame shapes:

```javascript
const fireVertexShader = `
  varying vec2 vUv;
  varying vec3 vPosition;

  void main() {
    vUv = uv;
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fireFragmentShader = `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uColor1; // inner flame (bright yellow/white)
  uniform vec3 uColor2; // mid flame (orange)
  uniform vec3 uColor3; // outer flame (red/dark)

  varying vec2 vUv;

  // Simplex-like noise
  vec3 mod289(vec3 x) { return x - floor(x / 289.0) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x / 289.0) * 289.0; }
  vec3 permute(vec3 x) { return mod289((x * 34.0 + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865, 0.366025403, -0.577350269, 0.024390243);
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
    m = m * m * m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 a0 = x - floor(x + 0.5);
    m *= 1.792843 - 0.853735 * (a0*a0 + h*h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  float fbm(vec2 p, int octaves) {
    float value = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;
    for (int i = 0; i < 6; i++) {
      if (i >= octaves) break;
      value += amplitude * snoise(p * frequency);
      frequency *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 uv = vUv;

    // Upward motion
    float timeOffset = uTime * 1.5;

    // Flame shape: narrow at bottom, wide at top
    float flameShape = 1.0 - uv.y;
    flameShape = pow(flameShape, 0.5);

    // Horizontal narrowing based on height
    float centerDist = abs(uv.x - 0.5) * 2.0;
    float widthMask = 1.0 - smoothstep(0.0, flameShape * 0.8, centerDist);

    // Noise distortion
    float noise = fbm(vec2(uv.x * 3.0, uv.y * 2.0 - timeOffset), 5);
    noise = noise * 0.5 + 0.5;

    // Combine shape and noise
    float flame = widthMask * noise * flameShape;
    flame *= uIntensity;

    // Color mapping based on intensity
    vec3 color;
    if (flame > 0.8) {
      color = uColor1; // bright core
    } else if (flame > 0.4) {
      float t = (flame - 0.4) / 0.4;
      color = mix(uColor2, uColor1, t);
    } else {
      float t = flame / 0.4;
      color = mix(uColor3, uColor2, t);
    }

    float alpha = smoothstep(0.05, 0.3, flame);
    gl_FragColor = vec4(color * flame * 2.0, alpha);
  }
`;

// Usage
const firePlane = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 3, 1, 1),
  new THREE.ShaderMaterial({
    vertexShader: fireVertexShader,
    fragmentShader: fireFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.2 },
      uColor1: { value: new THREE.Color(1.0, 0.95, 0.8) },
      uColor2: { value: new THREE.Color(1.0, 0.5, 0.05) },
      uColor3: { value: new THREE.Color(0.6, 0.1, 0.02) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
);
scene.add(firePlane);
```

### Volumetric Ray Marching

Ray marching steps through a 3D volume, sampling density and accumulating color:

```javascript
const volumetricFireVertexShader = `
  varying vec3 vOrigin;
  varying vec3 vDirection;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vOrigin = vec3(inverse(modelMatrix) * vec4(cameraPosition, 1.0));
    vDirection = position - vOrigin;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const volumetricFireFragmentShader = `
  uniform float uTime;
  uniform float uDensity;
  uniform float uAbsorption;
  uniform vec3 uFireColor;
  uniform vec3 uSmokeColor;

  varying vec3 vOrigin;
  varying vec3 vDirection;

  // 3D noise function
  float hash(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float noise3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm3D(vec3 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      value += amplitude * noise3D(p);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }

  float sampleDensity(vec3 p) {
    // Upward motion
    vec3 samplePos = p;
    samplePos.y -= uTime * 0.8;

    // Base density from noise
    float density = fbm3D(samplePos * 3.0);

    // Shape: cylinder fading at top and edges
    float dist = length(p.xz);
    float heightFade = 1.0 - smoothstep(0.0, 0.5, p.y);
    float radialFade = 1.0 - smoothstep(0.0, 0.3, dist);

    density *= heightFade * radialFade;
    density = max(density - 0.3, 0.0) * uDensity;

    return density;
  }

  // Box intersection for ray march bounds
  vec2 intersectBox(vec3 origin, vec3 dir, vec3 boxMin, vec3 boxMax) {
    vec3 tMin = (boxMin - origin) / dir;
    vec3 tMax = (boxMax - origin) / dir;
    vec3 t1 = min(tMin, tMax);
    vec3 t2 = max(tMin, tMax);
    float tNear = max(max(t1.x, t1.y), t1.z);
    float tFar = min(min(t2.x, t2.y), t2.z);
    return vec2(tNear, tFar);
  }

  void main() {
    vec3 rayDir = normalize(vDirection);
    vec2 bounds = intersectBox(vOrigin, rayDir, vec3(-0.5), vec3(0.5));

    if (bounds.x > bounds.y) discard;

    bounds.x = max(bounds.x, 0.0);

    // Ray march parameters
    int steps = 64;
    float stepSize = (bounds.y - bounds.x) / float(steps);

    vec4 accumulated = vec4(0.0);

    for (int i = 0; i < 64; i++) {
      if (accumulated.a > 0.95) break;

      float t = bounds.x + float(i) * stepSize;
      vec3 pos = vOrigin + rayDir * t;

      float density = sampleDensity(pos);

      if (density > 0.01) {
        // Temperature-based color (hotter = brighter, lower = smoky)
        float temperature = density * (1.0 - pos.y * 1.5);
        temperature = clamp(temperature, 0.0, 1.0);

        vec3 color = mix(uSmokeColor, uFireColor, temperature);

        // Emission for hot areas
        color += uFireColor * pow(temperature, 3.0) * 2.0;

        // Beer-Lambert absorption
        float alpha = 1.0 - exp(-density * stepSize * uAbsorption);

        // Front-to-back compositing
        accumulated.rgb += (1.0 - accumulated.a) * color * alpha;
        accumulated.a += (1.0 - accumulated.a) * alpha;
      }
    }

    if (accumulated.a < 0.01) discard;
    gl_FragColor = accumulated;
  }
`;

// Create volume mesh (unit cube)
const volumeFire = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.ShaderMaterial({
    vertexShader: volumetricFireVertexShader,
    fragmentShader: volumetricFireFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uDensity: { value: 3.0 },
      uAbsorption: { value: 8.0 },
      uFireColor: { value: new THREE.Color(1.0, 0.5, 0.1) },
      uSmokeColor: { value: new THREE.Color(0.2, 0.2, 0.2) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide, // render back faces so rays start from inside
  })
);
scene.add(volumeFire);
```

### Particle-Based Smoke

Particle smoke uses layered soft sprites with turbulent motion:

```javascript
class SmokeSystem {
  constructor(scene, count = 200) {
    this.count = count;
    this.particles = [];

    // Create smoke texture (canvas-generated soft circle)
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(200,200,200,0.8)');
    gradient.addColorStop(0.5, 'rgba(150,150,150,0.3)');
    gradient.addColorStop(1, 'rgba(100,100,100,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);

    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });

    for (let i = 0; i < count; i++) {
      const sprite = new THREE.Sprite(material.clone());
      sprite.visible = false;
      scene.add(sprite);
      this.particles.push({
        sprite,
        velocity: new THREE.Vector3(),
        age: 0,
        maxAge: 0,
        alive: false,
      });
    }

    this.nextIndex = 0;
  }

  emit(position, count = 3) {
    for (let n = 0; n < count; n++) {
      const p = this.particles[this.nextIndex];
      this.nextIndex = (this.nextIndex + 1) % this.count;

      p.sprite.position.copy(position);
      p.sprite.position.x += (Math.random() - 0.5) * 0.3;
      p.sprite.position.z += (Math.random() - 0.5) * 0.3;
      p.sprite.scale.set(0.5, 0.5, 1);
      p.sprite.material.opacity = 0;
      p.sprite.visible = true;

      p.velocity.set(
        (Math.random() - 0.5) * 0.5,
        1 + Math.random() * 2,
        (Math.random() - 0.5) * 0.5
      );
      p.age = 0;
      p.maxAge = 3 + Math.random() * 3;
      p.alive = true;
    }
  }

  update(dt) {
    for (const p of this.particles) {
      if (!p.alive) continue;

      p.age += dt;
      if (p.age >= p.maxAge) {
        p.alive = false;
        p.sprite.visible = false;
        continue;
      }

      const lifeRatio = p.age / p.maxAge;

      // Move upward with turbulence
      p.sprite.position.x += p.velocity.x * dt;
      p.sprite.position.y += p.velocity.y * dt;
      p.sprite.position.z += p.velocity.z * dt;

      // Slow down over time
      p.velocity.y *= 0.995;
      // Add wind drift
      p.velocity.x += (Math.random() - 0.5) * 0.1 * dt;
      p.velocity.z += (Math.random() - 0.5) * 0.1 * dt;

      // Expand over time
      const scale = 0.5 + lifeRatio * 3.0;
      p.sprite.scale.set(scale, scale, 1);

      // Fade in, then fade out
      if (lifeRatio < 0.1) {
        p.sprite.material.opacity = lifeRatio / 0.1 * 0.4;
      } else {
        p.sprite.material.opacity = (1.0 - lifeRatio) * 0.4;
      }

      // Rotate for visual variety
      p.sprite.material.rotation += dt * 0.3;
    }
  }
}
```

### Fire Color Mapping

Physically plausible fire colors follow a temperature gradient:

```javascript
// Temperature-to-color mapping for fire
function fireColorMap(temperature) {
  // temperature: 0.0 (cool/smoke) to 1.0 (hottest)
  const color = new THREE.Color();

  if (temperature < 0.25) {
    // Cool smoke: dark gray to brown
    color.setRGB(
      0.1 + temperature * 0.4,
      0.1 + temperature * 0.2,
      0.1
    );
  } else if (temperature < 0.5) {
    // Low fire: brown to dark red
    const t = (temperature - 0.25) / 0.25;
    color.setRGB(
      0.2 + t * 0.6,
      0.15 * (1.0 - t),
      0.05 * (1.0 - t)
    );
  } else if (temperature < 0.75) {
    // Mid fire: red to orange
    const t = (temperature - 0.5) / 0.25;
    color.setRGB(
      0.8 + t * 0.2,
      t * 0.5,
      0.02
    );
  } else {
    // Hot core: orange to yellow-white
    const t = (temperature - 0.75) / 0.25;
    color.setRGB(
      1.0,
      0.5 + t * 0.45,
      t * 0.5
    );
  }

  return color;
}
```

## Complete Code Examples

### Example 1: Campfire with Particles and Point Light

```javascript
import * as THREE from 'three';

class CampfireEffect {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    // Fire particles
    this.fireCount = 200;
    this.firePositions = new Float32Array(this.fireCount * 3);
    this.fireVelocities = new Float32Array(this.fireCount * 3);
    this.fireAges = new Float32Array(this.fireCount);
    this.fireMaxAges = new Float32Array(this.fireCount);
    this.fireSizes = new Float32Array(this.fireCount);
    this.fireAlive = 0;

    const fireGeometry = new THREE.BufferGeometry();
    fireGeometry.setAttribute('position',
      new THREE.BufferAttribute(this.firePositions, 3));
    fireGeometry.setAttribute('size',
      new THREE.BufferAttribute(this.fireSizes, 1));

    const fireVertShader = `
      attribute float size;
      varying float vSize;
      void main() {
        vSize = size;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * (200.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `;
    const fireFragShader = `
      varying float vSize;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float intensity = 1.0 - d * 2.0;
        intensity = pow(intensity, 1.5);
        vec3 color = mix(vec3(1.0, 0.2, 0.0), vec3(1.0, 0.9, 0.5), intensity);
        gl_FragColor = vec4(color * 2.0, intensity);
      }
    `;

    this.fireMesh = new THREE.Points(fireGeometry, new THREE.ShaderMaterial({
      vertexShader: fireVertShader,
      fragmentShader: fireFragShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.group.add(this.fireMesh);

    // Ember particles
    this.emberCount = 50;
    this.emberPositions = new Float32Array(this.emberCount * 3);
    this.emberVelocities = new Float32Array(this.emberCount * 3);
    this.emberAges = new Float32Array(this.emberCount);
    this.emberMaxAges = new Float32Array(this.emberCount);
    this.emberAlive = 0;

    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position',
      new THREE.BufferAttribute(this.emberPositions, 3));

    this.emberMesh = new THREE.Points(emberGeo, new THREE.PointsMaterial({
      size: 0.08,
      color: 0xff6600,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    }));
    this.group.add(this.emberMesh);

    // Flickering light
    this.light = new THREE.PointLight(0xff6622, 2, 15);
    this.light.position.set(0, 0.5, 0);
    this.group.add(this.light);
  }

  _emitFire(count) {
    for (let n = 0; n < count && this.fireAlive < this.fireCount; n++) {
      const i = this.fireAlive;
      this.firePositions[i*3] = (Math.random()-0.5) * 0.4;
      this.firePositions[i*3+1] = 0;
      this.firePositions[i*3+2] = (Math.random()-0.5) * 0.4;
      this.fireVelocities[i*3] = (Math.random()-0.5) * 0.3;
      this.fireVelocities[i*3+1] = 2 + Math.random() * 2;
      this.fireVelocities[i*3+2] = (Math.random()-0.5) * 0.3;
      this.fireAges[i] = 0;
      this.fireMaxAges[i] = 0.3 + Math.random() * 0.5;
      this.fireSizes[i] = 3 + Math.random() * 4;
      this.fireAlive++;
    }
  }

  _emitEmber() {
    if (this.emberAlive >= this.emberCount || Math.random() > 0.1) return;
    const i = this.emberAlive;
    this.emberPositions[i*3] = (Math.random()-0.5) * 0.3;
    this.emberPositions[i*3+1] = 0.5 + Math.random() * 0.5;
    this.emberPositions[i*3+2] = (Math.random()-0.5) * 0.3;
    this.emberVelocities[i*3] = (Math.random()-0.5) * 1;
    this.emberVelocities[i*3+1] = 1 + Math.random() * 3;
    this.emberVelocities[i*3+2] = (Math.random()-0.5) * 1;
    this.emberAges[i] = 0;
    this.emberMaxAges[i] = 1 + Math.random() * 3;
    this.emberAlive++;
  }

  update(dt) {
    // Emit fire particles
    this._emitFire(10);
    this._emitEmber();

    // Update fire
    for (let i = 0; i < this.fireAlive; i++) {
      this.fireAges[i] += dt;
      if (this.fireAges[i] >= this.fireMaxAges[i]) {
        this._swapFire(i, this.fireAlive - 1);
        this.fireAlive--; i--;
        continue;
      }
      this.firePositions[i*3] += this.fireVelocities[i*3] * dt;
      this.firePositions[i*3+1] += this.fireVelocities[i*3+1] * dt;
      this.firePositions[i*3+2] += this.fireVelocities[i*3+2] * dt;
      const life = this.fireAges[i] / this.fireMaxAges[i];
      this.fireSizes[i] *= (1.0 - dt * 2); // shrink
    }
    this.fireMesh.geometry.setDrawRange(0, this.fireAlive);
    this.fireMesh.geometry.attributes.position.needsUpdate = true;
    this.fireMesh.geometry.attributes.size.needsUpdate = true;

    // Update embers
    for (let i = 0; i < this.emberAlive; i++) {
      this.emberAges[i] += dt;
      if (this.emberAges[i] >= this.emberMaxAges[i]) {
        this._swapEmber(i, this.emberAlive - 1);
        this.emberAlive--; i--;
        continue;
      }
      this.emberPositions[i*3] += this.emberVelocities[i*3] * dt;
      this.emberPositions[i*3+1] += this.emberVelocities[i*3+1] * dt;
      this.emberPositions[i*3+2] += this.emberVelocities[i*3+2] * dt;
      this.emberVelocities[i*3+1] -= 0.5 * dt;
      this.emberVelocities[i*3] += (Math.random()-0.5) * dt;
    }
    this.emberMesh.geometry.setDrawRange(0, this.emberAlive);
    this.emberMesh.geometry.attributes.position.needsUpdate = true;

    // Flickering light
    this.light.intensity = 1.5 + Math.sin(Date.now() * 0.01) * 0.3
      + Math.sin(Date.now() * 0.023) * 0.2
      + Math.random() * 0.2;
    this.light.color.setHSL(0.07 + Math.random() * 0.02, 1, 0.5);
  }

  _swapFire(a, b) {
    for (let c = 0; c < 3; c++) {
      [this.firePositions[a*3+c], this.firePositions[b*3+c]] =
        [this.firePositions[b*3+c], this.firePositions[a*3+c]];
      [this.fireVelocities[a*3+c], this.fireVelocities[b*3+c]] =
        [this.fireVelocities[b*3+c], this.fireVelocities[a*3+c]];
    }
    [this.fireAges[a], this.fireAges[b]] = [this.fireAges[b], this.fireAges[a]];
    [this.fireMaxAges[a], this.fireMaxAges[b]] = [this.fireMaxAges[b], this.fireMaxAges[a]];
    [this.fireSizes[a], this.fireSizes[b]] = [this.fireSizes[b], this.fireSizes[a]];
  }

  _swapEmber(a, b) {
    for (let c = 0; c < 3; c++) {
      [this.emberPositions[a*3+c], this.emberPositions[b*3+c]] =
        [this.emberPositions[b*3+c], this.emberPositions[a*3+c]];
      [this.emberVelocities[a*3+c], this.emberVelocities[b*3+c]] =
        [this.emberVelocities[b*3+c], this.emberVelocities[a*3+c]];
    }
    [this.emberAges[a], this.emberAges[b]] = [this.emberAges[b], this.emberAges[a]];
    [this.emberMaxAges[a], this.emberMaxAges[b]] = [this.emberMaxAges[b], this.emberMaxAges[a]];
  }
}

// Usage
const campfire = new CampfireEffect(scene);
function animate() {
  campfire.update(clock.getDelta());
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
```

### Example 2: Smoke Dissipation with Billboard Shader

```javascript
import * as THREE from 'three';

function createSmokePlume(scene) {
  const count = 2000;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const ages = new Float32Array(count);
  const seeds = new Float32Array(count);
  const sizes = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    ages[i] = -1; // inactive
    seeds[i] = Math.random();
    sizes[i] = 1 + Math.random() * 2;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aAge', new THREE.BufferAttribute(ages, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const vertexShader = `
    attribute float aAge;
    attribute float aSeed;
    attribute float aSize;

    uniform float uMaxAge;

    varying float vAge;
    varying float vSeed;

    void main() {
      vAge = aAge / uMaxAge;
      vSeed = aSeed;

      if (aAge < 0.0) {
        gl_PointSize = 0.0;
        gl_Position = vec4(0.0);
        return;
      }

      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      float sizeGrowth = 1.0 + vAge * 4.0;
      gl_PointSize = aSize * sizeGrowth * (250.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }
  `;

  const fragmentShader = `
    varying float vAge;
    varying float vSeed;

    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;

      // Soft circular falloff
      float softness = 1.0 - smoothstep(0.2, 0.5, d);

      // Fade in then fade out
      float fadeIn = smoothstep(0.0, 0.1, vAge);
      float fadeOut = 1.0 - smoothstep(0.6, 1.0, vAge);
      float alpha = softness * fadeIn * fadeOut * 0.25;

      // Warm gray smoke color
      vec3 color = vec3(0.4, 0.38, 0.36);
      // Slight color variation per particle
      color += vec3(vSeed * 0.05, -vSeed * 0.02, -vSeed * 0.03);

      gl_FragColor = vec4(color, alpha);
    }
  `;

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uMaxAge: { value: 5.0 },
    },
    transparent: true,
    depthWrite: false,
  });

  const mesh = new THREE.Points(geometry, material);
  scene.add(mesh);

  let nextSlot = 0;
  const maxAge = 5.0;

  return {
    mesh,
    emit(origin, count = 5) {
      for (let n = 0; n < count; n++) {
        const i = nextSlot;
        nextSlot = (nextSlot + 1) % count;

        positions[i*3] = origin.x + (Math.random()-0.5) * 0.2;
        positions[i*3+1] = origin.y;
        positions[i*3+2] = origin.z + (Math.random()-0.5) * 0.2;
        ages[i] = 0;
      }
    },
    update(dt) {
      for (let i = 0; i < count; i++) {
        if (ages[i] < 0) continue;

        ages[i] += dt;
        if (ages[i] > maxAge) {
          ages[i] = -1;
          continue;
        }

        const life = ages[i] / maxAge;
        // Rise and drift
        positions[i*3+1] += (1.5 - life * 0.5) * dt;
        positions[i*3] += Math.sin(ages[i] * 2 + seeds[i] * 10) * 0.1 * dt;
        positions[i*3+2] += Math.cos(ages[i] * 1.5 + seeds[i] * 8) * 0.1 * dt;
      }

      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aAge.needsUpdate = true;
    },
  };
}
```

## Best Practices

1. **Layer multiple techniques** for convincing fire: particles for the chaotic flame body, a noise shader for the base shape, and point lights for illumination.
2. **Use additive blending for fire** and normal blending for smoke. This correctly handles their different optical properties.
3. **Add flickering point lights** synchronized with the fire effect to illuminate surrounding geometry.
4. **Include ember particles** for small glowing specks that rise and drift from the fire, adding realism with minimal cost.
5. **Use temperature-based color mapping** rather than arbitrary colors. Real fire transitions from dark red through orange, yellow, to white.
6. **Animate noise at multiple scales and speeds** for organic-looking flames. A single noise octave looks artificial.
7. **Keep volumetric ray march step counts reasonable** (32-64 steps). More steps improve quality but linearly increase cost.

## Common Pitfalls

1. **Fire that looks like orange fog** - this happens when noise frequency is too low or density is too uniform. Increase contrast and add small-scale detail.
2. **Smoke particles sorting incorrectly** - semi-transparent smoke requires depth-sorted rendering. Use `depthWrite: false` and accept minor ordering artifacts, or sort particles by distance from camera.
3. **Volumetric effects rendering only on near faces** - use `side: THREE.BackSide` so the ray march starts from the back of the volume and rays travel toward the camera.
4. **Abrupt edges on volumetric containers** - fade density to zero at the bounding box edges to prevent visible cube outlines.
5. **Performance collapse from high ray march step counts** - 128+ steps with complex noise is too expensive for most GPUs. Use 32-64 steps with simpler noise.
6. **Missing depth intersection** - volumetric effects that ignore scene depth will render in front of everything.

## Performance Considerations

- Particle-based fire (200-500 sprites) is the cheapest approach and suitable for mobile devices.
- Noise-based shader fire on a single quad is moderately expensive, depending on noise complexity and octave count.
- Volumetric ray marching is the most expensive approach. Each pixel covered by the volume evaluates 32-64+ noise samples.
- Reduce ray march resolution by rendering to a half or quarter-resolution render target, then upscaling.
- Pre-bake 3D noise into a small 3D texture (64x64x64) instead of computing it procedurally in the shader.
- Use temporal reprojection (reuse previous frame results) to reduce the per-frame step count for volumetric effects.
- Multiple fire instances should share the same material/shader where possible to benefit from Three.js batching.

## References

- [THREE.Fire - Volumetric Fire](https://github.com/mattatz/THREE.Fire)
- [WebGL Fire Simulation](https://github.com/neungkl/fire-simulation)
- [Three.js Volume Renderer](https://github.com/Donitzo/three.js-volume-renderer)
- [@wolffo/three-fire - TypeScript Volumetric Fire](https://www.npmjs.com/package/@wolffo/three-fire)
- [Smoke & Flame Particle Systems](https://github.com/SqrtPapere/SmokeGL)
- [GPU Gems - Real-Time Volumetric Lighting](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process)

## Related Topics

- [Water and Ocean Shaders](./water-and-ocean-shaders.md)
- [Weather Effects](./weather-effects.md)
- [Clouds and Sky](./clouds-and-sky.md)
- [Custom Particle Systems](../16-particle-systems-and-vfx/custom-particle-systems.md)
- [three.quarks Library](../16-particle-systems-and-vfx/three-quarks-library.md)

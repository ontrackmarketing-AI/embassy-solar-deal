# GPU Particle Systems
> Category: 15 - GPGPU and Compute | Difficulty: Advanced | Three.js r170+

## Overview

GPU particle systems move the creation, simulation, and rendering of massive particle effects entirely onto the GPU, enabling scenes with hundreds of thousands to millions of particles at interactive frame rates. Traditional CPU-based particle systems update each particle sequentially on the main thread, hitting a performance wall around 10,000-50,000 particles. GPU particle systems process all particles simultaneously in parallel shaders, achieving 100-1000x more particles at the same frame rate.

The architecture involves two stages: a **compute stage** that updates particle positions, velocities, lifetimes, and other attributes using GPGPU techniques (FBO ping-pong in WebGL or compute shaders in WebGPU), and a **render stage** that reads the computed particle state and draws each particle as a point, billboard sprite, or instanced mesh. The compute and render stages are connected through shared textures or storage buffers -- the output of compute becomes the input of render, all without CPU involvement.

Key techniques include curl noise advection for organic flow fields, GPGPU lifecycle management (birth, death, recycling), particle sorting for correct transparency rendering, and instanced mesh rendering for complex particle shapes.

## Prerequisites

- Understanding of FBO ping-pong technique with `GPUComputationRenderer`
- Fragment shader programming for GPGPU
- Knowledge of `THREE.Points` and `THREE.InstancedMesh`
- Familiarity with noise functions (simplex, curl noise)

## Core Concepts

### GPGPU Particle State Storage

Particle state is stored in floating-point textures where each texel represents one particle:

```
Texture 1 (Position + Age):    [x, y, z, age]
Texture 2 (Velocity + Life):   [vx, vy, vz, lifetime]
Texture 3 (Color + Size):      [r, g, b, size]
```

For a 512x512 texture, this supports 262,144 particles with 12 floats of state per particle.

### Particle Lifecycle on GPU

Particles need to be born, live, and die. On the GPU, this is managed through age and lifetime tracking:

```glsl
// Position/lifecycle update shader
uniform float uDeltaTime;
uniform vec3 uEmitterPosition;
uniform float uEmitterRadius;

// Hash for random emission
float hash(float n) { return fract(sin(n) * 43758.5453); }

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;

  vec4 pos = texture2D(texturePosition, uv);   // xyz = position, w = age
  vec4 vel = texture2D(textureVelocity, uv);   // xyz = velocity, w = lifetime

  float age = pos.w;
  float lifetime = vel.w;

  // Update age
  age += uDeltaTime;

  // Respawn dead particles
  if (age >= lifetime) {
    // Random position within emitter sphere
    float id = gl_FragCoord.x + gl_FragCoord.y * resolution.x;
    float theta = hash(id + 0.1) * 6.2831;
    float phi = hash(id + 0.2) * 3.1416;
    float r = hash(id + 0.3) * uEmitterRadius;

    pos.xyz = uEmitterPosition + vec3(
      r * sin(phi) * cos(theta),
      r * sin(phi) * sin(theta),
      r * cos(phi)
    );

    // Random initial velocity
    vel.xyz = vec3(
      (hash(id + 0.4) - 0.5) * 2.0,
      hash(id + 0.5) * 3.0,       // upward bias
      (hash(id + 0.6) - 0.5) * 2.0
    );

    // New random lifetime
    vel.w = 1.0 + hash(id + 0.7) * 3.0;
    age = 0.0;
  }

  // Physics update
  vel.xyz += vec3(0.0, -2.0, 0.0) * uDeltaTime; // gravity
  pos.xyz += vel.xyz * uDeltaTime;

  pos.w = age;
  gl_FragColor = pos;
}
```

### Curl Noise Advection

Curl noise produces divergence-free (incompressible) vector fields, creating beautiful swirling motion without particles converging or diverging:

```glsl
// 3D Simplex noise (abbreviated - use full implementation in production)
float snoise(vec3 v) { /* ... full simplex noise implementation ... */ }

// Curl noise: take the curl of a potential field
vec3 curlNoise(vec3 p) {
  float eps = 0.001;
  vec3 dx = vec3(eps, 0.0, 0.0);
  vec3 dy = vec3(0.0, eps, 0.0);
  vec3 dz = vec3(0.0, 0.0, eps);

  float x = snoise(p + dy) - snoise(p - dy)
          - snoise(p + dz) + snoise(p - dz);
  float y = snoise(p + dz) - snoise(p - dz)
          - snoise(p + dx) + snoise(p - dx);
  float z = snoise(p + dx) - snoise(p - dx)
          - snoise(p + dy) + snoise(p - dy);

  return vec3(x, y, z) / (2.0 * eps);
}

// In particle update shader:
void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 pos = texture2D(texturePosition, uv);
  vec4 vel = texture2D(textureVelocity, uv);

  // Curl noise force
  vec3 noiseForce = curlNoise(pos.xyz * 0.3 + vec3(0.0, 0.0, uTime * 0.1));
  vel.xyz += noiseForce * 2.0 * uDeltaTime;

  // Damping
  vel.xyz *= 0.99;

  pos.xyz += vel.xyz * uDeltaTime;
  gl_FragColor = pos;
}
```

### Rendering GPGPU Particles with Points

The render shader reads particle positions from the GPGPU texture using a reference UV attribute:

```javascript
// Create geometry with reference coordinates
const count = TEXTURE_SIZE * TEXTURE_SIZE;
const geometry = new THREE.BufferGeometry();
const positions = new Float32Array(count * 3); // placeholder, ignored
const references = new Float32Array(count * 2);

for (let i = 0; i < count; i++) {
  const x = (i % TEXTURE_SIZE) / TEXTURE_SIZE;
  const y = Math.floor(i / TEXTURE_SIZE) / TEXTURE_SIZE;
  references[i * 2] = x;
  references[i * 2 + 1] = y;
}

geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aReference', new THREE.BufferAttribute(references, 2));

const material = new THREE.ShaderMaterial({
  vertexShader: /* glsl */`
    uniform sampler2D uPositionTexture;
    uniform sampler2D uVelocityTexture;
    uniform float uPixelRatio;

    attribute vec2 aReference;

    varying float vAge;
    varying float vLifetime;
    varying vec3 vColor;

    void main() {
      vec4 posData = texture2D(uPositionTexture, aReference);
      vec4 velData = texture2D(uVelocityTexture, aReference);

      float age = posData.w;
      float lifetime = velData.w;
      float t = age / lifetime; // normalized age 0..1

      vAge = age;
      vLifetime = lifetime;

      // Color based on age
      vColor = mix(vec3(1.0, 0.5, 0.0), vec3(0.2, 0.0, 0.5), t);

      // Size based on age (grow, then shrink)
      float size = sin(t * 3.14159) * 8.0 + 2.0;

      vec4 mvPos = modelViewMatrix * vec4(posData.xyz, 1.0);
      gl_PointSize = size * uPixelRatio * (200.0 / -mvPos.z);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: /* glsl */`
    varying float vAge;
    varying float vLifetime;
    varying vec3 vColor;

    void main() {
      float t = vAge / vLifetime;

      // Soft circular particle
      float dist = length(gl_PointCoord - 0.5);
      float alpha = 1.0 - smoothstep(0.3, 0.5, dist);

      // Fade out near end of life
      alpha *= 1.0 - smoothstep(0.7, 1.0, t);

      // Fade in at birth
      alpha *= smoothstep(0.0, 0.1, t);

      gl_FragColor = vec4(vColor, alpha);
    }
  `,
  uniforms: {
    uPositionTexture: { value: null },
    uVelocityTexture: { value: null },
    uPixelRatio: { value: renderer.getPixelRatio() },
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const particles = new THREE.Points(geometry, material);
scene.add(particles);
```

### Instanced Mesh Rendering for Complex Particles

For particles that need to be more than simple points (geometric shapes, textured quads with rotation):

```javascript
// Use InstancedMesh instead of Points
const particleShape = new THREE.PlaneGeometry(0.1, 0.1);
const instancedMesh = new THREE.InstancedMesh(particleShape, material, count);
scene.add(instancedMesh);

// Vertex shader reads GPGPU texture and applies per-instance transform
const vertexShader = /* glsl */`
  uniform sampler2D uPositionTexture;
  uniform sampler2D uVelocityTexture;

  varying float vAge;
  varying vec3 vColor;

  void main() {
    // instanceMatrix is automatically set by InstancedMesh
    // But we override position from GPGPU texture

    // Compute reference UV from instance ID
    float id = float(gl_InstanceID);
    float texSize = ${TEXTURE_SIZE}.0;
    vec2 ref = vec2(
      mod(id, texSize) / texSize,
      floor(id / texSize) / texSize
    );

    vec4 posData = texture2D(uPositionTexture, ref);
    vec4 velData = texture2D(uVelocityTexture, ref);

    float age = posData.w;
    float lifetime = velData.w;
    vAge = age / lifetime;

    // Billboard: face camera
    vec3 particlePos = posData.xyz;
    vec3 up = vec3(0.0, 1.0, 0.0);
    vec3 forward = normalize(cameraPosition - particlePos);
    vec3 right = normalize(cross(forward, up));
    up = cross(right, forward);

    // Scale by age
    float scale = sin(vAge * 3.14159) * 0.5;

    vec3 worldPos = particlePos
      + right * position.x * scale
      + up * position.y * scale;

    vColor = mix(vec3(1.0, 0.8, 0.2), vec3(1.0, 0.1, 0.0), vAge);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
  }
`;
```

### Particle Sorting for Transparency

Transparent particles must be rendered back-to-front for correct blending. Sorting on the GPU:

```glsl
// Approach 1: Depth-based alpha (avoid sorting entirely)
// Simply fade particles based on distance -- not physically correct but fast
void main() {
  float dist = length(gl_PointCoord - 0.5);
  float alpha = smoothstep(0.5, 0.0, dist);
  // Use additive blending -- order-independent
  gl_FragColor = vec4(vColor * alpha, alpha);
}

// Approach 2: Use OIT (Order-Independent Transparency)
// Weighted, Blended OIT stores weighted color and alpha revision
// Requires MRT (Multiple Render Targets)
// Accumulation pass:
layout(location = 0) out vec4 accum;  // weighted color sum
layout(location = 1) out float reveal; // product of (1 - alpha)

void main() {
  float alpha = /* compute alpha */;
  vec3 color = /* compute color */;

  float weight = alpha * max(1e-2, min(3e3,
    10.0 / (1e-5 + pow(gl_FragCoord.z / 200.0, 4.0))));

  accum = vec4(color * alpha * weight, alpha * weight);
  reveal = 1.0 - alpha;
}
```

For Three.js, the simplest approach is additive blending, which is order-independent:

```javascript
const material = new THREE.ShaderMaterial({
  // ...
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending, // no sorting needed
});
```

## Complete Code Examples

### Example 1: Million-Particle Flow Field System

```javascript
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Setup
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000011);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 15);
const controls = new OrbitControls(camera, renderer.domElement);

// GPGPU Setup -- 1024x1024 = 1,048,576 particles
const TEX_SIZE = 1024;
const PARTICLE_COUNT = TEX_SIZE * TEX_SIZE;

const gpuCompute = new GPUComputationRenderer(TEX_SIZE, TEX_SIZE, renderer);

const positionTexture = gpuCompute.createTexture();
const velocityTexture = gpuCompute.createTexture();

// Initialize particles in a sphere
const posData = positionTexture.image.data;
const velData = velocityTexture.image.data;
for (let i = 0; i < PARTICLE_COUNT; i++) {
  const i4 = i * 4;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  const r = Math.pow(Math.random(), 1/3) * 5;

  posData[i4] = r * Math.sin(phi) * Math.cos(theta);
  posData[i4 + 1] = r * Math.sin(phi) * Math.sin(theta);
  posData[i4 + 2] = r * Math.cos(phi);
  posData[i4 + 3] = Math.random() * 5.0; // age

  velData[i4] = 0;
  velData[i4 + 1] = 0;
  velData[i4 + 2] = 0;
  velData[i4 + 3] = 2.0 + Math.random() * 5.0; // lifetime
}

// Simplex noise for curl field
const noiseGlsl = `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0/289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0/289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
  }

  vec3 curlNoise(vec3 p) {
    float eps = 0.01;
    vec3 dx = vec3(eps, 0.0, 0.0);
    vec3 dy = vec3(0.0, eps, 0.0);
    vec3 dz = vec3(0.0, 0.0, eps);
    float x = snoise(p + dy) - snoise(p - dy) - snoise(p + dz) + snoise(p - dz);
    float y = snoise(p + dz) - snoise(p - dz) - snoise(p + dx) + snoise(p - dx);
    float z = snoise(p + dx) - snoise(p - dx) - snoise(p + dy) + snoise(p - dy);
    return vec3(x, y, z) / (2.0 * eps);
  }
`;

const positionShader = noiseGlsl + `
  uniform float uDeltaTime;
  uniform float uTime;

  float hash(float n) { return fract(sin(n) * 43758.5453); }

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec4 pos = texture2D(texturePosition, uv);
    vec4 vel = texture2D(textureVelocity, uv);

    float age = pos.w + uDeltaTime;
    float lifetime = vel.w;
    float id = gl_FragCoord.x + gl_FragCoord.y * resolution.x;

    // Respawn
    if (age >= lifetime) {
      float theta = hash(id + uTime) * 6.2831;
      float phi = acos(2.0 * hash(id + uTime + 1.0) - 1.0);
      float r = pow(hash(id + uTime + 2.0), 0.333) * 3.0;
      pos.xyz = vec3(
        r * sin(phi) * cos(theta),
        r * sin(phi) * sin(theta),
        r * cos(phi)
      );
      age = 0.0;
      vel.w = 2.0 + hash(id + uTime + 3.0) * 5.0;
    } else {
      pos.xyz += vel.xyz * uDeltaTime;
    }

    pos.w = age;
    gl_FragColor = pos;
  }
`;

const velocityShader = noiseGlsl + `
  uniform float uDeltaTime;
  uniform float uTime;
  uniform float uNoiseScale;
  uniform float uNoiseStrength;

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec4 pos = texture2D(texturePosition, uv);
    vec4 vel = texture2D(textureVelocity, uv);

    // Curl noise flow field
    vec3 noisePos = pos.xyz * uNoiseScale + vec3(0.0, 0.0, uTime * 0.1);
    vec3 curl = curlNoise(noisePos) * uNoiseStrength;

    // Attraction toward origin
    vec3 toOrigin = -pos.xyz;
    float dist = length(toOrigin);
    vec3 attraction = normalize(toOrigin) * 0.5 / max(dist, 1.0);

    vel.xyz += (curl + attraction) * uDeltaTime;
    vel.xyz *= 0.98; // damping

    gl_FragColor = vel;
  }
`;

const posVar = gpuCompute.addVariable('texturePosition', positionShader, positionTexture);
const velVar = gpuCompute.addVariable('textureVelocity', velocityShader, velocityTexture);

gpuCompute.setVariableDependencies(posVar, [posVar, velVar]);
gpuCompute.setVariableDependencies(velVar, [posVar, velVar]);

posVar.material.uniforms.uDeltaTime = { value: 0.016 };
posVar.material.uniforms.uTime = { value: 0 };
velVar.material.uniforms.uDeltaTime = { value: 0.016 };
velVar.material.uniforms.uTime = { value: 0 };
velVar.material.uniforms.uNoiseScale = { value: 0.3 };
velVar.material.uniforms.uNoiseStrength = { value: 3.0 };

gpuCompute.init();

// Render setup
const geometry = new THREE.BufferGeometry();
const refs = new Float32Array(PARTICLE_COUNT * 2);
for (let i = 0; i < PARTICLE_COUNT; i++) {
  refs[i * 2] = (i % TEX_SIZE) / TEX_SIZE;
  refs[i * 2 + 1] = Math.floor(i / TEX_SIZE) / TEX_SIZE;
}
geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PARTICLE_COUNT * 3), 3));
geometry.setAttribute('aRef', new THREE.BufferAttribute(refs, 2));

const particleMaterial = new THREE.ShaderMaterial({
  vertexShader: /* glsl */`
    uniform sampler2D uPosTex;
    uniform sampler2D uVelTex;
    uniform float uPixelRatio;
    attribute vec2 aRef;
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec4 posData = texture2D(uPosTex, aRef);
      vec4 velData = texture2D(uVelTex, aRef);
      float t = posData.w / velData.w;
      float speed = length(velData.xyz);

      vColor = mix(vec3(0.1, 0.3, 1.0), vec3(1.0, 0.3, 0.1), speed * 0.3);
      vAlpha = sin(t * 3.14159) * 0.6;

      vec4 mvPos = modelViewMatrix * vec4(posData.xyz, 1.0);
      gl_PointSize = max(1.0, (1.5 + speed * 0.5) * uPixelRatio * (10.0 / -mvPos.z));
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: /* glsl */`
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float a = (1.0 - smoothstep(0.2, 0.5, d)) * vAlpha;
      gl_FragColor = vec4(vColor, a);
    }
  `,
  uniforms: {
    uPosTex: { value: null },
    uVelTex: { value: null },
    uPixelRatio: { value: renderer.getPixelRatio() },
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const particles = new THREE.Points(geometry, particleMaterial);
scene.add(particles);

// Animation
const clock = new THREE.Clock();
function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  posVar.material.uniforms.uDeltaTime.value = dt;
  posVar.material.uniforms.uTime.value = elapsed;
  velVar.material.uniforms.uDeltaTime.value = dt;
  velVar.material.uniforms.uTime.value = elapsed;

  gpuCompute.compute();

  particleMaterial.uniforms.uPosTex.value = gpuCompute.getCurrentRenderTarget(posVar).texture;
  particleMaterial.uniforms.uVelTex.value = gpuCompute.getCurrentRenderTarget(velVar).texture;

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
```

### Example 2: Instanced Particle Trails

```javascript
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js';

const TEX_SIZE = 256;
const TRAIL_LENGTH = 16;
const PARTICLE_COUNT = TEX_SIZE * TEX_SIZE;

// GPGPU stores current position + trail history
// Each particle has TRAIL_LENGTH position slots
// Use separate GPGPU textures for current and trail positions
const gpuCompute = new GPUComputationRenderer(TEX_SIZE, TEX_SIZE * TRAIL_LENGTH, renderer);

const trailTexture = gpuCompute.createTexture();
const data = trailTexture.image.data;
for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
  const x = (Math.random() - 0.5) * 10;
  const y = (Math.random() - 0.5) * 10;
  const z = (Math.random() - 0.5) * 10;
  // Fill all trail slots with same initial position
  for (let t = 0; t < TRAIL_LENGTH; t++) {
    const idx = (i + t * TEX_SIZE * TEX_SIZE) * 4;
    data[idx] = x;
    data[idx + 1] = y;
    data[idx + 2] = z;
    data[idx + 3] = 1.0;
  }
}

const trailVar = gpuCompute.addVariable('textureTrail', `
  uniform float uTime;
  uniform float uDeltaTime;
  uniform float uTrailLength;
  uniform float uParticleTexSize;

  /* ... noise functions ... */

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    float particleIndex = gl_FragCoord.x + mod(gl_FragCoord.y, uParticleTexSize) * uParticleTexSize;
    float trailSlot = floor(gl_FragCoord.y / uParticleTexSize);

    if (trailSlot == 0.0) {
      // Head of trail: update with physics
      vec4 pos = texture2D(textureTrail, uv);
      vec3 curl = curlNoise(pos.xyz * 0.2 + vec3(0, 0, uTime * 0.05));
      pos.xyz += curl * uDeltaTime * 2.0;
      gl_FragColor = pos;
    } else {
      // Trail body: copy from previous slot
      vec2 prevUv = uv - vec2(0.0, uParticleTexSize / resolution.y);
      gl_FragColor = texture2D(textureTrail, prevUv);
    }
  }
`, trailTexture);

gpuCompute.setVariableDependencies(trailVar, [trailVar]);
trailVar.material.uniforms.uTime = { value: 0 };
trailVar.material.uniforms.uDeltaTime = { value: 0.016 };
trailVar.material.uniforms.uTrailLength = { value: TRAIL_LENGTH };
trailVar.material.uniforms.uParticleTexSize = { value: TEX_SIZE };

gpuCompute.init();

// Render trails as lines using InstancedBufferGeometry
const trailGeometry = new THREE.InstancedBufferGeometry();

// Each instance is one particle with TRAIL_LENGTH points
const linePositions = new Float32Array(TRAIL_LENGTH * 3);
for (let i = 0; i < TRAIL_LENGTH; i++) {
  linePositions[i * 3] = 0;
  linePositions[i * 3 + 1] = 0;
  linePositions[i * 3 + 2] = i / (TRAIL_LENGTH - 1); // encode trail index in z
}
trailGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));

// Instance attributes
const instanceRefs = new Float32Array(PARTICLE_COUNT * 2);
for (let i = 0; i < PARTICLE_COUNT; i++) {
  instanceRefs[i * 2] = (i % TEX_SIZE) / TEX_SIZE;
  instanceRefs[i * 2 + 1] = Math.floor(i / TEX_SIZE) / TEX_SIZE;
}
trailGeometry.setAttribute('aRef', new THREE.InstancedBufferAttribute(instanceRefs, 2));

// Material reads trail texture
const trailMaterial = new THREE.ShaderMaterial({
  vertexShader: /* glsl */`
    uniform sampler2D uTrailTexture;
    uniform float uTrailLength;
    uniform float uTexHeight;

    attribute vec2 aRef;
    varying float vTrailT;

    void main() {
      float trailIndex = position.z * (uTrailLength - 1.0);
      vTrailT = position.z;

      // Look up trail position from GPGPU texture
      vec2 trailUv = aRef + vec2(0.0, trailIndex / uTexHeight);
      vec4 trailPos = texture2D(uTrailTexture, trailUv);

      gl_Position = projectionMatrix * modelViewMatrix * vec4(trailPos.xyz, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    varying float vTrailT;
    void main() {
      float alpha = 1.0 - vTrailT; // fade along trail
      vec3 color = mix(vec3(0.0, 0.8, 1.0), vec3(0.0, 0.1, 0.3), vTrailT);
      gl_FragColor = vec4(color, alpha * 0.5);
    }
  `,
  uniforms: {
    uTrailTexture: { value: null },
    uTrailLength: { value: TRAIL_LENGTH },
    uTexHeight: { value: TEX_SIZE * TRAIL_LENGTH },
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const trails = new THREE.LineSegments(trailGeometry, trailMaterial);
scene.add(trails);
```

## Best Practices

1. **Use power-of-two texture sizes** (128, 256, 512, 1024) for GPGPU textures. GPU hardware is optimized for these dimensions.
2. **Pack particle data tightly**: Use all 4 RGBA channels. Position.xyz + age in one texel, velocity.xyz + lifetime in another, giving 8 floats per particle in 2 textures.
3. **Use additive blending** to avoid sorting. Additive blending is order-independent and produces beautiful glowing effects for particles.
4. **Implement particle recycling** via age/lifetime tracking in the shader. Dead particles respawn at the emitter, maintaining a constant visual density.
5. **Scale point size by depth**: Divide `gl_PointSize` by the view-space Z distance for perspective-correct particle sizes.
6. **Use `depthWrite: false`** for transparent particles to prevent invisible particles from occluding geometry behind them.
7. **Consider `HalfFloatType`** for particle textures when full 32-bit precision is not needed. This halves GPU memory usage and improves cache performance.

## Common Pitfalls

1. **Reference UV precision**: With 1024x1024 textures, each texel spans 1/1024 of UV space. Ensure reference UVs are offset by 0.5 texels to hit texel centers: `(i + 0.5) / textureSize`.
2. **Particle pop-in/out**: Without fade-in and fade-out based on age, particles appear and disappear abruptly. Always smooth the alpha at birth and death.
3. **Z-fighting with ground plane**: Particles near the ground may flicker. Use a small Y offset or disable depth testing entirely for additive particles.
4. **Performance cliff at large texture sizes**: A 2048x2048 texture = 4 million particles but also 4 million `texture2D()` reads in neighbor-based shaders. Profile carefully.
5. **Stale velocity after respawn**: When a particle respawns, its old velocity from the previous life persists unless explicitly reset in the velocity shader.
6. **Mobile float texture support**: Some mobile devices do not support rendering to `FloatType` textures. Use `HalfFloatType` and test on target devices.

## Performance Considerations

- **Particle count vs texture reads**: The cost is proportional to `textureSize^2 * readsPerShader`. Each `texture2D` call has latency; minimize reads per particle.
- **Point primitives are fastest**: `THREE.Points` with `gl_PointSize` is faster than instanced quads for simple particles. Use instancing only when you need complex shapes or rotation.
- **Overdraw is the real bottleneck**: Millions of overlapping transparent particles produce massive overdraw. Reduce particle opacity, limit particle size, or use screen-space density limiting.
- **Curl noise is expensive**: 6 noise evaluations per particle per frame. Pre-compute curl noise into a 3D texture and sample it for 10-50x speed improvement.
- **WebGPU compute shaders are faster**: Migrating from FBO ping-pong to WebGPU compute eliminates render pass setup overhead and enables storage buffers (no texture read latency).
- **Batch particle emitters**: Multiple emitters can share one GPGPU texture by partitioning the texel space. This avoids multiple compute passes per frame.

## References

- [Crafting a Dreamy Particle Effect with Three.js and GPGPU (Codrops)](https://tympanus.net/codrops/2024/12/19/crafting-a-dreamy-particle-effect-with-three-js-and-gpgpu/)
- [Interactive Galaxy with WebGPU Compute Shaders (Three.js Roadmap)](https://threejsroadmap.com/blog/galaxy-simulation-webgpu-compute-shaders)
- [GPGPU Flow Field Particles Shaders (Three.js Journey)](https://threejs-journey.com/lessons/gpgpu-flow-field-particles-shaders)
- [The Magical World of Particles (Maxime Heckel)](https://blog.maximeheckel.com/posts/the-magical-world-of-particles-with-react-three-fiber-and-shaders/)
- [PhysicsRenderer - GPGPU utils for Three.js (cabbibo)](https://github.com/cabbibo/PhysicsRenderer)
- [three.quarks - Particle VFX Engine](https://github.com/Alchemist0823/three.quarks)

## Related Topics

- [FBO Ping-Pong Technique](./fbo-ping-pong-technique.md)
- [Compute Shaders WebGPU](./compute-shaders-webgpu.md)
- [GPU Physics Simulation](./gpu-physics-simulation.md)
- [Noise Functions and SDF](../06-custom-shaders-and-glsl/noise-functions-and-sdf.md)
- [Vertex and Fragment Shaders](../06-custom-shaders-and-glsl/vertex-and-fragment-shaders.md)

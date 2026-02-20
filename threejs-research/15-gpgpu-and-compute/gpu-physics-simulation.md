# GPU Physics Simulation
> Category: 15 - GPGPU and Compute | Difficulty: Advanced | Three.js r170+

## Overview

GPU physics simulation moves traditional CPU-bound physics computations -- particle dynamics, cloth simulation, fluid mechanics, gravitational N-body problems -- onto the GPU where thousands of cores can process elements in parallel. What might take seconds on a CPU for millions of particles can execute in milliseconds on the GPU, enabling real-time interactive physics at scales previously impossible in the browser.

In WebGL, GPU physics relies on the FBO ping-pong technique with `GPUComputationRenderer`, encoding physical state (positions, velocities, forces) as texels in floating-point textures. Each fragment shader invocation updates one element's state. In WebGPU, compute shaders provide a more natural fit with storage buffers, atomic operations, and workgroup shared memory for neighbor interactions.

The key algorithms for GPU physics include Verlet integration (stable for constraints), position-based dynamics (for real-time cloth and soft bodies), Smoothed Particle Hydrodynamics (SPH for fluids), Eulerian grid methods (for smoke and fire), and direct N-body gravitational simulation. Each has distinct memory access patterns and parallelization strategies.

## Prerequisites

- Strong understanding of FBO ping-pong technique or WebGPU compute shaders
- Physics fundamentals: Newton's laws, integration methods, constraint solving
- GLSL/WGSL shader programming
- Three.js `GPUComputationRenderer` or `WebGPURenderer`

## Core Concepts

### Integration Methods

The choice of numerical integrator is critical for stability and performance:

**Euler Integration** (simplest, least stable):
```glsl
// Forward Euler - prone to energy gain and instability
velocity += acceleration * dt;
position += velocity * dt;
```

**Symplectic Euler** (better energy conservation):
```glsl
// Update velocity first, then use updated velocity for position
velocity += acceleration * dt;
position += velocity * dt; // uses NEW velocity
```

**Verlet Integration** (implicit velocity, excellent for constraints):
```glsl
// Position-based, velocity is implicit
vec3 newPosition = 2.0 * currentPosition - previousPosition + acceleration * dt * dt;
// Velocity can be derived: velocity = (newPosition - previousPosition) / (2.0 * dt)
previousPosition = currentPosition;
currentPosition = newPosition;
```

**Leapfrog Verlet** (symmetric, time-reversible):
```glsl
// Half-step velocity, full-step position, half-step velocity
velocity += 0.5 * acceleration * dt;  // half kick
position += velocity * dt;             // drift
// Recompute acceleration at new position
velocity += 0.5 * newAcceleration * dt; // half kick
```

### Verlet Integration on GPU (WebGL)

```glsl
// Position compute shader
uniform float uDeltaTime;
uniform float uDamping;

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;

  vec4 currentPos = texture2D(texturePosition, uv);
  vec4 previousPos = texture2D(texturePrevPosition, uv);
  vec4 forces = texture2D(textureForces, uv);

  float mass = currentPos.w;
  vec3 acceleration = forces.xyz / mass;

  // Verlet integration with damping
  vec3 velocity = (currentPos.xyz - previousPos.xyz) * uDamping;
  vec3 newPos = currentPos.xyz + velocity + acceleration * uDeltaTime * uDeltaTime;

  gl_FragColor = vec4(newPos, mass);
}
```

### N-Body Gravity Simulation

The classic O(N^2) gravitational simulation where every body interacts with every other body:

```glsl
// Velocity update shader for N-body gravity
uniform float uDeltaTime;
uniform float uGravityConstant;
uniform float uSoftening; // prevents singularity at zero distance

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;

  vec4 myPos = texture2D(texturePosition, uv);
  vec4 myVel = texture2D(textureVelocity, uv);

  vec3 acceleration = vec3(0.0);

  // Sum forces from all other bodies
  for (float y = 0.0; y < resolution.y; y += 1.0) {
    for (float x = 0.0; x < resolution.x; x += 1.0) {
      vec2 otherUv = (vec2(x, y) + 0.5) / resolution.xy;
      vec4 otherPos = texture2D(texturePosition, otherUv);

      vec3 diff = otherPos.xyz - myPos.xyz;
      float distSq = dot(diff, diff) + uSoftening * uSoftening;
      float invDist = inversesqrt(distSq);
      float invDist3 = invDist * invDist * invDist;

      acceleration += diff * otherPos.w * invDist3; // mass * direction / r^3
    }
  }

  acceleration *= uGravityConstant;
  myVel.xyz += acceleration * uDeltaTime;

  // Damping for stability
  myVel.xyz *= 0.9999;

  gl_FragColor = myVel;
}
```

**Optimization note**: The inner loop over all particles is the bottleneck. For large N, use tiled computation where the texture is read in blocks that fit shared memory (in WebGPU compute shaders) for much better memory access patterns.

### Cloth Simulation (Position-Based Dynamics)

Cloth is modeled as a grid of particles connected by distance constraints:

```glsl
// Cloth position update shader
uniform float uDeltaTime;
uniform vec3 uGravity;
uniform vec3 uWind;
uniform float uRestLength;
uniform float uStiffness;
uniform vec2 uClothSize; // grid dimensions

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec2 cellId = gl_FragCoord.xy;

  vec4 pos = texture2D(texturePosition, uv);
  vec4 prevPos = texture2D(texturePrevPosition, uv);

  // Fixed points (top row)
  if (cellId.y >= uClothSize.y - 1.0) {
    gl_FragColor = pos;
    return;
  }

  // Verlet integration
  vec3 velocity = pos.xyz - prevPos.xyz;
  vec3 force = uGravity + uWind * (0.5 + 0.5 * sin(pos.x * 2.0));
  vec3 newPos = pos.xyz + velocity * 0.99 + force * uDeltaTime * uDeltaTime;

  gl_FragColor = vec4(newPos, 1.0);
}
```

```glsl
// Cloth constraint solver shader (run multiple iterations)
uniform float uRestLength;
uniform float uStiffness;

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec2 cellId = gl_FragCoord.xy;
  vec2 texelSize = 1.0 / resolution.xy;

  vec4 pos = texture2D(texturePosition, uv);

  // Fixed points don't move
  if (cellId.y >= resolution.y - 1.0) {
    gl_FragColor = pos;
    return;
  }

  vec3 correction = vec3(0.0);
  float count = 0.0;

  // Check 4 structural neighbors (up, down, left, right)
  vec2 neighbors[4];
  neighbors[0] = vec2(0.0, texelSize.y);  // up
  neighbors[1] = vec2(0.0, -texelSize.y); // down
  neighbors[2] = vec2(texelSize.x, 0.0);  // right
  neighbors[3] = vec2(-texelSize.x, 0.0); // left

  for (int i = 0; i < 4; i++) {
    vec2 neighborUv = uv + neighbors[i];
    if (neighborUv.x < 0.0 || neighborUv.x > 1.0 ||
        neighborUv.y < 0.0 || neighborUv.y > 1.0) continue;

    vec4 neighborPos = texture2D(texturePosition, neighborUv);
    vec3 diff = neighborPos.xyz - pos.xyz;
    float dist = length(diff);

    if (dist > 0.0001) {
      float error = (dist - uRestLength) / dist;
      correction += diff * error * 0.5 * uStiffness;
      count += 1.0;
    }
  }

  // Also check 4 diagonal (shear) neighbors with sqrt(2) rest length
  vec2 diagonals[4];
  diagonals[0] = vec2(texelSize.x, texelSize.y);
  diagonals[1] = vec2(-texelSize.x, texelSize.y);
  diagonals[2] = vec2(texelSize.x, -texelSize.y);
  diagonals[3] = vec2(-texelSize.x, -texelSize.y);

  float diagRestLength = uRestLength * 1.41421356;
  for (int i = 0; i < 4; i++) {
    vec2 neighborUv = uv + diagonals[i];
    if (neighborUv.x < 0.0 || neighborUv.x > 1.0 ||
        neighborUv.y < 0.0 || neighborUv.y > 1.0) continue;

    vec4 neighborPos = texture2D(texturePosition, neighborUv);
    vec3 diff = neighborPos.xyz - pos.xyz;
    float dist = length(diff);

    if (dist > 0.0001) {
      float error = (dist - diagRestLength) / dist;
      correction += diff * error * 0.5 * uStiffness * 0.5; // softer shear
      count += 1.0;
    }
  }

  pos.xyz += correction;
  gl_FragColor = pos;
}
```

### Fluid Simulation (SPH - Smoothed Particle Hydrodynamics)

SPH simulates fluids using particles where each particle carries properties (density, pressure, velocity) that are smoothed over neighboring particles:

```glsl
// Density computation shader
uniform float uSmoothingRadius;
uniform float uParticleMass;

// SPH kernel (poly6)
float poly6Kernel(float r, float h) {
  if (r > h) return 0.0;
  float x = (h * h - r * r);
  return 315.0 / (64.0 * 3.14159 * pow(h, 9.0)) * x * x * x;
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 myPos = texture2D(texturePosition, uv);

  float density = 0.0;

  // Sum contributions from all particles
  for (float y = 0.0; y < resolution.y; y += 1.0) {
    for (float x = 0.0; x < resolution.x; x += 1.0) {
      vec2 otherUv = (vec2(x, y) + 0.5) / resolution.xy;
      vec4 otherPos = texture2D(texturePosition, otherUv);

      float dist = length(myPos.xyz - otherPos.xyz);
      density += uParticleMass * poly6Kernel(dist, uSmoothingRadius);
    }
  }

  gl_FragColor = vec4(density, 0.0, 0.0, 1.0);
}
```

```glsl
// Pressure force shader
uniform float uGasConstant;
uniform float uRestDensity;
uniform float uViscosity;

// Spiky kernel gradient (for pressure)
vec3 spikyGradient(vec3 r, float dist, float h) {
  if (dist > h || dist < 0.0001) return vec3(0.0);
  float coeff = -45.0 / (3.14159 * pow(h, 6.0));
  return coeff * pow(h - dist, 2.0) * normalize(r);
}

// Viscosity kernel laplacian
float viscosityLaplacian(float r, float h) {
  if (r > h) return 0.0;
  return 45.0 / (3.14159 * pow(h, 6.0)) * (h - r);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 myPos = texture2D(texturePosition, uv);
  vec4 myVel = texture2D(textureVelocity, uv);
  float myDensity = texture2D(textureDensity, uv).r;
  float myPressure = uGasConstant * (myDensity - uRestDensity);

  vec3 pressureForce = vec3(0.0);
  vec3 viscosityForce = vec3(0.0);

  for (float y = 0.0; y < resolution.y; y += 1.0) {
    for (float x = 0.0; x < resolution.x; x += 1.0) {
      vec2 otherUv = (vec2(x, y) + 0.5) / resolution.xy;
      if (otherUv == uv) continue;

      vec4 otherPos = texture2D(texturePosition, otherUv);
      vec4 otherVel = texture2D(textureVelocity, otherUv);
      float otherDensity = texture2D(textureDensity, otherUv).r;
      float otherPressure = uGasConstant * (otherDensity - uRestDensity);

      vec3 diff = myPos.xyz - otherPos.xyz;
      float dist = length(diff);

      // Pressure force
      float avgPressure = (myPressure + otherPressure) * 0.5;
      pressureForce += spikyGradient(diff, dist, uSmoothingRadius)
                       * avgPressure * uParticleMass / max(otherDensity, 0.001);

      // Viscosity force
      viscosityForce += (otherVel.xyz - myVel.xyz)
                        * viscosityLaplacian(dist, uSmoothingRadius)
                        * uParticleMass / max(otherDensity, 0.001);
    }
  }

  vec3 totalForce = -pressureForce + uViscosity * viscosityForce;
  totalForce += vec3(0.0, -9.81, 0.0) * myDensity; // gravity

  // Store acceleration
  gl_FragColor = vec4(totalForce / max(myDensity, 0.001), 1.0);
}
```

### Eulerian Fluid Simulation (Grid-Based)

Grid-based fluids store velocity and density on a fixed grid, suitable for smoke and fire:

```glsl
// Advection shader (semi-Lagrangian)
uniform float uDeltaTime;
uniform vec2 uGridSize;

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec2 texelSize = 1.0 / resolution.xy;

  // Read velocity at current cell
  vec2 vel = texture2D(textureVelocity, uv).xy;

  // Trace back in time
  vec2 prevUv = uv - vel * uDeltaTime * texelSize;

  // Bilinear interpolation at previous position
  vec4 advected = texture2D(textureDensity, prevUv);

  // Dissipation
  advected *= 0.998;

  gl_FragColor = advected;
}
```

```glsl
// Pressure projection (Jacobi iteration for pressure Poisson equation)
uniform float uDeltaTime;

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec2 texelSize = 1.0 / resolution.xy;

  // Divergence of velocity field
  float vR = texture2D(textureVelocity, uv + vec2(texelSize.x, 0.0)).x;
  float vL = texture2D(textureVelocity, uv - vec2(texelSize.x, 0.0)).x;
  float vT = texture2D(textureVelocity, uv + vec2(0.0, texelSize.y)).y;
  float vB = texture2D(textureVelocity, uv - vec2(0.0, texelSize.y)).y;
  float divergence = (vR - vL + vT - vB) * 0.5;

  // Jacobi iteration for pressure
  float pR = texture2D(texturePressure, uv + vec2(texelSize.x, 0.0)).r;
  float pL = texture2D(texturePressure, uv - vec2(texelSize.x, 0.0)).r;
  float pT = texture2D(texturePressure, uv + vec2(0.0, texelSize.y)).r;
  float pB = texture2D(texturePressure, uv - vec2(0.0, texelSize.y)).r;

  float pressure = (pR + pL + pT + pB - divergence) * 0.25;

  gl_FragColor = vec4(pressure, 0.0, 0.0, 1.0);
}
```

## Complete Code Examples

### Example 1: Complete Cloth Simulation with GPUComputationRenderer

```javascript
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Setup
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222233);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);
const controls = new OrbitControls(camera, renderer.domElement);

const CLOTH_SIZE = 64; // 64x64 particles
const REST_LENGTH = 4.0 / CLOTH_SIZE;

// GPGPU Setup
const gpuCompute = new GPUComputationRenderer(CLOTH_SIZE, CLOTH_SIZE, renderer);

const posTexture = gpuCompute.createTexture();
const prevPosTexture = gpuCompute.createTexture();

// Initialize cloth as flat grid
const posData = posTexture.image.data;
const prevData = prevPosTexture.image.data;
for (let j = 0; j < CLOTH_SIZE; j++) {
  for (let i = 0; i < CLOTH_SIZE; i++) {
    const idx = (j * CLOTH_SIZE + i) * 4;
    const x = (i / (CLOTH_SIZE - 1) - 0.5) * 4;
    const y = 3.0;
    const z = (j / (CLOTH_SIZE - 1) - 0.5) * 4;
    posData[idx] = x;
    posData[idx + 1] = y;
    posData[idx + 2] = z;
    posData[idx + 3] = 1.0;
    prevData[idx] = x;
    prevData[idx + 1] = y;
    prevData[idx + 2] = z;
    prevData[idx + 3] = 1.0;
  }
}

// Integration shader
const integrationShader = `
  uniform float uDeltaTime;
  uniform vec3 uGravity;
  uniform vec3 uWind;
  uniform float uDamping;
  uniform float uClothSize;

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec2 cellId = gl_FragCoord.xy;

    vec4 pos = texture2D(texturePosition, uv);
    vec4 prevPos = texture2D(texturePrevPosition, uv);

    // Pin top-left and top-right corners
    if (cellId.y >= uClothSize - 1.0 &&
        (cellId.x < 1.0 || cellId.x >= uClothSize - 1.0)) {
      gl_FragColor = pos;
      return;
    }

    // Verlet integration
    vec3 velocity = (pos.xyz - prevPos.xyz) * uDamping;
    vec3 windForce = uWind * (1.0 + 0.3 * sin(pos.x * 3.0 + pos.z * 2.0));
    vec3 newPos = pos.xyz + velocity + (uGravity + windForce) * uDeltaTime * uDeltaTime;

    // Floor collision
    if (newPos.y < -1.0) {
      newPos.y = -1.0;
    }

    gl_FragColor = vec4(newPos, 1.0);
  }
`;

// Constraint shader
const constraintShader = `
  uniform float uRestLength;
  uniform float uClothSize;

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec2 cellId = gl_FragCoord.xy;
    vec2 texel = 1.0 / resolution.xy;

    vec4 pos = texture2D(texturePosition, uv);

    // Fixed corners
    if (cellId.y >= uClothSize - 1.0 &&
        (cellId.x < 1.0 || cellId.x >= uClothSize - 1.0)) {
      gl_FragColor = pos;
      return;
    }

    vec3 correction = vec3(0.0);

    // Structural constraints (4 neighbors)
    vec2 offsets[4];
    offsets[0] = vec2(texel.x, 0.0);
    offsets[1] = vec2(-texel.x, 0.0);
    offsets[2] = vec2(0.0, texel.y);
    offsets[3] = vec2(0.0, -texel.y);

    for (int i = 0; i < 4; i++) {
      vec2 nUv = uv + offsets[i];
      if (nUv.x < 0.0 || nUv.x > 1.0 || nUv.y < 0.0 || nUv.y > 1.0) continue;

      vec4 nPos = texture2D(texturePosition, nUv);
      vec3 diff = nPos.xyz - pos.xyz;
      float dist = length(diff);
      if (dist > 0.0001) {
        correction += diff * (1.0 - uRestLength / dist) * 0.5;
      }
    }

    pos.xyz += correction;
    gl_FragColor = pos;
  }
`;

const posVar = gpuCompute.addVariable('texturePosition', integrationShader, posTexture);
const prevPosVar = gpuCompute.addVariable('texturePrevPosition', `
  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    gl_FragColor = texture2D(texturePosition, uv);
  }
`, prevPosTexture);

gpuCompute.setVariableDependencies(posVar, [posVar, prevPosVar]);
gpuCompute.setVariableDependencies(prevPosVar, [posVar]);

posVar.material.uniforms.uDeltaTime = { value: 0.016 };
posVar.material.uniforms.uGravity = { value: new THREE.Vector3(0, -9.8, 0) };
posVar.material.uniforms.uWind = { value: new THREE.Vector3(0.5, 0, 0.3) };
posVar.material.uniforms.uDamping = { value: 0.97 };
posVar.material.uniforms.uClothSize = { value: CLOTH_SIZE };

gpuCompute.init();

// Create cloth mesh for rendering
const clothGeometry = new THREE.PlaneGeometry(4, 4, CLOTH_SIZE - 1, CLOTH_SIZE - 1);
clothGeometry.rotateX(Math.PI / 2); // face up

const clothMaterial = new THREE.ShaderMaterial({
  vertexShader: /* glsl */`
    uniform sampler2D uPositionTexture;
    uniform float uClothSize;
    varying vec2 vUv;
    varying vec3 vNormal;

    void main() {
      vUv = uv;

      // Look up position from GPGPU texture
      vec4 gpuPos = texture2D(uPositionTexture, uv);

      // Compute normal from neighbors
      vec2 texel = vec2(1.0 / uClothSize);
      vec3 posR = texture2D(uPositionTexture, uv + vec2(texel.x, 0.0)).xyz;
      vec3 posU = texture2D(uPositionTexture, uv + vec2(0.0, texel.y)).xyz;
      vNormal = normalize(cross(posR - gpuPos.xyz, posU - gpuPos.xyz));

      gl_Position = projectionMatrix * modelViewMatrix * vec4(gpuPos.xyz, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    varying vec2 vUv;
    varying vec3 vNormal;

    void main() {
      vec3 light = normalize(vec3(1.0, 2.0, 1.0));
      float diff = max(dot(normalize(vNormal), light), 0.0);
      vec3 color = vec3(0.8, 0.2, 0.3) * (0.3 + 0.7 * diff);
      gl_FragColor = vec4(color, 1.0);
    }
  `,
  uniforms: {
    uPositionTexture: { value: null },
    uClothSize: { value: CLOTH_SIZE },
  },
  side: THREE.DoubleSide,
});

const cloth = new THREE.Mesh(clothGeometry, clothMaterial);
scene.add(cloth);

// Add light
scene.add(new THREE.AmbientLight(0x404040));
const dirLight = new THREE.DirectionalLight(0xffffff, 1);
dirLight.position.set(5, 10, 5);
scene.add(dirLight);

// Animation
const clock = new THREE.Clock();
function animate() {
  const dt = Math.min(clock.getDelta(), 0.03);
  posVar.material.uniforms.uDeltaTime.value = dt;

  // Multiple substeps for stability
  for (let i = 0; i < 3; i++) {
    gpuCompute.compute();
  }

  clothMaterial.uniforms.uPositionTexture.value =
    gpuCompute.getCurrentRenderTarget(posVar).texture;

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
```

### Example 2: 2D Fluid Simulation (Stable Fluids Method)

```javascript
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js';

const SIZE = 256;
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const gpuCompute = new GPUComputationRenderer(SIZE, SIZE, renderer);

// Velocity field (RG channels = XY velocity)
const velTexture = gpuCompute.createTexture();
// Density field (R channel)
const densTexture = gpuCompute.createTexture();
// Pressure field
const pressTexture = gpuCompute.createTexture();

// Advection shader (moves quantities along velocity field)
const advectionShader = `
  uniform float uDeltaTime;
  uniform float uDissipation;

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec2 texel = 1.0 / resolution.xy;

    vec2 vel = texture2D(textureVelocity, uv).xy;

    // Semi-Lagrangian advection: trace back
    vec2 prevUv = uv - vel * uDeltaTime * texel * resolution.x;

    vec4 result = texture2D(textureDensity, prevUv);
    result *= uDissipation;

    gl_FragColor = result;
  }
`;

// Pressure solver (Jacobi iteration)
const pressureSolverShader = `
  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec2 texel = 1.0 / resolution.xy;

    float vR = texture2D(textureVelocity, uv + vec2(texel.x, 0.0)).x;
    float vL = texture2D(textureVelocity, uv - vec2(texel.x, 0.0)).x;
    float vT = texture2D(textureVelocity, uv + vec2(0.0, texel.y)).y;
    float vB = texture2D(textureVelocity, uv - vec2(0.0, texel.y)).y;
    float div = (vR - vL + vT - vB) * 0.5;

    float pR = texture2D(texturePressure, uv + vec2(texel.x, 0.0)).r;
    float pL = texture2D(texturePressure, uv - vec2(texel.x, 0.0)).r;
    float pT = texture2D(texturePressure, uv + vec2(0.0, texel.y)).r;
    float pB = texture2D(texturePressure, uv - vec2(0.0, texel.y)).r;

    gl_FragColor = vec4((pR + pL + pT + pB - div) * 0.25, 0.0, 0.0, 1.0);
  }
`;

// Set up variables and dependencies
const velVar = gpuCompute.addVariable('textureVelocity', `
  uniform vec2 uMousePos;
  uniform vec2 uMouseVel;
  uniform float uMouseRadius;
  uniform float uDeltaTime;

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec2 texel = 1.0 / resolution.xy;

    // Velocity advection
    vec2 vel = texture2D(textureVelocity, uv).xy;
    vec2 prevUv = uv - vel * uDeltaTime * texel * resolution.x;
    vel = texture2D(textureVelocity, prevUv).xy * 0.999;

    // Subtract pressure gradient (projection step)
    float pR = texture2D(texturePressure, uv + vec2(texel.x, 0.0)).r;
    float pL = texture2D(texturePressure, uv - vec2(texel.x, 0.0)).r;
    float pT = texture2D(texturePressure, uv + vec2(0.0, texel.y)).r;
    float pB = texture2D(texturePressure, uv - vec2(0.0, texel.y)).r;
    vel -= vec2(pR - pL, pT - pB) * 0.5;

    // Mouse force
    vec2 diff = uv - uMousePos;
    float dist = length(diff);
    float influence = exp(-dist * dist / (uMouseRadius * uMouseRadius));
    vel += uMouseVel * influence * 10.0;

    gl_FragColor = vec4(vel, 0.0, 1.0);
  }
`, velTexture);

const densVar = gpuCompute.addVariable('textureDensity', advectionShader, densTexture);
const pressVar = gpuCompute.addVariable('texturePressure', pressureSolverShader, pressTexture);

gpuCompute.setVariableDependencies(velVar, [velVar, pressVar]);
gpuCompute.setVariableDependencies(densVar, [densVar, velVar]);
gpuCompute.setVariableDependencies(pressVar, [pressVar, velVar]);

// Uniforms
velVar.material.uniforms.uMousePos = { value: new THREE.Vector2(0.5, 0.5) };
velVar.material.uniforms.uMouseVel = { value: new THREE.Vector2(0, 0) };
velVar.material.uniforms.uMouseRadius = { value: 0.05 };
velVar.material.uniforms.uDeltaTime = { value: 0.016 };
densVar.material.uniforms.uDeltaTime = { value: 0.016 };
densVar.material.uniforms.uDissipation = { value: 0.995 };

gpuCompute.init();

// Mouse interaction
let lastMouse = new THREE.Vector2();
renderer.domElement.addEventListener('mousemove', (e) => {
  const rect = renderer.domElement.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width;
  const y = 1.0 - (e.clientY - rect.top) / rect.height;
  const mouse = new THREE.Vector2(x, y);

  velVar.material.uniforms.uMouseVel.value.copy(mouse).sub(lastMouse);
  velVar.material.uniforms.uMousePos.value.copy(mouse);
  lastMouse.copy(mouse);
});

// Display
const displayScene = new THREE.Scene();
const displayCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const displayMaterial = new THREE.ShaderMaterial({
  vertexShader: `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uVelocity;
    uniform sampler2D uDensity;
    uniform vec2 uResolution;
    void main() {
      vec2 uv = gl_FragCoord.xy / uResolution;
      vec2 vel = texture2D(uVelocity, uv).xy;
      float speed = length(vel) * 5.0;
      vec3 color = vec3(speed * 0.5, speed * 0.8, speed);
      gl_FragColor = vec4(color, 1.0);
    }
  `,
  uniforms: {
    uVelocity: { value: null },
    uDensity: { value: null },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  },
});
const displayQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), displayMaterial);
displayScene.add(displayQuad);

function animate() {
  // Multiple pressure solver iterations per frame
  for (let i = 0; i < 20; i++) {
    gpuCompute.compute();
  }

  displayMaterial.uniforms.uVelocity.value =
    gpuCompute.getCurrentRenderTarget(velVar).texture;
  displayMaterial.uniforms.uDensity.value =
    gpuCompute.getCurrentRenderTarget(densVar).texture;

  renderer.render(displayScene, displayCamera);
  requestAnimationFrame(animate);
}
animate();
```

## Best Practices

1. **Use substeps for stability**: Run multiple smaller physics steps per render frame rather than one large step. 3-5 substeps with `dt/substeps` each significantly improves stability.
2. **Add softening to gravity**: Always include a small softening factor (`epsilon^2`) in the denominator of gravity calculations to prevent singularities when particles overlap.
3. **Use Verlet integration for constraint-based physics**: Its implicit velocity makes constraint projection (cloth, rigid bodies) much more stable than explicit Euler methods.
4. **Run constraint solving multiple iterations**: Position-based constraints converge with iteration. 3-10 Jacobi iterations per substep produces visually stable cloth.
5. **Separate position and velocity variables**: In `GPUComputationRenderer`, keep position and velocity as separate textures. This allows different update frequencies and dependencies.
6. **Use `HalfFloatType` when full precision is not needed**: Cloth and particle simulations often work fine with 16-bit floats, halving memory bandwidth.

## Common Pitfalls

1. **Energy explosion with Euler integration**: Forward Euler adds energy to the system over time, causing particles to fly off to infinity. Use symplectic Euler or Verlet.
2. **Texture resolution limits particle count**: A 256x256 GPGPU texture supports 65,536 particles. For more, use larger textures or WebGPU storage buffers.
3. **O(N^2) gravity scaling**: Direct N-body gravity loops over all particles become impractical above ~10,000 particles. Use approximation methods (Barnes-Hut, particle-mesh) for larger systems.
4. **Jacobi vs Gauss-Seidel**: Jacobi iteration (reading from a separate texture) converges slower than Gauss-Seidel (reading updated values immediately). Compensate with more iterations.
5. **Boundary handling**: Particles escaping the simulation domain cause NaN propagation. Always clamp or wrap positions, and reset velocity on boundary contact.
6. **Numerical drift**: Floating-point accumulation errors cause physical quantities (energy, momentum) to drift over time. Add periodic renormalization or damping.

## Performance Considerations

- **Reduce neighbor searches**: N-body and SPH scale as O(N^2). Use spatial hashing or grid-based neighbor search to achieve O(N) per particle.
- **Texture size vs compute passes**: Larger textures process more particles per pass but increase memory bandwidth per read. Find the balance for your target hardware.
- **Minimize texture reads in inner loops**: Cache frequently accessed values in local variables. Each `texture2D()` call has latency.
- **Use half-float where possible**: `THREE.HalfFloatType` textures use half the bandwidth and are sufficient for most visual simulations.
- **Profile GPU vs CPU bottleneck**: If the CPU is idle while the GPU computes, you have room for more compute passes. If the GPU is waiting for CPU, reduce JavaScript overhead.
- **WebGPU compute shaders are 2-10x faster** than FBO-based GPGPU for physics, due to eliminated render pass overhead and better memory access patterns.

## References

- [GPU Gems 3: Real-Time Simulation and Rendering of 3D Fluids (NVIDIA)](https://developer.nvidia.com/gpugems/gpugems3/part-v-physics-simulation/chapter-30-real-time-simulation-and-rendering-3d-fluids)
- [GPU Gems 3: Fast N-Body Simulation with CUDA (NVIDIA)](https://developer.nvidia.com/gpugems/gpugems3/part-v-physics-simulation/chapter-31-fast-n-body-simulation-cuda)
- [GPGPU Rigid Body Physics for Three.js (schteppe)](https://github.com/schteppe/gpu-physics.js)
- [Physical Simulation with GLSL (GitHub)](https://github.com/jhester/physical-simulation)
- [Medusae: Soft Body Jellyfish Simulation (WebGPU)](https://www.webgpu.com/medusae-a-soft-body-jellyfish-simulation/)
- [Three.js GPGPU Water Example](https://threejs.org/examples/#webgl_gpgpu_water)

## Related Topics

- [FBO Ping-Pong Technique](./fbo-ping-pong-technique.md)
- [GPU Particle Systems](./gpu-particle-systems.md)
- [Compute Shaders WebGPU](./compute-shaders-webgpu.md)
- [Noise Functions and SDF](../06-custom-shaders-and-glsl/noise-functions-and-sdf.md)

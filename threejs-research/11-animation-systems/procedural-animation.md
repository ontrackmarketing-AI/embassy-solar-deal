# Procedural Animation
> Category: 11 - Animation Systems | Difficulty: Intermediate | Three.js r170+

## Overview

Procedural animation generates motion through code and mathematical functions rather than pre-recorded keyframes. Instead of playing back fixed animation data, procedural techniques compute object positions, rotations, and deformations each frame based on mathematical formulas, physics simulations, or algorithmic rules. This produces animation that can adapt to runtime conditions, respond to user input, and create endlessly varied motion.

The core building blocks of procedural animation include trigonometric functions (sine, cosine for oscillation), noise functions (Perlin/Simplex for organic randomness), spring physics (for responsive, physically plausible motion), and behavioral algorithms (flocking, pathfinding, follow behavior). These techniques are fundamental to creating living, breathing 3D scenes.

Procedural animation is essential when pre-authored animation would be too rigid, repetitive, or context-dependent. Examples include ocean waves, floating objects, procedural walk cycles, camera shake, particle systems, crowd simulation, vegetation movement, and any animation that needs to feel organic and non-repetitive.

## Prerequisites

- Three.js render loop and Object3D transforms
- Basic trigonometry (sine, cosine, phase, amplitude, frequency)
- Understanding of delta time for frame-rate independent animation
- Vector math (addition, normalization, dot product, cross product)
- Basic physics concepts (velocity, acceleration, force, damping)

## Core Concepts

### Sine and Cosine Motion

Trigonometric functions are the simplest form of procedural animation. They produce smooth, periodic oscillation:

```js
import * as THREE from 'three';

const clock = new THREE.Clock();

// Simple bob (up-down oscillation)
function updateBob(mesh, amplitude, frequency) {
  const t = clock.getElapsedTime();
  mesh.position.y = Math.sin(t * frequency) * amplitude;
}

// Circular motion
function updateCircle(mesh, radius, speed) {
  const t = clock.getElapsedTime();
  mesh.position.x = Math.cos(t * speed) * radius;
  mesh.position.z = Math.sin(t * speed) * radius;
}

// Figure-eight (Lissajous curve)
function updateFigureEight(mesh, scaleX, scaleZ, speed) {
  const t = clock.getElapsedTime() * speed;
  mesh.position.x = Math.sin(t) * scaleX;
  mesh.position.z = Math.sin(t * 2) * scaleZ;
}

// Compound oscillation (multiple frequencies for organic feel)
function updateOrganic(mesh) {
  const t = clock.getElapsedTime();
  mesh.position.y = Math.sin(t * 1.3) * 0.2 + Math.sin(t * 2.7) * 0.1 + Math.sin(t * 0.4) * 0.3;
  mesh.rotation.z = Math.sin(t * 0.8) * 0.1 + Math.cos(t * 1.5) * 0.05;
  mesh.rotation.x = Math.cos(t * 0.6) * 0.08;
}
```

Key parameters:
- **Amplitude** -- how far the motion extends
- **Frequency** -- how fast it oscillates
- **Phase** -- offset in the cycle (use to desynchronize multiple objects)

```js
// Phase offset for wave effect across multiple objects
const objects = [];
for (let i = 0; i < 20; i++) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.x = i - 10;
  mesh.userData.phase = i * 0.5; // each object offset in phase
  scene.add(mesh);
  objects.push(mesh);
}

function animate() {
  const t = clock.getElapsedTime();
  objects.forEach((obj) => {
    obj.position.y = Math.sin(t * 2 + obj.userData.phase) * 0.5;
  });
}
```

### Spring Physics

Spring physics creates responsive, physically plausible motion that reacts to targets. A spring system has a current value, velocity, target, stiffness, and damping:

```js
class Spring {
  constructor(value = 0, stiffness = 180, damping = 12) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  update(delta) {
    const force = -this.stiffness * (this.value - this.target);
    const dampingForce = -this.damping * this.velocity;
    this.velocity += (force + dampingForce) * delta;
    this.value += this.velocity * delta;
    return this.value;
  }

  setTarget(target) {
    this.target = target;
  }
}

// 3D Spring (for Vector3)
class Spring3D {
  constructor(stiffness = 180, damping = 12) {
    this.value = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.stiffness = stiffness;
    this.damping = damping;
  }

  update(delta) {
    const force = this.target.clone().sub(this.value).multiplyScalar(this.stiffness);
    const dampingForce = this.velocity.clone().multiplyScalar(-this.damping);
    this.velocity.add(force.add(dampingForce).multiplyScalar(delta));
    this.value.add(this.velocity.clone().multiplyScalar(delta));
    return this.value;
  }
}

// Usage: camera follow with spring
const cameraSpring = new Spring3D(80, 10);
cameraSpring.target.set(0, 2, 5);

function animate() {
  const delta = clock.getDelta();
  const pos = cameraSpring.update(delta);
  camera.position.copy(pos);
}
```

Spring parameters:
- **Stiffness** (higher = snappier, lower = lazier)
- **Damping** (higher = less oscillation, lower = bouncier)
- Critical damping ratio = `damping / (2 * sqrt(stiffness))`. At 1.0, the spring settles without overshooting.

### Easing Functions

Manual easing for smooth transitions without a library:

```js
const Easing = {
  // Decelerate
  easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
  easeOutQuart: (t) => 1 - Math.pow(1 - t, 4),
  easeOutElastic: (t) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t - 0.075) * (2 * Math.PI) / 0.3) + 1;
  },

  // Accelerate
  easeInCubic: (t) => t * t * t,

  // Both
  easeInOutCubic: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,

  // Smooth step (common in shaders)
  smoothStep: (t) => t * t * (3 - 2 * t),

  // Smoother step
  smootherStep: (t) => t * t * t * (t * (6 * t - 15) + 10),
};

// Animate from A to B with easing
class AnimatedValue {
  constructor(initial = 0) {
    this.from = initial;
    this.to = initial;
    this.current = initial;
    this.progress = 1;
    this.duration = 1;
    this.easeFn = Easing.easeOutCubic;
  }

  animateTo(target, duration = 1, easeFn = Easing.easeOutCubic) {
    this.from = this.current;
    this.to = target;
    this.progress = 0;
    this.duration = duration;
    this.easeFn = easeFn;
  }

  update(delta) {
    if (this.progress >= 1) return this.current;
    this.progress = Math.min(1, this.progress + delta / this.duration);
    const t = this.easeFn(this.progress);
    this.current = this.from + (this.to - this.from) * t;
    return this.current;
  }
}
```

### Noise-Based Movement

Noise functions produce smooth, pseudo-random values that are ideal for organic movement. Three.js does not include a noise library, but you can use simplex-noise:

```bash
npm install simplex-noise
```

```js
import { createNoise2D, createNoise3D } from 'simplex-noise';

const noise2D = createNoise2D();
const noise3D = createNoise3D();

function updateWithNoise(mesh) {
  const t = clock.getElapsedTime();

  // Smooth random position
  mesh.position.x = noise2D(t * 0.3, 0) * 2;
  mesh.position.y = noise2D(t * 0.3, 100) * 1.5;
  mesh.position.z = noise2D(t * 0.3, 200) * 2;

  // Smooth random rotation
  mesh.rotation.x = noise2D(t * 0.5, 300) * 0.3;
  mesh.rotation.z = noise2D(t * 0.5, 400) * 0.2;
}

// Noise-based terrain deformation (per vertex)
function deformTerrain(geometry) {
  const pos = geometry.attributes.position;
  const t = clock.getElapsedTime();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, noise3D(x * 0.5, z * 0.5, t * 0.2) * 1.5);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}
```

### Follow Behavior

An object smoothly follows a target with configurable lag:

```js
function followTarget(follower, target, speed, delta) {
  const direction = new THREE.Vector3()
    .subVectors(target.position, follower.position);

  const distance = direction.length();

  if (distance > 0.01) {
    direction.normalize();
    const moveDistance = Math.min(speed * delta, distance);
    follower.position.add(direction.multiplyScalar(moveDistance));
  }

  // Face direction of movement
  if (distance > 0.1) {
    const lookTarget = target.position.clone();
    lookTarget.y = follower.position.y; // keep upright
    follower.lookAt(lookTarget);
  }
}

// Smooth follow with lerp
function smoothFollow(follower, targetPos, lerpFactor) {
  follower.position.lerp(targetPos, lerpFactor);
}

// Chain follow (snake/trail effect)
class FollowChain {
  constructor(segments, spacing = 0.5) {
    this.segments = segments;
    this.spacing = spacing;
  }

  update(headPosition) {
    this.segments[0].position.copy(headPosition);

    for (let i = 1; i < this.segments.length; i++) {
      const prev = this.segments[i - 1].position;
      const curr = this.segments[i].position;

      const dir = new THREE.Vector3().subVectors(prev, curr);
      const dist = dir.length();

      if (dist > this.spacing) {
        dir.normalize();
        curr.copy(prev).sub(dir.multiplyScalar(this.spacing));
      }

      this.segments[i].lookAt(prev);
    }
  }
}
```

### Flocking / Boids Algorithm

The classic boids algorithm simulates flocking behavior with three simple rules: separation, alignment, and cohesion:

```js
class Boid {
  constructor(position) {
    this.position = position.clone();
    this.velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 2
    );
    this.acceleration = new THREE.Vector3();
    this.maxSpeed = 2;
    this.maxForce = 0.05;
  }

  applyForce(force) {
    this.acceleration.add(force);
  }

  // Rule 1: Steer away from nearby boids
  separation(boids, desiredSeparation = 1) {
    const steer = new THREE.Vector3();
    let count = 0;
    for (const other of boids) {
      const d = this.position.distanceTo(other.position);
      if (d > 0 && d < desiredSeparation) {
        const diff = new THREE.Vector3().subVectors(this.position, other.position);
        diff.normalize().divideScalar(d);
        steer.add(diff);
        count++;
      }
    }
    if (count > 0) steer.divideScalar(count);
    if (steer.lengthSq() > 0) {
      steer.normalize().multiplyScalar(this.maxSpeed).sub(this.velocity);
      steer.clampLength(0, this.maxForce);
    }
    return steer;
  }

  // Rule 2: Align velocity with nearby boids
  alignment(boids, neighborDist = 3) {
    const sum = new THREE.Vector3();
    let count = 0;
    for (const other of boids) {
      const d = this.position.distanceTo(other.position);
      if (d > 0 && d < neighborDist) {
        sum.add(other.velocity);
        count++;
      }
    }
    if (count > 0) {
      sum.divideScalar(count).normalize().multiplyScalar(this.maxSpeed);
      const steer = sum.sub(this.velocity);
      steer.clampLength(0, this.maxForce);
      return steer;
    }
    return new THREE.Vector3();
  }

  // Rule 3: Steer toward center of nearby boids
  cohesion(boids, neighborDist = 3) {
    const sum = new THREE.Vector3();
    let count = 0;
    for (const other of boids) {
      const d = this.position.distanceTo(other.position);
      if (d > 0 && d < neighborDist) {
        sum.add(other.position);
        count++;
      }
    }
    if (count > 0) {
      sum.divideScalar(count);
      return this.seek(sum);
    }
    return new THREE.Vector3();
  }

  seek(target) {
    const desired = new THREE.Vector3().subVectors(target, this.position);
    desired.normalize().multiplyScalar(this.maxSpeed);
    const steer = desired.sub(this.velocity);
    steer.clampLength(0, this.maxForce);
    return steer;
  }

  flock(boids) {
    const sep = this.separation(boids, 1.5);
    const ali = this.alignment(boids, 3);
    const coh = this.cohesion(boids, 3);

    // Weight the forces
    sep.multiplyScalar(1.5);
    ali.multiplyScalar(1.0);
    coh.multiplyScalar(1.0);

    this.applyForce(sep);
    this.applyForce(ali);
    this.applyForce(coh);
  }

  update(delta) {
    this.velocity.add(this.acceleration.multiplyScalar(delta * 60));
    this.velocity.clampLength(0, this.maxSpeed);
    this.position.add(this.velocity.clone().multiplyScalar(delta));
    this.acceleration.set(0, 0, 0);

    // Wrap around boundaries
    const bound = 10;
    ['x', 'y', 'z'].forEach((axis) => {
      if (this.position[axis] > bound) this.position[axis] = -bound;
      if (this.position[axis] < -bound) this.position[axis] = bound;
    });
  }
}
```

## Complete Code Examples

### Example 1: Floating Island Scene

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.FogExp2(0x87ceeb, 0.02);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 3, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

new OrbitControls(camera, renderer.domElement);
scene.add(new THREE.AmbientLight(0xffffff, 0.4));
const sun = new THREE.DirectionalLight(0xffffcc, 1);
sun.position.set(5, 10, 5);
sun.castShadow = true;
scene.add(sun);

// Create floating islands
const islands = [];
for (let i = 0; i < 8; i++) {
  const size = 0.5 + Math.random() * 1.5;
  const island = new THREE.Mesh(
    new THREE.CylinderGeometry(size, size * 0.3, size * 0.8, 8),
    new THREE.MeshStandardMaterial({ color: `hsl(${100 + Math.random() * 40}, 60%, 40%)` })
  );

  island.position.set(
    (Math.random() - 0.5) * 15,
    (Math.random() - 0.5) * 4,
    (Math.random() - 0.5) * 15
  );
  island.castShadow = true;

  // Store animation parameters
  island.userData = {
    baseY: island.position.y,
    floatSpeed: 0.3 + Math.random() * 0.5,
    floatAmplitude: 0.1 + Math.random() * 0.3,
    rotateSpeed: (Math.random() - 0.5) * 0.2,
    phase: Math.random() * Math.PI * 2,
  };

  scene.add(island);
  islands.push(island);
}

// Procedural clouds
const clouds = [];
for (let i = 0; i < 12; i++) {
  const cloud = new THREE.Group();
  const puffCount = 3 + Math.floor(Math.random() * 3);
  for (let j = 0; j < puffCount; j++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.3 + Math.random() * 0.5, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })
    );
    puff.position.set(j * 0.5 - puffCount * 0.25, Math.random() * 0.2, Math.random() * 0.3);
    puff.scale.y = 0.6;
    cloud.add(puff);
  }
  cloud.position.set((Math.random() - 0.5) * 30, 3 + Math.random() * 4, (Math.random() - 0.5) * 30);
  cloud.userData.speed = 0.1 + Math.random() * 0.2;
  scene.add(cloud);
  clouds.push(cloud);
}

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Animate islands
  islands.forEach((island) => {
    const d = island.userData;
    island.position.y = d.baseY + Math.sin(t * d.floatSpeed + d.phase) * d.floatAmplitude;
    island.rotation.y += d.rotateSpeed * 0.01;
    // Gentle tilt
    island.rotation.x = Math.sin(t * d.floatSpeed * 0.7 + d.phase) * 0.03;
    island.rotation.z = Math.cos(t * d.floatSpeed * 0.5 + d.phase) * 0.03;
  });

  // Drift clouds
  clouds.forEach((cloud) => {
    cloud.position.x += cloud.userData.speed * 0.01;
    if (cloud.position.x > 20) cloud.position.x = -20;
  });

  renderer.render(scene, camera);
}
animate();
```

### Example 2: Spring-Based Camera Shake

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 5);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0xff4444 })
);
scene.add(cube);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.MeshStandardMaterial({ color: 0x555555 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// Camera shake system
class CameraShake {
  constructor(camera) {
    this.camera = camera;
    this.basePosition = camera.position.clone();
    this.baseRotation = camera.rotation.clone();
    this.trauma = 0;
    this.decay = 1.5;
    this.maxOffset = new THREE.Vector3(0.3, 0.3, 0.1);
    this.maxAngle = 0.05;
    this.seed = Math.random() * 1000;
  }

  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(delta, time) {
    if (this.trauma <= 0) {
      this.camera.position.copy(this.basePosition);
      return;
    }

    // Shake amount is trauma^2 for a nicer curve
    const shake = this.trauma * this.trauma;

    // Use sine waves with different frequencies for pseudo-random shake
    const offsetX = this.maxOffset.x * shake * Math.sin(time * 25.3 + this.seed);
    const offsetY = this.maxOffset.y * shake * Math.sin(time * 31.7 + this.seed + 100);
    const offsetZ = this.maxOffset.z * shake * Math.sin(time * 19.1 + this.seed + 200);

    this.camera.position.set(
      this.basePosition.x + offsetX,
      this.basePosition.y + offsetY,
      this.basePosition.z + offsetZ
    );

    const rotZ = this.maxAngle * shake * Math.sin(time * 22.5 + this.seed + 300);
    this.camera.rotation.z = this.baseRotation.z + rotZ;

    // Decay trauma over time
    this.trauma = Math.max(0, this.trauma - this.decay * delta);
  }
}

const shake = new CameraShake(camera);

// Click to trigger shake
renderer.domElement.addEventListener('click', () => {
  shake.addTrauma(0.5);
  // Also animate the cube
  cube.scale.set(1.3, 0.7, 1.3);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  const t = clock.getElapsedTime();

  // Spring cube back to normal scale
  cube.scale.x += (1 - cube.scale.x) * 5 * delta;
  cube.scale.y += (1 - cube.scale.y) * 5 * delta;
  cube.scale.z += (1 - cube.scale.z) * 5 * delta;

  shake.update(delta, t);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Boids Flocking Visualization

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a1a);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 10, 25);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

new OrbitControls(camera, renderer.domElement);

// Use InstancedMesh for performance
const boidCount = 200;
const boidGeometry = new THREE.ConeGeometry(0.1, 0.4, 4);
boidGeometry.rotateX(Math.PI / 2); // point forward
const boidMaterial = new THREE.MeshBasicMaterial({ color: 0x44aaff });
const instancedMesh = new THREE.InstancedMesh(boidGeometry, boidMaterial, boidCount);
scene.add(instancedMesh);

// Set individual colors
for (let i = 0; i < boidCount; i++) {
  const color = new THREE.Color().setHSL(0.55 + Math.random() * 0.15, 0.8, 0.5 + Math.random() * 0.3);
  instancedMesh.setColorAt(i, color);
}
instancedMesh.instanceColor.needsUpdate = true;

// Create boids
const boids = [];
for (let i = 0; i < boidCount; i++) {
  const boid = {
    position: new THREE.Vector3(
      (Math.random() - 0.5) * 20,
      (Math.random() - 0.5) * 20,
      (Math.random() - 0.5) * 20
    ),
    velocity: new THREE.Vector3(
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 2
    ),
    acceleration: new THREE.Vector3(),
    maxSpeed: 3,
    maxForce: 0.08,
  };
  boids.push(boid);
}

function separation(boid, neighbors, radius) {
  const steer = new THREE.Vector3();
  let count = 0;
  for (const other of neighbors) {
    const d = boid.position.distanceTo(other.position);
    if (d > 0 && d < radius) {
      const diff = boid.position.clone().sub(other.position).normalize().divideScalar(d);
      steer.add(diff);
      count++;
    }
  }
  if (count > 0) {
    steer.divideScalar(count).normalize().multiplyScalar(boid.maxSpeed).sub(boid.velocity);
    steer.clampLength(0, boid.maxForce);
  }
  return steer;
}

function alignment(boid, neighbors, radius) {
  const avg = new THREE.Vector3();
  let count = 0;
  for (const other of neighbors) {
    const d = boid.position.distanceTo(other.position);
    if (d > 0 && d < radius) {
      avg.add(other.velocity);
      count++;
    }
  }
  if (count > 0) {
    avg.divideScalar(count).normalize().multiplyScalar(boid.maxSpeed);
    const steer = avg.sub(boid.velocity);
    steer.clampLength(0, boid.maxForce);
    return steer;
  }
  return avg;
}

function cohesion(boid, neighbors, radius) {
  const center = new THREE.Vector3();
  let count = 0;
  for (const other of neighbors) {
    const d = boid.position.distanceTo(other.position);
    if (d > 0 && d < radius) {
      center.add(other.position);
      count++;
    }
  }
  if (count > 0) {
    center.divideScalar(count);
    const desired = center.sub(boid.position).normalize().multiplyScalar(boid.maxSpeed);
    const steer = desired.sub(boid.velocity);
    steer.clampLength(0, boid.maxForce);
    return steer;
  }
  return center;
}

function boundaryForce(boid, limit) {
  const force = new THREE.Vector3();
  const margin = 2;
  ['x', 'y', 'z'].forEach((axis) => {
    if (boid.position[axis] > limit - margin) force[axis] = -boid.maxForce;
    if (boid.position[axis] < -limit + margin) force[axis] = boid.maxForce;
  });
  return force;
}

const dummy = new THREE.Object3D();
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);

  // Update boids
  for (const boid of boids) {
    const sep = separation(boid, boids, 1.5).multiplyScalar(2.0);
    const ali = alignment(boid, boids, 4).multiplyScalar(1.0);
    const coh = cohesion(boid, boids, 4).multiplyScalar(1.0);
    const bounds = boundaryForce(boid, 12);

    boid.acceleration.add(sep).add(ali).add(coh).add(bounds);
    boid.velocity.add(boid.acceleration.multiplyScalar(delta * 60));
    boid.velocity.clampLength(0, boid.maxSpeed);
    boid.position.add(boid.velocity.clone().multiplyScalar(delta));
    boid.acceleration.set(0, 0, 0);
  }

  // Update instanced mesh transforms
  for (let i = 0; i < boidCount; i++) {
    const boid = boids[i];
    dummy.position.copy(boid.position);
    // Face direction of movement
    if (boid.velocity.lengthSq() > 0.01) {
      dummy.lookAt(boid.position.clone().add(boid.velocity));
    }
    dummy.updateMatrix();
    instancedMesh.setMatrixAt(i, dummy.matrix);
  }
  instancedMesh.instanceMatrix.needsUpdate = true;

  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Always use delta time.** Multiply all velocity and position changes by `delta` (time since last frame) to ensure frame-rate independent animation. Never assume a constant frame rate.

2. **Layer multiple frequencies.** Combining sine waves at different frequencies and amplitudes produces more organic, less robotic motion than a single oscillation.

3. **Use spring physics for responsive UI.** When objects need to react to targets or user input, springs feel more natural than linear interpolation or fixed easing.

4. **Separate concerns.** Keep animation logic in its own class or function, not mixed into rendering code. This makes it reusable and testable.

5. **Use InstancedMesh for large numbers of procedurally animated objects.** Update `instanceMatrix` instead of individual Object3D transforms for dramatic performance gains.

6. **Clamp delta time.** In the render loop, clamp delta to a maximum (e.g., 0.05s) to prevent physics explosions when the tab loses focus and regains it with a large delta.

## Common Pitfalls

1. **Not using delta time.** Animation that uses elapsed time directly (instead of delta) will run at different speeds on different devices.

2. **Physics explosions.** When a browser tab is backgrounded and then restored, `clock.getDelta()` returns a very large value. Clamp it to prevent objects flying off to infinity.

3. **Boids O(n^2) performance.** Naive neighbor searches check every boid against every other boid. For large flocks (500+), use spatial partitioning (grid, octree) to reduce neighbor lookups.

4. **Spring oscillation.** Underdamped springs oscillate indefinitely at very small amplitudes. Add a deadzone check: if velocity and displacement are both very small, snap to the target.

5. **Mixing world and local space.** Procedural animation that modifies `position` directly works in local space. If the object has a parent with transforms, the motion may not behave as expected.

6. **Accumulating floating-point error.** Adding small increments to positions each frame can accumulate error over time. For periodic motion, compute position from elapsed time directly (`sin(t)`) rather than incrementally.

## Performance Considerations

- Procedural animation runs on the CPU. For hundreds of objects, the math itself is fast, but updating Object3D transforms and matrix calculations adds up. Use InstancedMesh to move the transform updates to a single buffer upload.
- For thousands of particles, consider moving animation to a vertex shader or using GPGPU compute (WebGPU or transform feedback).
- Spring physics with 100+ springs is still fast. The bottleneck is usually the Three.js scene graph update, not the spring math.
- Noise functions (Simplex, Perlin) are relatively expensive per call. Cache values when possible and avoid calling noise for every vertex every frame unless necessary.

## References

- [Three.js Clock Docs](https://threejs.org/docs/#api/en/core/Clock)
- [Boids Flocking - Wawa Sensei](https://wawasensei.dev/tuto/boid-flocking-simulation-threejs-and-react)
- [Spring Physics Introduction - Josh W. Comeau](https://www.joshwcomeau.com/animation/a-friendly-introduction-to-spring-physics/)
- [simplex-noise npm package](https://www.npmjs.com/package/simplex-noise)
- [Craig Reynolds' Boids](https://www.red3d.com/cwr/boids/)
- [Three.js InstancedMesh Docs](https://threejs.org/docs/#api/en/objects/InstancedMesh)

## Related Topics

- [Keyframe Animation](./keyframe-animation.md)
- [GSAP + Three.js Integration](./gsap-threejs-integration.md)
- [Particle Systems](../16-particle-systems-and-vfx/)
- [Physics Engines](../18-physics-engines/)

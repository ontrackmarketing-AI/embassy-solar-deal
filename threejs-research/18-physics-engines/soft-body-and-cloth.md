# Soft Body and Cloth Simulation
> Category: 18 - Physics Engines | Difficulty: Advanced | Three.js r170+

## Overview

Soft body and cloth simulation bring deformable objects to life in 3D scenes. Unlike rigid bodies that maintain their shape, soft bodies deform under forces -- cloth drapes, flags wave, jelly bounces, and ropes swing. These effects create convincing, organic-feeling worlds that rigid bodies alone cannot achieve.

Three main approaches exist for web-based soft body simulation: spring-mass systems with Verlet integration (pure JavaScript, no physics engine needed), cannon-es particle-constraint systems (leveraging an existing physics engine), and ammo.js soft body worlds (the most full-featured but heaviest solution). Each approach trades off between fidelity, performance, and implementation complexity.

Cloth simulation is the most common soft body use case in Three.js. A cloth mesh is modeled as a grid of particles connected by spring constraints. Each particle responds to gravity, wind, and collisions, while the springs maintain structural integrity. Verlet integration provides a stable, efficient method for updating particle positions that naturally handles constraint satisfaction.

## Prerequisites

- Intermediate Three.js knowledge (BufferGeometry, position attributes, vertex manipulation)
- Understanding of [Rigid Bodies and Constraints](./rigid-bodies-and-constraints.md)
- Basic knowledge of numerical integration (Euler vs. Verlet)
- Familiarity with `Float32Array` and buffer attribute updates
- Understanding of vector math (cross product for normals, dot product for forces)

## Core Concepts

### Verlet Integration

Verlet integration updates particle positions based on their current and previous positions, implicitly encoding velocity. It is more stable than Euler integration for constraint-based systems:

```js
// Euler integration (less stable for constraints):
// velocity += acceleration * dt
// position += velocity * dt

// Verlet integration (more stable):
// newPosition = 2 * currentPosition - previousPosition + acceleration * dt^2

class Particle {
  constructor(x, y, z, mass = 1) {
    this.position = new THREE.Vector3(x, y, z);
    this.previous = new THREE.Vector3(x, y, z);
    this.acceleration = new THREE.Vector3(0, 0, 0);
    this.mass = mass;
    this.pinned = false; // If true, position is fixed
  }

  applyForce(force) {
    // F = ma -> a = F/m
    this.acceleration.add(
      force.clone().divideScalar(this.mass)
    );
  }

  update(dt) {
    if (this.pinned) return;

    const velocity = new THREE.Vector3().subVectors(this.position, this.previous);

    // Damping (simulates air resistance)
    velocity.multiplyScalar(0.99);

    // Store current as previous
    this.previous.copy(this.position);

    // Verlet step
    this.position.add(velocity);
    this.position.add(this.acceleration.clone().multiplyScalar(dt * dt));

    // Reset acceleration for next frame
    this.acceleration.set(0, 0, 0);
  }
}
```

### Spring-Mass System

Springs connect particles and enforce distance constraints. Three types of springs create a stable cloth:

- **Structural springs**: Connect adjacent horizontal/vertical neighbors (resist stretching)
- **Shear springs**: Connect diagonal neighbors (resist shearing)
- **Bend springs**: Connect every-other neighbor (resist bending/folding)

```js
class Spring {
  constructor(particleA, particleB, restLength = null, stiffness = 1.0) {
    this.a = particleA;
    this.b = particleB;
    this.restLength = restLength || particleA.position.distanceTo(particleB.position);
    this.stiffness = stiffness;
  }

  solve() {
    const diff = new THREE.Vector3().subVectors(this.b.position, this.a.position);
    const currentLength = diff.length();

    if (currentLength === 0) return;

    const correction = diff.multiplyScalar(
      (1 - this.restLength / currentLength) * 0.5 * this.stiffness
    );

    if (!this.a.pinned) this.a.position.add(correction);
    if (!this.b.pinned) this.b.position.sub(correction);
  }
}
```

### Wind Forces

Wind adds dynamic motion to cloth. Simplex noise creates natural-looking spatial variation:

```js
function applyWind(particles, time, cols, rows) {
  const windStrength = 15;
  const windDirection = new THREE.Vector3(1, 0, 0.3).normalize();

  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const idx = j * cols + i;

      // Get the face normal
      const p1 = particles[idx].position;
      const p2 = particles[idx + 1].position;
      const p3 = particles[idx + cols].position;

      const edge1 = new THREE.Vector3().subVectors(p2, p1);
      const edge2 = new THREE.Vector3().subVectors(p3, p1);
      const normal = new THREE.Vector3().crossVectors(edge1, edge2).normalize();

      // Wind force is proportional to how much the face faces the wind
      const dot = normal.dot(windDirection);

      // Add time-varying turbulence
      const turbulence = Math.sin(time * 2 + i * 0.3) * Math.cos(time * 1.5 + j * 0.5);
      const force = windDirection.clone().multiplyScalar(
        windStrength * (dot + 0.5 * turbulence)
      );

      // Apply to triangle vertices
      particles[idx].applyForce(force);
      particles[idx + 1].applyForce(force);
      particles[idx + cols].applyForce(force);
    }
  }
}
```

### Collision with Cloth

Sphere-cloth collision pushes cloth particles outside of colliding objects:

```js
function handleSphereCollision(particles, sphereCenter, sphereRadius) {
  const padding = 0.05; // Small gap to prevent z-fighting
  const effectiveRadius = sphereRadius + padding;

  for (const particle of particles) {
    if (particle.pinned) continue;

    const diff = new THREE.Vector3().subVectors(particle.position, sphereCenter);
    const distance = diff.length();

    if (distance < effectiveRadius) {
      // Push particle to sphere surface
      const correction = diff.normalize().multiplyScalar(effectiveRadius - distance);
      particle.position.add(correction);

      // Also update previous position to prevent bouncing
      particle.previous.add(correction.multiplyScalar(0.5));
    }
  }
}
```

### Updating Three.js Geometry

After simulating, update the BufferGeometry positions and normals:

```js
function updateGeometry(geometry, particles, cols, rows) {
  const positions = geometry.attributes.position.array;

  for (let i = 0; i < particles.length; i++) {
    positions[i * 3] = particles[i].position.x;
    positions[i * 3 + 1] = particles[i].position.y;
    positions[i * 3 + 2] = particles[i].position.z;
  }

  geometry.attributes.position.needsUpdate = true;
  geometry.computeVertexNormals(); // Recalculate normals for proper lighting
}
```

### Ammo.js Soft Bodies

Ammo.js (a port of Bullet Physics) supports true soft body simulation. It is heavier but provides more physically accurate results:

```js
// Note: ammo.js setup is more complex and requires the ammo WASM module
import Ammo from 'ammo.js';

async function setupSoftBody() {
  const AmmoLib = await Ammo();

  // Soft body world (different from rigid body world)
  const collisionConfiguration = new AmmoLib.btSoftBodyRigidBodyCollisionConfiguration();
  const dispatcher = new AmmoLib.btCollisionDispatcher(collisionConfiguration);
  const broadphase = new AmmoLib.btDbvtBroadphase();
  const solver = new AmmoLib.btSequentialImpulseConstraintSolver();
  const softBodySolver = new AmmoLib.btDefaultSoftBodySolver();

  const world = new AmmoLib.btSoftRigidDynamicsWorld(
    dispatcher, broadphase, solver, collisionConfiguration, softBodySolver
  );
  world.setGravity(new AmmoLib.btVector3(0, -9.81, 0));

  // Create cloth helper
  const softBodyHelpers = new AmmoLib.btSoftBodyHelpers();

  const clothWidth = 4;
  const clothHeight = 4;
  const clothSegments = 20;

  // Create a cloth patch
  const cloth = softBodyHelpers.CreatePatch(
    world.getWorldInfo(),
    new AmmoLib.btVector3(-clothWidth / 2, clothHeight, 0),  // corner 0
    new AmmoLib.btVector3(clothWidth / 2, clothHeight, 0),   // corner 1
    new AmmoLib.btVector3(-clothWidth / 2, 0, 0),            // corner 2
    new AmmoLib.btVector3(clothWidth / 2, 0, 0),             // corner 3
    clothSegments,        // resolution X
    clothSegments,        // resolution Y
    1 + 2,               // fix corners 0 and 1 (bitmask)
    true                  // generate diagonal links
  );

  // Soft body configuration
  const sbConfig = cloth.get_m_cfg();
  sbConfig.set_viterations(10);  // Velocity iterations
  sbConfig.set_piterations(10);  // Position iterations
  sbConfig.set_kDF(0.2);        // Dynamic friction
  sbConfig.set_kDP(0.01);       // Damping
  sbConfig.set_kLF(0.02);       // Lift coefficient
  sbConfig.set_kDG(0.002);      // Drag coefficient

  cloth.setTotalMass(0.5, false);
  cloth.generateBendingConstraints(2);

  world.addSoftBody(cloth, 1, -1);

  return { world, cloth, AmmoLib };
}
```

## Complete Code Examples

### Example 1: Pure Verlet Cloth Simulation

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 6);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.AmbientLight(0x404060, 0.5));
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 10, 5);
scene.add(light);

// Cloth parameters
const COLS = 25;
const ROWS = 25;
const CLOTH_SIZE = 4;
const SPACING = CLOTH_SIZE / (COLS - 1);
const GRAVITY = new THREE.Vector3(0, -9.82, 0);
const DT = 1 / 60;
const CONSTRAINT_ITERATIONS = 15;

// Create particles
class Particle {
  constructor(x, y, z) {
    this.position = new THREE.Vector3(x, y, z);
    this.previous = new THREE.Vector3(x, y, z);
    this.acceleration = new THREE.Vector3();
    this.pinned = false;
  }

  applyForce(force) {
    this.acceleration.add(force);
  }

  update(dt) {
    if (this.pinned) return;
    const vel = new THREE.Vector3().subVectors(this.position, this.previous);
    vel.multiplyScalar(0.98); // Damping
    this.previous.copy(this.position);
    this.position.add(vel);
    this.position.add(this.acceleration.clone().multiplyScalar(dt * dt));
    this.acceleration.set(0, 0, 0);
  }
}

class Constraint {
  constructor(a, b, stiffness = 1.0) {
    this.a = a;
    this.b = b;
    this.restLength = a.position.distanceTo(b.position);
    this.stiffness = stiffness;
  }

  solve() {
    const diff = new THREE.Vector3().subVectors(this.b.position, this.a.position);
    const dist = diff.length();
    if (dist === 0) return;
    const correction = diff.multiplyScalar((1 - this.restLength / dist) * 0.5 * this.stiffness);
    if (!this.a.pinned) this.a.position.add(correction);
    if (!this.b.pinned) this.b.position.sub(correction);
  }
}

// Initialize particles grid
const particles = [];
for (let j = 0; j < ROWS; j++) {
  for (let i = 0; i < COLS; i++) {
    const x = (i - (COLS - 1) / 2) * SPACING;
    const y = 3;
    const z = (j - (ROWS - 1) / 2) * SPACING;
    const p = new Particle(x, y, z);

    // Pin top row
    if (j === 0) p.pinned = true;

    particles.push(p);
  }
}

// Create constraints
const constraints = [];

for (let j = 0; j < ROWS; j++) {
  for (let i = 0; i < COLS; i++) {
    const idx = j * COLS + i;

    // Structural: horizontal
    if (i < COLS - 1) {
      constraints.push(new Constraint(particles[idx], particles[idx + 1]));
    }

    // Structural: vertical
    if (j < ROWS - 1) {
      constraints.push(new Constraint(particles[idx], particles[idx + COLS]));
    }

    // Shear: diagonal
    if (i < COLS - 1 && j < ROWS - 1) {
      constraints.push(new Constraint(particles[idx], particles[idx + COLS + 1], 0.8));
      constraints.push(new Constraint(particles[idx + 1], particles[idx + COLS], 0.8));
    }

    // Bend: skip one (structural rigidity)
    if (i < COLS - 2) {
      constraints.push(new Constraint(particles[idx], particles[idx + 2], 0.3));
    }
    if (j < ROWS - 2) {
      constraints.push(new Constraint(particles[idx], particles[idx + COLS * 2], 0.3));
    }
  }
}

// Create Three.js geometry
const geometry = new THREE.BufferGeometry();
const positions = new Float32Array(COLS * ROWS * 3);
const uvs = new Float32Array(COLS * ROWS * 2);

for (let j = 0; j < ROWS; j++) {
  for (let i = 0; i < COLS; i++) {
    const idx = j * COLS + i;
    uvs[idx * 2] = i / (COLS - 1);
    uvs[idx * 2 + 1] = 1 - j / (ROWS - 1);
  }
}

// Build triangle indices
const indices = [];
for (let j = 0; j < ROWS - 1; j++) {
  for (let i = 0; i < COLS - 1; i++) {
    const a = j * COLS + i;
    const b = a + 1;
    const c = a + COLS;
    const d = c + 1;
    indices.push(a, c, b);
    indices.push(b, c, d);
  }
}

geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
geometry.setIndex(indices);

const material = new THREE.MeshStandardMaterial({
  color: 0xe74c3c,
  side: THREE.DoubleSide,
  wireframe: false,
});

const clothMesh = new THREE.Mesh(geometry, material);
scene.add(clothMesh);

// Collision sphere
const sphereRadius = 0.8;
const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(sphereRadius, 32, 32),
  new THREE.MeshStandardMaterial({ color: 0x3498db, metalness: 0.5, roughness: 0.3 })
);
sphere.position.set(0, 1, 0);
scene.add(sphere);

// Simulation loop
const clock = new THREE.Clock();
let elapsed = 0;

function simulate() {
  elapsed += DT;

  // Apply gravity
  for (const p of particles) {
    p.applyForce(GRAVITY);
  }

  // Wind
  const windStrength = 8;
  const windDir = new THREE.Vector3(
    Math.sin(elapsed * 0.5) * windStrength,
    Math.sin(elapsed * 0.8) * 2,
    Math.cos(elapsed * 0.3) * windStrength * 0.5
  );

  for (let j = 0; j < ROWS - 1; j++) {
    for (let i = 0; i < COLS - 1; i++) {
      const idx = j * COLS + i;
      const p1 = particles[idx];
      const p2 = particles[idx + 1];
      const p3 = particles[idx + COLS];

      const edge1 = new THREE.Vector3().subVectors(p2.position, p1.position);
      const edge2 = new THREE.Vector3().subVectors(p3.position, p1.position);
      const normal = new THREE.Vector3().crossVectors(edge1, edge2).normalize();

      const windForce = windDir.clone().multiplyScalar(Math.abs(normal.dot(windDir.clone().normalize())));
      p1.applyForce(windForce.clone().multiplyScalar(0.33));
      p2.applyForce(windForce.clone().multiplyScalar(0.33));
      p3.applyForce(windForce.clone().multiplyScalar(0.33));
    }
  }

  // Update particles
  for (const p of particles) {
    p.update(DT);
  }

  // Solve constraints multiple times for stability
  for (let iter = 0; iter < CONSTRAINT_ITERATIONS; iter++) {
    for (const c of constraints) {
      c.solve();
    }
  }

  // Animate collision sphere
  sphere.position.x = Math.sin(elapsed * 0.7) * 1.5;
  sphere.position.z = Math.cos(elapsed * 0.5) * 1.5;

  // Sphere collision
  for (const p of particles) {
    if (p.pinned) continue;
    const diff = new THREE.Vector3().subVectors(p.position, sphere.position);
    const dist = diff.length();
    const effectiveR = sphereRadius + 0.05;
    if (dist < effectiveR) {
      const correction = diff.normalize().multiplyScalar(effectiveR - dist);
      p.position.add(correction);
    }
  }

  // Update geometry
  const posAttr = clothMesh.geometry.attributes.position;
  for (let i = 0; i < particles.length; i++) {
    posAttr.array[i * 3] = particles[i].position.x;
    posAttr.array[i * 3 + 1] = particles[i].position.y;
    posAttr.array[i * 3 + 2] = particles[i].position.z;
  }
  posAttr.needsUpdate = true;
  clothMesh.geometry.computeVertexNormals();
}

function animate() {
  requestAnimationFrame(animate);
  simulate();
  controls.update();
  renderer.render(scene, camera);
}

animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
```

### Example 2: Rope Simulation with cannon-es

```js
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a1a);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;

scene.add(new THREE.AmbientLight(0x404060, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

// Physics
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
world.solver.iterations = 20; // Many iterations for rope stability
world.solver.tolerance = 0.0001;

const SEGMENT_COUNT = 20;
const SEGMENT_LENGTH = 0.3;
const ROPE_MASS = 0.1;

const ropeBodies = [];
const ropeMeshes = [];

// Create rope segments as small spheres
for (let i = 0; i < SEGMENT_COUNT; i++) {
  const body = new CANNON.Body({
    mass: i === 0 ? 0 : ROPE_MASS, // First segment is static (pinned)
    shape: new CANNON.Sphere(0.05),
    position: new CANNON.Vec3(-2 + i * SEGMENT_LENGTH, 4, 0),
    linearDamping: 0.4,
    angularDamping: 0.99,
  });
  world.addBody(body);
  ropeBodies.push(body);

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xcc8844 })
  );
  scene.add(mesh);
  ropeMeshes.push(mesh);
}

// Connect segments with distance constraints
for (let i = 0; i < SEGMENT_COUNT - 1; i++) {
  const constraint = new CANNON.DistanceConstraint(
    ropeBodies[i],
    ropeBodies[i + 1],
    SEGMENT_LENGTH
  );
  world.addConstraint(constraint);
}

// Attach a heavy ball at the end
const ballRadius = 0.3;
const ballBody = new CANNON.Body({
  mass: 3,
  shape: new CANNON.Sphere(ballRadius),
  position: new CANNON.Vec3(
    ropeBodies[SEGMENT_COUNT - 1].position.x,
    ropeBodies[SEGMENT_COUNT - 1].position.y - SEGMENT_LENGTH,
    0
  ),
  linearDamping: 0.2,
});
world.addBody(ballBody);

const ballConstraint = new CANNON.DistanceConstraint(
  ropeBodies[SEGMENT_COUNT - 1],
  ballBody,
  SEGMENT_LENGTH
);
world.addConstraint(ballConstraint);

const ballMesh = new THREE.Mesh(
  new THREE.SphereGeometry(ballRadius, 32, 32),
  new THREE.MeshStandardMaterial({ color: 0xe74c3c, metalness: 0.5, roughness: 0.3 })
);
scene.add(ballMesh);

// Rope visual (line connecting segments)
const ropeLineGeo = new THREE.BufferGeometry();
const ropeLinePositions = new Float32Array((SEGMENT_COUNT + 1) * 3);
ropeLineGeo.setAttribute('position', new THREE.BufferAttribute(ropeLinePositions, 3));
const ropeLine = new THREE.Line(
  ropeLineGeo,
  new THREE.LineBasicMaterial({ color: 0xaa7733, linewidth: 2 })
);
scene.add(ropeLine);

// Ground
const groundBody = new CANNON.Body({
  type: CANNON.Body.STATIC,
  shape: new CANNON.Plane(),
});
groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
world.addBody(groundBody);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x222233 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Mouse interaction: move the anchor point
const pointer = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const intersectPoint = new THREE.Vector3();
let isDragging = false;

renderer.domElement.addEventListener('pointerdown', () => { isDragging = true; });
renderer.domElement.addEventListener('pointerup', () => { isDragging = false; });
renderer.domElement.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  // Move anchor point with mouse
  if (isDragging) {
    raycaster.setFromCamera(pointer, camera);
    raycaster.ray.intersectPlane(dragPlane, intersectPoint);
    ropeBodies[0].position.set(intersectPoint.x, intersectPoint.y, 0);
    ropeBodies[0].velocity.set(0, 0, 0);
    orbitControls.enabled = false;
  } else {
    orbitControls.enabled = true;
  }

  world.fixedStep(1 / 60, clock.getDelta(), 5);

  // Sync
  for (let i = 0; i < SEGMENT_COUNT; i++) {
    ropeMeshes[i].position.copy(ropeBodies[i].position);
  }
  ballMesh.position.copy(ballBody.position);
  ballMesh.quaternion.copy(ballBody.quaternion);

  // Update rope line
  const linePos = ropeLine.geometry.attributes.position.array;
  for (let i = 0; i < SEGMENT_COUNT; i++) {
    linePos[i * 3] = ropeBodies[i].position.x;
    linePos[i * 3 + 1] = ropeBodies[i].position.y;
    linePos[i * 3 + 2] = ropeBodies[i].position.z;
  }
  linePos[SEGMENT_COUNT * 3] = ballBody.position.x;
  linePos[SEGMENT_COUNT * 3 + 1] = ballBody.position.y;
  linePos[SEGMENT_COUNT * 3 + 2] = ballBody.position.z;
  ropeLine.geometry.attributes.position.needsUpdate = true;

  orbitControls.update();
  renderer.render(scene, camera);
}

animate();
```

### Example 3: Soft Body Blob (Verlet Approach)

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x16213e);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.AmbientLight(0x404060, 0.5));
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 10, 5);
scene.add(light);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x333344 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Soft body sphere using Verlet particles
const RADIUS = 1;
const DETAIL = 2; // Icosahedron subdivision level

// Create icosahedron geometry for the soft body
const icoGeo = new THREE.IcosahedronGeometry(RADIUS, DETAIL);
const vertexCount = icoGeo.attributes.position.count;

// Extract unique vertices and build particles
const particles = [];
const posArr = icoGeo.attributes.position.array;

for (let i = 0; i < vertexCount; i++) {
  const x = posArr[i * 3];
  const y = posArr[i * 3 + 1] + 3; // Start above ground
  const z = posArr[i * 3 + 2];

  particles.push({
    position: new THREE.Vector3(x, y, z),
    previous: new THREE.Vector3(x, y, z),
    acceleration: new THREE.Vector3(),
  });
}

// Create springs between all connected vertices
const springs = [];
const indexArr = icoGeo.index.array;
const springSet = new Set();

for (let i = 0; i < indexArr.length; i += 3) {
  const a = indexArr[i];
  const b = indexArr[i + 1];
  const c = indexArr[i + 2];

  const pairs = [[a, b], [b, c], [a, c]];
  for (const [p1, p2] of pairs) {
    const key = Math.min(p1, p2) + '-' + Math.max(p1, p2);
    if (!springSet.has(key)) {
      springSet.add(key);
      const restLength = particles[p1].position.distanceTo(particles[p2].position);
      springs.push({ a: p1, b: p2, restLength, stiffness: 0.8 });
    }
  }
}

// Pressure constraint: maintain volume by pushing particles outward
const centerOfMass = new THREE.Vector3();
const initialVolume = (4 / 3) * Math.PI * RADIUS * RADIUS * RADIUS;
const pressure = 30;

// Create mesh
const softGeo = new THREE.BufferGeometry();
softGeo.copy(icoGeo);
// Shift initial positions up
const softPos = softGeo.attributes.position.array;
for (let i = 0; i < vertexCount; i++) {
  softPos[i * 3 + 1] += 3;
}

const softMesh = new THREE.Mesh(
  softGeo,
  new THREE.MeshStandardMaterial({
    color: 0x2ecc71,
    metalness: 0.2,
    roughness: 0.5,
  })
);
scene.add(softMesh);

const DT = 1 / 60;
const GRAVITY = new THREE.Vector3(0, -9.82, 0);
const CONSTRAINT_ITERS = 8;

function simulate() {
  // Gravity
  for (const p of particles) {
    p.acceleration.copy(GRAVITY);
  }

  // Pressure: compute center of mass and push outward
  centerOfMass.set(0, 0, 0);
  for (const p of particles) {
    centerOfMass.add(p.position);
  }
  centerOfMass.divideScalar(particles.length);

  for (const p of particles) {
    const dir = new THREE.Vector3().subVectors(p.position, centerOfMass);
    const dist = dir.length();
    if (dist > 0) {
      const pressureForce = dir.normalize().multiplyScalar(pressure / (dist * dist + 0.1));
      p.acceleration.add(pressureForce);
    }
  }

  // Verlet update
  for (const p of particles) {
    const vel = new THREE.Vector3().subVectors(p.position, p.previous);
    vel.multiplyScalar(0.98); // Damping
    p.previous.copy(p.position);
    p.position.add(vel);
    p.position.add(p.acceleration.clone().multiplyScalar(DT * DT));
  }

  // Constraint solving
  for (let iter = 0; iter < CONSTRAINT_ITERS; iter++) {
    for (const s of springs) {
      const pa = particles[s.a];
      const pb = particles[s.b];
      const diff = new THREE.Vector3().subVectors(pb.position, pa.position);
      const dist = diff.length();
      if (dist === 0) continue;

      const correction = diff.multiplyScalar(
        (1 - s.restLength / dist) * 0.5 * s.stiffness
      );
      pa.position.add(correction);
      pb.position.sub(correction);
    }
  }

  // Ground collision
  for (const p of particles) {
    if (p.position.y < 0.05) {
      p.position.y = 0.05;
      // Friction: reduce horizontal velocity
      const vel = new THREE.Vector3().subVectors(p.position, p.previous);
      p.previous.x = p.position.x - vel.x * 0.8;
      p.previous.z = p.position.z - vel.z * 0.8;
    }
  }

  // Update geometry
  const posAttr = softMesh.geometry.attributes.position;
  for (let i = 0; i < particles.length; i++) {
    posAttr.array[i * 3] = particles[i].position.x;
    posAttr.array[i * 3 + 1] = particles[i].position.y;
    posAttr.array[i * 3 + 2] = particles[i].position.z;
  }
  posAttr.needsUpdate = true;
  softMesh.geometry.computeVertexNormals();
}

// Click to apply impulse
renderer.domElement.addEventListener('click', () => {
  const impulse = new THREE.Vector3(
    (Math.random() - 0.5) * 8,
    5 + Math.random() * 5,
    (Math.random() - 0.5) * 8
  );

  for (const p of particles) {
    const kickDir = impulse.clone().multiplyScalar(DT);
    p.position.add(kickDir);
  }
});

function animate() {
  requestAnimationFrame(animate);
  simulate();
  controls.update();
  renderer.render(scene, camera);
}

animate();
```

## Best Practices

1. **Use Verlet integration** for cloth and soft bodies. It is more stable than Euler integration and handles constraints more naturally through position-based corrections.

2. **Iterate constraint solving multiple times** per frame (10-20 for cloth, 5-10 for soft bodies). More iterations produce stiffer, more accurate results but cost more CPU time.

3. **Add damping** (0.95-0.99 velocity retention) to prevent oscillation. Without damping, cloth vibrates endlessly.

4. **Use three spring types for cloth**: structural (stretch resistance), shear (diagonal stability), and bend (fold resistance). Each type prevents a different failure mode.

5. **Compute face normals from the deformed mesh** each frame using `geometry.computeVertexNormals()`. Pre-computed normals become invalid as the mesh deforms.

6. **Apply wind per-face, not per-particle**. Calculate the face normal and dot product with wind direction to determine how much wind force each face receives.

7. **Use `side: THREE.DoubleSide`** on cloth materials so both sides are visible as the cloth flips and folds.

## Common Pitfalls

1. **Cloth exploding**: Usually caused by too-large timesteps, too few constraint iterations, or missing damping. Reduce `DT`, increase iterations, and add damping.

2. **Cloth stretching**: Constraint iterations are too few. Increase `CONSTRAINT_ITERATIONS` to 15-25 for stiff cloth.

3. **Wind applying to back faces**: Without checking the face normal dot product with wind direction, wind pushes cloth from both sides equally, which looks wrong. Always check the dot product.

4. **Forgetting `needsUpdate = true`**: After modifying `geometry.attributes.position.array`, you must set `geometry.attributes.position.needsUpdate = true` for changes to render.

5. **Normals not updating**: If lighting looks flat or wrong, call `geometry.computeVertexNormals()` after updating positions.

6. **Collision tunneling**: Particles moving fast can pass through collision objects between frames. Use smaller timesteps or implement continuous collision detection for critical interactions.

7. **Memory pressure from creating vectors per frame**: Avoid `new THREE.Vector3()` inside tight loops. Pre-allocate temporary vectors outside the simulation function and reuse them.

## Performance Considerations

- **Particle count**: 20x20 (400 particles) runs smoothly at 60fps on desktop. 40x40 (1600 particles) may require optimization or reduced constraint iterations.

- **Constraint solving dominates cost**: Reducing iterations from 20 to 10 roughly halves simulation time. Find the minimum iterations that look acceptable.

- **Use Web Workers**: Offload simulation to a worker thread to keep the main thread free for rendering. Transfer position data back using `SharedArrayBuffer` or `postMessage` with transferable `Float32Array`.

- **Pre-allocate temporary vectors**: Create a pool of `THREE.Vector3` objects for intermediate calculations rather than allocating new ones every frame.

- **Spatial hashing for collision**: For scenes with many collision objects, use a spatial hash or grid to quickly find nearby objects instead of checking every pair.

- **LOD for cloth**: At a distance, reduce cloth resolution. A 10x10 cloth looks nearly identical to 30x30 when viewed from far away.

- **Skip normals if wireframe**: When using wireframe mode for debugging, skip the expensive `computeVertexNormals()` call.

## References

- [Three.js Cloth Simulation Example](https://threejs.org/examples/#webgl_animation_cloth)
- [Verlet Cloth with Cannon.js and Three.js (Codrops)](https://tympanus.net/codrops/2020/02/11/how-to-create-a-physics-based-3d-cloth-with-cannon-js-and-three-js/)
- [Verlet Integration for Cloth (Pikuma)](https://pikuma.com/blog/verlet-integration-2d-cloth-physics-simulation)
- [RobertoLovece/Cloth - GitHub](https://github.com/RobertoLovece/Cloth)
- [Ammo.js Soft Body Example](https://github.com/kripken/ammo.js/blob/main/examples/webgl_demo_softbody_cloth/index.html)
- [Blob Family - Soft Body Demo](https://slsdo.github.io/blob-family/)
- [Intro to Ammo.js and Three.js](https://medium.com/@bluemagnificent/intro-to-javascript-3d-physics-using-ammo-js-and-three-js-dd48df81f591)

## Related Topics

- [Cannon-es Integration](./cannon-es-integration.md)
- [Rapier Physics](./rapier-physics.md)
- [Rigid Bodies and Constraints](./rigid-bodies-and-constraints.md)

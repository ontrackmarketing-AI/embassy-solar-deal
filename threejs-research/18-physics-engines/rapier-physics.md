# Rapier Physics with Three.js
> Category: 18 - Physics Engines | Difficulty: Advanced | Three.js r170+

## Overview

Rapier is a modern, high-performance physics engine written in Rust by the Dimforge team. It targets WebAssembly (WASM) for browser use, delivering performance that significantly surpasses pure-JavaScript engines like cannon-es. Rapier supports rigid body dynamics, collision detection, joints/constraints, and continuous collision detection (CCD), all with deterministic simulation.

The JavaScript bindings are available in two forms: `@dimforge/rapier3d` (requires WASM file handling) and `@dimforge/rapier3d-compat` (embeds WASM as base64 in the JS bundle for broader bundler compatibility). The `-compat` version is recommended for most Three.js projects because it avoids WASM configuration issues.

Rapier excels in scenarios requiring high body counts, complex constraint setups, or deterministic physics (e.g., multiplayer games where physics must be identical on all clients). Its API is well-designed with clear separation between rigid bodies and colliders, making it flexible to configure complex shapes without compromising performance.

## Prerequisites

- Intermediate Three.js knowledge (scene setup, animation loop, transforms)
- Understanding of async/await (WASM initialization is async)
- npm/yarn package management
- Basic physics concepts (mass, velocity, forces, friction, restitution)
- Familiarity with [cannon-es concepts](./cannon-es-integration.md) is helpful for comparison

## Core Concepts

### Installation

```bash
# Recommended: compat version (embedded WASM, works with all bundlers)
npm install @dimforge/rapier3d-compat

# Alternative: requires WASM file configuration in bundler
npm install @dimforge/rapier3d
```

For Vite users who want the non-compat version:

```bash
npm install vite-plugin-wasm vite-plugin-top-level-await
```

```js
// vite.config.js
import wasm from 'vite-plugin-wasm';
import topLevelAwait from 'vite-plugin-top-level-await';

export default {
  plugins: [wasm(), topLevelAwait()],
};
```

### Initialization

Rapier's WASM module must be initialized before use. This is an async operation:

```js
import RAPIER from '@dimforge/rapier3d-compat';

async function init() {
  // Initialize WASM module
  await RAPIER.init();

  // Now you can create the physics world
  const gravity = new RAPIER.Vector3(0.0, -9.81, 0.0);
  const world = new RAPIER.World(gravity);

  // Start your Three.js app
  setupScene(world);
}

init();
```

### World Configuration

```js
await RAPIER.init();

const world = new RAPIER.World(new RAPIER.Vector3(0, -9.81, 0));

// Integration parameters
world.integrationParameters.dt = 1 / 60;              // Fixed timestep
world.integrationParameters.numSolverIterations = 4;   // Solver accuracy
world.integrationParameters.numAdditionalFrictionIterations = 4;
world.integrationParameters.numInternalPgsIterations = 1;
```

### RigidBody Types

Rapier separates rigid bodies (mass, position, velocity) from colliders (shape, friction). This allows one body to have multiple colliders:

```js
// Dynamic body: affected by forces and collisions
const dynamicBodyDesc = RAPIER.RigidBodyDesc.dynamic()
  .setTranslation(0, 5, 0)
  .setLinvel(0, 0, 0)           // Initial linear velocity
  .setAngvel(0, 0, 0);          // Initial angular velocity
const dynamicBody = world.createRigidBody(dynamicBodyDesc);

// Static body: never moves
const staticBodyDesc = RAPIER.RigidBodyDesc.fixed()
  .setTranslation(0, 0, 0);
const staticBody = world.createRigidBody(staticBodyDesc);

// Kinematic body: moved by code, affects dynamic bodies
// Two variants:
// - kinematicPositionBased: set next position, engine computes velocity
// - kinematicVelocityBased: set velocity directly
const kinematicBodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased()
  .setTranslation(0, 3, 0);
const kinematicBody = world.createRigidBody(kinematicBodyDesc);
// Move by setting next kinematic position each frame:
kinematicBody.setNextKinematicTranslation(new RAPIER.Vector3(x, y, z));
```

### Collider Shapes

Colliders define the geometry for collision detection:

```js
// Primitive shapes
const ballCollider = RAPIER.ColliderDesc.ball(0.5);                    // Sphere
const cuboidCollider = RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5);    // Box (half-extents)
const cylinderCollider = RAPIER.ColliderDesc.cylinder(1.0, 0.5);     // Half-height, radius
const capsuleCollider = RAPIER.ColliderDesc.capsule(0.5, 0.3);       // Half-height, radius
const coneCollider = RAPIER.ColliderDesc.cone(1.0, 0.5);             // Half-height, radius

// Complex shapes
const trimeshCollider = RAPIER.ColliderDesc.trimesh(vertices, indices);  // Static only
const convexHullCollider = RAPIER.ColliderDesc.convexHull(vertices);      // Dynamic safe
const heightfieldCollider = RAPIER.ColliderDesc.heightfield(
  nrows, ncols, heightsFloat32Array, scale
);

// Attach collider to body with properties
const colliderDesc = RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5)
  .setRestitution(0.7)           // Bounciness
  .setFriction(0.3)              // Friction coefficient
  .setDensity(1.0)               // Mass is computed from density * volume
  .setTranslation(0, 0.5, 0)    // Offset from body center
  .setSensor(false);              // true = trigger (no collision response)

world.createCollider(colliderDesc, dynamicBody);
```

### Three.js Sync Patterns

The standard pattern for synchronizing Rapier with Three.js:

```js
// Store body-mesh pairs
const physicsObjects = [];

function addPhysicsObject(mesh, bodyDesc, colliderDesc) {
  const body = world.createRigidBody(bodyDesc);
  world.createCollider(colliderDesc, body);

  physicsObjects.push({ mesh, body });
  scene.add(mesh);
}

function syncPhysics() {
  for (const obj of physicsObjects) {
    const position = obj.body.translation();
    const rotation = obj.body.rotation();

    obj.mesh.position.set(position.x, position.y, position.z);
    obj.mesh.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
  }
}

function animate() {
  requestAnimationFrame(animate);
  world.step();   // Advance physics
  syncPhysics();  // Copy to Three.js
  renderer.render(scene, camera);
}
```

### Forces and Impulses

```js
// Apply force (continuous, per-frame)
body.addForce(new RAPIER.Vector3(0, 100, 0), true); // (force, wakeUp)

// Apply impulse (instantaneous)
body.applyImpulse(new RAPIER.Vector3(10, 0, 0), true);

// Apply torque
body.addTorque(new RAPIER.Vector3(0, 5, 0), true);

// Apply impulse at a point (off-center)
body.applyImpulseAtPoint(
  new RAPIER.Vector3(0, 10, 0),  // impulse
  new RAPIER.Vector3(0.5, 0, 0), // world-space point
  true
);

// Damping (air resistance)
const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
  .setLinearDamping(0.5)   // Slows linear motion
  .setAngularDamping(1.0); // Slows rotation
```

### Collision Events and Sensors

```js
// Create a sensor (trigger volume)
const sensorDesc = RAPIER.ColliderDesc.cuboid(2, 2, 2)
  .setSensor(true)
  .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
const sensorCollider = world.createCollider(sensorDesc, sensorBody);

// Event queue for collision detection
const eventQueue = new RAPIER.EventQueue(true);

function animate() {
  world.step(eventQueue);

  // Drain collision events
  eventQueue.drainCollisionEvents((handle1, handle2, started) => {
    const collider1 = world.getCollider(handle1);
    const collider2 = world.getCollider(handle2);

    if (started) {
      console.log('Collision started between', handle1, handle2);
    } else {
      console.log('Collision ended between', handle1, handle2);
    }
  });

  // Contact force events
  eventQueue.drainContactForceEvents((event) => {
    const handle1 = event.collider1();
    const handle2 = event.collider2();
    const totalForce = event.totalForceMagnitude();
    console.log('Contact force:', totalForce);
  });

  syncPhysics();
  renderer.render(scene, camera);
}
```

### Deterministic Simulation

Rapier produces identical results given identical inputs, making it suitable for multiplayer games and replays:

```js
// Ensure determinism by:
// 1. Using fixed timestep (default)
// 2. Adding bodies in the same order
// 3. Using the same integration parameters

const world1 = new RAPIER.World(new RAPIER.Vector3(0, -9.81, 0));
const world2 = new RAPIER.World(new RAPIER.Vector3(0, -9.81, 0));

// If bodies are created in the same order and stepped identically,
// world1 and world2 will produce identical results
```

## Complete Code Examples

### Example 1: Rapier Basic Setup with Falling Spheres

```js
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

async function main() {
  await RAPIER.init();

  // Three.js setup
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x16213e);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 5, 12);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  document.body.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  scene.add(new THREE.AmbientLight(0x404060, 0.5));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(5, 10, 5);
  dirLight.castShadow = true;
  scene.add(dirLight);

  // Rapier world
  const world = new RAPIER.World(new RAPIER.Vector3(0, -9.81, 0));

  // Physics-mesh pairs
  const physicsObjects = [];

  // Ground (static)
  const groundBodyDesc = RAPIER.RigidBodyDesc.fixed();
  const groundBody = world.createRigidBody(groundBodyDesc);
  const groundColliderDesc = RAPIER.ColliderDesc.cuboid(10, 0.1, 10)
    .setFriction(0.5)
    .setRestitution(0.2);
  world.createCollider(groundColliderDesc, groundBody);

  const groundMesh = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.2, 20),
    new THREE.MeshStandardMaterial({ color: 0x333344 })
  );
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // Walls
  function createWall(x, z, width, depth) {
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, 1, z);
    const body = world.createRigidBody(bodyDesc);
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(width / 2, 1, depth / 2).setFriction(0.3),
      body
    );

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, 2, depth),
      new THREE.MeshStandardMaterial({ color: 0x555566, transparent: true, opacity: 0.3 })
    );
    mesh.position.set(x, 1, z);
    scene.add(mesh);
  }

  createWall(0, -10, 20, 0.2);
  createWall(0, 10, 20, 0.2);
  createWall(-10, 0, 0.2, 20);
  createWall(10, 0, 0.2, 20);

  // Spawn spheres
  function spawnSphere() {
    const radius = 0.2 + Math.random() * 0.3;

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(
        (Math.random() - 0.5) * 8,
        5 + Math.random() * 5,
        (Math.random() - 0.5) * 8
      )
      .setLinearDamping(0.1);
    const body = world.createRigidBody(bodyDesc);

    const colliderDesc = RAPIER.ColliderDesc.ball(radius)
      .setRestitution(0.6 + Math.random() * 0.3)
      .setFriction(0.3)
      .setDensity(1.0);
    world.createCollider(colliderDesc, body);

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 24, 24),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(Math.random(), 0.7, 0.5),
        metalness: 0.3,
        roughness: 0.4,
      })
    );
    mesh.castShadow = true;
    scene.add(mesh);

    physicsObjects.push({ mesh, body });
  }

  // Spawn initial batch
  for (let i = 0; i < 30; i++) {
    spawnSphere();
  }

  // Spawn more on click
  renderer.domElement.addEventListener('click', () => {
    for (let i = 0; i < 5; i++) {
      spawnSphere();
    }
  });

  // Animation loop
  function animate() {
    requestAnimationFrame(animate);

    world.step();

    for (const obj of physicsObjects) {
      const pos = obj.body.translation();
      const rot = obj.body.rotation();
      obj.mesh.position.set(pos.x, pos.y, pos.z);
      obj.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);
    }

    controls.update();
    renderer.render(scene, camera);
  }

  animate();
}

main();
```

### Example 2: Rapier with Collision Events and Sensors

```js
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

async function main() {
  await RAPIER.init();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0a1a);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 8, 12);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0x404060, 0.5));
  scene.add(new THREE.DirectionalLight(0xffffff, 1));

  const world = new RAPIER.World(new RAPIER.Vector3(0, -9.81, 0));
  const eventQueue = new RAPIER.EventQueue(true);

  const physicsObjects = [];
  const colliderToMesh = new Map();

  // Ground
  const groundBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(10, 0.1, 10).setRestitution(0.3),
    groundBody
  );

  const groundMesh = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.2, 20),
    new THREE.MeshStandardMaterial({ color: 0x222233 })
  );
  scene.add(groundMesh);

  // Sensor zone (trigger area)
  const sensorBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(0, 1.5, 0)
  );
  const sensorCollider = world.createCollider(
    RAPIER.ColliderDesc.cuboid(2, 1.5, 2)
      .setSensor(true)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
    sensorBody
  );

  const sensorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(4, 3, 4),
    new THREE.MeshStandardMaterial({
      color: 0x00ff00,
      transparent: true,
      opacity: 0.15,
      wireframe: true,
    })
  );
  sensorMesh.position.set(0, 1.5, 0);
  scene.add(sensorMesh);

  // Ramp
  const rampBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed()
      .setTranslation(-5, 1.5, 0)
      .setRotation({ x: 0, y: 0, z: Math.sin(Math.PI / 8), w: Math.cos(Math.PI / 8) })
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(3, 0.1, 2).setFriction(0.2),
    rampBody
  );

  const rampMesh = new THREE.Mesh(
    new THREE.BoxGeometry(6, 0.2, 4),
    new THREE.MeshStandardMaterial({ color: 0x886644 })
  );
  scene.add(rampMesh);
  physicsObjects.push({ mesh: rampMesh, body: rampBody });

  // Spawn balls
  function spawnBall(x, y, z) {
    const radius = 0.3;
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setLinearDamping(0.1);
    const body = world.createRigidBody(bodyDesc);

    const colliderDesc = RAPIER.ColliderDesc.ball(radius)
      .setRestitution(0.5)
      .setFriction(0.3)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    const collider = world.createCollider(colliderDesc, body);

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 24, 24),
      new THREE.MeshStandardMaterial({ color: 0x3498db })
    );
    scene.add(mesh);

    physicsObjects.push({ mesh, body });
    colliderToMesh.set(collider.handle, mesh);
  }

  // Spawn on ramp
  for (let i = 0; i < 5; i++) {
    spawnBall(-6 + i * 0.5, 4 + i * 0.5, (Math.random() - 0.5) * 2);
  }

  // Spawn on click
  renderer.domElement.addEventListener('click', () => {
    spawnBall((Math.random() - 0.5) * 4, 6, (Math.random() - 0.5) * 4);
  });

  // Score display
  let objectsInZone = 0;
  const sensorHandle = sensorCollider.handle;

  function animate() {
    requestAnimationFrame(animate);

    world.step(eventQueue);

    // Process collision events
    eventQueue.drainCollisionEvents((handle1, handle2, started) => {
      if (handle1 === sensorHandle || handle2 === sensorHandle) {
        const otherHandle = handle1 === sensorHandle ? handle2 : handle1;
        const otherMesh = colliderToMesh.get(otherHandle);

        if (started) {
          objectsInZone++;
          if (otherMesh) otherMesh.material.color.setHex(0x00ff00);
          sensorMesh.material.opacity = 0.3;
        } else {
          objectsInZone--;
          if (otherMesh) otherMesh.material.color.setHex(0x3498db);
          if (objectsInZone <= 0) {
            objectsInZone = 0;
            sensorMesh.material.opacity = 0.15;
          }
        }
      }
    });

    // Sync
    for (const obj of physicsObjects) {
      const pos = obj.body.translation();
      const rot = obj.body.rotation();
      obj.mesh.position.set(pos.x, pos.y, pos.z);
      obj.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);
    }

    renderer.render(scene, camera);
  }

  animate();
}

main();
```

### Example 3: Force-Driven Character with Rapier

```js
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

async function main() {
  await RAPIER.init();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1a2e);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 10, 15);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0x404060, 0.5));
  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(5, 10, 5);
  scene.add(light);

  const world = new RAPIER.World(new RAPIER.Vector3(0, -9.81, 0));

  // Ground
  const groundBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(RAPIER.ColliderDesc.cuboid(15, 0.1, 15).setFriction(0.8), groundBody);

  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(30, 0.2, 30),
    new THREE.MeshStandardMaterial({ color: 0x333344 })
  );
  scene.add(ground);

  // Character (capsule body)
  const charBodyDesc = RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(0, 2, 0)
    .setLinearDamping(5.0)     // High damping for responsive stop
    .setAngularDamping(10.0)   // Prevent unwanted rotation
    .lockRotations();          // Lock all rotations (character stays upright)
  const charBody = world.createRigidBody(charBodyDesc);

  world.createCollider(
    RAPIER.ColliderDesc.capsule(0.4, 0.3).setFriction(0.5).setDensity(1.0),
    charBody
  );

  const charMesh = new THREE.Group();
  const capsuleBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.3, 0.8, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xe74c3c })
  );
  charMesh.add(capsuleBody);

  // Direction indicator
  const arrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.15, 0.3, 8),
    new THREE.MeshStandardMaterial({ color: 0xffff00 })
  );
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.z = 0.4;
  charMesh.add(arrow);
  scene.add(charMesh);

  // Obstacles
  const obstacles = [];
  for (let i = 0; i < 10; i++) {
    const size = 0.5 + Math.random() * 1.5;
    const x = (Math.random() - 0.5) * 20;
    const z = (Math.random() - 0.5) * 20;

    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(x, size / 2, z)
    );
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(size / 2, size / 2, size / 2).setFriction(0.5),
      body
    );

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(Math.random(), 0.5, 0.4),
      })
    );
    mesh.position.set(x, size / 2, z);
    scene.add(mesh);
  }

  // Input
  const keys = {};
  document.addEventListener('keydown', (e) => { keys[e.code] = true; });
  document.addEventListener('keyup', (e) => { keys[e.code] = false; });

  const moveForce = 50;
  let facingAngle = 0;

  function animate() {
    requestAnimationFrame(animate);

    // Input -> force
    const forceVec = new THREE.Vector3(0, 0, 0);
    if (keys['KeyW'] || keys['ArrowUp']) forceVec.z -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) forceVec.z += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) forceVec.x -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) forceVec.x += 1;

    if (forceVec.length() > 0) {
      forceVec.normalize().multiplyScalar(moveForce);
      charBody.addForce(new RAPIER.Vector3(forceVec.x, 0, forceVec.z), true);

      // Face movement direction
      facingAngle = Math.atan2(forceVec.x, forceVec.z);
    }

    world.step();

    // Sync character
    const pos = charBody.translation();
    charMesh.position.set(pos.x, pos.y, pos.z);
    charMesh.rotation.y = facingAngle;

    // Camera follows character
    camera.position.x = pos.x;
    camera.position.z = pos.z + 15;
    camera.lookAt(pos.x, 0, pos.z);

    renderer.render(scene, camera);
  }

  animate();
}

main();
```

## Best Practices

1. **Use `@dimforge/rapier3d-compat`** for most projects. It avoids WASM configuration headaches and works with any bundler. The performance difference is negligible.

2. **Await `RAPIER.init()`** before any physics code. Wrap your app initialization in an async function.

3. **Separate rigid bodies and colliders** conceptually. A rigid body controls position/velocity; colliders define shape and material. One body can have multiple colliders for compound shapes.

4. **Use `lockRotations()`** for character controllers to prevent the capsule from tipping over.

5. **Set linear/angular damping** on dynamic bodies to simulate air resistance. Without damping, objects slide forever on frictionless surfaces.

6. **Use sensors for trigger zones** instead of manual distance checks. Set `.setSensor(true)` on the collider and listen for collision events.

7. **Use `setNextKinematicTranslation`** for kinematic bodies instead of directly setting the position. This ensures proper collision detection with dynamic bodies.

## Common Pitfalls

1. **Forgetting `await RAPIER.init()`**: All Rapier constructors will throw if WASM is not initialized. This is the most common beginner mistake.

2. **Cuboid half-extents**: Like cannon-es, `RAPIER.ColliderDesc.cuboid(1, 1, 1)` creates a 2x2x2 box. Match with `THREE.BoxGeometry(2, 2, 2)`.

3. **Not using EventQueue**: Collision events are only available when you pass an `EventQueue` to `world.step(eventQueue)` and set `ActiveEvents` on colliders.

4. **Memory management**: Rapier objects are backed by WASM memory. While the JS garbage collector handles JS references, be mindful of creating thousands of bodies without removing old ones.

5. **Rotation format mismatch**: Rapier returns quaternions as `{ x, y, z, w }` objects. Three.js `Quaternion` constructor is `(x, y, z, w)`. Use `quaternion.set(rot.x, rot.y, rot.z, rot.w)`.

6. **Trimesh for dynamic bodies**: Like cannon-es, trimesh colliders only work reliably on static bodies. Use convex hulls or compound shapes for dynamic objects.

## Performance Considerations

- **Rapier vs. cannon-es**: Rapier handles 1000+ bodies at 60fps where cannon-es may struggle at 300-500. For small scenes (<100 bodies), the difference is minimal.

- **Use CCD sparingly**: Continuous Collision Detection prevents tunneling for fast-moving objects but is expensive. Enable it only on bodies that need it: `bodyDesc.setCcdEnabled(true)`.

- **Sleep and damping**: Bodies with linear damping will eventually sleep if `world.integrationParameters` has sleeping enabled. This is a major performance win.

- **Batch body creation**: Creating many bodies at once is faster than creating them one per frame. Pre-create pools of bodies if you spawn objects frequently.

- **Collider complexity**: Sphere and cuboid collisions are fastest. Convex hull is moderate. Trimesh is slowest. Use the simplest shape that fits your visual geometry.

- **WASM performance**: The WASM engine runs in a single thread. For extreme performance, consider using Web Workers to run physics off the main thread.

## References

- [Rapier Official Documentation](https://rapier.rs/docs/user_guides/javascript/getting_started_js/)
- [Rapier Rigid Bodies Guide](https://rapier.rs/docs/user_guides/javascript/rigid_bodies/)
- [Rapier Joints Guide](https://rapier.rs/docs/user_guides/javascript/joints/)
- [@dimforge/rapier3d-compat on npm](https://www.npmjs.com/package/@dimforge/rapier3d-compat)
- [Rapier.js GitHub Repository](https://github.com/dimforge/rapier.js)
- [SBCode - Physics with Rapier](https://sbcode.net/threejs/physics-rapier/)
- [Medium - Integrating Rapier with Three.js](https://medium.com/javascript-alliance/integrating-physics-in-three-js-with-rapier-a-complete-guide-55620630621c)
- [React Three Rapier](https://github.com/pmndrs/react-three-rapier)

## Related Topics

- [Cannon-es Integration](./cannon-es-integration.md)
- [Rigid Bodies and Constraints](./rigid-bodies-and-constraints.md)
- [Soft Body and Cloth](./soft-body-and-cloth.md)

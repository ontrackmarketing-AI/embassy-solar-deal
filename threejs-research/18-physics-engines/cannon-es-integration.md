# Cannon-es Integration with Three.js
> Category: 18 - Physics Engines | Difficulty: Intermediate | Three.js r170+

## Overview

cannon-es is a lightweight 3D physics engine written in JavaScript, maintained by the pmndrs community as a modern fork of the original cannon.js (which is no longer maintained). It provides rigid body dynamics, collision detection, constraints, and material physics -- everything needed to add realistic physical behavior to a Three.js scene.

The core concept of physics integration is running two parallel worlds: the Three.js visual world (meshes, materials, lights) and the cannon-es physics world (bodies, shapes, forces). Each frame, the physics world steps forward in time, and your code synchronizes the positions and rotations from physics bodies to their corresponding Three.js meshes.

cannon-es is pure JavaScript (no WASM), making it easy to install, debug, and modify. While it is not as performant as WASM-based engines like Rapier for very large simulations, it is well-suited for interactive 3D web applications with up to a few hundred physics bodies.

## Prerequisites

- Basic Three.js scene setup (Scene, Camera, Renderer, animation loop)
- Understanding of 3D vectors and quaternions
- Familiarity with npm/yarn package management
- Basic understanding of physics concepts (mass, velocity, forces, friction)

## Core Concepts

### Installation

```bash
npm install cannon-es
```

For visualizing physics debug shapes:

```bash
npm install cannon-es-debugger
```

### World Configuration

The `CANNON.World` is the container for all physics simulation:

```js
import * as CANNON from 'cannon-es';

const world = new CANNON.World({
  gravity: new CANNON.Vec3(0, -9.82, 0), // Earth gravity
});

// Broadphase algorithm (collision detection optimization)
world.broadphase = new CANNON.SAPBroadphase(world); // Sweep and Prune (best general)
// Alternatives:
// world.broadphase = new CANNON.NaiveBroadphase(world); // Simple, good for few objects
// world.broadphase = new CANNON.GridBroadphase(world);   // Grid-based spatial partitioning

// Allow bodies to go to sleep (huge performance win for static scenes)
world.allowSleep = true;

// Solver iterations (higher = more accurate but slower)
world.solver.iterations = 10;
world.solver.tolerance = 0.0001;
```

### Body Types

cannon-es supports three body types:

```js
// Dynamic: affected by forces and collisions (default)
const dynamicBody = new CANNON.Body({
  mass: 5, // kg, must be > 0 for dynamic
  shape: new CANNON.Sphere(0.5),
  position: new CANNON.Vec3(0, 10, 0),
});

// Static: never moves, infinite mass (e.g., ground, walls)
const staticBody = new CANNON.Body({
  type: CANNON.Body.STATIC,
  shape: new CANNON.Plane(),
});

// Kinematic: moves via code, not affected by forces, but affects dynamic bodies
const kinematicBody = new CANNON.Body({
  type: CANNON.Body.KINEMATIC,
  shape: new CANNON.Box(new CANNON.Vec3(1, 0.1, 1)),
});
// Move kinematic bodies by setting velocity or position directly
kinematicBody.velocity.set(0, 0, 2); // Moves at 2 m/s along Z
```

### Shapes

cannon-es provides several primitive and complex shapes:

```js
// Primitive shapes
const sphere = new CANNON.Sphere(radius);
const box = new CANNON.Box(new CANNON.Vec3(halfX, halfY, halfZ)); // Half extents!
const plane = new CANNON.Plane(); // Infinite plane
const cylinder = new CANNON.Cylinder(radiusTop, radiusBottom, height, segments);

// Complex shapes
const convex = new CANNON.ConvexPolyhedron({
  vertices: [/* CANNON.Vec3 array */],
  faces: [/* arrays of vertex indices */],
});

const heightfield = new CANNON.Heightfield(heightData, {
  elementSize: 1, // Distance between data points
});

const trimesh = new CANNON.Trimesh(vertices, indices);

const particle = new CANNON.Particle(); // Zero-radius point

// Compound shapes: attach multiple shapes to one body
const compoundBody = new CANNON.Body({ mass: 5 });
compoundBody.addShape(new CANNON.Sphere(0.5), new CANNON.Vec3(0, 0.5, 0));
compoundBody.addShape(new CANNON.Box(new CANNON.Vec3(0.5, 0.25, 0.5)), new CANNON.Vec3(0, -0.25, 0));
```

### Materials and Friction

Materials define surface properties. ContactMaterials define how two materials interact:

```js
// Define materials
const groundMaterial = new CANNON.Material('ground');
const ballMaterial = new CANNON.Material('ball');

// Define how they interact
const contactMaterial = new CANNON.ContactMaterial(groundMaterial, ballMaterial, {
  friction: 0.3,            // Sliding friction (0 = ice, 1 = rubber)
  restitution: 0.7,         // Bounciness (0 = no bounce, 1 = perfect bounce)
  contactEquationStiffness: 1e8,  // How stiff the contact is
  contactEquationRelaxation: 3,    // How quickly contacts relax
});
world.addContactMaterial(contactMaterial);

// Assign materials to bodies
groundBody.material = groundMaterial;
ballBody.material = ballMaterial;

// Default material for all bodies without explicit material
world.defaultContactMaterial.friction = 0.1;
world.defaultContactMaterial.restitution = 0.3;
```

### Step Function

The physics world advances in discrete time steps. Use `fixedStep` for deterministic simulation:

```js
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();

  // Fixed step: advance physics by 1/60 second, sub-stepping if needed
  world.fixedStep(1 / 60, delta, 3); // (fixedTimeStep, deltaTime, maxSubSteps)

  // Alternative: variable step (less deterministic)
  // world.step(1 / 60, delta, 3);

  // Sync Three.js meshes with physics bodies
  mesh.position.copy(body.position);
  mesh.quaternion.copy(body.quaternion);

  renderer.render(scene, camera);
}
```

### Debug Renderer

cannon-es-debugger visualizes physics shapes as wireframes, critical for debugging mismatches:

```js
import CannonDebugger from 'cannon-es-debugger';

const cannonDebugger = new CannonDebugger(scene, world, {
  color: 0x00ff00,
  scale: 1.0,
});

function animate() {
  requestAnimationFrame(animate);
  world.fixedStep(1 / 60);
  cannonDebugger.update(); // Updates debug wireframes
  renderer.render(scene, camera);
}
```

### Events

Bodies emit events for collision detection:

```js
body.addEventListener('collide', (event) => {
  const contact = event.contact;
  const impactVelocity = contact.getImpactVelocityAlongNormal();

  if (Math.abs(impactVelocity) > 1.5) {
    // Play collision sound
    console.log('Strong impact:', impactVelocity);
  }
});

// Sleep events
body.addEventListener('sleep', () => console.log('Body fell asleep'));
body.addEventListener('wakeup', () => console.log('Body woke up'));
```

## Complete Code Examples

### Example 1: Basic Physics Scene (Falling Boxes)

```js
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Three.js setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 5, 10);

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

// Physics world
const world = new CANNON.World({
  gravity: new CANNON.Vec3(0, -9.82, 0),
});
world.broadphase = new CANNON.SAPBroadphase(world);
world.allowSleep = true;

// Materials
const groundMat = new CANNON.Material('ground');
const boxMat = new CANNON.Material('box');
world.addContactMaterial(new CANNON.ContactMaterial(groundMat, boxMat, {
  friction: 0.4,
  restitution: 0.3,
}));
world.addContactMaterial(new CANNON.ContactMaterial(boxMat, boxMat, {
  friction: 0.3,
  restitution: 0.2,
}));

// Ground
const groundBody = new CANNON.Body({
  type: CANNON.Body.STATIC,
  shape: new CANNON.Plane(),
  material: groundMat,
});
groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
world.addBody(groundBody);

const groundMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x333344 })
);
groundMesh.rotation.x = -Math.PI / 2;
groundMesh.receiveShadow = true;
scene.add(groundMesh);

// Track physics-mesh pairs
const physicsObjects = [];

function createBox(x, y, z, size) {
  const halfSize = size / 2;

  // Physics body
  const body = new CANNON.Body({
    mass: 1,
    shape: new CANNON.Box(new CANNON.Vec3(halfSize, halfSize, halfSize)),
    position: new CANNON.Vec3(x, y, z),
    material: boxMat,
  });
  world.addBody(body);

  // Visual mesh
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(size, size, size),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(Math.random(), 0.7, 0.5),
    })
  );
  mesh.castShadow = true;
  scene.add(mesh);

  physicsObjects.push({ body, mesh });
}

// Create a stack of boxes
for (let y = 0; y < 5; y++) {
  for (let x = -1; x <= 1; x++) {
    createBox(x * 1.1, y * 1.1 + 0.55, 0, 1);
  }
}

// Spawn a new box every 2 seconds
setInterval(() => {
  createBox(
    (Math.random() - 0.5) * 4,
    8 + Math.random() * 4,
    (Math.random() - 0.5) * 2,
    0.5 + Math.random() * 0.5
  );
}, 2000);

// Animation loop
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  world.fixedStep(1 / 60, clock.getDelta(), 3);

  // Sync Three.js with physics
  for (const obj of physicsObjects) {
    obj.mesh.position.copy(obj.body.position);
    obj.mesh.quaternion.copy(obj.body.quaternion);
  }

  controls.update();
  renderer.render(scene, camera);
}

animate();
```

### Example 2: Ball Launcher with Collision Sounds

```js
import * as THREE from 'three';
import * as CANNON from 'cannon-es';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a1a);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0x404060, 0.5));
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 10, 5);
light.castShadow = true;
scene.add(light);

// Physics
const world = new CANNON.World({
  gravity: new CANNON.Vec3(0, -9.82, 0),
});
world.broadphase = new CANNON.SAPBroadphase(world);

const ballMaterial = new CANNON.Material('ball');
const wallMaterial = new CANNON.Material('wall');
world.addContactMaterial(new CANNON.ContactMaterial(ballMaterial, wallMaterial, {
  friction: 0.3,
  restitution: 0.6,
}));
world.addContactMaterial(new CANNON.ContactMaterial(ballMaterial, ballMaterial, {
  friction: 0.2,
  restitution: 0.8,
}));

// Ground
const groundBody = new CANNON.Body({
  type: CANNON.Body.STATIC,
  shape: new CANNON.Plane(),
  material: wallMaterial,
});
groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
world.addBody(groundBody);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: 0x222233 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Target wall of boxes
const pairs = [];
const boxSize = 0.8;

for (let row = 0; row < 5; row++) {
  for (let col = -2; col <= 2; col++) {
    const half = boxSize / 2;
    const body = new CANNON.Body({
      mass: 2,
      shape: new CANNON.Box(new CANNON.Vec3(half, half, half)),
      position: new CANNON.Vec3(col * (boxSize + 0.05), row * boxSize + half, -5),
      material: wallMaterial,
    });
    world.addBody(body);

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(boxSize, boxSize, boxSize),
      new THREE.MeshStandardMaterial({ color: 0xcc8844 })
    );
    mesh.castShadow = true;
    scene.add(mesh);

    pairs.push({ body, mesh });
  }
}

// Ball launcher
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

window.addEventListener('click', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const direction = raycaster.ray.direction.clone();

  const radius = 0.3;
  const body = new CANNON.Body({
    mass: 5,
    shape: new CANNON.Sphere(radius),
    position: new CANNON.Vec3().copy(camera.position),
    material: ballMaterial,
  });

  // Launch in click direction
  const speed = 20;
  body.velocity.set(
    direction.x * speed,
    direction.y * speed,
    direction.z * speed
  );

  // Collision sound simulation
  body.addEventListener('collide', (event) => {
    const impact = Math.abs(event.contact.getImpactVelocityAlongNormal());
    if (impact > 2) {
      // In production, play an actual audio file here
      console.log(`Impact: ${impact.toFixed(1)} m/s`);
    }
  });

  world.addBody(body);

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 24),
    new THREE.MeshStandardMaterial({ color: 0xff4444, metalness: 0.3 })
  );
  mesh.castShadow = true;
  scene.add(mesh);

  pairs.push({ body, mesh });
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  world.fixedStep(1 / 60, clock.getDelta(), 3);

  for (const pair of pairs) {
    pair.mesh.position.copy(pair.body.position);
    pair.mesh.quaternion.copy(pair.body.quaternion);
  }

  renderer.render(scene, camera);
}

animate();
```

### Example 3: Kinematic Platform with Dynamic Objects

```js
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x16213e);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(5, 5, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;

scene.add(new THREE.AmbientLight(0x404060, 0.5));
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 10, 5);
scene.add(light);

// Physics world
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
world.broadphase = new CANNON.SAPBroadphase(world);

const pairs = [];

// Static ground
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

// Kinematic moving platform
const platformBody = new CANNON.Body({
  type: CANNON.Body.KINEMATIC,
  shape: new CANNON.Box(new CANNON.Vec3(2, 0.1, 2)),
  position: new CANNON.Vec3(0, 3, 0),
});
world.addBody(platformBody);

const platformMesh = new THREE.Mesh(
  new THREE.BoxGeometry(4, 0.2, 4),
  new THREE.MeshStandardMaterial({ color: 0x4488ff })
);
scene.add(platformMesh);

// Dynamic objects on the platform
for (let i = 0; i < 5; i++) {
  const radius = 0.3;
  const body = new CANNON.Body({
    mass: 1,
    shape: new CANNON.Sphere(radius),
    position: new CANNON.Vec3(
      (Math.random() - 0.5) * 2,
      4 + i * 0.7,
      (Math.random() - 0.5) * 2
    ),
  });
  world.addBody(body);

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 24),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(i / 5, 0.7, 0.5),
    })
  );
  scene.add(mesh);

  pairs.push({ body, mesh });
}

// Animation
const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();
  elapsed += delta;

  // Animate kinematic platform (sine wave motion)
  const newY = 3 + Math.sin(elapsed * 0.8) * 1.5;
  const newX = Math.sin(elapsed * 0.5) * 3;

  // Set velocity instead of position for proper physics interaction
  platformBody.velocity.set(
    (newX - platformBody.position.x) / delta,
    (newY - platformBody.position.y) / delta,
    0
  );

  world.fixedStep(1 / 60, delta, 3);

  // Sync platform
  platformMesh.position.copy(platformBody.position);
  platformMesh.quaternion.copy(platformBody.quaternion);

  // Sync dynamic objects
  for (const pair of pairs) {
    pair.mesh.position.copy(pair.body.position);
    pair.mesh.quaternion.copy(pair.body.quaternion);
  }

  orbitControls.update();
  renderer.render(scene, camera);
}

animate();
```

## Best Practices

1. **Use `fixedStep` instead of `step`** for deterministic physics. It internally accumulates time and steps in fixed increments, preventing instability from variable frame rates.

2. **Enable sleeping** with `world.allowSleep = true`. Bodies at rest stop being simulated, drastically reducing CPU usage in scenes with many objects.

3. **Use SAPBroadphase** for most applications. It outperforms NaiveBroadphase for scenes with more than a few objects, especially when objects are spread across space.

4. **Match shapes to meshes**: Ensure the cannon-es shape dimensions match the Three.js geometry. `CANNON.Box` uses half-extents while `THREE.BoxGeometry` uses full dimensions.

5. **Set reasonable masses**: Very large mass ratios (e.g., 0.01 vs. 1000) cause solver instability. Keep masses within 2-3 orders of magnitude of each other.

6. **Use compound shapes** for complex objects instead of Trimesh for dynamic bodies. Trimesh is only reliable for static bodies.

7. **Sync in the correct order**: Step physics first, then copy positions/rotations to meshes, then render.

## Common Pitfalls

1. **Box half-extents vs. full size**: `new CANNON.Box(new CANNON.Vec3(1, 1, 1))` creates a 2x2x2 box (half extents), while `new THREE.BoxGeometry(2, 2, 2)` creates a 2x2x2 box. A `CANNON.Box(1, 1, 1)` matches `THREE.BoxGeometry(2, 2, 2)`.

2. **Plane orientation**: `CANNON.Plane` faces +Z by default. To make it face up (ground), rotate the body's quaternion: `body.quaternion.setFromEuler(-Math.PI / 2, 0, 0)`.

3. **Trimesh for dynamic bodies**: Trimesh only supports static bodies for collision detection. Dynamic trimesh collisions are unreliable. Use ConvexPolyhedron or compound shapes instead.

4. **Forgetting to add bodies to the world**: Creating a body without `world.addBody(body)` means it is never simulated.

5. **Using `position.set()` on dynamic bodies**: This teleports the body, potentially causing tunneling. Apply forces or impulses for physics-driven movement.

6. **Not removing old bodies**: Spawned objects accumulate. Remove bodies with `world.removeBody(body)` when they fall below a threshold or leave the scene.

## Performance Considerations

- **Limit body count** to 200-500 for smooth 60fps on desktop. Mobile devices may need 50-100.

- **Use simple shapes** (sphere, box) instead of ConvexPolyhedron when possible. Sphere-sphere collision is the cheapest test.

- **Set sleep thresholds**: `body.sleepSpeedLimit = 0.1` and `body.sleepTimeLimit = 1.0` control when bodies sleep. Tune these to match your simulation needs.

- **Reduce solver iterations** for less critical simulations. `world.solver.iterations = 5` is often sufficient.

- **Use a fixed timestep** of 1/60 and allow up to 3 sub-steps. More sub-steps improve accuracy but cost more per frame.

- **Profile with the debug renderer** to identify mismatched shapes or unnecessary bodies.

## References

- [cannon-es Official Documentation](https://pmndrs.github.io/cannon-es/docs/)
- [cannon-es GitHub Repository](https://github.com/pmndrs/cannon-es)
- [cannon-es Getting Started Guide](https://github.com/pmndrs/cannon-es/blob/master/getting-started.md)
- [SBCode - Physics with Cannon](https://sbcode.net/threejs/physics-cannonjs/)
- [cannon-es-debugger](https://github.com/pmndrs/cannon-es-debugger)
- [Three.js Journey - Physics Lesson](https://threejs-journey.com/lessons/physics)
- [Codrops - Physics-based 3D Menu](https://tympanus.net/codrops/2019/12/10/building-a-physics-based-3d-menu-with-cannon-js-and-three-js/)

## Related Topics

- [Rapier Physics](./rapier-physics.md)
- [Rigid Bodies and Constraints](./rigid-bodies-and-constraints.md)
- [Soft Body and Cloth](./soft-body-and-cloth.md)

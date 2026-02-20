# Rigid Bodies and Constraints
> Category: 18 - Physics Engines | Difficulty: Advanced | Three.js r170+

## Overview

Rigid body dynamics form the foundation of physics simulation. A rigid body is an object that does not deform -- its shape stays constant while it moves, rotates, and collides. In physics engines like cannon-es and Rapier, rigid bodies respond to forces, impulses, gravity, and collisions according to Newtonian mechanics.

Constraints (also called joints) restrict the relative motion between two rigid bodies. They are essential for building complex mechanical systems: door hinges that rotate on one axis, pendulums that swing from a fixed point, vehicle wheels that spin and steer, and ragdoll characters whose limbs bend at anatomically correct joints. Without constraints, physical objects would simply fall apart.

This guide covers rigid body dynamics (forces, impulses, damping, sleeping) and all major constraint types -- hinge/revolute, ball-socket/spherical, distance, lock/fixed, and prismatic -- with complete examples using both cannon-es and Rapier APIs.

## Prerequisites

- Understanding of [cannon-es Integration](./cannon-es-integration.md) or [Rapier Physics](./rapier-physics.md)
- Basic Three.js scene setup with physics synchronization
- Understanding of quaternions and rotation axes
- Familiarity with vector math (dot product, cross product)

## Core Concepts

### Forces vs. Impulses

Forces are applied continuously over time and produce acceleration proportional to mass (F = ma). Impulses are instantaneous changes in momentum.

**cannon-es:**
```js
// Force: apply every frame (units: Newtons)
body.force.set(0, 100, 0);
// or at a specific world point
body.applyForce(new CANNON.Vec3(0, 100, 0), body.position);

// Impulse: apply once (units: N*s = kg*m/s)
body.applyImpulse(new CANNON.Vec3(0, 10, 0), body.position);

// Torque: rotational force
body.torque.set(0, 50, 0);

// Local force (in body's reference frame)
body.applyLocalForce(new CANNON.Vec3(0, 0, -100), new CANNON.Vec3(0, 0, 0));
```

**Rapier:**
```js
// Force: apply continuously
body.addForce(new RAPIER.Vector3(0, 100, 0), true);

// Impulse: apply once
body.applyImpulse(new RAPIER.Vector3(0, 10, 0), true);

// Torque impulse
body.applyTorqueImpulse(new RAPIER.Vector3(0, 5, 0), true);

// Force at point
body.addForceAtPoint(
  new RAPIER.Vector3(0, 100, 0),   // force
  new RAPIER.Vector3(0.5, 0, 0),   // world point
  true
);
```

### Damping

Damping simulates air resistance and energy loss, preventing objects from moving forever:

**cannon-es:**
```js
body.linearDamping = 0.3;   // 0 = no damping, 1 = max damping
body.angularDamping = 0.5;
```

**Rapier:**
```js
const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
  .setLinearDamping(0.3)
  .setAngularDamping(0.5);
```

### Sleeping

Bodies at rest "sleep" to avoid wasting computation. They wake when hit or when forces are applied:

**cannon-es:**
```js
world.allowSleep = true;
body.allowSleep = true;
body.sleepSpeedLimit = 0.1;  // Speed below which body can sleep
body.sleepTimeLimit = 1.0;   // Seconds at low speed before sleeping
body.wakeUp();               // Manually wake
```

**Rapier:** Sleeping is enabled by default and managed automatically.

### Constraint Types

#### Hinge / Revolute Constraint

Allows rotation around a single axis, like a door hinge or wheel axle.

**cannon-es:**
```js
const hingeConstraint = new CANNON.HingeConstraint(bodyA, bodyB, {
  pivotA: new CANNON.Vec3(0, 0.5, 0),  // Attachment point on bodyA
  pivotB: new CANNON.Vec3(0, -0.5, 0), // Attachment point on bodyB
  axisA: new CANNON.Vec3(0, 1, 0),     // Hinge axis in bodyA's local frame
  axisB: new CANNON.Vec3(0, 1, 0),     // Hinge axis in bodyB's local frame
  maxForce: 1e6,
});

// Optional: motor
hingeConstraint.enableMotor();
hingeConstraint.setMotorSpeed(5);       // Radians per second
hingeConstraint.setMotorMaxForce(100);

world.addConstraint(hingeConstraint);
```

**Rapier:**
```js
const params = RAPIER.JointData.revolute(
  new RAPIER.Vector3(0, 0.5, 0),   // anchor on bodyA (local)
  new RAPIER.Vector3(0, -0.5, 0),  // anchor on bodyB (local)
  new RAPIER.Vector3(0, 1, 0)      // rotation axis
);

const joint = world.createImpulseJoint(params, bodyA, bodyB, true);

// Motor
joint.configureMotorVelocity(5.0, 0.5);  // (target velocity, damping factor)
// Or target position
joint.configureMotorPosition(Math.PI / 2, 100, 10); // (angle, stiffness, damping)
```

#### Ball-Socket / Spherical Constraint

Allows free rotation around a single point (3 rotational degrees of freedom), like a shoulder joint:

**cannon-es:**
```js
const p2pConstraint = new CANNON.PointToPointConstraint(
  bodyA,
  new CANNON.Vec3(0, 1, 0),  // Pivot on bodyA (local)
  bodyB,
  new CANNON.Vec3(0, -1, 0), // Pivot on bodyB (local)
  1e6                          // Max force
);
world.addConstraint(p2pConstraint);
```

**Rapier:**
```js
const params = RAPIER.JointData.spherical(
  new RAPIER.Vector3(0, 1, 0),   // anchor on bodyA (local)
  new RAPIER.Vector3(0, -1, 0)   // anchor on bodyB (local)
);
world.createImpulseJoint(params, bodyA, bodyB, true);
```

#### Distance Constraint

Maintains a fixed distance between two points on two bodies, like a rope or rod:

**cannon-es:**
```js
const distConstraint = new CANNON.DistanceConstraint(bodyA, bodyB, 2.0); // distance
// Or let it compute from current positions:
const distConstraint = new CANNON.DistanceConstraint(bodyA, bodyB);
world.addConstraint(distConstraint);
```

**Rapier:**
```js
// Rapier uses rope joints (max distance) or fixed spring joints
const params = RAPIER.JointData.rope(
  3.0,                               // max distance
  new RAPIER.Vector3(0, 0, 0),       // anchor on bodyA (local)
  new RAPIER.Vector3(0, 0, 0)        // anchor on bodyB (local)
);
world.createImpulseJoint(params, bodyA, bodyB, true);
```

#### Lock / Fixed Constraint

Locks two bodies together completely (zero relative motion):

**cannon-es:**
```js
const lockConstraint = new CANNON.LockConstraint(bodyA, bodyB);
world.addConstraint(lockConstraint);
```

**Rapier:**
```js
const params = RAPIER.JointData.fixed(
  new RAPIER.Vector3(0, 1, 0),                          // anchor on bodyA (local)
  { x: 0, y: 0, z: 0, w: 1 },                          // frame rotation on A
  new RAPIER.Vector3(0, -1, 0),                          // anchor on bodyB (local)
  { x: 0, y: 0, z: 0, w: 1 }                           // frame rotation on B
);
world.createImpulseJoint(params, bodyA, bodyB, true);
```

#### Prismatic Constraint

Allows linear motion along a single axis (like a piston or slider):

**Rapier:**
```js
const params = RAPIER.JointData.prismatic(
  new RAPIER.Vector3(0, 0, 0),  // anchor on bodyA (local)
  new RAPIER.Vector3(0, 0, 0),  // anchor on bodyB (local)
  new RAPIER.Vector3(0, 1, 0)   // slide axis
);

const joint = world.createImpulseJoint(params, bodyA, bodyB, true);

// Optional limits
joint.setLimits(-1.0, 1.0);  // min, max translation along axis

// Optional motor
joint.configureMotorVelocity(2.0, 0.5);
```

**cannon-es:** Does not have a native prismatic constraint. Simulate with a hinge + distance, or use two PointToPointConstraints offset along the desired axis.

### Motors

Motors apply forces/velocities at joints to create powered movement:

**Rapier motor types:**
```js
// Velocity motor: tries to reach target velocity
joint.configureMotorVelocity(
  targetVelocity,  // rad/s for revolute, m/s for prismatic
  dampingFactor     // how strongly it damps toward the target
);

// Position motor: tries to reach target angle/position
joint.configureMotorPosition(
  targetPosition,  // radians for revolute, meters for prismatic
  stiffness,       // spring stiffness
  damping          // spring damping
);

// Model motor: full PD controller
joint.configureMotorModel(RAPIER.MotorModel.AccelerationBased);
// or RAPIER.MotorModel.ForceBased
```

## Complete Code Examples

### Example 1: Ragdoll Physics (cannon-es)

```js
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.AmbientLight(0x404060, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
world.broadphase = new CANNON.SAPBroadphase(world);

// Ground
const groundBody = new CANNON.Body({
  type: CANNON.Body.STATIC,
  shape: new CANNON.Plane(),
});
groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
world.addBody(groundBody);

const groundMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x333344 })
);
groundMesh.rotation.x = -Math.PI / 2;
scene.add(groundMesh);

const pairs = [];

function createLimb(width, height, depth, x, y, z, color) {
  const body = new CANNON.Body({
    mass: 1,
    shape: new CANNON.Box(new CANNON.Vec3(width / 2, height / 2, depth / 2)),
    position: new CANNON.Vec3(x, y, z),
    linearDamping: 0.3,
    angularDamping: 0.5,
  });
  world.addBody(body);

  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color })
  );
  scene.add(mesh);

  pairs.push({ body, mesh });
  return body;
}

// Build ragdoll at y=5
const yBase = 5;

// Torso
const torso = createLimb(0.6, 1.0, 0.3, 0, yBase, 0, 0x3498db);

// Head
const head = createLimb(0.35, 0.35, 0.35, 0, yBase + 0.85, 0, 0xe8d5b7);

// Arms
const upperArmL = createLimb(0.2, 0.5, 0.2, -0.5, yBase + 0.25, 0, 0x2980b9);
const lowerArmL = createLimb(0.15, 0.5, 0.15, -0.5, yBase - 0.3, 0, 0xe8d5b7);
const upperArmR = createLimb(0.2, 0.5, 0.2, 0.5, yBase + 0.25, 0, 0x2980b9);
const lowerArmR = createLimb(0.15, 0.5, 0.15, 0.5, yBase - 0.3, 0, 0xe8d5b7);

// Legs
const upperLegL = createLimb(0.22, 0.6, 0.22, -0.15, yBase - 0.8, 0, 0x2c3e50);
const lowerLegL = createLimb(0.18, 0.55, 0.18, -0.15, yBase - 1.4, 0, 0x2c3e50);
const upperLegR = createLimb(0.22, 0.6, 0.22, 0.15, yBase - 0.8, 0, 0x2c3e50);
const lowerLegR = createLimb(0.18, 0.55, 0.18, 0.15, yBase - 1.4, 0, 0x2c3e50);

// Constraints (ball-socket joints)
function connectBodies(bodyA, bodyB, pivotA, pivotB) {
  const constraint = new CANNON.PointToPointConstraint(
    bodyA, pivotA, bodyB, pivotB, 1e6
  );
  world.addConstraint(constraint);
}

// Head to torso
connectBodies(
  torso, head,
  new CANNON.Vec3(0, 0.5, 0),
  new CANNON.Vec3(0, -0.175, 0)
);

// Upper arms to torso
connectBodies(
  torso, upperArmL,
  new CANNON.Vec3(-0.3, 0.4, 0),
  new CANNON.Vec3(0, 0.25, 0)
);
connectBodies(
  torso, upperArmR,
  new CANNON.Vec3(0.3, 0.4, 0),
  new CANNON.Vec3(0, 0.25, 0)
);

// Lower arms to upper arms (hinge - elbow)
const elbowL = new CANNON.HingeConstraint(upperArmL, lowerArmL, {
  pivotA: new CANNON.Vec3(0, -0.25, 0),
  pivotB: new CANNON.Vec3(0, 0.25, 0),
  axisA: new CANNON.Vec3(1, 0, 0),
  axisB: new CANNON.Vec3(1, 0, 0),
});
world.addConstraint(elbowL);

const elbowR = new CANNON.HingeConstraint(upperArmR, lowerArmR, {
  pivotA: new CANNON.Vec3(0, -0.25, 0),
  pivotB: new CANNON.Vec3(0, 0.25, 0),
  axisA: new CANNON.Vec3(1, 0, 0),
  axisB: new CANNON.Vec3(1, 0, 0),
});
world.addConstraint(elbowR);

// Upper legs to torso
connectBodies(
  torso, upperLegL,
  new CANNON.Vec3(-0.15, -0.5, 0),
  new CANNON.Vec3(0, 0.3, 0)
);
connectBodies(
  torso, upperLegR,
  new CANNON.Vec3(0.15, -0.5, 0),
  new CANNON.Vec3(0, 0.3, 0)
);

// Lower legs to upper legs (hinge - knee)
const kneeL = new CANNON.HingeConstraint(upperLegL, lowerLegL, {
  pivotA: new CANNON.Vec3(0, -0.3, 0),
  pivotB: new CANNON.Vec3(0, 0.275, 0),
  axisA: new CANNON.Vec3(1, 0, 0),
  axisB: new CANNON.Vec3(1, 0, 0),
});
world.addConstraint(kneeL);

const kneeR = new CANNON.HingeConstraint(upperLegR, lowerLegR, {
  pivotA: new CANNON.Vec3(0, -0.3, 0),
  pivotB: new CANNON.Vec3(0, 0.275, 0),
  axisA: new CANNON.Vec3(1, 0, 0),
  axisB: new CANNON.Vec3(1, 0, 0),
});
world.addConstraint(kneeR);

// Give an initial push
torso.applyImpulse(
  new CANNON.Vec3(3, 5, 2),
  new CANNON.Vec3(0.3, 0.5, 0)
);

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  world.fixedStep(1 / 60, clock.getDelta(), 3);

  for (const pair of pairs) {
    pair.mesh.position.copy(pair.body.position);
    pair.mesh.quaternion.copy(pair.body.quaternion);
  }

  controls.update();
  renderer.render(scene, camera);
}

animate();
```

### Example 2: Motorized Vehicle (Rapier)

```js
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

async function main() {
  await RAPIER.init();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x16213e);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 5, 10);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0x404060, 0.5));
  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(10, 20, 10);
  scene.add(light);

  const world = new RAPIER.World(new RAPIER.Vector3(0, -9.81, 0));

  // Ground
  const groundBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(RAPIER.ColliderDesc.cuboid(50, 0.1, 50).setFriction(0.8), groundBody);

  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(100, 0.2, 100),
    new THREE.MeshStandardMaterial({ color: 0x333344 })
  );
  scene.add(ground);

  // Car chassis
  const chassisDesc = RAPIER.RigidBodyDesc.dynamic()
    .setTranslation(0, 1.5, 0)
    .setLinearDamping(0.5)
    .setAngularDamping(2.0);
  const chassisBody = world.createRigidBody(chassisDesc);
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(0.8, 0.3, 1.5).setDensity(2.0).setFriction(0.3),
    chassisBody
  );

  const chassisMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.6, 3.0),
    new THREE.MeshStandardMaterial({ color: 0xe74c3c })
  );
  scene.add(chassisMesh);

  // Wheels
  const wheelRadius = 0.35;
  const wheelWidth = 0.2;
  const wheelPositions = [
    { x: -0.9, y: 0, z: 1.0, name: 'FL' },   // Front Left
    { x: 0.9, y: 0, z: 1.0, name: 'FR' },    // Front Right
    { x: -0.9, y: 0, z: -1.0, name: 'BL' },  // Back Left
    { x: 0.9, y: 0, z: -1.0, name: 'BR' },   // Back Right
  ];

  const wheels = [];
  const wheelJoints = [];

  for (const wp of wheelPositions) {
    const wheelDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(wp.x, 1.5 + wp.y, wp.z)
      .setAngularDamping(0.5);
    const wheelBody = world.createRigidBody(wheelDesc);

    // Cylinder collider rotated 90 degrees for wheel orientation
    world.createCollider(
      RAPIER.ColliderDesc.cylinder(wheelWidth / 2, wheelRadius)
        .setFriction(1.0)
        .setDensity(0.5)
        .setRotation({ x: 0, y: 0, z: Math.sin(Math.PI / 4), w: Math.cos(Math.PI / 4) }),
      wheelBody
    );

    const wheelMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 16),
      new THREE.MeshStandardMaterial({ color: 0x222222 })
    );
    wheelMesh.rotation.z = Math.PI / 2;
    const wheelGroup = new THREE.Group();
    wheelGroup.add(wheelMesh);
    scene.add(wheelGroup);

    // Revolute joint (wheel spins around its axle)
    const jointParams = RAPIER.JointData.revolute(
      new RAPIER.Vector3(wp.x, wp.y, wp.z),  // anchor on chassis
      new RAPIER.Vector3(0, 0, 0),            // anchor on wheel
      new RAPIER.Vector3(1, 0, 0)             // rotation axis (lateral)
    );
    const joint = world.createImpulseJoint(jointParams, chassisBody, wheelBody, true);

    wheels.push({ body: wheelBody, mesh: wheelGroup, name: wp.name });
    wheelJoints.push({ joint, name: wp.name });
  }

  // Input state
  const keys = {};
  document.addEventListener('keydown', (e) => { keys[e.code] = true; });
  document.addEventListener('keyup', (e) => { keys[e.code] = false; });

  const motorSpeed = 30;
  const motorDamping = 5.0;

  function animate() {
    requestAnimationFrame(animate);

    // Drive (rear wheels)
    let targetVelocity = 0;
    if (keys['KeyW'] || keys['ArrowUp']) targetVelocity = motorSpeed;
    if (keys['KeyS'] || keys['ArrowDown']) targetVelocity = -motorSpeed;

    for (const wj of wheelJoints) {
      if (wj.name === 'BL' || wj.name === 'BR') {
        wj.joint.configureMotorVelocity(targetVelocity, motorDamping);
      }
    }

    // Steering (apply torque to chassis)
    let steerTorque = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) steerTorque = 15;
    if (keys['KeyD'] || keys['ArrowRight']) steerTorque = -15;

    if (steerTorque !== 0) {
      chassisBody.addTorque(new RAPIER.Vector3(0, steerTorque, 0), true);
    }

    world.step();

    // Sync chassis
    const cPos = chassisBody.translation();
    const cRot = chassisBody.rotation();
    chassisMesh.position.set(cPos.x, cPos.y, cPos.z);
    chassisMesh.quaternion.set(cRot.x, cRot.y, cRot.z, cRot.w);

    // Sync wheels
    for (const w of wheels) {
      const pos = w.body.translation();
      const rot = w.body.rotation();
      w.mesh.position.set(pos.x, pos.y, pos.z);
      w.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);
    }

    // Camera follows car
    camera.position.set(cPos.x - 5, cPos.y + 4, cPos.z + 8);
    camera.lookAt(cPos.x, cPos.y, cPos.z);

    renderer.render(scene, camera);
  }

  animate();
}

main();
```

### Example 3: Pendulum Chain (cannon-es)

```js
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a1a);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 5, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;

scene.add(new THREE.AmbientLight(0x404060, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
world.solver.iterations = 20; // More iterations for chain stability

const pairs = [];

// Anchor (static body at the top)
const anchorBody = new CANNON.Body({
  type: CANNON.Body.STATIC,
  position: new CANNON.Vec3(0, 8, 0),
});
world.addBody(anchorBody);

const anchorMesh = new THREE.Mesh(
  new THREE.SphereGeometry(0.15, 16, 16),
  new THREE.MeshStandardMaterial({ color: 0xffffff })
);
anchorMesh.position.set(0, 8, 0);
scene.add(anchorMesh);

// Chain links
const linkCount = 8;
const linkLength = 0.8;
const linkRadius = 0.1;
let prevBody = anchorBody;

for (let i = 0; i < linkCount; i++) {
  const isLast = i === linkCount - 1;
  const mass = isLast ? 5 : 0.5; // Heavy ball at the end
  const radius = isLast ? 0.4 : linkRadius;

  const body = new CANNON.Body({
    mass,
    shape: new CANNON.Sphere(radius),
    position: new CANNON.Vec3(0, 8 - (i + 1) * linkLength, 0),
    linearDamping: 0.05,
    angularDamping: 0.1,
  });
  world.addBody(body);

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, isLast ? 32 : 12, isLast ? 32 : 12),
    new THREE.MeshStandardMaterial({
      color: isLast ? 0xe74c3c : 0x888888,
      metalness: isLast ? 0.6 : 0.2,
      roughness: isLast ? 0.2 : 0.8,
    })
  );
  scene.add(mesh);
  pairs.push({ body, mesh });

  // Distance constraint between consecutive links
  const constraint = new CANNON.DistanceConstraint(prevBody, body, linkLength);
  world.addConstraint(constraint);

  prevBody = body;
}

// Lines to visualize the chain
const lineGeometry = new THREE.BufferGeometry();
const linePositions = new Float32Array((linkCount + 1) * 3);
lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
const chainLine = new THREE.Line(
  lineGeometry,
  new THREE.LineBasicMaterial({ color: 0x666666 })
);
scene.add(chainLine);

// Click to apply impulse to the pendulum
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.domElement.addEventListener('click', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;

  // Apply impulse to the last link (the heavy ball)
  const lastBody = pairs[pairs.length - 1].body;
  lastBody.applyImpulse(
    new CANNON.Vec3((Math.random() - 0.5) * 20, 5, (Math.random() - 0.5) * 20),
    lastBody.position
  );
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  world.fixedStep(1 / 60, clock.getDelta(), 3);

  // Sync meshes
  for (const pair of pairs) {
    pair.mesh.position.copy(pair.body.position);
    pair.mesh.quaternion.copy(pair.body.quaternion);
  }

  // Update chain line
  const positions = chainLine.geometry.attributes.position.array;
  positions[0] = anchorBody.position.x;
  positions[1] = anchorBody.position.y;
  positions[2] = anchorBody.position.z;

  for (let i = 0; i < linkCount; i++) {
    positions[(i + 1) * 3] = pairs[i].body.position.x;
    positions[(i + 1) * 3 + 1] = pairs[i].body.position.y;
    positions[(i + 1) * 3 + 2] = pairs[i].body.position.z;
  }
  chainLine.geometry.attributes.position.needsUpdate = true;

  orbitControls.update();
  renderer.render(scene, camera);
}

animate();
```

## Best Practices

1. **Use hinge constraints for elbows and knees** -- they only allow rotation on one axis, preventing unrealistic bending. Use ball-socket for shoulders and hips where multi-axis rotation is needed.

2. **Increase solver iterations for constraint-heavy scenes**. Chains and ragdolls require 10-20+ iterations to prevent stretching. Default (10 for cannon-es, 4 for Rapier) may not be enough.

3. **Add damping to constrained bodies** to prevent jittering and oscillation. Angular damping of 0.3-0.8 helps joints settle naturally.

4. **Set reasonable max forces on constraints**. Too-high forces cause instability; too-low forces allow joints to separate under load.

5. **Use motors for powered joints** (wheels, robotic arms) rather than applying forces directly to bodies. Motors respect constraint limits and produce smoother motion.

6. **Test ragdolls by dropping them from height** onto a ground plane. If joints stretch or explode, increase solver iterations and add damping.

7. **Lock rotation axes** that should not rotate using Rapier's `lockRotations()` or individual axis locks, rather than fighting unwanted rotation with high angular damping.

## Common Pitfalls

1. **Constraint explosion**: Bodies connected by constraints launch apart violently. This usually means the bodies started overlapping or the solver iterations are too low. Ensure constraint anchors are properly positioned.

2. **Chain stretching**: Long chains of distance constraints stretch because the solver cannot fully resolve all constraints in one pass. Increase `world.solver.iterations`.

3. **Wrong pivot points**: Constraint pivots are in local coordinates of each body. A pivot of `(0, 0.5, 0)` is 0.5 units above the body's center, not 0.5 units in world space.

4. **Motor not working**: In cannon-es, you must call `hingeConstraint.enableMotor()` before `setMotorSpeed()`. In Rapier, motors are configured on the joint object returned by `createImpulseJoint()`.

5. **Bodies sleeping while constrained**: A sleeping body connected to an active body via constraint can cause instability. Use `body.wakeUp()` when activating connected systems, or increase sleep thresholds.

6. **Ragdoll limbs passing through each other**: By default, collision between constrained bodies may be disabled. In cannon-es, set `collideConnected: true` in the constraint options. In Rapier, use the last parameter of `createImpulseJoint`.

## Performance Considerations

- **Minimize constraint count**: Each constraint adds computational cost. A ragdoll with 10 joints is fine; 100 ragdolls simultaneously will be expensive.

- **Use fixed joints sparingly**: If two objects should never move relative to each other, consider making them a single compound body instead of two bodies with a fixed constraint.

- **Lower solver iterations for non-critical constraints**: Decorative chains can use fewer iterations than gameplay-critical joints.

- **Remove broken constraints**: If a constraint is no longer needed (e.g., a destroyed joint), remove it with `world.removeConstraint(constraint)` (cannon-es) or `world.removeJoint(joint)` (Rapier).

- **Profile constraint solver**: In complex scenes, the solver can take more time than broadphase or narrowphase. Monitor frame times and reduce constraint complexity if needed.

## References

- [cannon-es Constraints Example](https://github.com/pmndrs/cannon-es/blob/master/examples/constraints.html)
- [cannon-es HingeConstraint Docs](https://pmndrs.github.io/cannon-es/docs/classes/HingeConstraint.html)
- [cannon-es PointToPointConstraint Docs](https://pmndrs.github.io/cannon-es/docs/classes/PointToPointConstraint.html)
- [Rapier Joints Guide](https://rapier.rs/docs/user_guides/javascript/joints/)
- [Rapier Joint Constraints](https://rapier.rs/docs/user_guides/javascript/joint_constraints/)
- [SBCode - Rapier ImpulseJoint Motors](https://sbcode.net/threejs/physics-rapier-impulsejoint-motors/)
- [Rapier JointData API](https://rapier.rs/javascript3d/classes/JointData.html)

## Related Topics

- [Cannon-es Integration](./cannon-es-integration.md)
- [Rapier Physics](./rapier-physics.md)
- [Soft Body and Cloth](./soft-body-and-cloth.md)

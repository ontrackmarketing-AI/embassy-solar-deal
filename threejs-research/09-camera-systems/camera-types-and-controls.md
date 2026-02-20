# Camera Types and Controls
> Category: 09 - Camera Systems | Difficulty: Beginner | Three.js r170+

## Overview

Three.js ships with a variety of camera control add-ons that handle user input (mouse, touch, keyboard) and translate it into camera movement. These controls cover common interaction patterns from orbiting around a product to flying through a virtual world.

Choosing the right control type is one of the most impactful UX decisions in a 3D application. OrbitControls suits product configurators and model viewers; FlyControls enables exploration of large environments; PointerLockControls powers first-person experiences; and MapControls provides the familiar pan-and-zoom behavior users expect in mapping applications.

This guide covers all built-in control types, their configuration options, and patterns for building custom camera rigs that combine multiple control behaviors.

## Prerequisites

- Scene and renderer setup (see [Scene & Renderer Setup](../01-core-foundations/scene-renderer-setup.md))
- Camera fundamentals (see [Cameras and Projections](../01-core-foundations/cameras-and-projections.md))
- Basic understanding of event listeners and user input handling

## Core Concepts

### Importing Controls

All controls live in the `three/addons/controls/` path:

```js
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { FlyControls } from 'three/addons/controls/FlyControls.js';
import { FirstPersonControls } from 'three/addons/controls/FirstPersonControls.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { TrackballControls } from 'three/addons/controls/TrackballControls.js';
```

### OrbitControls

The most popular control type. The camera orbits around a target point with three interaction modes:
- **Left mouse / single finger**: Orbit (rotate around target)
- **Right mouse / two-finger swipe**: Pan (move target point)
- **Scroll wheel / pinch**: Zoom (move camera closer/farther)

```js
const controls = new OrbitControls(camera, renderer.domElement);

// Damping (inertia)
controls.enableDamping = true;
controls.dampingFactor = 0.05;

// Zoom limits
controls.minDistance = 2;
controls.maxDistance = 50;

// Rotation limits
controls.minPolarAngle = 0;                   // Don't go below ground
controls.maxPolarAngle = Math.PI / 2;         // Prevent flipping
controls.minAzimuthAngle = -Math.PI / 4;      // Limit horizontal rotation
controls.maxAzimuthAngle = Math.PI / 4;

// Pan limits
controls.enablePan = true;
controls.panSpeed = 0.8;
controls.screenSpacePanning = true;            // Pan in screen plane vs world XZ

// Auto-rotate
controls.autoRotate = true;
controls.autoRotateSpeed = 2.0;                // 30 seconds per revolution at 60fps

// Change the target (pivot point)
controls.target.set(0, 1, 0);
controls.update();

// Disable specific interactions
controls.enableRotate = true;
controls.enableZoom = true;
controls.enablePan = false;

// Listen for changes (e.g., to save camera state)
controls.addEventListener('change', () => {
  console.log('Camera moved');
});
```

**Important**: When `enableDamping` is true, you must call `controls.update()` in your animation loop.

### MapControls

`MapControls` is a variant of `OrbitControls` configured for top-down map-like navigation:
- **Left mouse**: Pan (instead of orbit)
- **Right mouse**: Orbit
- **Scroll wheel**: Zoom

```js
import { MapControls } from 'three/addons/controls/MapControls.js';

const controls = new MapControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.1;
controls.maxPolarAngle = Math.PI / 2.5;       // Prevent going too horizontal
controls.minDistance = 5;
controls.maxDistance = 100;
controls.screenSpacePanning = false;            // Pan on XZ plane
```

### TrackballControls

Similar to OrbitControls but without the constraint that keeps the camera's up vector aligned with Y. This allows full 360-degree rotation without pole constraints.

```js
import { TrackballControls } from 'three/addons/controls/TrackballControls.js';

const controls = new TrackballControls(camera, renderer.domElement);
controls.rotateSpeed = 2.0;
controls.zoomSpeed = 1.2;
controls.panSpeed = 0.8;
controls.dynamicDampingFactor = 0.2;
controls.minDistance = 1;
controls.maxDistance = 100;

// Must call update with no arguments (does not need damping flag)
// TrackballControls always requires update() in the loop
```

Use case: Scientific visualization, molecule viewers, 3D editors where unrestricted rotation is needed.

### FlyControls

Simulates spacecraft-like movement with six degrees of freedom. Uses keyboard (WASDRF) for movement and mouse for steering.

```js
import { FlyControls } from 'three/addons/controls/FlyControls.js';

const controls = new FlyControls(camera, renderer.domElement);
controls.movementSpeed = 10;
controls.rollSpeed = Math.PI / 6;
controls.dragToLook = true;                    // Must hold mouse to look
controls.autoForward = false;

// FlyControls requires delta time in update()
const clock = new THREE.Clock();

function animate() {
  const delta = clock.getDelta();
  controls.update(delta);                      // Pass delta time!
  renderer.render(scene, camera);
}
```

Controls:
- **W/S**: Forward/backward
- **A/D**: Strafe left/right
- **R/F**: Up/down
- **Mouse**: Look direction (or drag when `dragToLook: true`)

### FirstPersonControls

Similar to FlyControls but movement is constrained to the XZ plane (no roll), making it feel more like an FPS game.

```js
import { FirstPersonControls } from 'three/addons/controls/FirstPersonControls.js';

const controls = new FirstPersonControls(camera, renderer.domElement);
controls.movementSpeed = 5;
controls.lookSpeed = 0.1;
controls.lookVertical = true;
controls.constrainVertical = true;
controls.verticalMin = Math.PI / 4;
controls.verticalMax = Math.PI * 3 / 4;

const clock = new THREE.Clock();

function animate() {
  controls.update(clock.getDelta());           // Requires delta time
  renderer.render(scene, camera);
}
```

### PointerLockControls

Uses the browser's Pointer Lock API to capture the mouse cursor, providing a true first-person look experience. Mouse movement directly controls camera pitch and yaw without a visible cursor.

```js
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const controls = new PointerLockControls(camera, document.body);
scene.add(controls.object);

// Click to activate pointer lock
document.addEventListener('click', () => {
  controls.lock();
});

controls.addEventListener('lock', () => {
  console.log('Pointer locked - controls active');
});

controls.addEventListener('unlock', () => {
  console.log('Pointer unlocked - show menu');
});

// Movement (PointerLockControls only handles look, not movement)
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const keys = { forward: false, backward: false, left: false, right: false };

document.addEventListener('keydown', (e) => {
  switch (e.code) {
    case 'KeyW': case 'ArrowUp':    keys.forward = true; break;
    case 'KeyS': case 'ArrowDown':  keys.backward = true; break;
    case 'KeyA': case 'ArrowLeft':  keys.left = true; break;
    case 'KeyD': case 'ArrowRight': keys.right = true; break;
  }
});

document.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW': case 'ArrowUp':    keys.forward = false; break;
    case 'KeyS': case 'ArrowDown':  keys.backward = false; break;
    case 'KeyA': case 'ArrowLeft':  keys.left = false; break;
    case 'KeyD': case 'ArrowRight': keys.right = false; break;
  }
});

const clock = new THREE.Clock();
const moveSpeed = 25.0;

function animate() {
  const delta = clock.getDelta();

  if (controls.isLocked) {
    direction.z = Number(keys.forward) - Number(keys.backward);
    direction.x = Number(keys.right) - Number(keys.left);
    direction.normalize();

    if (keys.forward || keys.backward) {
      controls.moveForward(direction.z * moveSpeed * delta);
    }
    if (keys.left || keys.right) {
      controls.moveRight(direction.x * moveSpeed * delta);
    }
  }

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
```

### Third-Party: camera-controls

The `camera-controls` library by yomotsu is a popular alternative to OrbitControls that provides smooth transitions, saved camera states, and more features:

```js
import CameraControls from 'camera-controls';

// Must install the clock dependency
CameraControls.install({ THREE });

const controls = new CameraControls(camera, renderer.domElement);

// Smooth transition to a new position
controls.setLookAt(5, 3, 5, 0, 0, 0, true); // true = animate

// Save and restore states
controls.saveState();
controls.reset(true); // Animate back to saved state

// Fit object in view
const box = new THREE.Box3().setFromObject(mesh);
controls.fitToBox(box, true);

const clock = new THREE.Clock();
function animate() {
  controls.update(clock.getDelta());
  renderer.render(scene, camera);
}
```

## Complete Code Examples

### Example 1: OrbitControls Product Viewer

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf0f0f0);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(3, 2, 4);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

// Product (placeholder)
const product = new THREE.Group();
const body = new THREE.Mesh(
  new THREE.CylinderGeometry(0.5, 0.6, 1.5, 32),
  new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.8, roughness: 0.2 })
);
product.add(body);

const cap = new THREE.Mesh(
  new THREE.SphereGeometry(0.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.1 })
);
cap.position.y = 0.75;
product.add(cap);
scene.add(product);

// Ground
const groundGeo = new THREE.CircleGeometry(5, 64);
const groundMat = new THREE.MeshStandardMaterial({ color: 0xe0e0e0 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.75;
scene.add(ground);

// Lighting
scene.add(new THREE.AmbientLight(0xffffff, 0.4));
const key = new THREE.DirectionalLight(0xffffff, 1.2);
key.position.set(3, 5, 4);
scene.add(key);
const fill = new THREE.DirectionalLight(0x8888ff, 0.3);
fill.position.set(-3, 3, -2);
scene.add(fill);

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 0.3, 0);
controls.minDistance = 2;
controls.maxDistance = 10;
controls.maxPolarAngle = Math.PI / 2;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.0;

// Stop auto-rotate when user interacts
controls.addEventListener('start', () => {
  controls.autoRotate = false;
});

function animate() {
  controls.update();
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
```

### Example 2: First-Person Walker with PointerLockControls

```js
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 10, 50);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.y = 1.7; // Eye height

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x558833 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Random boxes as obstacles
for (let i = 0; i < 30; i++) {
  const h = Math.random() * 3 + 0.5;
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1, h, 1),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(Math.random(), 0.6, 0.5),
    })
  );
  box.position.set(
    (Math.random() - 0.5) * 40,
    h / 2,
    (Math.random() - 0.5) * 40
  );
  box.castShadow = true;
  scene.add(box);
}

// Lighting
scene.add(new THREE.AmbientLight(0xffffff, 0.5));
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.position.set(10, 20, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

// Controls
const controls = new PointerLockControls(camera, document.body);

// UI overlay
const overlay = document.createElement('div');
overlay.innerHTML = '<h2>Click to start</h2><p>WASD to move, Mouse to look, ESC to exit</p>';
overlay.style.cssText = `
  position: absolute; top: 0; left: 0; width: 100%; height: 100%;
  display: flex; flex-direction: column; justify-content: center;
  align-items: center; color: white; background: rgba(0,0,0,0.5);
  cursor: pointer; font-family: sans-serif;
`;
document.body.appendChild(overlay);

overlay.addEventListener('click', () => controls.lock());
controls.addEventListener('lock', () => { overlay.style.display = 'none'; });
controls.addEventListener('unlock', () => { overlay.style.display = 'flex'; });

// Movement
const moveState = { forward: false, backward: false, left: false, right: false };

document.addEventListener('keydown', (e) => {
  switch (e.code) {
    case 'KeyW': moveState.forward = true; break;
    case 'KeyS': moveState.backward = true; break;
    case 'KeyA': moveState.left = true; break;
    case 'KeyD': moveState.right = true; break;
  }
});

document.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW': moveState.forward = false; break;
    case 'KeyS': moveState.backward = false; break;
    case 'KeyA': moveState.left = false; break;
    case 'KeyD': moveState.right = false; break;
  }
});

const speed = 8;
const clock = new THREE.Clock();

function animate() {
  const delta = clock.getDelta();

  if (controls.isLocked) {
    const moveDistance = speed * delta;

    if (moveState.forward) controls.moveForward(moveDistance);
    if (moveState.backward) controls.moveForward(-moveDistance);
    if (moveState.right) controls.moveRight(moveDistance);
    if (moveState.left) controls.moveRight(-moveDistance);

    // Keep camera at eye height
    camera.position.y = 1.7;
  }

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
```

### Example 3: Custom Camera Rig (Third-Person Follow)

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Character placeholder
const character = new THREE.Group();
const torso = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.3, 0.8, 8, 16),
  new THREE.MeshStandardMaterial({ color: 0x4488ff })
);
torso.position.y = 0.9;
character.add(torso);

// Direction indicator
const nose = new THREE.Mesh(
  new THREE.ConeGeometry(0.15, 0.3, 8),
  new THREE.MeshStandardMaterial({ color: 0xff4444 })
);
nose.rotation.x = -Math.PI / 2;
nose.position.set(0, 1.0, 0.4);
character.add(nose);

scene.add(character);
scene.add(new THREE.GridHelper(50, 50, 0x333333, 0x222222));
scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 0.8).translateY(5).translateX(3));

// Camera rig parameters
const cameraRig = {
  offset: new THREE.Vector3(0, 3, 5),    // Behind and above character
  lookOffset: new THREE.Vector3(0, 1, 0), // Look at character's head
  smoothSpeed: 5,
  currentPos: new THREE.Vector3(),
  currentLookAt: new THREE.Vector3(),
};

// Initialize camera position
cameraRig.currentPos.copy(character.position).add(cameraRig.offset);
camera.position.copy(cameraRig.currentPos);

// Input
const keys = {};
let mouseX = 0;
window.addEventListener('keydown', (e) => { keys[e.code] = true; });
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('mousemove', (e) => {
  mouseX += e.movementX * 0.003;
});

const clock = new THREE.Clock();
const charSpeed = 5;

function animate() {
  const delta = clock.getDelta();

  // Character movement
  const moveDir = new THREE.Vector3();
  if (keys['KeyW']) moveDir.z -= 1;
  if (keys['KeyS']) moveDir.z += 1;
  if (keys['KeyA']) moveDir.x -= 1;
  if (keys['KeyD']) moveDir.x += 1;

  if (moveDir.lengthSq() > 0) {
    moveDir.normalize();
    // Rotate movement relative to camera angle
    moveDir.applyAxisAngle(new THREE.Vector3(0, 1, 0), mouseX);
    character.position.add(moveDir.multiplyScalar(charSpeed * delta));

    // Face movement direction
    const angle = Math.atan2(moveDir.x, moveDir.z);
    character.rotation.y = angle;
  }

  // Camera follow
  const rotatedOffset = cameraRig.offset.clone()
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), mouseX);
  const desiredPos = character.position.clone().add(rotatedOffset);
  const desiredLookAt = character.position.clone().add(cameraRig.lookOffset);

  // Smooth interpolation
  cameraRig.currentPos.lerp(desiredPos, 1 - Math.exp(-cameraRig.smoothSpeed * delta));
  cameraRig.currentLookAt.lerp(desiredLookAt, 1 - Math.exp(-cameraRig.smoothSpeed * delta));

  camera.position.copy(cameraRig.currentPos);
  camera.lookAt(cameraRig.currentLookAt);

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
```

## Best Practices

1. **Always enable damping for OrbitControls** with `enableDamping: true` and call `controls.update()` in the animation loop. This provides smooth, professional-feeling interaction.

2. **Set appropriate min/max distances** to prevent users from zooming inside objects or losing the scene entirely.

3. **Constrain polar angle** with `maxPolarAngle = Math.PI / 2` to prevent the camera from going below the ground plane.

4. **Dispose controls when switching** between control types: `controls.dispose()` removes all event listeners.

5. **Use `screenSpacePanning = true`** (default in recent Three.js) for intuitive panning behavior. Setting it to false pans in the world XZ plane, which suits map-like navigation.

6. **For FlyControls and FirstPersonControls**, always pass `clock.getDelta()` to `update()`. These controls are frame-rate dependent without delta time.

7. **Store and restore camera state** for user experience: save `camera.position`, `camera.quaternion`, and `controls.target` to localStorage.

## Common Pitfalls

1. **Not calling `controls.update()`** in the animation loop. Without this, damping and auto-rotation do not work, and the view may not update after programmatic camera changes.

2. **Calling `clock.getDelta()` elsewhere** before FlyControls/FirstPersonControls get it. Delta should only be read once per frame.

3. **Forgetting `controls.dispose()`** when removing controls. Lingering event listeners cause memory leaks and ghost interactions.

4. **Conflicting controls**: Do not attach two control types to the same canvas simultaneously. Dispose one before creating another.

5. **PointerLockControls only handles look**: You must implement movement (WASD) yourself. The control only manages camera rotation via mouse movement.

6. **TrackballControls losing orientation**: Unlike OrbitControls, TrackballControls does not maintain the camera's up vector. The scene can appear upside-down, which is confusing for non-technical users.

## Performance Considerations

- **OrbitControls with damping** continues to call `update()` even when the user is not interacting. Consider using the `change` event to trigger renders only when needed (on-demand rendering).
- **PointerLockControls** has minimal overhead since it only processes mouse movement events when locked.
- **Raycasting for collision** in first-person controls should use spatial indices (BVH, Octree) rather than testing every mesh.
- **On mobile**, OrbitControls and MapControls automatically handle touch events. Avoid adding redundant touch listeners.

```js
// On-demand rendering with OrbitControls
let needsRender = true;

controls.addEventListener('change', () => {
  needsRender = true;
});

function animate() {
  if (needsRender) {
    renderer.render(scene, camera);
    needsRender = false;
  }
  // Note: do not use this pattern with damping enabled
  // Damping requires continuous update calls
}
```

## References

- [Three.js OrbitControls Documentation](https://threejs.org/docs/#examples/en/controls/OrbitControls)
- [Three.js PointerLockControls Documentation](https://threejs.org/docs/#examples/en/controls/PointerLockControls)
- [Three.js FlyControls Documentation](https://threejs.org/docs/#examples/en/controls/FlyControls)
- [camera-controls Library](https://github.com/yomotsu/camera-controls)
- [Camera Control Mastery - sangmin.fr](https://sangmin.fr/blog/threejs-camera-controls/)
- [Discover three.js - Camera Controls](https://discoverthreejs.com/book/first-steps/camera-controls/)
- [Drei Controls Documentation](https://drei.docs.pmnd.rs/controls/introduction)

## Related Topics

- [Cameras and Projections](../01-core-foundations/cameras-and-projections.md)
- [Cinematic Camera Paths](./cinematic-camera-paths.md)
- [Depth of Field and Motion Blur](./depth-of-field-and-motion-blur.md)
- [Coordinate Systems](../01-core-foundations/coordinate-systems.md)

# Orbit, Fly, and Pointer Controls
> Category: 13 - Interaction and Raycasting | Difficulty: Intermediate | Three.js r170+

## Overview

Camera controls are the primary way users navigate and explore 3D scenes. Three.js provides several built-in control implementations through its examples/addons module, each designed for different use cases. `OrbitControls` is the most common, offering intuitive rotate-pan-zoom for inspecting objects. `FlyControls` enables flight-simulator-style navigation for large environments. `PointerLockControls` provides first-person shooter (FPS) movement by locking the cursor and tracking raw mouse delta. Additional options include `TrackballControls` for unconstrained rotation and `MapControls` for top-down navigation.

Choosing the right control scheme significantly impacts user experience. An architectural visualization benefits from smooth orbital inspection, while a 3D game needs responsive first-person movement. This guide covers each control type in depth, including configuration, customization, and how to build your own controls from scratch.

Understanding the trade-offs -- damping vs. responsiveness, constraint limits vs. freedom, touch compatibility vs. precision -- is key to delivering the right navigation feel for your application.

## Prerequisites

- Basic Three.js scene with a camera and renderer
- Understanding of `PerspectiveCamera` and `OrthographicCamera`
- Familiarity with quaternion and euler rotation concepts (helpful but not required)
- Knowledge of the animation loop and `requestAnimationFrame`
- Understanding of DOM events (pointer, keyboard)

## Core Concepts

### OrbitControls Deep Dive

OrbitControls is the most widely used camera control in Three.js. It orbits around a target point, panning the view and zooming in/out. The camera always looks at the target.

```js
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const controls = new OrbitControls(camera, renderer.domElement);
```

#### Damping (Inertia)

Damping creates a smooth deceleration effect when the user releases the mouse. This feels more natural but requires calling `controls.update()` in the animation loop:

```js
controls.enableDamping = true;
controls.dampingFactor = 0.05; // Lower = smoother but slower to stop

function animate() {
  requestAnimationFrame(animate);
  controls.update(); // Required when damping is enabled
  renderer.render(scene, camera);
}
```

#### Rotation and Zoom Limits

Constraining the camera prevents users from reaching disorienting angles or zooming too close/far:

```js
// Vertical rotation limits (radians)
controls.minPolarAngle = 0;                 // Don't go above top (0 = straight down)
controls.maxPolarAngle = Math.PI / 2;       // Don't go below horizon

// Horizontal rotation limits
controls.minAzimuthAngle = -Math.PI / 4;    // -45 degrees
controls.maxAzimuthAngle = Math.PI / 4;     // +45 degrees

// Zoom/dolly limits (PerspectiveCamera)
controls.minDistance = 2;
controls.maxDistance = 50;

// Zoom limits (OrthographicCamera)
controls.minZoom = 0.5;
controls.maxZoom = 5;

// Pan limits (restrict how far the target can move)
controls.maxPan = new THREE.Vector3(10, 10, 10);  // Not built-in; see below
```

To limit panning range, listen for the `change` event:

```js
controls.addEventListener('change', () => {
  controls.target.clamp(
    new THREE.Vector3(-10, 0, -10),
    new THREE.Vector3(10, 5, 10)
  );
});
```

#### Auto-Rotate

Auto-rotation slowly orbits the camera around the target, useful for product showcases:

```js
controls.autoRotate = true;
controls.autoRotateSpeed = 2.0; // Default is 2.0 (30 seconds per orbit at 60fps)

// Stop auto-rotate when user interacts
controls.addEventListener('start', () => {
  controls.autoRotate = false;
});
```

#### Disabling Features

```js
controls.enableRotate = false;  // Disable orbiting
controls.enablePan = false;     // Disable panning
controls.enableZoom = false;    // Disable zooming

// Mouse button mapping
controls.mouseButtons = {
  LEFT: THREE.MOUSE.ROTATE,
  MIDDLE: THREE.MOUSE.DOLLY,
  RIGHT: THREE.MOUSE.PAN,
};

// Touch mapping
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN,
};
```

#### Programmatic Camera Movement

```js
// Move to a new target with smooth transition
function focusOnObject(object) {
  const targetPosition = object.position.clone();

  // Animate target
  const startTarget = controls.target.clone();
  const startPosition = camera.position.clone();
  const endPosition = targetPosition.clone().add(new THREE.Vector3(3, 2, 3));

  let t = 0;
  function animateTransition() {
    t += 0.02;
    if (t > 1) t = 1;

    const ease = t * t * (3 - 2 * t); // smoothstep
    controls.target.lerpVectors(startTarget, targetPosition, ease);
    camera.position.lerpVectors(startPosition, endPosition, ease);

    if (t < 1) requestAnimationFrame(animateTransition);
  }
  animateTransition();
}
```

### TrackballControls

TrackballControls allow unconstrained rotation -- the camera can rotate past the poles without gimbal-locking at the top/bottom. Unlike OrbitControls, there is no "up" direction maintained.

```js
import { TrackballControls } from 'three/examples/jsm/controls/TrackballControls.js';

const controls = new TrackballControls(camera, renderer.domElement);
controls.rotateSpeed = 2.0;
controls.zoomSpeed = 1.2;
controls.panSpeed = 0.8;

// Enable inertia / static movement
controls.staticMoving = false;    // false = inertia enabled
controls.dynamicDampingFactor = 0.2;

// Zoom limits
controls.minDistance = 1;
controls.maxDistance = 100;

// Must call update() in animation loop
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
```

Best for: scientific visualization, model inspection where any viewing angle is valid, CAD applications.

### FlyControls

FlyControls simulate a flight camera where the user controls pitch, yaw, and forward/backward movement. Movement is controlled via keyboard (WASD or arrow keys) and mouse look:

```js
import { FlyControls } from 'three/examples/jsm/controls/FlyControls.js';

const clock = new THREE.Clock();

const controls = new FlyControls(camera, renderer.domElement);
controls.movementSpeed = 10;
controls.rollSpeed = Math.PI / 6;
controls.dragToLook = true;     // Only look when dragging (not auto)
controls.autoForward = false;   // Don't move forward automatically

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  controls.update(delta); // Requires delta time
  renderer.render(scene, camera);
}
```

Key differences from OrbitControls:
- No fixed target point; the camera moves freely in space
- Uses keyboard for movement (W/A/S/D or arrow keys)
- Mouse controls the look direction
- Requires delta time for frame-rate-independent movement
- Best for large outdoor scenes, architectural walkthroughs, space exploration

### PointerLockControls (First-Person Shooter)

PointerLockControls use the browser's Pointer Lock API to capture the mouse, hiding the cursor and providing unlimited mouse movement for FPS-style look-around. Movement must be implemented separately:

```js
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

const controls = new PointerLockControls(camera, renderer.domElement);

// Add camera to scene (PointerLockControls manages the camera object)
scene.add(controls.object);

// Click to lock pointer
renderer.domElement.addEventListener('click', () => {
  controls.lock();
});

controls.addEventListener('lock', () => {
  console.log('Pointer locked - game mode active');
  // Hide menu/UI overlay
});

controls.addEventListener('unlock', () => {
  console.log('Pointer unlocked - show menu');
  // Show menu/UI overlay
});

// Movement with keyboard
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const keys = { forward: false, backward: false, left: false, right: false };

document.addEventListener('keydown', (event) => {
  switch (event.code) {
    case 'KeyW': case 'ArrowUp':    keys.forward = true; break;
    case 'KeyS': case 'ArrowDown':  keys.backward = true; break;
    case 'KeyA': case 'ArrowLeft':  keys.left = true; break;
    case 'KeyD': case 'ArrowRight': keys.right = true; break;
  }
});

document.addEventListener('keyup', (event) => {
  switch (event.code) {
    case 'KeyW': case 'ArrowUp':    keys.forward = false; break;
    case 'KeyS': case 'ArrowDown':  keys.backward = false; break;
    case 'KeyA': case 'ArrowLeft':  keys.left = false; break;
    case 'KeyD': case 'ArrowRight': keys.right = false; break;
  }
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  if (controls.isLocked) {
    const delta = clock.getDelta();
    const speed = 25.0;

    // Deceleration
    velocity.x -= velocity.x * 10.0 * delta;
    velocity.z -= velocity.z * 10.0 * delta;

    // Direction from key presses
    direction.z = Number(keys.forward) - Number(keys.backward);
    direction.x = Number(keys.right) - Number(keys.left);
    direction.normalize();

    if (keys.forward || keys.backward) velocity.z -= direction.z * speed * delta;
    if (keys.left || keys.right) velocity.x -= direction.x * speed * delta;

    controls.moveRight(-velocity.x * delta);
    controls.moveForward(-velocity.z * delta);
  }

  renderer.render(scene, camera);
}

animate();
```

### MapControls

MapControls is a variant of OrbitControls optimized for top-down map/terrain navigation. Left mouse button pans (instead of rotates), right button rotates, and scroll zooms:

```js
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';

const controls = new MapControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.screenSpacePanning = false; // Pan parallel to ground
controls.maxPolarAngle = Math.PI / 2.5; // Prevent going below terrain

// Zoom limits
controls.minDistance = 5;
controls.maxDistance = 500;
```

## Complete Code Examples

### Example 1: Switchable Controls Demo

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FlyControls } from 'three/examples/jsm/controls/FlyControls.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 50, 200);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 5, 20);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Environment
scene.add(new THREE.AmbientLight(0x404040));
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.position.set(50, 50, 50);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({ color: 0x228B22 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Scatter some objects
for (let i = 0; i < 50; i++) {
  const h = 1 + Math.random() * 5;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, h, 8),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(Math.random(), 0.6, 0.4)
    })
  );
  mesh.position.set(
    (Math.random() - 0.5) * 80,
    h / 2,
    (Math.random() - 0.5) * 80
  );
  scene.add(mesh);
}

// Controls
let activeControls = null;
const clock = new THREE.Clock();

const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;
orbitControls.enabled = false;

const flyControls = new FlyControls(camera, renderer.domElement);
flyControls.movementSpeed = 15;
flyControls.rollSpeed = Math.PI / 12;
flyControls.dragToLook = true;

const fpControls = new PointerLockControls(camera, renderer.domElement);
scene.add(fpControls.object);

function setControls(type) {
  // Disable all
  orbitControls.enabled = false;
  flyControls.dispose();

  switch (type) {
    case 'orbit':
      orbitControls.enabled = true;
      activeControls = 'orbit';
      break;
    case 'fly':
      activeControls = 'fly';
      break;
    case 'fps':
      fpControls.lock();
      activeControls = 'fps';
      break;
  }
  console.log(`Switched to ${type} controls`);
}

// Keyboard shortcuts to switch
document.addEventListener('keydown', (event) => {
  switch (event.key) {
    case '1': setControls('orbit'); break;
    case '2': setControls('fly'); break;
    case '3': setControls('fps'); break;
  }
});

// Start with orbit
setControls('orbit');

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();

  if (activeControls === 'orbit') {
    orbitControls.update();
  } else if (activeControls === 'fly') {
    flyControls.update(delta);
  }
  // PointerLockControls handles its own updates via events

  renderer.render(scene, camera);
}

animate();
```

### Example 2: OrbitControls with Auto-Rotate Product Showcase

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(3, 2, 3);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
document.body.appendChild(renderer.domElement);

// Lighting for product showcase
const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
keyLight.position.set(5, 5, 5);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x8888ff, 0.5);
fillLight.position.set(-5, 3, -5);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xff8800, 0.3);
rimLight.position.set(0, -3, -5);
scene.add(rimLight);

// Product (a stand-in geometric shape)
const product = new THREE.Group();

const body = new THREE.Mesh(
  new THREE.CylinderGeometry(0.8, 1, 1.5, 64),
  new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.9, roughness: 0.1 })
);
product.add(body);

const top = new THREE.Mesh(
  new THREE.SphereGeometry(0.8, 64, 64, 0, Math.PI * 2, 0, Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.9, roughness: 0.1 })
);
top.position.y = 0.75;
product.add(top);

scene.add(product);

// Platform
const platform = new THREE.Mesh(
  new THREE.CylinderGeometry(1.5, 1.5, 0.1, 64),
  new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.5, roughness: 0.3 })
);
platform.position.y = -0.8;
scene.add(platform);

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.5;

// Constrain for product viewing
controls.minDistance = 2;
controls.maxDistance = 8;
controls.minPolarAngle = Math.PI / 6;    // Don't look from directly above
controls.maxPolarAngle = Math.PI / 2.2;  // Don't look from below
controls.enablePan = false;              // No panning in product view

// Pause auto-rotate when user interacts, resume after timeout
let interactionTimeout = null;

controls.addEventListener('start', () => {
  controls.autoRotate = false;
  if (interactionTimeout) clearTimeout(interactionTimeout);
});

controls.addEventListener('end', () => {
  interactionTimeout = setTimeout(() => {
    controls.autoRotate = true;
  }, 3000); // Resume after 3 seconds of inactivity
});

function animate() {
  requestAnimationFrame(animate);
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

### Example 3: Custom Minimal Control Implementation

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0x404040));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0x00ff00 })
);
scene.add(cube);

// Custom orbit control
class SimpleOrbitControl {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.target = new THREE.Vector3(0, 0, 0);

    this.spherical = new THREE.Spherical();
    this.sphericalDelta = new THREE.Spherical();

    this.rotateSpeed = 1.0;
    this.zoomSpeed = 1.0;

    this.isDragging = false;
    this.previousMouse = new THREE.Vector2();

    // Compute initial spherical coords
    const offset = new THREE.Vector3().subVectors(camera.position, this.target);
    this.spherical.setFromVector3(offset);

    this._bindEvents();
  }

  _bindEvents() {
    this.domElement.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.previousMouse.set(e.clientX, e.clientY);
    });

    this.domElement.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;

      const deltaX = e.clientX - this.previousMouse.x;
      const deltaY = e.clientY - this.previousMouse.y;

      // Horizontal rotation (azimuth)
      this.sphericalDelta.theta -= (deltaX / this.domElement.clientWidth) * Math.PI * this.rotateSpeed;
      // Vertical rotation (polar)
      this.sphericalDelta.phi -= (deltaY / this.domElement.clientHeight) * Math.PI * this.rotateSpeed;

      this.previousMouse.set(e.clientX, e.clientY);
    });

    this.domElement.addEventListener('pointerup', () => {
      this.isDragging = false;
    });

    this.domElement.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.deltaY > 0) {
        this.spherical.radius *= (1 + 0.05 * this.zoomSpeed);
      } else {
        this.spherical.radius *= (1 - 0.05 * this.zoomSpeed);
      }
      this.spherical.radius = Math.max(1, Math.min(50, this.spherical.radius));
    }, { passive: false });
  }

  update() {
    // Apply delta
    this.spherical.theta += this.sphericalDelta.theta;
    this.spherical.phi += this.sphericalDelta.phi;

    // Clamp polar angle
    this.spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, this.spherical.phi));

    // Convert spherical to cartesian and set camera position
    const offset = new THREE.Vector3().setFromSpherical(this.spherical);
    this.camera.position.copy(this.target).add(offset);
    this.camera.lookAt(this.target);

    // Decay delta (damping)
    this.sphericalDelta.theta *= 0.85;
    this.sphericalDelta.phi *= 0.85;
  }
}

const customControls = new SimpleOrbitControl(camera, renderer.domElement);

function animate() {
  requestAnimationFrame(animate);
  customControls.update();
  renderer.render(scene, camera);
}

animate();
```

## Best Practices

1. **Always call `controls.update()`** in the animation loop when using damping, auto-rotate, or FlyControls. Without it, these features will not work.

2. **Set appropriate constraints** for your use case. Product viewers should limit polar angle to prevent ground views. Map views should restrict zoom range.

3. **Use `enableDamping`** for a polished feel. A `dampingFactor` between 0.03 and 0.1 gives good results for most applications.

4. **Dispose controls when switching** between control types to prevent memory leaks and conflicting event listeners. Call `controls.dispose()`.

5. **Pass `renderer.domElement`** as the second argument, not `document.body`. This ensures events are scoped to the canvas and don't interfere with other UI elements.

6. **Handle window resize** by updating the camera aspect ratio and renderer size. OrbitControls automatically adapts; FlyControls may need re-initialization.

7. **Combine with `controls.saveState()` and `controls.reset()`** to provide a "reset view" button. Call `saveState()` after initial setup.

## Common Pitfalls

1. **Damping enabled but `update()` not called**: The scene appears frozen or laggy. Damping requires per-frame updates even when the user is not interacting.

2. **FlyControls without delta time**: Passing a fixed value instead of `clock.getDelta()` causes frame-rate-dependent movement speed. Always use a `THREE.Clock`.

3. **PointerLockControls require user gesture**: Browsers require a user interaction (click) before locking the pointer. You cannot lock the pointer on page load.

4. **Multiple controls fighting**: If you have both OrbitControls and DragControls, their event handlers conflict. Disable one when the other is active.

5. **OrbitControls panning direction feels wrong**: Set `controls.screenSpacePanning = true` for screen-aligned panning (default) or `false` for ground-aligned panning.

6. **Controls target not matching camera lookAt**: If you set `camera.lookAt(point)` without also setting `controls.target.copy(point)`, the controls will snap the view on the first interaction.

## Performance Considerations

- OrbitControls with damping forces continuous rendering even when the scene is static. Consider stopping the render loop when `controls.dispatchEvent({type: 'change'})` stops firing.

- FlyControls should use `requestAnimationFrame` with delta time, not `setInterval`, to maintain smooth frame pacing.

- For very complex scenes, only render on `controls.addEventListener('change', render)` instead of continuously, unless damping or animation is needed.

- PointerLockControls are very lightweight since they only respond to mouse events and do not perform raycasting.

## References

- [Three.js OrbitControls Documentation](https://threejs.org/docs/#examples/en/controls/OrbitControls)
- [Three.js FlyControls Documentation](https://threejs.org/docs/#examples/en/controls/FlyControls)
- [Three.js PointerLockControls Documentation](https://threejs.org/docs/#examples/en/controls/PointerLockControls)
- [Three.js TrackballControls Documentation](https://threejs.org/docs/#examples/en/controls/TrackballControls)
- [Three.js MapControls Documentation](https://threejs.org/docs/#examples/en/controls/MapControls)
- [SBCode - OrbitControls Tutorial](https://sbcode.net/threejs/orbit-controls/)
- [SBCode - PointerLockControls](https://sbcode.net/threejs/pointerlock-controls/)
- [camera-controls library](https://github.com/yomotsu/camera-controls)
- [Discover Three.js - Camera Controls Plugin](https://discoverthreejs.com/book/first-steps/camera-controls/)

## Related Topics

- [Raycasting Fundamentals](./raycasting-fundamentals.md)
- [Object Selection and Drag](./object-selection-and-drag.md)
- [Touch and Mobile Input](./touch-and-mobile-input.md)

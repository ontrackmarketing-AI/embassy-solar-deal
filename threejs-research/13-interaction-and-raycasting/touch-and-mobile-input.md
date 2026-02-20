# Touch and Mobile Input
> Category: 13 - Interaction and Raycasting | Difficulty: Advanced | Three.js r170+

## Overview

Mobile devices present unique challenges for 3D web applications. Users interact through touch gestures instead of mouse clicks, screens are smaller, and performance budgets are tighter. Three.js provides built-in touch support through its control classes, but many applications need custom gesture handling -- pinch-to-zoom, two-finger rotation, swipe navigation, long-press selection, and more.

Touch input differs fundamentally from mouse input: touch supports multitouch (multiple simultaneous contact points), has no hover state, and gestures involve complex combinations of touches over time. The Pointer Events API unifies mouse and touch into a single event model, but multi-touch gestures like pinch and rotate still require tracking multiple contact points simultaneously.

Libraries like Hammer.js provide higher-level gesture recognition, abstracting raw touch events into semantic gestures (tap, swipe, pinch, rotate). Understanding when to use built-in Three.js controls, when to implement custom gesture handling, and when to reach for a library is critical for delivering smooth mobile 3D experiences.

## Prerequisites

- Understanding of [Raycasting Fundamentals](./raycasting-fundamentals.md)
- Understanding of [Orbit, Fly, and Pointer Controls](./orbit-fly-pointer-controls.md)
- Familiarity with DOM touch events (`touchstart`, `touchmove`, `touchend`)
- Familiarity with Pointer Events API (`pointerdown`, `pointermove`, `pointerup`)
- Basic understanding of mobile viewport and devicePixelRatio

## Core Concepts

### Touch Events vs. Mouse Events

Touch events provide information about multiple contact points simultaneously. Each `TouchEvent` contains a `touches` list (all active touches), `changedTouches` (touches that changed in this event), and `targetTouches` (touches on the target element):

```js
canvas.addEventListener('touchstart', (event) => {
  event.preventDefault(); // Prevent scroll/zoom
  const touch = event.touches[0];
  console.log(`Touch at: ${touch.clientX}, ${touch.clientY}`);
  console.log(`Total touches: ${event.touches.length}`);
});

canvas.addEventListener('touchmove', (event) => {
  event.preventDefault();
  for (let i = 0; i < event.touches.length; i++) {
    const touch = event.touches[i];
    console.log(`Touch ${i}: ${touch.clientX}, ${touch.clientY}`);
  }
});

canvas.addEventListener('touchend', (event) => {
  event.preventDefault();
  console.log(`Remaining touches: ${event.touches.length}`);
});
```

### Pointer Events (Unified Input)

Pointer Events unify mouse, touch, and pen input into a single API. Each pointer has a unique `pointerId` for tracking multiple simultaneous contacts:

```js
const activePointers = new Map();

canvas.addEventListener('pointerdown', (event) => {
  activePointers.set(event.pointerId, {
    x: event.clientX,
    y: event.clientY,
    type: event.pointerType, // 'mouse', 'touch', or 'pen'
  });
});

canvas.addEventListener('pointermove', (event) => {
  if (activePointers.has(event.pointerId)) {
    activePointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      type: event.pointerType,
    });
  }
});

canvas.addEventListener('pointerup', (event) => {
  activePointers.delete(event.pointerId);
});

canvas.addEventListener('pointercancel', (event) => {
  activePointers.delete(event.pointerId);
});
```

### Three.js Built-in Touch Support

OrbitControls has built-in touch support. By default:
- One finger: Rotate
- Two fingers: Pan + Dolly (pinch zoom)

You can customize touch behavior:

```js
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const controls = new OrbitControls(camera, renderer.domElement);

// Customize touch gestures
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,    // One finger = rotate
  TWO: THREE.TOUCH.DOLLY_PAN, // Two fingers = dolly + pan
};

// Alternative: one finger pan, two finger rotate
controls.touches = {
  ONE: THREE.TOUCH.PAN,
  TWO: THREE.TOUCH.DOLLY_ROTATE,
};
```

### Pinch-to-Zoom (Custom Implementation)

Pinch detection tracks the distance between two touch points over time:

```js
let initialPinchDistance = 0;
let currentZoom = 1;

function getPinchDistance(touches) {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.sqrt(dx * dx + dy * dy);
}

canvas.addEventListener('touchstart', (event) => {
  if (event.touches.length === 2) {
    initialPinchDistance = getPinchDistance(event.touches);
  }
});

canvas.addEventListener('touchmove', (event) => {
  event.preventDefault();
  if (event.touches.length === 2) {
    const currentDistance = getPinchDistance(event.touches);
    const scale = currentDistance / initialPinchDistance;

    // Apply zoom
    camera.zoom = currentZoom * scale;
    camera.updateProjectionMatrix();
  }
});

canvas.addEventListener('touchend', (event) => {
  if (event.touches.length < 2) {
    currentZoom = camera.zoom;
  }
});
```

### Two-Finger Rotate

Two-finger rotation tracks the angle between two touch points:

```js
let initialAngle = 0;
let currentRotation = 0;

function getTouchAngle(touches) {
  const dx = touches[1].clientX - touches[0].clientX;
  const dy = touches[1].clientY - touches[0].clientY;
  return Math.atan2(dy, dx);
}

function getTouchCenter(touches) {
  return {
    x: (touches[0].clientX + touches[1].clientX) / 2,
    y: (touches[0].clientY + touches[1].clientY) / 2,
  };
}

canvas.addEventListener('touchstart', (event) => {
  if (event.touches.length === 2) {
    initialAngle = getTouchAngle(event.touches);
  }
});

canvas.addEventListener('touchmove', (event) => {
  event.preventDefault();
  if (event.touches.length === 2) {
    const angle = getTouchAngle(event.touches);
    const deltaAngle = angle - initialAngle;

    // Apply rotation to scene or object
    targetObject.rotation.y = currentRotation + deltaAngle;
  }
});

canvas.addEventListener('touchend', () => {
  currentRotation = targetObject.rotation.y;
});
```

### Hammer.js Integration

Hammer.js provides high-level gesture recognition. Install with `npm install hammerjs`:

```js
import Hammer from 'hammerjs';
import * as THREE from 'three';

const hammer = new Hammer(renderer.domElement);

// Enable pinch and rotate (disabled by default)
hammer.get('pinch').set({ enable: true });
hammer.get('rotate').set({ enable: true });
hammer.get('pan').set({ direction: Hammer.DIRECTION_ALL });

// Tap for selection
hammer.on('tap', (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((event.center.x - rect.left) / rect.width) * 2 - 1,
    -((event.center.y - rect.top) / rect.height) * 2 + 1
  );

  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects(selectableObjects);

  if (intersects.length > 0) {
    selectObject(intersects[0].object);
  }
});

// Double-tap for zoom to object
hammer.on('doubletap', (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((event.center.x - rect.left) / rect.width) * 2 - 1,
    -((event.center.y - rect.top) / rect.height) * 2 + 1
  );

  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects(scene.children, true);
  if (intersects.length > 0) {
    focusOnPoint(intersects[0].point);
  }
});

// Pinch for zoom
let baseZoom = 1;
hammer.on('pinchstart', () => {
  baseZoom = camera.zoom;
});

hammer.on('pinch', (event) => {
  camera.zoom = baseZoom * event.scale;
  camera.zoom = Math.max(0.5, Math.min(5, camera.zoom));
  camera.updateProjectionMatrix();
});

// Rotate
let baseRotation = 0;
hammer.on('rotatestart', () => {
  baseRotation = scene.rotation.y;
});

hammer.on('rotate', (event) => {
  scene.rotation.y = baseRotation + (event.rotation * Math.PI) / 180;
});

// Swipe
hammer.on('swipeleft', () => {
  // Navigate to next view
  console.log('Swipe left - next');
});

hammer.on('swiperight', () => {
  // Navigate to previous view
  console.log('Swipe right - previous');
});

// Pan for orbit
hammer.on('pan', (event) => {
  const deltaX = event.deltaX * 0.01;
  const deltaY = event.deltaY * 0.01;
  // Apply to camera orbit
  cameraAzimuth += deltaX;
  cameraPolar = Math.max(0.1, Math.min(Math.PI - 0.1, cameraPolar + deltaY));
});
```

### Mobile-Optimized Controls

A complete mobile touch controller combining all gestures:

```js
class MobileTouchControls {
  constructor(camera, domElement, target) {
    this.camera = camera;
    this.domElement = domElement;
    this.target = target || new THREE.Vector3();

    this.spherical = new THREE.Spherical();
    this.sphericalDelta = new THREE.Spherical();

    this.touches = {};
    this.prevTouchDistance = 0;
    this.prevTouchAngle = 0;

    // Compute initial state
    const offset = new THREE.Vector3().subVectors(camera.position, this.target);
    this.spherical.setFromVector3(offset);

    this._bindEvents();
  }

  _bindEvents() {
    const el = this.domElement;

    el.addEventListener('touchstart', (e) => this._onTouchStart(e), { passive: false });
    el.addEventListener('touchmove', (e) => this._onTouchMove(e), { passive: false });
    el.addEventListener('touchend', (e) => this._onTouchEnd(e), { passive: false });
    el.addEventListener('touchcancel', (e) => this._onTouchEnd(e), { passive: false });
  }

  _onTouchStart(event) {
    event.preventDefault();
    for (const touch of event.changedTouches) {
      this.touches[touch.identifier] = {
        startX: touch.clientX,
        startY: touch.clientY,
        x: touch.clientX,
        y: touch.clientY,
      };
    }

    if (Object.keys(this.touches).length === 2) {
      const points = Object.values(this.touches);
      this.prevTouchDistance = this._distance(points[0], points[1]);
      this.prevTouchAngle = this._angle(points[0], points[1]);
    }
  }

  _onTouchMove(event) {
    event.preventDefault();
    for (const touch of event.changedTouches) {
      if (this.touches[touch.identifier]) {
        this.touches[touch.identifier].x = touch.clientX;
        this.touches[touch.identifier].y = touch.clientY;
      }
    }

    const touchCount = Object.keys(this.touches).length;
    const points = Object.values(this.touches);

    if (touchCount === 1) {
      // Single finger: orbit
      const dx = points[0].x - points[0].startX;
      const dy = points[0].y - points[0].startY;

      this.sphericalDelta.theta = -dx * 0.005;
      this.sphericalDelta.phi = -dy * 0.005;

      points[0].startX = points[0].x;
      points[0].startY = points[0].y;
    } else if (touchCount === 2) {
      // Two fingers: pinch zoom + rotate
      const dist = this._distance(points[0], points[1]);
      const angle = this._angle(points[0], points[1]);

      // Pinch zoom
      const scaleFactor = this.prevTouchDistance / dist;
      this.spherical.radius *= scaleFactor;
      this.spherical.radius = Math.max(2, Math.min(50, this.spherical.radius));

      // Two-finger rotation
      const angleDelta = angle - this.prevTouchAngle;
      this.sphericalDelta.theta += angleDelta;

      this.prevTouchDistance = dist;
      this.prevTouchAngle = angle;
    }
  }

  _onTouchEnd(event) {
    for (const touch of event.changedTouches) {
      delete this.touches[touch.identifier];
    }
  }

  _distance(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  _angle(a, b) {
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  update() {
    this.spherical.theta += this.sphericalDelta.theta;
    this.spherical.phi += this.sphericalDelta.phi;
    this.spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, this.spherical.phi));

    const offset = new THREE.Vector3().setFromSpherical(this.spherical);
    this.camera.position.copy(this.target).add(offset);
    this.camera.lookAt(this.target);

    // Damping
    this.sphericalDelta.theta *= 0.9;
    this.sphericalDelta.phi *= 0.9;
  }
}
```

## Complete Code Examples

### Example 1: Mobile-First 3D Viewer

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Mobile viewport setup
const meta = document.createElement('meta');
meta.name = 'viewport';
meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
document.head.appendChild(meta);

// Prevent default touch behaviors on the body
document.body.style.touchAction = 'none';
document.body.style.overflow = 'hidden';
document.body.style.margin = '0';

// Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 3, 5);

const renderer = new THREE.WebGLRenderer({
  antialias: window.devicePixelRatio < 2, // Disable AA on high-DPI for perf
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Cap at 2x
document.body.appendChild(renderer.domElement);

// Prevent canvas from intercepting scroll
renderer.domElement.style.touchAction = 'none';

// Lighting
scene.add(new THREE.AmbientLight(0x404060, 0.5));
const dirLight = new THREE.DirectionalLight(0xffffff, 1);
dirLight.position.set(5, 8, 5);
scene.add(dirLight);

// Objects
const objects = [];
const geometries = [
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.SphereGeometry(0.6, 24, 24), // Fewer segments on mobile
  new THREE.ConeGeometry(0.5, 1, 24),
  new THREE.TorusKnotGeometry(0.4, 0.15, 64, 8), // Reduced detail
];

for (let i = 0; i < 4; i++) {
  const mesh = new THREE.Mesh(
    geometries[i],
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(i / 4, 0.7, 0.5),
    })
  );
  mesh.position.set((i - 1.5) * 2, 0.5, 0);
  scene.add(mesh);
  objects.push(mesh);
}

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x333344 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Controls optimized for mobile
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 2;
controls.maxDistance = 15;
controls.maxPolarAngle = Math.PI / 2;

// Touch selection
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let selectedObject = null;
let touchStartTime = 0;

renderer.domElement.addEventListener('pointerdown', (event) => {
  touchStartTime = Date.now();
});

renderer.domElement.addEventListener('pointerup', (event) => {
  const touchDuration = Date.now() - touchStartTime;

  // Only select on quick tap (not drag)
  if (touchDuration < 200) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(objects);

    // Deselect previous
    if (selectedObject) {
      selectedObject.material.emissive.setHex(0x000000);
      selectedObject.scale.setScalar(1);
    }

    if (hits.length > 0) {
      selectedObject = hits[0].object;
      selectedObject.material.emissive.setHex(0x333333);
      selectedObject.scale.setScalar(1.15);
    } else {
      selectedObject = null;
    }
  }
});

// Handle resize (including orientation change)
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => {
  setTimeout(onResize, 100); // Delay for orientation to settle
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

animate();
```

### Example 2: Custom Gesture Controller with Hammer.js

```js
import * as THREE from 'three';
import Hammer from 'hammerjs';

document.body.style.margin = '0';
document.body.style.touchAction = 'none';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a1a);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 6);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0x404060, 0.5));
const light = new THREE.DirectionalLight(0xffffff, 1.2);
light.position.set(5, 8, 5);
scene.add(light);

// Create a model to interact with
const model = new THREE.Group();
const body = new THREE.Mesh(
  new THREE.BoxGeometry(1.5, 2, 1),
  new THREE.MeshStandardMaterial({ color: 0x3498db })
);
model.add(body);

const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.5, 24, 24),
  new THREE.MeshStandardMaterial({ color: 0xe74c3c })
);
head.position.y = 1.5;
model.add(head);
scene.add(model);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x222233 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Camera state
let cameraRadius = 6;
let cameraTheta = 0;
let cameraPhi = Math.PI / 4;

function updateCamera() {
  camera.position.x = cameraRadius * Math.sin(cameraPhi) * Math.sin(cameraTheta);
  camera.position.y = cameraRadius * Math.cos(cameraPhi);
  camera.position.z = cameraRadius * Math.sin(cameraPhi) * Math.cos(cameraTheta);
  camera.lookAt(0, 0, 0);
}

// Setup Hammer.js
const hammer = new Hammer.Manager(renderer.domElement);

// Add recognizers
hammer.add(new Hammer.Pan({ direction: Hammer.DIRECTION_ALL, threshold: 5 }));
hammer.add(new Hammer.Pinch({ threshold: 0 }));
hammer.add(new Hammer.Rotate({ threshold: 0 }));
hammer.add(new Hammer.Tap({ event: 'doubletap', taps: 2 }));
hammer.add(new Hammer.Tap());

// Prevent recognizer conflicts
hammer.get('pinch').recognizeWith(hammer.get('rotate'));
hammer.get('rotate').recognizeWith(hammer.get('pinch'));

// Pan for orbit
let panStartTheta = 0;
let panStartPhi = 0;

hammer.on('panstart', () => {
  panStartTheta = cameraTheta;
  panStartPhi = cameraPhi;
});

hammer.on('pan', (event) => {
  cameraTheta = panStartTheta + event.deltaX * 0.005;
  cameraPhi = panStartPhi + event.deltaY * 0.005;
  cameraPhi = Math.max(0.2, Math.min(Math.PI / 2, cameraPhi));
  updateCamera();
});

// Pinch for zoom
let pinchStartRadius = 0;

hammer.on('pinchstart', () => {
  pinchStartRadius = cameraRadius;
});

hammer.on('pinch', (event) => {
  cameraRadius = pinchStartRadius / event.scale;
  cameraRadius = Math.max(2, Math.min(15, cameraRadius));
  updateCamera();
});

// Rotate for model rotation
let rotateStartAngle = 0;

hammer.on('rotatestart', () => {
  rotateStartAngle = model.rotation.y;
});

hammer.on('rotate', (event) => {
  model.rotation.y = rotateStartAngle + (event.rotation * Math.PI) / 180;
});

// Double-tap to reset
hammer.on('doubletap', () => {
  cameraRadius = 6;
  cameraTheta = 0;
  cameraPhi = Math.PI / 4;
  model.rotation.y = 0;
  updateCamera();
});

// Tap for color change
hammer.on('tap', (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((event.center.x - rect.left) / rect.width) * 2 - 1,
    -((event.center.y - rect.top) / rect.height) * 2 + 1
  );

  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(model.children);

  if (hits.length > 0) {
    hits[0].object.material.color.setHex(Math.random() * 0xffffff);
  }
});

updateCamera();

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}

animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
```

### Example 3: Long-Press Context Menu

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2c3e50);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 5, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.AmbientLight(0x404040));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

// Objects
const objects = [];
for (let i = 0; i < 6; i++) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(i / 6, 0.6, 0.5),
    })
  );
  mesh.position.set((i - 2.5) * 2, 0.5, 0);
  mesh.userData.name = `Box ${i + 1}`;
  scene.add(mesh);
  objects.push(mesh);
}

// Long-press detection
const LONG_PRESS_DURATION = 500; // ms
let longPressTimer = null;
let longPressTarget = null;
let longPressStartPos = { x: 0, y: 0 };

// Context menu UI
const contextMenu = document.createElement('div');
contextMenu.style.cssText = `
  display: none; position: fixed; background: #34495e; color: white;
  border-radius: 8px; padding: 4px 0; z-index: 1000;
  box-shadow: 0 4px 12px rgba(0,0,0,0.3); font-family: sans-serif;
  min-width: 150px;
`;

function addMenuItem(label, action) {
  const item = document.createElement('div');
  item.textContent = label;
  item.style.cssText = `
    padding: 10px 16px; cursor: pointer; font-size: 14px;
  `;
  item.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    action();
    contextMenu.style.display = 'none';
  });
  contextMenu.appendChild(item);
}

addMenuItem('Change Color', () => {
  if (longPressTarget) {
    longPressTarget.material.color.setHex(Math.random() * 0xffffff);
  }
});
addMenuItem('Delete', () => {
  if (longPressTarget) {
    scene.remove(longPressTarget);
    objects.splice(objects.indexOf(longPressTarget), 1);
  }
});
addMenuItem('Reset', () => {
  if (longPressTarget) {
    longPressTarget.scale.setScalar(1);
    longPressTarget.rotation.set(0, 0, 0);
  }
});

document.body.appendChild(contextMenu);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', (event) => {
  longPressStartPos = { x: event.clientX, y: event.clientY };
  contextMenu.style.display = 'none';

  longPressTimer = setTimeout(() => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(objects);

    if (hits.length > 0) {
      longPressTarget = hits[0].object;

      // Haptic feedback on mobile (if supported)
      if (navigator.vibrate) navigator.vibrate(50);

      // Show context menu
      contextMenu.style.left = `${event.clientX}px`;
      contextMenu.style.top = `${event.clientY}px`;
      contextMenu.style.display = 'block';

      // Prevent orbit controls from activating
      controls.enabled = false;
      setTimeout(() => { controls.enabled = true; }, 100);
    }
  }, LONG_PRESS_DURATION);
});

renderer.domElement.addEventListener('pointermove', (event) => {
  // Cancel long press if finger moved too far
  const dx = event.clientX - longPressStartPos.x;
  const dy = event.clientY - longPressStartPos.y;
  if (Math.sqrt(dx * dx + dy * dy) > 10) {
    clearTimeout(longPressTimer);
  }
});

renderer.domElement.addEventListener('pointerup', () => {
  clearTimeout(longPressTimer);
});

// Hide menu on tap elsewhere
document.addEventListener('pointerdown', (event) => {
  if (!contextMenu.contains(event.target)) {
    contextMenu.style.display = 'none';
  }
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

animate();
```

## Best Practices

1. **Set `touch-action: none`** on the canvas element via CSS to prevent the browser from intercepting touch gestures for scrolling, zooming, or other default behaviors.

2. **Always call `event.preventDefault()`** in touch event handlers to stop the browser from performing default actions like page scroll during 3D interaction.

3. **Cap `devicePixelRatio` to 2** on mobile devices. Higher ratios increase GPU load dramatically with minimal visual improvement: `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`.

4. **Differentiate tap from drag** using a time threshold (e.g., 200ms) and a movement threshold (e.g., 10px). This prevents accidental selections when the user intended to pan.

5. **Use the Pointer Events API** instead of separate mouse and touch event handlers. It provides a unified interface and better multi-pointer tracking.

6. **Handle `orientationchange`** with a debounced resize handler, as `window.innerWidth/Height` may not update immediately when orientation changes.

7. **Provide visual feedback for touch targets** since there is no hover state on touch devices. Use scale or color changes on selection.

8. **Consider larger touch targets** than mouse click targets. Apple recommends a minimum of 44x44 CSS pixels for touch targets.

## Common Pitfalls

1. **Passive event listeners**: Modern browsers default to passive touch listeners for performance. If you call `event.preventDefault()`, you must register the listener as non-passive: `{ passive: false }`.

2. **Ghost clicks**: On some mobile browsers, a touch triggers both `touchstart` and a delayed `click` event. Use Pointer Events or `event.preventDefault()` in touch handlers to suppress the ghost click.

3. **`pointercancel` not handled**: If a touch is interrupted (e.g., by a system gesture or notification), `pointercancel` fires instead of `pointerup`. Always clean up state in both handlers.

4. **Pinch zoom conflict with browser zoom**: If `touch-action: none` is not set, the browser may intercept two-finger pinch for page zoom instead of passing it to your handler.

5. **Hammer.js and OrbitControls conflict**: Both listen for touch events on the same element. Either use one or the other, or carefully coordinate by disabling controls during custom gesture handling.

6. **Not testing on real devices**: Touch emulation in browser DevTools does not perfectly replicate real touch behavior. Multi-touch simulation is especially unreliable.

## Performance Considerations

- **Reduce geometry complexity** on mobile. Use fewer vertices and simpler meshes. Detect mobile with `navigator.maxTouchPoints > 0` or screen size.

- **Avoid raycasting every `touchmove`**: Throttle to every 32ms (30fps) or use `requestAnimationFrame` batching.

- **Disable antialiasing on high-DPI screens**: High pixel ratios already smooth edges effectively. Set `antialias: false` when `devicePixelRatio >= 2`.

- **Use `requestAnimationFrame` instead of `setInterval`**: The browser optimizes RAF for the device's refresh rate and pauses it when the tab is backgrounded.

- **Consider reduced motion**: Respect `window.matchMedia('(prefers-reduced-motion: reduce)')` by disabling auto-rotate and easing animations.

- **Battery awareness**: On mobile, complex 3D scenes drain battery quickly. Consider reducing frame rate to 30fps when the device is on battery using `navigator.getBattery()`.

## References

- [MDN - Touch Events](https://developer.mozilla.org/en-US/docs/Web/API/Touch_events)
- [MDN - Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)
- [MDN - Multi-touch Interaction](https://developer.mozilla.org/en-US/docs/Web/API/Touch_events/Multi-touch_interaction)
- [Hammer.js Documentation](https://hammerjs.github.io/)
- [Three.js OrbitControls Touch Config](https://threejs.org/docs/#examples/en/controls/OrbitControls)
- [MoldStud - Touch and Gestures in Three.js](https://moldstud.com/articles/p-implementing-touch-and-gestures-in-threejs-applications)
- [Dan Burzo - DOM Gestures](https://danburzo.ro/dom-gestures/)

## Related Topics

- [Raycasting Fundamentals](./raycasting-fundamentals.md)
- [Object Selection and Drag](./object-selection-and-drag.md)
- [Orbit, Fly, and Pointer Controls](./orbit-fly-pointer-controls.md)

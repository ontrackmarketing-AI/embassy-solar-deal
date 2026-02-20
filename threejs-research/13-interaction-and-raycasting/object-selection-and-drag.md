# Object Selection and Drag
> Category: 13 - Interaction and Raycasting | Difficulty: Intermediate | Three.js r170+

## Overview

Object selection and drag-and-drop are fundamental interaction patterns in 3D applications. Selection involves detecting which object a user has clicked or tapped, then providing visual feedback such as highlighting, outlining, or glowing. Dragging extends selection by allowing users to move objects within the 3D scene by translating pointer movement into 3D displacement.

Three.js provides `DragControls` as a built-in solution for basic drag interactions, but real-world applications often require custom implementations. Common requirements include constrained movement along axes or planes, snap-to-grid behavior, hover highlighting, selection outlines using post-processing, and multi-object selection.

This guide covers the full spectrum -- from simple click selection to advanced drag systems with snapping and visual effects.

## Prerequisites

- Understanding of [Raycasting Fundamentals](./raycasting-fundamentals.md)
- Familiarity with `THREE.Plane`, `THREE.Vector3` math
- Basic knowledge of materials and color manipulation
- Understanding of post-processing (for outline effects)
- Familiarity with Pointer Events API

## Core Concepts

### Click Selection

Click selection uses raycasting to detect which object is under the pointer when the user clicks. The key pattern is: raycast on click, check intersections, update selection state, and apply visual feedback.

```js
import * as THREE from 'three';

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let selectedObject = null;

function onPointerDown(event) {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects(selectableObjects, true);

  // Deselect previous
  if (selectedObject) {
    selectedObject.material.emissive.setHex(0x000000);
    selectedObject = null;
  }

  if (intersects.length > 0) {
    selectedObject = intersects[0].object;
    selectedObject.material.emissive.setHex(0x333333);
  }
}
```

### Hover Highlighting

Hover effects provide visual feedback when the pointer is over an interactive object. This requires raycasting on every frame or on `pointermove`:

```js
let hoveredObject = null;

function updateHover() {
  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects(selectableObjects, true);

  // Reset previous hover
  if (hoveredObject && hoveredObject !== selectedObject) {
    hoveredObject.material.emissive.setHex(0x000000);
  }

  if (intersects.length > 0) {
    const newHover = intersects[0].object;
    if (newHover !== hoveredObject) {
      hoveredObject = newHover;
      if (hoveredObject !== selectedObject) {
        hoveredObject.material.emissive.setHex(0x222222);
      }
      renderer.domElement.style.cursor = 'pointer';
    }
  } else {
    hoveredObject = null;
    renderer.domElement.style.cursor = 'default';
  }
}
```

### Outline / Glow Selection Effect

For a more polished selection effect, `OutlinePass` from Three.js post-processing provides a glowing outline around selected objects:

```js
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Setup composer
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const outlinePass = new OutlinePass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  scene,
  camera
);
outlinePass.edgeStrength = 3.0;
outlinePass.edgeGlow = 0.5;
outlinePass.edgeThickness = 1.0;
outlinePass.visibleEdgeColor.set(0x00ffff);
outlinePass.hiddenEdgeColor.set(0x004444);
outlinePass.pulsePeriod = 2; // Pulsing glow (0 = no pulse)
composer.addPass(outlinePass);

composer.addPass(new OutputPass());

// On selection, assign objects to outline
function selectObject(obj) {
  outlinePass.selectedObjects = [obj];
}

// In render loop, use composer instead of renderer
function animate() {
  requestAnimationFrame(animate);
  composer.render();
}
```

### DragControls (Built-in)

Three.js provides `DragControls` for simple drag-and-drop. It handles raycasting, plane intersection, and position updates internally:

```js
import { DragControls } from 'three/examples/jsm/controls/DragControls.js';

const controls = new DragControls(draggableObjects, camera, renderer.domElement);

controls.addEventListener('dragstart', (event) => {
  event.object.material.emissive.setHex(0x444444);
  // Disable orbit controls during drag
  orbitControls.enabled = false;
});

controls.addEventListener('drag', (event) => {
  // Constrain to ground plane
  event.object.position.y = 0;
});

controls.addEventListener('dragend', (event) => {
  event.object.material.emissive.setHex(0x000000);
  orbitControls.enabled = true;
});

controls.addEventListener('hoveron', (event) => {
  event.object.material.emissive.setHex(0x222222);
  renderer.domElement.style.cursor = 'grab';
});

controls.addEventListener('hoveroff', (event) => {
  event.object.material.emissive.setHex(0x000000);
  renderer.domElement.style.cursor = 'default';
});
```

### Custom Drag with Plane Intersection

For more control, implement dragging manually using a `THREE.Plane` for position calculation. The basic idea: when the user starts dragging, define an invisible plane at the object's position. As the pointer moves, raycast against this plane to find the new 3D position:

```js
const dragPlane = new THREE.Plane();
const intersection = new THREE.Vector3();
const offset = new THREE.Vector3();
let isDragging = false;
let dragTarget = null;

function onPointerDown(event) {
  updatePointer(event);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(draggableObjects);

  if (hits.length > 0) {
    isDragging = true;
    dragTarget = hits[0].object;

    // Create a drag plane facing the camera at the object's position
    const cameraDirection = new THREE.Vector3();
    camera.getWorldDirection(cameraDirection);
    dragPlane.setFromNormalAndCoplanarPoint(
      cameraDirection.negate(),
      dragTarget.position
    );

    // Calculate offset from object center to click point
    raycaster.ray.intersectPlane(dragPlane, intersection);
    offset.copy(intersection).sub(dragTarget.position);

    orbitControls.enabled = false;
  }
}

function onPointerMove(event) {
  updatePointer(event);
  if (!isDragging || !dragTarget) return;

  raycaster.setFromCamera(pointer, camera);
  if (raycaster.ray.intersectPlane(dragPlane, intersection)) {
    dragTarget.position.copy(intersection.sub(offset));
  }
}

function onPointerUp() {
  isDragging = false;
  dragTarget = null;
  orbitControls.enabled = true;
}
```

### Axis-Constrained Dragging

To constrain dragging along a specific axis, project the intersection point onto that axis:

```js
function constrainToAxis(position, axis, origin) {
  // axis should be a normalized THREE.Vector3 (e.g., new THREE.Vector3(1, 0, 0) for X)
  const diff = new THREE.Vector3().subVectors(position, origin);
  const projected = axis.clone().multiplyScalar(diff.dot(axis));
  return origin.clone().add(projected);
}

// Usage in drag handler
function onPointerMoveDrag(event) {
  updatePointer(event);
  if (!isDragging) return;

  raycaster.setFromCamera(pointer, camera);
  if (raycaster.ray.intersectPlane(dragPlane, intersection)) {
    const newPos = intersection.sub(offset);
    // Constrain to X axis
    const constrained = constrainToAxis(newPos, new THREE.Vector3(1, 0, 0), dragOrigin);
    dragTarget.position.copy(constrained);
  }
}
```

### Snap-to-Grid

Grid snapping rounds the position to the nearest grid increment:

```js
function snapToGrid(position, gridSize) {
  position.x = Math.round(position.x / gridSize) * gridSize;
  position.y = Math.round(position.y / gridSize) * gridSize;
  position.z = Math.round(position.z / gridSize) * gridSize;
  return position;
}

// In drag handler
function onDrag(event) {
  // ... calculate new position ...
  snapToGrid(dragTarget.position, 0.5); // Snap to 0.5 unit grid
}
```

## Complete Code Examples

### Example 1: Full Selection System with Outline

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 5, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.body.appendChild(renderer.domElement);

const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;

// Lighting
scene.add(new THREE.AmbientLight(0x404060, 0.5));
const dirLight = new THREE.DirectionalLight(0xffffff, 1);
dirLight.position.set(5, 10, 7);
scene.add(dirLight);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x333344 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Selectable objects
const selectables = [];
const geometries = [
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.SphereGeometry(0.6, 32, 32),
  new THREE.ConeGeometry(0.5, 1, 32),
  new THREE.TorusGeometry(0.4, 0.15, 16, 32),
  new THREE.CylinderGeometry(0.4, 0.4, 1, 32),
];

const colors = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf39c12, 0x9b59b6];

for (let i = 0; i < 5; i++) {
  const mesh = new THREE.Mesh(
    geometries[i],
    new THREE.MeshStandardMaterial({ color: colors[i] })
  );
  mesh.position.set((i - 2) * 2.5, 0.5, 0);
  mesh.userData.name = `Object ${i + 1}`;
  scene.add(mesh);
  selectables.push(mesh);
}

// Post-processing for outline
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const outlinePass = new OutlinePass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  scene,
  camera
);
outlinePass.edgeStrength = 5;
outlinePass.edgeGlow = 1;
outlinePass.edgeThickness = 2;
outlinePass.visibleEdgeColor.set(0x00ffff);
outlinePass.hiddenEdgeColor.set(0x006666);
composer.addPass(outlinePass);
composer.addPass(new OutputPass());

// Selection state
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let selected = null;
let hovered = null;

window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
});

window.addEventListener('click', () => {
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(selectables);

  if (hits.length > 0) {
    selected = hits[0].object;
    outlinePass.selectedObjects = [selected];
    console.log('Selected:', selected.userData.name);
  } else {
    selected = null;
    outlinePass.selectedObjects = [];
  }
});

// Animation loop
function animate() {
  requestAnimationFrame(animate);

  // Hover detection
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(selectables);

  if (hovered && hovered !== selected) {
    hovered.material.emissive.setHex(0x000000);
  }

  if (hits.length > 0 && hits[0].object !== selected) {
    hovered = hits[0].object;
    hovered.material.emissive.setHex(0x111111);
    renderer.domElement.style.cursor = 'pointer';
  } else {
    hovered = null;
    if (!hits.length) renderer.domElement.style.cursor = 'default';
  }

  orbitControls.update();
  composer.render();
}

animate();

// Handle resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
```

### Example 2: Custom Drag-and-Drop with Snapping

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2c3e50);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 8, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const orbitControls = new OrbitControls(camera, renderer.domElement);
orbitControls.enableDamping = true;

// Lighting
scene.add(new THREE.AmbientLight(0x404040));
scene.add(new THREE.DirectionalLight(0xffffff, 1).translateTo(5, 10, 7));
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 10, 7);
scene.add(light);

// Grid helper for visual snapping reference
const gridHelper = new THREE.GridHelper(20, 20, 0x444444, 0x333333);
scene.add(gridHelper);

// Ground plane (invisible, used for raycasting)
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

// Create draggable objects
const draggables = [];
for (let i = 0; i < 8; i++) {
  const geometry = new THREE.BoxGeometry(0.8, 0.8, 0.8);
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color().setHSL(i / 8, 0.7, 0.5),
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(
    Math.floor(Math.random() * 10 - 5),
    0.4,
    Math.floor(Math.random() * 10 - 5)
  );
  mesh.userData.originalColor = material.color.getHex();
  scene.add(mesh);
  draggables.push(mesh);
}

// Drag state
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const planeIntersect = new THREE.Vector3();
const offset = new THREE.Vector3();
let dragTarget = null;
let isDragging = false;
const GRID_SIZE = 1;

// Ghost preview (shows where object will snap to)
const ghostMaterial = new THREE.MeshBasicMaterial({
  color: 0x00ff00,
  transparent: true,
  opacity: 0.3,
  wireframe: true,
});
const ghost = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), ghostMaterial);
ghost.visible = false;
scene.add(ghost);

function updatePointer(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function snapToGrid(value) {
  return Math.round(value / GRID_SIZE) * GRID_SIZE;
}

renderer.domElement.addEventListener('pointerdown', (event) => {
  updatePointer(event);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(draggables);

  if (hits.length > 0) {
    isDragging = true;
    dragTarget = hits[0].object;
    dragTarget.material.emissive.setHex(0x222222);

    // Calculate the offset from object center to click point on ground
    const ray = raycaster.ray;
    ray.intersectPlane(groundPlane, planeIntersect);
    offset.copy(planeIntersect).sub(dragTarget.position);
    offset.y = 0;

    // Lift the object
    dragTarget.position.y = 1.0;

    ghost.visible = true;
    orbitControls.enabled = false;
    renderer.domElement.style.cursor = 'grabbing';
  }
});

renderer.domElement.addEventListener('pointermove', (event) => {
  updatePointer(event);

  if (isDragging && dragTarget) {
    raycaster.setFromCamera(pointer, camera);
    const ray = raycaster.ray;

    if (ray.intersectPlane(groundPlane, planeIntersect)) {
      const newX = planeIntersect.x - offset.x;
      const newZ = planeIntersect.z - offset.z;

      // Smooth follow (not snapped)
      dragTarget.position.x = newX;
      dragTarget.position.z = newZ;

      // Ghost shows snapped position
      ghost.position.set(snapToGrid(newX), 0.4, snapToGrid(newZ));
    }
  } else {
    // Hover detection
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(draggables);
    renderer.domElement.style.cursor = hits.length > 0 ? 'grab' : 'default';
  }
});

renderer.domElement.addEventListener('pointerup', () => {
  if (isDragging && dragTarget) {
    // Snap to grid on release
    dragTarget.position.x = snapToGrid(dragTarget.position.x);
    dragTarget.position.y = 0.4;
    dragTarget.position.z = snapToGrid(dragTarget.position.z);
    dragTarget.material.emissive.setHex(0x000000);

    ghost.visible = false;
    dragTarget = null;
    isDragging = false;
    orbitControls.enabled = true;
    renderer.domElement.style.cursor = 'default';
  }
});

function animate() {
  requestAnimationFrame(animate);
  orbitControls.update();
  renderer.render(scene, camera);
}

animate();
```

### Example 3: Multi-Select with Bounding Box

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 10, 10);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0x404040));
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 10, 7);
scene.add(light);

// Create objects
const objects = [];
for (let i = 0; i < 20; i++) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.6, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x3498db })
  );
  mesh.position.set(
    (Math.random() - 0.5) * 12,
    0.3,
    (Math.random() - 0.5) * 12
  );
  mesh.userData.selected = false;
  scene.add(mesh);
  objects.push(mesh);
}

// Selection state
const selectedObjects = new Set();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function toggleSelection(object) {
  if (selectedObjects.has(object)) {
    selectedObjects.delete(object);
    object.material.color.setHex(0x3498db);
    object.material.emissive.setHex(0x000000);
    object.userData.selected = false;
  } else {
    selectedObjects.add(object);
    object.material.color.setHex(0xe74c3c);
    object.material.emissive.setHex(0x331111);
    object.userData.selected = true;
  }
}

function clearSelection() {
  selectedObjects.forEach((obj) => {
    obj.material.color.setHex(0x3498db);
    obj.material.emissive.setHex(0x000000);
    obj.userData.selected = false;
  });
  selectedObjects.clear();
}

renderer.domElement.addEventListener('click', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(objects);

  if (hits.length > 0) {
    if (event.shiftKey) {
      // Shift+Click toggles individual selection
      toggleSelection(hits[0].object);
    } else {
      // Regular click: clear and select one
      clearSelection();
      toggleSelection(hits[0].object);
    }
  } else if (!event.shiftKey) {
    clearSelection();
  }

  console.log(`${selectedObjects.size} objects selected`);
});

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}

animate();
```

## Best Practices

1. **Always disable OrbitControls during drag** to prevent camera movement while the user is trying to drag objects. Re-enable on `pointerup`.

2. **Use emissive color for highlighting** rather than modifying the base color, so the object's visual identity is preserved.

3. **Provide visual feedback at every stage**: hover cursor, hover highlight, drag lift, snap preview, and drop confirmation.

4. **Store original material properties** in `userData` so you can reliably restore them after hover/selection ends.

5. **Use a plane perpendicular to the camera** for dragging, not the ground plane, unless the drag is specifically constrained to the ground. This gives more intuitive control at various camera angles.

6. **Implement undo/redo** for drag operations by storing positions in a history stack. Users expect to undo accidental moves.

7. **Add edge cases handling**: what happens if the pointer leaves the canvas during a drag? Always listen for `pointerup` on `window`, not just the canvas.

## Common Pitfalls

1. **Dragging through the ground**: Without Y-axis clamping, objects can be dragged to negative Y values. Always clamp `position.y` to a minimum value during drag.

2. **DragControls conflicting with OrbitControls**: Both respond to pointer events. Disable OrbitControls during drag operations using `orbitControls.enabled = false`.

3. **Picking child objects instead of parent**: When clicking grouped objects, the intersection returns the actual mesh, not the group. Use `intersects[0].object.parent` or traverse up to find the logical selection target.

4. **OutlinePass not working**: Ensure the composer is used for rendering (`composer.render()`) instead of `renderer.render()`. The OutputPass must be the last pass.

5. **Offset ignored during drag**: Not accounting for the offset between the click point and object center causes the object to "jump" to the cursor position.

6. **Lost drag state**: If `pointerup` fires on a different element (or outside the window), the drag state can become stuck. Always add cleanup listeners on `window`.

## Performance Considerations

- **Limit hover raycasting** to interactive objects only. Maintain a separate array rather than raycasting against `scene.children`.

- **Throttle outline recalculation**: OutlinePass re-renders the selected objects. Avoid changing `selectedObjects` every frame; only update when selection actually changes.

- **Pool materials**: If many objects can be selected/deselected, consider using a shared selected material rather than modifying each object's material individually.

- **Use BufferGeometry bounding boxes**: Ensure `geometry.boundingBox` is computed for faster preliminary intersection rejection before per-triangle testing.

- **Consider transform gizmos**: For precise manipulation, use [TransformControls](https://threejs.org/docs/#examples/en/controls/TransformControls) instead of free drag. It provides translate, rotate, and scale handles out of the box.

## References

- [Three.js DragControls Documentation](https://threejs.org/docs/#examples/en/controls/DragControls)
- [Three.js TransformControls Documentation](https://threejs.org/docs/#examples/en/controls/TransformControls)
- [Three.js OutlinePass Example](https://threejs.org/examples/#webgl_postprocessing_outline)
- [DragControls Source Code](https://github.com/mrdoob/three.js/blob/master/examples/jsm/controls/DragControls.js)
- [EffectComposer Documentation](https://threejs.org/docs/#examples/en/postprocessing/EffectComposer)
- [Educative - DragControls in Three.js](https://www.educative.io/answers/what-are-dragcontrols-in-threejs)

## Related Topics

- [Raycasting Fundamentals](./raycasting-fundamentals.md)
- [Orbit, Fly, and Pointer Controls](./orbit-fly-pointer-controls.md)
- [Touch and Mobile Input](./touch-and-mobile-input.md)

# Raycasting Fundamentals
> Category: 13 - Interaction and Raycasting | Difficulty: Intermediate | Three.js r170+

## Overview

Raycasting is the foundational technique for interacting with 3D objects in Three.js. It works by projecting an invisible ray from a point in 3D space in a specific direction, then calculating which objects that ray intersects. The `THREE.Raycaster` class is the primary tool for implementing mouse picking, collision detection, proximity testing, and object selection in any interactive 3D application.

In web-based 3D applications, raycasting bridges the gap between the 2D input space (mouse/touch coordinates on screen) and the 3D world. When a user clicks on the canvas, the 2D screen coordinate must be converted to a 3D ray that projects into the scene. The Raycaster then tests this ray against scene objects to determine what was "clicked."

Understanding raycasting deeply is essential for building interactive Three.js applications -- from simple object picking to complex systems like drag-and-drop, hover effects, and spatial queries.

## Prerequisites

- Basic Three.js scene setup (Scene, Camera, Renderer)
- Understanding of coordinate systems (screen space vs. world space vs. NDC)
- Familiarity with `THREE.Vector2`, `THREE.Vector3`, and `THREE.Object3D`
- Knowledge of the animation loop (`requestAnimationFrame`)
- Basic understanding of event listeners (`pointermove`, `pointerdown`, `click`)

## Core Concepts

### The Raycaster Object

The `THREE.Raycaster` is constructed with optional origin, direction, near, and far parameters:

```js
import * as THREE from 'three';

// Default constructor
const raycaster = new THREE.Raycaster();

// With origin and direction
const origin = new THREE.Vector3(0, 0, 0);
const direction = new THREE.Vector3(0, 0, -1).normalize();
const raycaster2 = new THREE.Raycaster(origin, direction);

// With near/far clipping
const raycaster3 = new THREE.Raycaster(origin, direction, 0.1, 100);
```

Key properties:
- **`ray`**: The underlying `THREE.Ray` (origin + direction)
- **`near`**: Minimum distance for intersections (default `0`)
- **`far`**: Maximum distance for intersections (default `Infinity`)
- **`camera`**: Required when raycasting against `Line` or `Points` objects
- **`params`**: Fine-grained control over thresholds for different object types
- **`layers`**: A `THREE.Layers` object for selective raycasting

### Normalized Device Coordinates (NDC)

Mouse/touch coordinates must be converted from pixel space to Normalized Device Coordinates (NDC) where X and Y range from -1 to +1. The center of the screen is (0, 0), and the top-left corner is (-1, +1):

```js
const pointer = new THREE.Vector2();

function onPointerMove(event) {
  // Convert pixel coordinates to NDC
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
}

window.addEventListener('pointermove', onPointerMove);
```

If your canvas does not fill the entire window, use `getBoundingClientRect()`:

```js
function onPointerMove(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}
```

### Setting Ray from Camera

The `setFromCamera` method creates a ray from the camera through the pointer position:

```js
raycaster.setFromCamera(pointer, camera);
```

For a `PerspectiveCamera`, this creates a ray from the camera position through the point on the near plane. For an `OrthographicCamera`, it creates a ray perpendicular to the camera's view plane originating from the pointer position.

### Intersection Testing

Two primary methods exist for intersection testing:

```js
// Test a single object (optionally recursive to include children)
const intersects = raycaster.intersectObject(mesh, recursive);

// Test an array of objects
const intersects = raycaster.intersectObjects(objectsArray, recursive);
```

Both methods return an array of intersection objects sorted by distance (closest first).

### Intersection Data Structure

Each intersection object contains rich data about where and how the ray hit:

```js
{
  distance: 12.5,                    // Distance from ray origin to intersection
  point: THREE.Vector3,              // World-space intersection point
  face: {                            // The intersected face
    a: 0, b: 1, c: 2,              // Vertex indices
    normal: THREE.Vector3,           // Face normal
    materialIndex: 0                 // Index of the material for multi-material meshes
  },
  faceIndex: 42,                     // Index of the face in the geometry
  object: THREE.Mesh,               // Reference to the intersected object
  uv: THREE.Vector2,                // UV coordinates at intersection point
  uv1: THREE.Vector2,               // Second UV channel (if available)
  normal: THREE.Vector3,            // Interpolated vertex normal at intersection
  instanceId: undefined             // Instance ID for InstancedMesh
}
```

### Layers for Selective Raycasting

Three.js `Layers` system allows you to selectively exclude objects from raycasting. Both the Raycaster and objects have a `layers` property. An intersection is only tested if the Raycaster's layer mask overlaps with the object's layer mask:

```js
// By default, all objects are on layer 0
// Enable additional layers on the raycaster
raycaster.layers.set(1);        // Only test layer 1
raycaster.layers.enable(2);     // Also test layer 2
raycaster.layers.enableAll();   // Test all layers

// Assign objects to layers
interactiveMesh.layers.enable(1);   // This mesh is on layer 0 AND 1
decorativeMesh.layers.set(2);       // This mesh is ONLY on layer 2

// Now raycasting with raycaster.layers set to 1 will
// only detect interactiveMesh, skipping decorativeMesh
```

This is far more efficient than filtering results after intersection testing, because the layer check occurs before calling `raycast()`, avoiding expensive geometry intersection calculations entirely.

## Complete Code Examples

### Example 1: Basic Mouse Picking with Hover Highlighting

```js
import * as THREE from 'three';

// Scene setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 5;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Create interactive objects
const geometry = new THREE.BoxGeometry(1, 1, 1);
const objects = [];

for (let i = 0; i < 5; i++) {
  const material = new THREE.MeshStandardMaterial({ color: 0x2194ce });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.x = (i - 2) * 2;
  mesh.userData.originalColor = 0x2194ce;
  scene.add(mesh);
  objects.push(mesh);
}

// Lighting
const ambientLight = new THREE.AmbientLight(0x404040);
scene.add(ambientLight);
const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(5, 5, 5);
scene.add(directionalLight);

// Raycasting setup
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hoveredObject = null;

function onPointerMove(event) {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
}

function onClick(event) {
  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects(objects);

  if (intersects.length > 0) {
    const selected = intersects[0].object;
    console.log('Clicked:', selected.uuid);
    console.log('Point:', intersects[0].point);
    console.log('Face normal:', intersects[0].face.normal);
    console.log('UV:', intersects[0].uv);
    console.log('Distance:', intersects[0].distance);
  }
}

window.addEventListener('pointermove', onPointerMove);
window.addEventListener('click', onClick);

// Animation loop with hover detection
function animate() {
  requestAnimationFrame(animate);

  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObjects(objects);

  // Reset previous hover
  if (hoveredObject) {
    hoveredObject.material.color.setHex(hoveredObject.userData.originalColor);
    hoveredObject.scale.setScalar(1);
    hoveredObject = null;
  }

  // Apply hover effect to closest intersected object
  if (intersects.length > 0) {
    hoveredObject = intersects[0].object;
    hoveredObject.material.color.setHex(0xff6600);
    hoveredObject.scale.setScalar(1.1);
    renderer.domElement.style.cursor = 'pointer';
  } else {
    renderer.domElement.style.cursor = 'default';
  }

  renderer.render(scene, camera);
}

animate();
```

### Example 2: Selective Raycasting with Layers

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 3, 8);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Define layers
const LAYER_INTERACTIVE = 1;
const LAYER_DECORATIVE = 2;

// Create interactive objects (clickable)
const interactiveGroup = new THREE.Group();
for (let i = 0; i < 3; i++) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0x00ff00 })
  );
  mesh.position.set(i * 2 - 2, 0, 0);
  mesh.layers.enable(LAYER_INTERACTIVE);
  mesh.userData.type = 'interactive';
  interactiveGroup.add(mesh);
}
scene.add(interactiveGroup);

// Create decorative objects (not clickable)
const decorativeGroup = new THREE.Group();
for (let i = 0; i < 20; i++) {
  const mesh = new THREE.Mesh(
    new THREE.TetrahedronGeometry(0.2),
    new THREE.MeshStandardMaterial({ color: 0x888888, transparent: true, opacity: 0.5 })
  );
  mesh.position.set(
    (Math.random() - 0.5) * 10,
    (Math.random() - 0.5) * 6,
    (Math.random() - 0.5) * 6
  );
  mesh.layers.set(LAYER_DECORATIVE); // Only on decorative layer
  mesh.userData.type = 'decorative';
  decorativeGroup.add(mesh);
}
scene.add(decorativeGroup);

// Lighting
scene.add(new THREE.AmbientLight(0x404040));
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 10, 5);
scene.add(light);

// Raycaster configured for interactive layer only
const raycaster = new THREE.Raycaster();
raycaster.layers.set(LAYER_INTERACTIVE);

const pointer = new THREE.Vector2();

window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
});

window.addEventListener('click', () => {
  raycaster.setFromCamera(pointer, camera);
  // Even though decorative meshes exist, they are skipped entirely
  const intersects = raycaster.intersectObjects(scene.children, true);

  if (intersects.length > 0) {
    console.log('Hit interactive object:', intersects[0].object.userData.type);
    intersects[0].object.material.color.setHex(Math.random() * 0xffffff);
  }
});

function animate() {
  requestAnimationFrame(animate);
  decorativeGroup.rotation.y += 0.002;
  renderer.render(scene, camera);
}

animate();
```

### Example 3: Ray from Arbitrary Origin (Non-Camera Raycasting)

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 5, 10);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Create a wall of boxes
const boxes = [];
for (let x = -3; x <= 3; x++) {
  for (let y = 0; y <= 4; y++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.9, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x8b4513 })
    );
    mesh.position.set(x, y + 0.5, 0);
    scene.add(mesh);
    boxes.push(mesh);
  }
}

// Ground plane
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x228b22 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Lighting
scene.add(new THREE.AmbientLight(0x404040));
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 10, 5);
scene.add(light);

// Visualize the ray
const rayOrigin = new THREE.Vector3(-5, 2, 3);
const rayDirection = new THREE.Vector3(1, 0, -0.5).normalize();

const arrowHelper = new THREE.ArrowHelper(rayDirection, rayOrigin, 15, 0xff0000, 0.3, 0.2);
scene.add(arrowHelper);

// Cast a ray from arbitrary origin
const raycaster = new THREE.Raycaster(rayOrigin, rayDirection);
raycaster.far = 15;

const intersects = raycaster.intersectObjects(boxes);

// Color all hit objects
intersects.forEach((intersection, index) => {
  const intensity = 1 - (index / intersects.length);
  intersection.object.material.color.setRGB(1, intensity * 0.5, 0);

  // Add a small sphere at each intersection point
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffff00 })
  );
  marker.position.copy(intersection.point);
  scene.add(marker);
});

console.log(`Ray hit ${intersects.length} objects`);
intersects.forEach((hit, i) => {
  console.log(`  Hit ${i}: distance=${hit.distance.toFixed(2)}, point=(${hit.point.x.toFixed(2)}, ${hit.point.y.toFixed(2)}, ${hit.point.z.toFixed(2)})`);
});

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}

animate();
```

## Best Practices

1. **Always normalize pointer coordinates** using the canvas bounds, not `window` dimensions, when the canvas does not fill the viewport.

2. **Use `intersectObjects` with `recursive: true`** when your scene uses groups or nested hierarchies -- otherwise child meshes will be silently skipped.

3. **Check the `distance` property** to filter intersections that are too far away or behind visible geometry for your use case.

4. **Cache the Raycaster instance** rather than creating a new one each frame. Reuse the same `THREE.Vector2` for pointer coordinates.

5. **Use layers for performance** when you have many non-interactive objects (particles, decorations, environment). Layer filtering is far cheaper than post-intersection filtering.

6. **Prefer `pointerdown`/`pointerup`/`pointermove`** events over `mousedown`/`touchstart` -- Pointer Events unify mouse and touch input.

7. **Avoid raycasting every frame** if your scene is static. Only raycast on pointer events or when camera/objects move.

8. **Set `near` and `far`** on the raycaster to limit the search range when you know the valid distance bounds.

## Common Pitfalls

1. **Forgetting to normalize direction vectors**: When using `new THREE.Raycaster(origin, direction)`, the direction must be a unit vector. Call `.normalize()` on it.

2. **Wrong coordinate conversion**: Using `window.innerWidth/Height` when the canvas is inside a container with padding/margins produces incorrect coordinates. Always use `getBoundingClientRect()`.

3. **Missing recursive flag**: `intersectObjects(array)` defaults to non-recursive. Objects nested inside `THREE.Group` containers will not be detected unless you pass `true` as the second argument.

4. **Raycasting against invisible objects**: Objects with `visible: false` are still raycasted by default. Check `intersection.object.visible` or use layers to exclude them.

5. **Using `intersectObject` (singular) with a group**: This only tests the group itself, not its children. Use `intersectObjects` with `recursive: true` or pass `[group]` with the recursive flag.

6. **Ignoring object transforms**: The intersection `point` is in world space. If you need local-space coordinates, use `object.worldToLocal(point.clone())`.

7. **Stale pointer data on click**: If you track pointer position in `pointermove` and use it in `click`, the coordinates may not match the actual click position. Track coordinates in both events.

## Performance Considerations

- **BVH acceleration**: For complex meshes (>10k triangles), consider using [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) to build a Bounding Volume Hierarchy. This can speed up raycasting by 10-100x on detailed geometry.

- **Throttle raycasting**: In `pointermove` handlers, throttle raycasting to every 16ms (60fps) or use `requestAnimationFrame` to batch updates rather than raycasting on every pointer event.

- **Reduce target count**: Pass only the objects that could be hit, not the entire scene. Maintain a separate array of interactive objects.

- **Use bounding sphere pre-checks**: Three.js automatically uses bounding sphere checks before detailed face intersection. Ensure geometry bounding spheres are computed via `geometry.computeBoundingSphere()`.

- **InstancedMesh raycasting**: When raycasting against `InstancedMesh`, each instance is tested individually. The `instanceId` field in the intersection identifies which instance was hit. For very large instance counts, consider spatial partitioning.

- **Near/far clipping**: Setting tight `near` and `far` values on the raycaster eliminates objects outside the range before any geometry testing.

## References

- [Three.js Raycaster Documentation](https://threejs.org/docs/#api/en/core/Raycaster)
- [Three.js Layers Documentation](https://threejs.org/docs/#api/en/core/Layers)
- [Three.js Raycaster Examples](https://threejs.org/examples/#webgl_interactive_cubes)
- [three-mesh-bvh - BVH for Fast Raycasting](https://github.com/gkjohnson/three-mesh-bvh)
- [Raycaster Tutorials - SBCode](https://sbcode.net/threejs/raycaster/)
- [Raycasting & Picking Deep Wiki](https://deepwiki.com/mrdoob/three.js/5.1-raycasting-and-picking)

## Related Topics

- [Object Selection and Drag](./object-selection-and-drag.md)
- [Orbit, Fly, and Pointer Controls](./orbit-fly-pointer-controls.md)
- [Touch and Mobile Input](./touch-and-mobile-input.md)

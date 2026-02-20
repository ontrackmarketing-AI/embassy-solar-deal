# Coordinate Systems
> Category: 01 - Core Foundations | Difficulty: Intermediate | Three.js r170+

## Overview

Three.js operates in a right-handed coordinate system where Y points up, X points right, and Z points toward the viewer. Understanding the multiple coordinate spaces -- world, local, screen, and NDC (Normalized Device Coordinates) -- is fundamental to correct rendering, interaction, and animation.

Every vertex in a 3D scene passes through a pipeline of coordinate transformations: from local (model) space, to world space, to camera (view) space, to clip/NDC space, and finally to screen (pixel) space. Being able to convert between these spaces is essential for raycasting, UI overlays, shader programming, and physics integration.

This guide covers each coordinate space, the transformations between them, and practical conversion recipes you will use repeatedly in Three.js development.

## Prerequisites

- Understanding of vectors and matrices (see [Transforms and Math](./transforms-and-math.md))
- Basic scene setup with a camera and renderer (see [Scene & Renderer Setup](./scene-renderer-setup.md))
- Familiarity with the concept of a camera frustum (see [Cameras and Projections](./cameras-and-projections.md))

## Core Concepts

### The Right-Hand Rule

Three.js uses a right-handed coordinate system:

```
       +Y (up)
        |
        |
        |_______ +X (right)
       /
      /
    +Z (toward viewer)
```

To remember: curl the fingers of your right hand from X toward Y; your thumb points in the Z direction.

This differs from some other systems:
- **Unity** uses left-handed (Z goes away from viewer)
- **Blender** uses right-handed but Z is up
- **DirectX** uses left-handed
- **OpenGL/WebGL** uses right-handed (same as Three.js)

### Coordinate Spaces

#### 1. Local (Model/Object) Space

Every object has its own local coordinate system. When you create a `BoxGeometry(1, 1, 1)`, its vertices range from -0.5 to 0.5 on each axis, centered at the local origin (0, 0, 0).

```js
const box = new THREE.Mesh(
  new THREE.BoxGeometry(2, 2, 2),
  new THREE.MeshBasicMaterial()
);
// In local space, corners are at (-1,-1,-1) to (1,1,1)

// Position moves the local origin relative to the parent
box.position.set(5, 0, 0);
// The local origin is now at (5, 0, 0) in the parent's space
// But vertices are still at -1 to 1 in LOCAL space
```

#### 2. World Space

World space is the top-level coordinate system of the scene. An object's world position accounts for all parent transforms in the hierarchy.

```js
const group = new THREE.Group();
group.position.set(10, 0, 0);
scene.add(group);

const child = new THREE.Mesh(geometry, material);
child.position.set(0, 5, 0); // Local position
group.add(child);

// World position = parent world position + local position
const worldPos = new THREE.Vector3();
child.getWorldPosition(worldPos);
console.log(worldPos); // Vector3(10, 5, 0)
```

#### 3. View (Camera/Eye) Space

View space is the coordinate system relative to the camera. The camera sits at the origin, looking down the negative Z axis. This space is defined by the camera's view matrix (the inverse of the camera's world matrix).

```js
// Convert world position to view space
const viewMatrix = camera.matrixWorldInverse;
const worldPoint = new THREE.Vector3(10, 5, 0);
const viewPoint = worldPoint.clone().applyMatrix4(viewMatrix);
// viewPoint.z is negative for objects in front of the camera
```

#### 4. Clip Space / NDC (Normalized Device Coordinates)

After applying the projection matrix, coordinates are in clip space. After perspective division (dividing by W), they become NDC:
- X: -1 (left) to 1 (right)
- Y: -1 (bottom) to 1 (top)
- Z: -1 (near) to 1 (far) in WebGL

```js
// Project a world point to NDC
const worldPoint = new THREE.Vector3(5, 3, -10);
const ndc = worldPoint.clone().project(camera);
// ndc.x: -1 to 1 (left to right)
// ndc.y: -1 to 1 (bottom to top)
// ndc.z: -1 to 1 (near to far)
```

#### 5. Screen (Pixel) Space

Screen space maps NDC to actual pixel coordinates on the canvas:
- X: 0 (left) to canvas.width (right)
- Y: 0 (top) to canvas.height (bottom) -- note Y is flipped vs NDC

```js
// NDC to screen pixel coordinates
function ndcToScreen(ndc, canvas) {
  return {
    x: (ndc.x + 1) / 2 * canvas.clientWidth,
    y: (-ndc.y + 1) / 2 * canvas.clientHeight,
  };
}

// Screen to NDC (for raycasting)
function screenToNDC(screenX, screenY, canvas) {
  return new THREE.Vector2(
    (screenX / canvas.clientWidth) * 2 - 1,
    -(screenY / canvas.clientHeight) * 2 + 1
  );
}
```

### The Transformation Pipeline

```
Local Space  -->  World Space  -->  View Space  -->  Clip Space  -->  NDC  -->  Screen
  (model       (matrixWorld)    (camera.         (camera.         (persp.     (viewport
   matrix)                       matrixWorld-      projection-     division)    transform)
                                 Inverse)          Matrix)
```

Each vertex undergoes this pipeline. The combined Model-View-Projection (MVP) matrix is:

```
MVP = ProjectionMatrix * ViewMatrix * ModelMatrix
```

In Three.js:
- `ModelMatrix` = `object.matrixWorld`
- `ViewMatrix` = `camera.matrixWorldInverse`
- `ProjectionMatrix` = `camera.projectionMatrix`

### Raycaster Coordinates

The `Raycaster` converts 2D screen coordinates to a 3D ray for intersection testing. It expects NDC coordinates via `setFromCamera()`:

```js
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

canvas.addEventListener('click', (event) => {
  // Convert click position to NDC
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);

  const intersects = raycaster.intersectObjects(scene.children, true);
  if (intersects.length > 0) {
    const hit = intersects[0];
    console.log('Hit object:', hit.object.name);
    console.log('Hit point (world):', hit.point);
    console.log('Distance:', hit.distance);
    console.log('Face normal:', hit.face.normal);
  }
});
```

## Complete Code Examples

### Example 1: World Position to Screen Overlay (HTML Labels)

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Create labeled objects
const objects = [
  { name: 'Red Cube', color: 0xff4444, pos: [-3, 1, 0] },
  { name: 'Blue Sphere', color: 0x4444ff, pos: [0, 2, -2] },
  { name: 'Green Cylinder', color: 0x44ff44, pos: [3, 0.5, 1] },
];

const meshes = objects.map(({ name, color, pos }) => {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 16, 16),
    new THREE.MeshStandardMaterial({ color })
  );
  mesh.position.set(...pos);
  mesh.name = name;
  scene.add(mesh);

  // Create HTML label
  const label = document.createElement('div');
  label.textContent = name;
  label.style.cssText = `
    position: absolute; color: white; background: rgba(0,0,0,0.7);
    padding: 4px 8px; border-radius: 4px; font-size: 12px;
    pointer-events: none; white-space: nowrap;
  `;
  document.body.appendChild(label);

  return { mesh, label };
});

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

const tempV = new THREE.Vector3();

function animate() {
  renderer.render(scene, camera);

  // Update label positions
  meshes.forEach(({ mesh, label }) => {
    // Get world position and project to NDC
    mesh.getWorldPosition(tempV);
    tempV.project(camera);

    // Check if object is behind camera
    if (tempV.z > 1) {
      label.style.display = 'none';
      return;
    }
    label.style.display = 'block';

    // Convert NDC to screen pixels
    const x = (tempV.x * 0.5 + 0.5) * renderer.domElement.clientWidth;
    const y = (-tempV.y * 0.5 + 0.5) * renderer.domElement.clientHeight;

    label.style.left = `${x}px`;
    label.style.top = `${y - 30}px`; // Offset above the object
    label.style.transform = 'translateX(-50%)';
  });
}

renderer.setAnimationLoop(animate);
```

### Example 2: Coordinate Space Visualizer

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111122);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(5, 4, 7);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// World axes (RGB = XYZ)
const worldAxes = new THREE.AxesHelper(5);
scene.add(worldAxes);

// World grid (XZ plane)
const grid = new THREE.GridHelper(10, 10, 0x444444, 0x222222);
scene.add(grid);

// Parent object with its own local coordinate system
const parent = new THREE.Group();
parent.position.set(2, 0, 1);
parent.rotation.y = Math.PI / 6;
scene.add(parent);

// Parent axes helper (shows local axes of the parent)
const parentAxes = new THREE.AxesHelper(2);
parent.add(parentAxes);

// Child object in parent's local space
const child = new THREE.Mesh(
  new THREE.BoxGeometry(0.8, 0.8, 0.8),
  new THREE.MeshStandardMaterial({ color: 0xff8844 })
);
child.position.set(2, 1, 0); // Local to parent
parent.add(child);

// Child axes
const childAxes = new THREE.AxesHelper(1);
child.add(childAxes);

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 0.8));

// Debug info panel
const info = document.createElement('pre');
info.style.cssText = `
  position: absolute; top: 10px; left: 10px; color: white;
  background: rgba(0,0,0,0.8); padding: 12px; font-size: 13px;
  font-family: monospace; border-radius: 4px;
`;
document.body.appendChild(info);

const worldPos = new THREE.Vector3();
const ndcPos = new THREE.Vector3();

function animate() {
  controls.update();

  // Get child's positions in different spaces
  child.getWorldPosition(worldPos);
  ndcPos.copy(worldPos).project(camera);

  const screenX = ((ndcPos.x + 1) / 2 * window.innerWidth).toFixed(0);
  const screenY = ((-ndcPos.y + 1) / 2 * window.innerHeight).toFixed(0);

  info.textContent = [
    'CHILD OBJECT COORDINATES',
    '========================',
    `Local:  (${child.position.x.toFixed(2)}, ${child.position.y.toFixed(2)}, ${child.position.z.toFixed(2)})`,
    `World:  (${worldPos.x.toFixed(2)}, ${worldPos.y.toFixed(2)}, ${worldPos.z.toFixed(2)})`,
    `NDC:    (${ndcPos.x.toFixed(2)}, ${ndcPos.y.toFixed(2)}, ${ndcPos.z.toFixed(4)})`,
    `Screen: (${screenX}px, ${screenY}px)`,
    '',
    'PARENT TRANSFORM',
    `Position: (${parent.position.x.toFixed(2)}, ${parent.position.y.toFixed(2)}, ${parent.position.z.toFixed(2)})`,
    `Rotation: ${THREE.MathUtils.radToDeg(parent.rotation.y).toFixed(1)} deg (Y)`,
  ].join('\n');

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
```

### Example 3: Screen-to-World Placement (Click to Place Objects)

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 10, 10);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Ground plane for raycasting
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x333344 })
);
ground.rotation.x = -Math.PI / 2;
ground.name = 'ground';
scene.add(ground);

scene.add(new THREE.GridHelper(20, 20, 0x555555, 0x333333));
scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1).translateY(5).translateX(3));

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const placedObjects = [];

renderer.domElement.addEventListener('click', (event) => {
  const rect = renderer.domElement.getBoundingClientRect();

  // Step 1: Screen to NDC
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  // Step 2: NDC to world ray
  raycaster.setFromCamera(mouse, camera);

  // Step 3: Intersect with ground plane
  const intersects = raycaster.intersectObject(ground);
  if (intersects.length > 0) {
    const point = intersects[0].point; // World coordinates

    // Place a sphere at the click position
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 16, 16),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(Math.random(), 0.7, 0.5),
      })
    );
    sphere.position.copy(point);
    sphere.position.y = 0.3; // Sit on ground
    scene.add(sphere);
    placedObjects.push(sphere);
  }
});

// Double-click to remove nearest object
renderer.domElement.addEventListener('dblclick', (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObjects(placedObjects);
  if (intersects.length > 0) {
    const obj = intersects[0].object;
    scene.remove(obj);
    obj.geometry.dispose();
    obj.material.dispose();
    placedObjects.splice(placedObjects.indexOf(obj), 1);
  }
});

renderer.setAnimationLoop(() => renderer.render(scene, camera));
```

## Best Practices

1. **Always use `getBoundingClientRect()`** for mouse-to-NDC conversion. Do not use `clientX / window.innerWidth` because the canvas may not fill the entire window.

2. **Check `ndc.z > 1` before rendering overlays** for a projected point. A Z value greater than 1 means the object is behind the camera.

3. **Use `object.getWorldPosition(target)`** instead of reading `object.position` when objects are nested. Local position does not account for parent transforms.

4. **Be aware of Y-axis flip** between NDC (Y up) and screen/CSS coordinates (Y down). Always negate Y when converting.

5. **Use the raycaster for screen-to-world conversion** when you need to find points on geometry. For a known plane, `raycaster.ray.intersectPlane()` is more efficient than adding a mesh.

6. **Keep coordinate conversion utilities** in a shared module. You will reuse screen-to-NDC and world-to-screen conversions across many features.

## Common Pitfalls

1. **Forgetting the Y flip**: Screen coordinates have Y increasing downward, but NDC has Y increasing upward. Missing the negation causes inverted interactions.

2. **Using `window.innerWidth` instead of `canvas.clientWidth`**: If the canvas does not fill the viewport (has margins, is in a container), mouse coordinates will be wrong.

3. **Not accounting for canvas CSS transforms**: If the canvas has CSS transforms (`scale`, `translate`), `getBoundingClientRect()` returns transformed coordinates, but raw `clientX`/`clientY` may need adjustment.

4. **Stale world matrices**: Reading `object.matrixWorld` before the first render or after changing transforms returns outdated values. Call `object.updateMatrixWorld(true)` to force an update.

5. **Mixing up `.project()` and `.unproject()`**: `.project(camera)` goes from world to NDC. `.unproject(camera)` goes from NDC to world.

6. **Different coordinate conventions in imported models**: Blender uses Z-up, Unity uses left-handed Y-up. The GLTF format standardizes to right-handed Y-up (matching Three.js), but FBX/OBJ may require rotation on import.

## Performance Considerations

- **Frustum culling** is automatic for meshes. Objects outside the camera frustum are not rendered. For custom objects, set `object.frustumCulled = false` to disable.
- **Raycasting** against many objects can be expensive. Use layers (`raycaster.layers`) to limit what gets tested, or use spatial data structures (BVH, octree) for large scenes.
- **Avoid `project()` / `unproject()` in tight loops** on thousands of points. These involve matrix multiplications. Batch them or use GPU-based approaches for large datasets.
- **`Raycaster.intersectObjects` with `recursive: true`** traverses the entire scene graph. Pass a filtered array of candidate objects when possible.

## References

- [Three.js Raycaster Documentation](https://threejs.org/docs/#api/en/core/Raycaster)
- [An Overview of the Three.js Coordinate System - Medium](https://medium.com/@alexbates39/an-overview-of-the-three-js-coordinate-system-07f75ee76e64)
- [Into Vertex Shaders Part 1: The Spaces of WebGL - Medium](https://medium.com/@Zadvorsky/into-vertex-shaders-part-1-the-spaces-of-webgl-c70ded527841)
- [Transformations and Coordinate Systems - Discover three.js](https://discoverthreejs.com/book/first-steps/transformations/)
- [Three.js Raycaster Tutorial](https://sbcode.net/threejs/raycaster/)
- [World to Screen Coordinate Conversion](https://github.com/josdirksen/threejs-cookbook/blob/master/03-camera/03.07-convert-world-coordintate-to-screen-coordinates.html)

## Related Topics

- [Transforms and Math](./transforms-and-math.md)
- [Cameras and Projections](./cameras-and-projections.md)
- [Scene & Renderer Setup](./scene-renderer-setup.md)
- [Camera Types and Controls](../09-camera-systems/camera-types-and-controls.md)

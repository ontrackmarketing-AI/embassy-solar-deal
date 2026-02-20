# Transforms and Math
> Category: 01 - Core Foundations | Difficulty: Intermediate | Three.js r170+

## Overview

Every object in a Three.js scene has a transform that defines its position, rotation, and scale in 3D space. Under the hood, these transforms are represented by mathematical primitives: `Vector3` for positions and scales, `Euler` or `Quaternion` for rotations, and `Matrix4` for the combined transformation.

Understanding these math classes is essential for anything beyond placing static objects. Character movement, procedural animation, physics integration, camera control, and shader programming all require fluent use of vectors, matrices, and quaternions.

Three.js provides a comprehensive math library that handles most common operations, along with utility functions in `THREE.MathUtils` for clamping, interpolation, angle conversion, and random number generation.

## Prerequisites

- Understanding of 3D coordinate systems (see [Coordinate Systems](./coordinate-systems.md))
- Basic linear algebra (vector addition, dot/cross product concepts)
- Scene and renderer setup (see [Scene & Renderer Setup](./scene-renderer-setup.md))

## Core Concepts

### Vector3

`Vector3` represents a point or direction in 3D space. It is the most frequently used math class in Three.js.

```js
const v = new THREE.Vector3(1, 2, 3);

// Common operations
v.add(new THREE.Vector3(1, 0, 0));         // v = (2, 2, 3)
v.sub(new THREE.Vector3(0, 1, 0));         // v = (2, 1, 3)
v.multiplyScalar(2);                        // v = (4, 2, 6)
v.divideScalar(2);                          // v = (2, 1, 3)

// Length and normalization
const len = v.length();                     // Euclidean length
const unit = v.clone().normalize();         // Unit vector (length = 1)

// Distance between two points
const a = new THREE.Vector3(0, 0, 0);
const b = new THREE.Vector3(3, 4, 0);
const dist = a.distanceTo(b);              // 5

// Dot product (measures alignment: 1 = same dir, 0 = perpendicular, -1 = opposite)
const dot = a.dot(b);

// Cross product (perpendicular vector)
const cross = new THREE.Vector3().crossVectors(a, b);

// Linear interpolation
const midpoint = new THREE.Vector3().lerpVectors(a, b, 0.5);

// Component access
v.x = 10;
v.y = 20;
v.z = 30;
v.set(10, 20, 30);       // Set all at once
v.setX(10);               // Set individual
v.toArray();               // [10, 20, 30]
```

**Important**: Most Vector3 methods mutate the vector in place. Use `.clone()` when you need to preserve the original:

```js
const original = new THREE.Vector3(1, 2, 3);
const modified = original.clone().multiplyScalar(2); // original unchanged
```

### Euler Angles

`Euler` represents rotation as three angles (in radians) around the X, Y, and Z axes, applied in a specific order.

```js
// Euler(x, y, z, order)
const euler = new THREE.Euler(
  Math.PI / 4,    // 45 degrees around X
  0,              // No rotation around Y
  Math.PI / 2,    // 90 degrees around Z
  'XYZ'           // Application order (default)
);

// Object3D.rotation is an Euler
mesh.rotation.x = Math.PI / 4;
mesh.rotation.y = THREE.MathUtils.degToRad(45);
mesh.rotation.set(0, Math.PI, 0);
```

**Rotation orders**: `'XYZ'`, `'YXZ'`, `'ZXY'`, `'ZYX'`, `'YZX'`, `'XZY'`. The order matters -- different orders produce different final orientations for the same angle values.

**Gimbal lock**: Euler angles suffer from gimbal lock, where two rotation axes align and a degree of freedom is lost. This happens when the middle axis rotation approaches 90 degrees. Use quaternions to avoid this.

### Quaternion

`Quaternion` represents rotation without gimbal lock. Quaternions enable smooth interpolation (SLERP) between orientations, which is impossible with Euler angles.

```js
const q = new THREE.Quaternion();

// Set from Euler angles
q.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));

// Set from axis-angle (rotate 90 degrees around Y axis)
const axis = new THREE.Vector3(0, 1, 0);
q.setFromAxisAngle(axis, Math.PI / 2);

// Set to look in a direction
const direction = new THREE.Vector3(1, 0, -1).normalize();
const up = new THREE.Vector3(0, 1, 0);
q.setFromUnitVectors(up, direction);

// Combine rotations (multiply)
const q1 = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(1, 0, 0), Math.PI / 4
);
const q2 = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(0, 1, 0), Math.PI / 4
);
const combined = new THREE.Quaternion().multiplyQuaternions(q1, q2);

// Smooth interpolation (SLERP)
const start = new THREE.Quaternion();
const end = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(0, Math.PI, 0)
);
const halfway = new THREE.Quaternion().slerpQuaternions(start, end, 0.5);

// Apply to mesh
mesh.quaternion.copy(combined);
```

### Matrix4

`Matrix4` is a 4x4 transformation matrix that encodes position, rotation, and scale in a single structure. Every `Object3D` has a `.matrix` (local) and `.matrixWorld` (world) property.

```js
const mat = new THREE.Matrix4();

// Compose from position, quaternion, scale
const position = new THREE.Vector3(1, 2, 3);
const quaternion = new THREE.Quaternion();
const scale = new THREE.Vector3(1, 1, 1);
mat.compose(position, quaternion, scale);

// Decompose back
const p = new THREE.Vector3();
const q = new THREE.Quaternion();
const s = new THREE.Vector3();
mat.decompose(p, q, s);
// p = (1, 2, 3), q = identity, s = (1, 1, 1)

// Create specific transforms
mat.makeTranslation(5, 0, 0);
mat.makeRotationY(Math.PI / 4);
mat.makeScale(2, 2, 2);

// Multiply matrices (combine transforms)
const translation = new THREE.Matrix4().makeTranslation(5, 0, 0);
const rotation = new THREE.Matrix4().makeRotationY(Math.PI / 4);
const combined = new THREE.Matrix4().multiplyMatrices(translation, rotation);

// Apply matrix to a vector
const point = new THREE.Vector3(1, 0, 0);
point.applyMatrix4(combined);

// Inverse matrix (undo a transform)
const inverse = combined.clone().invert();
```

### Local vs World Transforms

Every `Object3D` has two transform representations:
- **Local** (`.position`, `.rotation`, `.quaternion`, `.scale`, `.matrix`): relative to the parent
- **World** (`.matrixWorld`): relative to the scene root

```js
const parent = new THREE.Group();
parent.position.set(10, 0, 0);
scene.add(parent);

const child = new THREE.Mesh(geometry, material);
child.position.set(0, 5, 0); // Local: 5 units above parent
parent.add(child);

// After rendering, child's world position is (10, 5, 0)
const worldPos = new THREE.Vector3();
child.getWorldPosition(worldPos);
console.log(worldPos); // Vector3(10, 5, 0)

// Other world-space getters
const worldQuat = new THREE.Quaternion();
child.getWorldQuaternion(worldQuat);

const worldScale = new THREE.Vector3();
child.getWorldScale(worldScale);

const worldDir = new THREE.Vector3();
child.getWorldDirection(worldDir);
```

### Coordinate Conversion

```js
// Local to world
const localPoint = new THREE.Vector3(1, 0, 0);
const worldPoint = mesh.localToWorld(localPoint.clone());

// World to local
const worldPt = new THREE.Vector3(10, 5, 0);
const localPt = mesh.worldToLocal(worldPt.clone());
```

### lookAt

The `lookAt` method orients an object so its local negative-Z axis points at a target:

```js
// Point camera at a mesh
camera.lookAt(targetMesh.position);

// Point mesh at camera (useful for billboards)
mesh.lookAt(camera.position);

// lookAt with a specific world-up direction
// (Object3D.up defaults to (0, 1, 0))
mesh.up.set(0, 0, 1); // Change up to Z-axis
mesh.lookAt(target);
```

### THREE.MathUtils

A collection of utility functions for common math operations:

```js
// Angle conversion
THREE.MathUtils.degToRad(90);      // 1.5707... (PI/2)
THREE.MathUtils.radToDeg(Math.PI); // 180

// Clamping
THREE.MathUtils.clamp(15, 0, 10);  // 10 (clamp to range)

// Linear interpolation
THREE.MathUtils.lerp(0, 100, 0.5); // 50

// Map a value from one range to another
THREE.MathUtils.mapLinear(5, 0, 10, 0, 100); // 50

// Random
THREE.MathUtils.randFloat(1, 10);         // Random float between 1 and 10
THREE.MathUtils.randInt(1, 10);           // Random int between 1 and 10
THREE.MathUtils.randFloatSpread(100);     // Random float between -50 and 50

// Smooth damping (great for camera follow)
THREE.MathUtils.damp(current, target, lambda, delta);

// UUID generation
THREE.MathUtils.generateUUID(); // "550e8400-e29b-41d4-a716-446655440000"

// Check if power of two
THREE.MathUtils.isPowerOfTwo(256); // true
```

## Complete Code Examples

### Example 1: Orbit One Object Around Another

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 5, 10);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Central sphere
const sun = new THREE.Mesh(
  new THREE.SphereGeometry(1, 32, 32),
  new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xff8800, emissiveIntensity: 0.5 })
);
scene.add(sun);

// Orbiting sphere
const planet = new THREE.Mesh(
  new THREE.SphereGeometry(0.3, 16, 16),
  new THREE.MeshStandardMaterial({ color: 0x4488ff })
);
scene.add(planet);

scene.add(new THREE.AmbientLight(0xffffff, 0.4));
scene.add(new THREE.PointLight(0xffffff, 1, 100));

const clock = new THREE.Clock();
const orbitRadius = 4;
const orbitSpeed = 1;
const orbitAxis = new THREE.Vector3(0, 1, 0.3).normalize();

function animate() {
  const elapsed = clock.getElapsedTime();

  // Compute orbit position using quaternion rotation
  const angle = elapsed * orbitSpeed;
  const q = new THREE.Quaternion().setFromAxisAngle(orbitAxis, angle);
  const offset = new THREE.Vector3(orbitRadius, 0, 0).applyQuaternion(q);
  planet.position.copy(offset);

  // Make sun slowly rotate
  sun.rotation.y = elapsed * 0.2;

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
```

### Example 2: Smooth Camera Follow with Damping

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Target (moves with keyboard)
const target = new THREE.Mesh(
  new THREE.ConeGeometry(0.5, 1, 8),
  new THREE.MeshStandardMaterial({ color: 0x44ff88 })
);
target.rotation.x = Math.PI / 2;
scene.add(target);

// Ground
scene.add(new THREE.GridHelper(50, 50));
scene.add(new THREE.AmbientLight(0xffffff, 0.6));
scene.add(new THREE.DirectionalLight(0xffffff, 0.8));

// Input state
const keys = {};
window.addEventListener('keydown', (e) => { keys[e.code] = true; });
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

const targetVelocity = new THREE.Vector3();
const cameraOffset = new THREE.Vector3(0, 5, 8);
const currentCameraPos = new THREE.Vector3(0, 5, 8);
const dampingFactor = 3;

const clock = new THREE.Clock();

function animate() {
  const delta = clock.getDelta();

  // Move target based on input
  const speed = 10;
  targetVelocity.set(0, 0, 0);
  if (keys['KeyW'] || keys['ArrowUp']) targetVelocity.z -= speed;
  if (keys['KeyS'] || keys['ArrowDown']) targetVelocity.z += speed;
  if (keys['KeyA'] || keys['ArrowLeft']) targetVelocity.x -= speed;
  if (keys['KeyD'] || keys['ArrowRight']) targetVelocity.x += speed;

  target.position.add(targetVelocity.clone().multiplyScalar(delta));

  // Rotate target to face movement direction
  if (targetVelocity.lengthSq() > 0.001) {
    const angle = Math.atan2(targetVelocity.x, targetVelocity.z);
    target.rotation.y = angle;
  }

  // Smooth camera follow using THREE.MathUtils.damp
  const desiredCameraPos = target.position.clone().add(cameraOffset);

  currentCameraPos.x = THREE.MathUtils.damp(currentCameraPos.x, desiredCameraPos.x, dampingFactor, delta);
  currentCameraPos.y = THREE.MathUtils.damp(currentCameraPos.y, desiredCameraPos.y, dampingFactor, delta);
  currentCameraPos.z = THREE.MathUtils.damp(currentCameraPos.z, desiredCameraPos.z, dampingFactor, delta);

  camera.position.copy(currentCameraPos);
  camera.lookAt(target.position);

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
```

### Example 3: Matrix Decomposition and Recomposition

```js
import * as THREE from 'three';

// Demonstrate compose/decompose workflow
function demonstrateMatrixOps() {
  // Create a transform manually
  const position = new THREE.Vector3(5, 2, -3);
  const rotation = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(0, Math.PI / 4, 0)
  );
  const scale = new THREE.Vector3(1.5, 1.5, 1.5);

  // Compose into a single matrix
  const matrix = new THREE.Matrix4();
  matrix.compose(position, rotation, scale);
  console.log('Composed matrix:', matrix.elements);

  // Decompose back to components
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  matrix.decompose(p, q, s);
  console.log('Position:', p); // (5, 2, -3)
  console.log('Scale:', s);    // (1.5, 1.5, 1.5)

  // Apply multiple transforms via matrix multiplication
  const translateMatrix = new THREE.Matrix4().makeTranslation(10, 0, 0);
  const rotateMatrix = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  const scaleMatrix = new THREE.Matrix4().makeScale(2, 2, 2);

  // Order matters: scale, then rotate, then translate (read right to left)
  const combined = new THREE.Matrix4()
    .multiply(translateMatrix)
    .multiply(rotateMatrix)
    .multiply(scaleMatrix);

  // Apply to a point
  const point = new THREE.Vector3(1, 0, 0);
  const transformed = point.clone().applyMatrix4(combined);
  console.log('Transformed point:', transformed);

  // Invert to undo the transform
  const inverse = combined.clone().invert();
  const original = transformed.clone().applyMatrix4(inverse);
  console.log('Back to original:', original); // ~(1, 0, 0)
}

demonstrateMatrixOps();
```

## Best Practices

1. **Use `.clone()` before mutating** vectors, quaternions, or matrices that you need to preserve. Most methods modify in place.

2. **Prefer quaternions for rotation interpolation**. Euler angles cause gimbal lock and produce jerky interpolation. Use `quaternion.slerp()` or `quaternion.slerpQuaternions()` for smooth rotation blending.

3. **Use `THREE.MathUtils.damp()`** for smooth following and easing. It provides frame-rate-independent exponential damping without needing a separate lerp factor.

4. **Avoid allocating vectors inside the render loop**. Create reusable scratch vectors outside the loop and use `.set()` or `.copy()` to update them.

5. **Use `getWorldPosition()` instead of reading `.position` directly** when objects are nested. The `.position` property is local to the parent.

6. **Call `updateMatrixWorld(true)` before reading world transforms** if the scene has not been rendered yet or transforms changed after the last render.

7. **Use `compose()` and `decompose()`** to convert between matrix and component representations. Do not try to extract position/rotation/scale from matrix elements manually.

## Common Pitfalls

1. **Mutating shared references**: `mesh.position.normalize()` mutates the mesh position in place. If you want a normalized copy, use `mesh.position.clone().normalize()`.

2. **Euler order mismatch**: Two Euler rotations with the same angles but different orders produce different orientations. Default is `'XYZ'` but some formats (Blender, Unity) use `'YXZ'` or `'ZYX'`.

3. **Mixing rotation and quaternion**: Setting both `mesh.rotation.x` and `mesh.quaternion` in the same frame causes conflicts. Three.js syncs them, but the last one set wins. Pick one approach per object.

4. **Forgetting `updateProjectionMatrix()`**: Applies to cameras specifically. Changing position does not require it, but changing `fov`, `aspect`, `near`, or `far` does.

5. **Reading stale world matrices**: The `.matrixWorld` property is only updated during rendering. If you need an up-to-date world matrix before rendering, call `object.updateMatrixWorld(true)`.

6. **Matrix multiplication order**: `A.multiply(B)` means A = A * B. Three.js uses column-major order internally. Transform composition reads right-to-left: the rightmost matrix is applied first.

## Performance Considerations

- **Reuse math objects**: Creating `new THREE.Vector3()` in the render loop generates garbage. Declare scratch variables once and reuse them.

```js
// Bad: allocates every frame
function animate() {
  const dir = new THREE.Vector3(1, 0, 0); // GC pressure
  mesh.position.add(dir.multiplyScalar(speed * delta));
}

// Good: reuse
const _dir = new THREE.Vector3();
function animate() {
  _dir.set(1, 0, 0).multiplyScalar(speed * delta);
  mesh.position.add(_dir);
}
```

- **`distanceToSquared()` is faster than `distanceTo()`** when you only need to compare distances (avoids the square root).
- **`lengthSq()` is faster than `length()`** for the same reason.
- **Avoid `updateMatrixWorld(true)`** with `force=true` on large hierarchies. It traverses the entire subtree. Let the renderer handle automatic updates.
- **Matrix operations** are generally faster than equivalent sequences of vector operations for complex transforms.

## References

- [Three.js Vector3 Documentation](https://threejs.org/docs/#api/en/math/Vector3)
- [Three.js Matrix4 Documentation](https://threejs.org/docs/#api/en/math/Matrix4)
- [Three.js Quaternion Documentation](https://threejs.org/docs/#api/en/math/Quaternion)
- [Three.js Euler Documentation](https://threejs.org/docs/#api/en/math/Euler)
- [Three.js MathUtils Documentation](https://threejs.org/docs/#api/en/math/MathUtils)
- [Transformations and Coordinate Systems - Discover three.js](https://discoverthreejs.com/book/first-steps/transformations/)
- [Quaternion Rotation in Three.js](https://dustinpfister.github.io/2023/03/24/threejs-quaternion/)

## Related Topics

- [Coordinate Systems](./coordinate-systems.md)
- [Scene & Renderer Setup](./scene-renderer-setup.md)
- [Cameras and Projections](./cameras-and-projections.md)
- [Cinematic Camera Paths](../09-camera-systems/cinematic-camera-paths.md)

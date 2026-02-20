# Cameras and Projections
> Category: 01 - Core Foundations | Difficulty: Beginner | Three.js r170+

## Overview

Cameras in Three.js define the viewpoint from which a scene is rendered. They determine which parts of the 3D world are visible and how they are projected onto the 2D screen. The two primary camera types -- `PerspectiveCamera` and `OrthographicCamera` -- correspond to the two fundamental projection models in computer graphics.

A `PerspectiveCamera` mimics human vision: distant objects appear smaller, parallel lines converge at vanishing points, and the scene has depth. An `OrthographicCamera` preserves parallel lines and uniform scale regardless of distance, making it ideal for 2D games, CAD views, architectural plans, and isometric perspectives.

Understanding the mathematics behind frustum geometry, aspect ratio management, and projection matrices is essential for avoiding visual artifacts like distortion, clipping, and z-fighting.

## Prerequisites

- Basic understanding of 3D coordinate systems
- Familiarity with the Scene and Renderer setup (see [Scene & Renderer Setup](./scene-renderer-setup.md))
- Basic linear algebra concepts (matrices, vectors)

## Core Concepts

### PerspectiveCamera

The `PerspectiveCamera` defines a pyramidal frustum (a truncated pyramid) that determines the visible volume. Objects outside this frustum are clipped (not rendered).

```js
const camera = new THREE.PerspectiveCamera(fov, aspect, near, far);
```

| Parameter | Type | Description |
|-----------|------|-------------|
| `fov` | Number | Vertical field of view in degrees (typically 45-75) |
| `aspect` | Number | Width / height ratio of the viewport |
| `near` | Number | Near clipping plane distance (minimum: 0.01, typical: 0.1) |
| `far` | Number | Far clipping plane distance (typical: 100-2000) |

**Field of View (FOV):**
- Lower FOV (30-45): Telephoto effect, objects appear flatter and closer together
- Standard FOV (50-60): Approximates human vision
- Higher FOV (75-90): Wide-angle, shows more of the scene but introduces distortion

```js
const camera = new THREE.PerspectiveCamera(
  50,                                       // 50-degree vertical FOV
  window.innerWidth / window.innerHeight,   // Aspect ratio
  0.1,                                      // Near plane at 0.1 units
  1000                                      // Far plane at 1000 units
);
```

### OrthographicCamera

The `OrthographicCamera` defines a box-shaped frustum. All objects within the box are rendered at the same scale regardless of distance.

```js
const camera = new THREE.OrthographicCamera(left, right, top, bottom, near, far);
```

| Parameter | Type | Description |
|-----------|------|-------------|
| `left` | Number | Left plane of the frustum |
| `right` | Number | Right plane of the frustum |
| `top` | Number | Top plane of the frustum |
| `bottom` | Number | Bottom plane of the frustum |
| `near` | Number | Near clipping plane (default: 0.1) |
| `far` | Number | Far clipping plane (default: 2000) |

```js
const frustumSize = 10;
const aspect = window.innerWidth / window.innerHeight;

const camera = new THREE.OrthographicCamera(
  -frustumSize * aspect / 2,   // left
   frustumSize * aspect / 2,   // right
   frustumSize / 2,            // top
  -frustumSize / 2,            // bottom
  0.1,                         // near
  1000                         // far
);
```

### The Frustum

The frustum is the volume of space visible to the camera. Only objects (or portions of objects) inside the frustum are rendered:

```
PerspectiveCamera frustum (truncated pyramid):

        far plane
       /----------\
      /            \
     /    visible   \
    /     volume     \
   /                  \
  /--------------------\
  near plane
  [camera position]


OrthographicCamera frustum (rectangular box):

  +--------------------+
  |                    |
  |    visible         |
  |    volume          |
  |                    |
  +--------------------+
  near            far
  [camera position]
```

### Near and Far Plane Guidelines

The ratio between `far` and `near` determines the precision of the depth buffer. A large ratio (e.g., near=0.001, far=100000) causes **z-fighting** -- flickering surfaces where two objects are at similar depths.

Rules of thumb:
- Keep the near plane as large as possible
- Keep the far plane as small as possible
- Aim for a far/near ratio under 10,000
- Never set near to 0 (PerspectiveCamera requires near > 0)

```js
// Bad: huge ratio causes z-fighting
const badCamera = new THREE.PerspectiveCamera(60, aspect, 0.001, 100000);

// Good: tight frustum
const goodCamera = new THREE.PerspectiveCamera(60, aspect, 0.5, 500);
```

### Projection Matrices

Cameras internally maintain a projection matrix that transforms 3D world coordinates into 2D Normalized Device Coordinates (NDC). This matrix is recomputed whenever you call `camera.updateProjectionMatrix()`.

```js
// Changing FOV at runtime
camera.fov = 30; // Zoom in
camera.updateProjectionMatrix(); // Must call this!

// Changing aspect ratio on resize
camera.aspect = newWidth / newHeight;
camera.updateProjectionMatrix();
```

The projection matrix for a perspective camera uses the formula:

```
| 2n/(r-l)    0       (r+l)/(r-l)    0         |
|    0     2n/(t-b)   (t+b)/(t-b)    0         |
|    0        0      -(f+n)/(f-n)  -2fn/(f-n)  |
|    0        0          -1           0         |

where n=near, f=far, l=left, r=right, t=top, b=bottom
```

### Camera as Object3D

Cameras inherit from `Object3D`, so they have position, rotation, and all standard transform properties:

```js
camera.position.set(5, 3, 8);
camera.lookAt(0, 0, 0);         // Point camera at origin
camera.lookAt(targetMesh.position); // Point at another object

// Cameras can be added as children (follow a parent)
car.add(camera);
camera.position.set(0, 2, -5);  // Offset behind the car
camera.lookAt(car.position);
```

## Complete Code Examples

### Example 1: PerspectiveCamera with FOV Animation

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 2, 6);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// Create grid of boxes
for (let x = -4; x <= 4; x += 2) {
  for (let z = -4; z <= 4; z += 2) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.8, 0.8),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL((x + z + 8) / 16, 0.7, 0.5),
      })
    );
    box.position.set(x, 0, z);
    scene.add(box);
  }
}

scene.add(new THREE.DirectionalLight(0xffffff, 1).translateZ(5).translateY(3));
scene.add(new THREE.AmbientLight(0xffffff, 0.4));

// Animate FOV (dolly zoom / Vertigo effect)
const clock = new THREE.Clock();

function animate() {
  const elapsed = clock.getElapsedTime();

  // Oscillate FOV between 20 and 100 degrees
  camera.fov = 60 + Math.sin(elapsed * 0.5) * 40;
  camera.updateProjectionMatrix();

  // Move camera to compensate, keeping objects roughly the same size
  camera.position.z = 6 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
```

### Example 2: OrthographicCamera for Isometric View

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf0f0f0);

const frustumSize = 10;
const aspect = window.innerWidth / window.innerHeight;

const camera = new THREE.OrthographicCamera(
  -frustumSize * aspect / 2,
   frustumSize * aspect / 2,
   frustumSize / 2,
  -frustumSize / 2,
  0.1,
  100
);

// Classic isometric angle
camera.position.set(10, 10, 10);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// Ground plane
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0xcccccc })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Buildings (isometric city)
const buildings = [
  { pos: [0, 1, 0], size: [2, 2, 2], color: 0x4488ff },
  { pos: [3, 1.5, -1], size: [1.5, 3, 1.5], color: 0xff4488 },
  { pos: [-2, 0.75, 2], size: [1, 1.5, 1], color: 0x44ff88 },
  { pos: [1, 0.5, 3], size: [2, 1, 1], color: 0xffaa44 },
];

buildings.forEach(({ pos, size, color }) => {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    new THREE.MeshStandardMaterial({ color })
  );
  mesh.position.set(...pos);
  mesh.castShadow = true;
  scene.add(mesh);
});

// Lighting
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(5, 10, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);
scene.add(new THREE.AmbientLight(0xffffff, 0.5));

renderer.setAnimationLoop(() => renderer.render(scene, camera));

// Resize handler for orthographic camera
window.addEventListener('resize', () => {
  const newAspect = window.innerWidth / window.innerHeight;

  camera.left = -frustumSize * newAspect / 2;
  camera.right = frustumSize * newAspect / 2;
  camera.top = frustumSize / 2;
  camera.bottom = -frustumSize / 2;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
});
```

### Example 3: Split-Screen Perspective vs Orthographic Comparison

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222222);

// Add objects to the scene
const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 32, 32),
  new THREE.MeshStandardMaterial({ color: 0xff6644 })
);
scene.add(sphere);

const grid = new THREE.GridHelper(10, 10, 0x444444, 0x333333);
scene.add(grid);

scene.add(new THREE.DirectionalLight(0xffffff, 1).translateZ(5).translateY(5));
scene.add(new THREE.AmbientLight(0xffffff, 0.3));

// Perspective camera (left half)
const perspCam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
perspCam.position.set(5, 3, 5);
perspCam.lookAt(0, 0, 0);

// Orthographic camera (right half)
const orthoSize = 5;
const orthoCam = new THREE.OrthographicCamera(
  -orthoSize, orthoSize, orthoSize, -orthoSize, 0.1, 100
);
orthoCam.position.set(5, 3, 5);
orthoCam.lookAt(0, 0, 0);

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.autoClear = false;
document.body.appendChild(renderer.domElement);

const clock = new THREE.Clock();

function animate() {
  const elapsed = clock.getElapsedTime();
  sphere.position.y = Math.sin(elapsed) * 0.5 + 1;

  const w = window.innerWidth;
  const h = window.innerHeight;
  const halfW = Math.floor(w / 2);

  renderer.clear();

  // Left: Perspective
  perspCam.aspect = halfW / h;
  perspCam.updateProjectionMatrix();
  renderer.setViewport(0, 0, halfW, h);
  renderer.setScissor(0, 0, halfW, h);
  renderer.setScissorTest(true);
  renderer.render(scene, perspCam);

  // Right: Orthographic
  orthoCam.left = -orthoSize * (halfW / h);
  orthoCam.right = orthoSize * (halfW / h);
  orthoCam.updateProjectionMatrix();
  renderer.setViewport(halfW, 0, w - halfW, h);
  renderer.setScissor(halfW, 0, w - halfW, h);
  renderer.render(scene, orthoCam);

  renderer.setScissorTest(false);
}

renderer.setAnimationLoop(animate);
```

## Best Practices

1. **Choose FOV based on use case**: 45-60 for architectural visualization, 60-75 for games, 30-45 for product close-ups.

2. **Always update the projection matrix** after modifying any camera parameter (`fov`, `aspect`, `near`, `far`, `left`, `right`, `top`, `bottom`).

3. **Match the orthographic frustum to the viewport aspect ratio** to prevent stretching. Recalculate `left`/`right` (or `top`/`bottom`) on resize.

4. **Use `camera.lookAt()` for simple targeting**. For more complex camera behavior, use controls or manual quaternion math.

5. **Prefer `camera.layers`** to selectively render objects visible only to specific cameras (useful for UI overlays, debug views).

6. **Keep near/far ratio minimal** for better depth buffer precision. A scene with near=0.1 and far=100 has much better depth precision than near=0.001 and far=10000.

## Common Pitfalls

1. **Aspect ratio mismatch**: Setting up the camera with a hardcoded aspect ratio and not updating it on window resize causes stretching.

2. **Near plane too small**: Setting `near` to 0.001 causes severe z-fighting. Use the largest near value your scene allows.

3. **Forgetting `updateProjectionMatrix()`**: Changing `camera.fov = 30` does nothing visually until you call `camera.updateProjectionMatrix()`.

4. **OrthographicCamera stretching**: Unlike perspective cameras that just need an aspect ratio, orthographic cameras need their left/right/top/bottom bounds recalculated proportionally on resize.

5. **Camera inside geometry**: If the near plane is too close and the camera is near a surface, you get visual artifacts. Use backface culling or adjust the near plane.

6. **Confusing FOV units**: Three.js uses degrees for `fov`, but most math functions (sin, cos, tan) use radians. Use `THREE.MathUtils.degToRad()` for conversions.

## Performance Considerations

- **Frustum culling** is automatic in Three.js. Objects entirely outside the camera frustum are not sent to the GPU. Keep the frustum tight to maximize culling benefits.
- **Smaller far/near ratio** means more depth buffer precision and fewer rendering artifacts. This is especially important on mobile devices with limited depth buffer precision (16-bit vs 24-bit).
- **Multiple cameras** (split-screen, picture-in-picture) multiply the draw calls. Each camera view requires a full scene traversal and render.
- **`logarithmicDepthBuffer`** on the renderer fixes z-fighting for extreme near/far ratios but adds per-fragment computation cost.
- **OrthographicCamera** is slightly cheaper than PerspectiveCamera because the projection math is simpler, but the difference is negligible in practice.

## References

- [Three.js PerspectiveCamera Docs](https://threejs.org/docs/#api/en/cameras/PerspectiveCamera)
- [Three.js OrthographicCamera Docs](https://threejs.org/docs/#api/en/cameras/OrthographicCamera)
- [Three.js Camera Source Code](https://github.com/mrdoob/three.js/blob/master/src/cameras/PerspectiveCamera.js)
- [Exploring Cameras in Three.js - Medium](https://medium.com/@gopisaikrishna.vuta/exploring-cameras-in-three-js-32e268a6bebd)
- [Three.js Fundamentals - Cameras](https://threejsfundamentals.org/threejs/lessons/threejs-cameras.html)
- [Scene, Camera and Renderer Tutorial](https://sbcode.net/threejs/scene-camera-renderer/)

## Related Topics

- [Scene & Renderer Setup](./scene-renderer-setup.md)
- [Coordinate Systems](./coordinate-systems.md)
- [Camera Types and Controls](../09-camera-systems/camera-types-and-controls.md)
- [Cinematic Camera Paths](../09-camera-systems/cinematic-camera-paths.md)

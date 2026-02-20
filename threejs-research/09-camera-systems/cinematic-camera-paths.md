# Cinematic Camera Paths
> Category: 09 - Camera Systems | Difficulty: Intermediate | Three.js r170+

## Overview

Cinematic camera paths bring a film-like quality to 3D web experiences. Instead of static or user-controlled viewpoints, the camera follows predefined paths through the scene, creating dolly shots, crane movements, and flythrough sequences that guide the viewer's attention.

Three.js provides built-in curve classes like `CatmullRomCurve3` for defining smooth paths through 3D space. Combined with animation libraries like GSAP or the built-in `THREE.AnimationMixer`, these curves enable complex camera choreography that would be difficult to achieve with manual positioning.

This guide covers path creation with spline curves, camera orientation along paths, easing functions, GSAP integration, keyframe animation, and practical patterns for scroll-driven camera movement.

## Prerequisites

- Camera fundamentals (see [Cameras and Projections](../01-core-foundations/cameras-and-projections.md))
- Transforms and math (see [Transforms and Math](../01-core-foundations/transforms-and-math.md))
- Basic understanding of animation timing and easing

## Core Concepts

### CatmullRomCurve3

`CatmullRomCurve3` creates a smooth spline curve that passes through a set of control points. It is the most commonly used curve for camera paths.

```js
const curve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-10, 2, 10),
  new THREE.Vector3(-5, 5, 5),
  new THREE.Vector3(0, 3, 0),
  new THREE.Vector3(5, 5, -5),
  new THREE.Vector3(10, 2, -10),
]);

// Curve options
curve.closed = false;          // true = loop the path
curve.curveType = 'catmullrom'; // 'catmullrom', 'centripetal', 'chordal'
curve.tension = 0.5;           // 0 = sharp corners, 1 = smooth

// Get a point at parameter t (0 to 1)
const point = curve.getPointAt(0.5);      // Uniform spacing
const pointRaw = curve.getPoint(0.5);     // Non-uniform spacing

// Get evenly spaced points for visualization
const points = curve.getPoints(100);       // 100 evenly spaced points
```

**`getPointAt` vs `getPoint`**: `getPointAt` uses arc-length parameterization for uniform speed along the curve. `getPoint` uses the raw parameter, causing the camera to speed up and slow down based on control point spacing. Always use `getPointAt` for camera paths.

### Visualizing the Path

```js
// Create a visible line from the curve
const lineGeometry = new THREE.BufferGeometry().setFromPoints(
  curve.getPoints(200)
);
const lineMaterial = new THREE.LineBasicMaterial({ color: 0xff4444 });
const pathLine = new THREE.Line(lineGeometry, lineMaterial);
scene.add(pathLine);

// Show control points
const pointsGroup = new THREE.Group();
curve.points.forEach((p) => {
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffff00 })
  );
  sphere.position.copy(p);
  pointsGroup.add(sphere);
});
scene.add(pointsGroup);
```

### Camera Orientation Along a Path

Moving the camera along a path is only half the problem -- you also need to orient it. Common approaches:

#### 1. Look at a fixed point

```js
function updateCamera(t) {
  const pos = curve.getPointAt(t);
  camera.position.copy(pos);
  camera.lookAt(0, 0, 0); // Always look at scene center
}
```

#### 2. Look ahead on the path

```js
function updateCamera(t) {
  const pos = curve.getPointAt(t);
  const lookAheadT = Math.min(t + 0.01, 1);
  const lookAt = curve.getPointAt(lookAheadT);

  camera.position.copy(pos);
  camera.lookAt(lookAt);
}
```

#### 3. Follow a separate lookAt path

```js
const positionCurve = new THREE.CatmullRomCurve3([/* camera positions */]);
const targetCurve = new THREE.CatmullRomCurve3([/* lookAt targets */]);

function updateCamera(t) {
  camera.position.copy(positionCurve.getPointAt(t));
  camera.lookAt(targetCurve.getPointAt(t));
}
```

#### 4. Use tangent for forward direction

```js
function updateCamera(t) {
  const pos = curve.getPointAt(t);
  const tangent = curve.getTangentAt(t);

  camera.position.copy(pos);
  // Point camera in the direction of travel
  camera.lookAt(pos.clone().add(tangent));
}
```

### Basic Animation Loop

```js
const clock = new THREE.Clock();
const duration = 10; // seconds for full path traversal

function animate() {
  const elapsed = clock.getElapsedTime();
  const t = (elapsed % duration) / duration; // Loop 0-1

  const pos = curve.getPointAt(t);
  const lookAheadT = Math.min(t + 0.01, 1);
  const lookAt = curve.getPointAt(lookAheadT);

  camera.position.copy(pos);
  camera.lookAt(lookAt);

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
```

### Easing Functions

Linear traversal feels mechanical. Apply easing to the `t` parameter for more cinematic motion:

```js
// Ease in-out (smooth start and stop)
function easeInOutCubic(t) {
  return t < 0.5
    ? 4 * t * t * t
    : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Ease out (start fast, slow down)
function easeOutQuad(t) {
  return 1 - (1 - t) * (1 - t);
}

// Apply easing to path traversal
function animate() {
  const elapsed = clock.getElapsedTime();
  const rawT = Math.min(elapsed / duration, 1);
  const easedT = easeInOutCubic(rawT);

  camera.position.copy(curve.getPointAt(easedT));
}
```

### GSAP Camera Animation

GSAP provides a powerful animation engine with easing, timelines, and scrubbing. It integrates naturally with Three.js.

```js
import gsap from 'gsap';

// Simple position animation
gsap.to(camera.position, {
  x: 5,
  y: 3,
  z: 8,
  duration: 2,
  ease: 'power2.inOut',
  onUpdate: () => {
    camera.lookAt(0, 0, 0);
  },
});

// Animate along a curve using a progress object
const progress = { t: 0 };

gsap.to(progress, {
  t: 1,
  duration: 8,
  ease: 'power1.inOut',
  onUpdate: () => {
    const pos = curve.getPointAt(progress.t);
    const lookAheadT = Math.min(progress.t + 0.01, 1);
    const lookAt = curve.getPointAt(lookAheadT);

    camera.position.copy(pos);
    camera.lookAt(lookAt);
  },
});
```

### GSAP Timeline for Multi-Shot Sequences

```js
const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });

// Shot 1: Establishing shot (wide)
tl.to(camera.position, {
  x: 10, y: 8, z: 10,
  duration: 3,
  onUpdate: () => camera.lookAt(0, 1, 0),
});

// Shot 2: Move in closer
tl.to(camera.position, {
  x: 3, y: 2, z: 4,
  duration: 2,
  onUpdate: () => camera.lookAt(0, 1, 0),
});

// Shot 3: Orbit around (using custom progress)
const orbitProgress = { angle: 0 };
tl.to(orbitProgress, {
  angle: Math.PI,
  duration: 4,
  onUpdate: () => {
    const radius = 4;
    camera.position.x = Math.cos(orbitProgress.angle) * radius;
    camera.position.z = Math.sin(orbitProgress.angle) * radius;
    camera.position.y = 2;
    camera.lookAt(0, 1, 0);
  },
});

// Shot 4: Final close-up
tl.to(camera.position, {
  x: 1, y: 1.5, z: 2,
  duration: 2,
  onUpdate: () => camera.lookAt(0, 1, 0),
});
```

### Scroll-Driven Camera Path

```js
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Create a tall page for scrolling
document.body.style.height = '500vh';

const progress = { t: 0 };

gsap.to(progress, {
  t: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1, // Smooth scrubbing (1 second catch-up)
  },
  onUpdate: () => {
    const pos = curve.getPointAt(progress.t);
    const lookAt = curve.getPointAt(Math.min(progress.t + 0.02, 1));
    camera.position.copy(pos);
    camera.lookAt(lookAt);
  },
});
```

## Complete Code Examples

### Example 1: Dolly Shot Along a Curve

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// Scene content: corridor of arches
for (let i = 0; i < 20; i++) {
  const z = -i * 3;
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(2, 0.15, 8, 32, Math.PI),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(i / 20, 0.7, 0.5),
    })
  );
  arch.position.set(0, 2, z);
  scene.add(arch);

  // Floor markers
  const marker = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x444444 })
  );
  marker.rotation.x = -Math.PI / 2;
  marker.position.set(0, 0, z);
  scene.add(marker);
}

scene.add(new THREE.AmbientLight(0xffffff, 0.4));
const pointLight = new THREE.PointLight(0xffffff, 1, 30);
scene.add(pointLight);

// Camera path: gentle S-curve through the corridor
const cameraCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 1.5, 5),
  new THREE.Vector3(1, 1.8, -5),
  new THREE.Vector3(-1, 1.5, -15),
  new THREE.Vector3(0.5, 1.8, -25),
  new THREE.Vector3(-0.5, 1.5, -35),
  new THREE.Vector3(0, 1.8, -50),
]);

// Visualize path
const pathLine = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints(cameraCurve.getPoints(200)),
  new THREE.LineBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.3 })
);
scene.add(pathLine);

const clock = new THREE.Clock();
const duration = 15;

function animate() {
  const elapsed = clock.getElapsedTime();
  const rawT = (elapsed % duration) / duration;

  // Ease in-out for smooth start/stop
  const t = rawT < 0.5
    ? 2 * rawT * rawT
    : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

  const pos = cameraCurve.getPointAt(t);
  const lookAheadT = Math.min(t + 0.02, 1);
  const lookAt = cameraCurve.getPointAt(lookAheadT);

  camera.position.copy(pos);
  camera.lookAt(lookAt);

  // Move point light with camera
  pointLight.position.copy(pos);

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
```

### Example 2: GSAP Multi-Phase Cinematic Sequence

```js
import * as THREE from 'three';
import gsap from 'gsap';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a1a);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(20, 10, 20);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

// Scene: central monument with surrounding elements
const monument = new THREE.Mesh(
  new THREE.CylinderGeometry(0.5, 1.5, 8, 6),
  new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.3, roughness: 0.5 })
);
monument.position.y = 4;
scene.add(monument);

// Ring of pillars
for (let i = 0; i < 12; i++) {
  const angle = (i / 12) * Math.PI * 2;
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 5, 8),
    new THREE.MeshStandardMaterial({ color: 0x888899 })
  );
  pillar.position.set(Math.cos(angle) * 8, 2.5, Math.sin(angle) * 8);
  scene.add(pillar);
}

// Ground
scene.add(new THREE.Mesh(
  new THREE.CircleGeometry(20, 64),
  new THREE.MeshStandardMaterial({ color: 0x333344 })
).rotateX(-Math.PI / 2));

scene.add(new THREE.AmbientLight(0x4444ff, 0.3));
const key = new THREE.DirectionalLight(0xffffff, 1.5);
key.position.set(10, 15, 5);
scene.add(key);

// Cinematic sequence using GSAP timeline
const lookTarget = { x: 0, y: 4, z: 0 };

const tl = gsap.timeline({
  repeat: -1,
  repeatDelay: 1,
  defaults: { ease: 'power2.inOut' },
});

// Phase 1: Wide establishing shot with slow zoom
tl.set(camera.position, { x: 25, y: 12, z: 25 });
tl.to(camera.position, {
  x: 15, y: 8, z: 15,
  duration: 4,
  onUpdate: () => camera.lookAt(lookTarget.x, lookTarget.y, lookTarget.z),
});

// Phase 2: Low angle approach
tl.to(camera.position, {
  x: 6, y: 1.5, z: 6,
  duration: 3,
  onUpdate: () => camera.lookAt(lookTarget.x, lookTarget.y, lookTarget.z),
});

// Phase 3: Orbit around monument
const orbit = { angle: Math.PI / 4 };
tl.to(orbit, {
  angle: Math.PI / 4 + Math.PI * 1.5,
  duration: 6,
  ease: 'power1.inOut',
  onUpdate: () => {
    camera.position.x = Math.cos(orbit.angle) * 6;
    camera.position.z = Math.sin(orbit.angle) * 6;
    camera.position.y = 1.5 + Math.sin(orbit.angle * 2) * 2;
    camera.lookAt(0, 4, 0);
  },
});

// Phase 4: Crane shot (rise up looking down)
tl.to(camera.position, {
  x: 0.1, y: 20, z: 0.1,
  duration: 3,
  onUpdate: () => camera.lookAt(0, 0, 0),
});

// Phase 5: Pull back to wide shot
tl.to(camera.position, {
  x: 25, y: 12, z: 25,
  duration: 3,
  onUpdate: () => camera.lookAt(0, 4, 0),
});

renderer.setAnimationLoop(() => renderer.render(scene, camera));
```

### Example 3: Keyframe Camera Animation with AnimationMixer

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222233);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Scene content
const box = new THREE.Mesh(
  new THREE.BoxGeometry(2, 2, 2),
  new THREE.MeshStandardMaterial({ color: 0xff6644 })
);
scene.add(box);
scene.add(new THREE.GridHelper(20, 20));
scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

// Define camera keyframes using Three.js animation system
const times = [0, 2, 4, 6, 8]; // seconds

const positionValues = [
  5, 3, 5,     // t=0: Front-right
  -5, 2, 5,    // t=2: Front-left
  -5, 5, -5,   // t=4: Back-left high
  5, 1, -3,    // t=6: Back-right low
  5, 3, 5,     // t=8: Return to start
];

const positionTrack = new THREE.VectorKeyframeTrack(
  '.position',
  times,
  positionValues,
  THREE.InterpolateSmooth // Smooth interpolation between keyframes
);

// Optional: animate FOV for dramatic effect
const fovTimes = [0, 4, 8];
const fovValues = [50, 35, 50]; // Zoom in at midpoint

const fovTrack = new THREE.NumberKeyframeTrack(
  '.fov',
  fovTimes,
  fovValues,
  THREE.InterpolateSmooth
);

// Create animation clip and mixer
const clip = new THREE.AnimationClip('cameraFlythrough', 8, [positionTrack, fovTrack]);
const mixer = new THREE.AnimationMixer(camera);
const action = mixer.clipAction(clip);
action.setLoop(THREE.LoopRepeat);
action.play();

const clock = new THREE.Clock();

function animate() {
  const delta = clock.getDelta();
  mixer.update(delta);

  // Update projection matrix when FOV changes
  camera.updateProjectionMatrix();
  camera.lookAt(box.position);

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
```

## Best Practices

1. **Use `getPointAt()` (not `getPoint()`)** for uniform speed along curves. The `At` variant uses arc-length parameterization.

2. **Look ahead on the curve** rather than at a fixed point for natural camera orientation. An offset of 0.01-0.05 on the t parameter provides smooth forward-facing.

3. **Separate position and lookAt curves** for maximum creative control. The camera path and what it looks at do not need to follow the same trajectory.

4. **Add easing at the start and end** of path traversals. Linear motion along a curve still feels abrupt at the endpoints.

5. **Use GSAP timelines** for complex sequences with multiple phases. They handle timing, easing, sequencing, and scrubbing out of the box.

6. **Preview paths visually** by rendering the curve as a line during development. Remove it for production.

7. **Keep path segments reasonably short** in duration (3-8 seconds each). Long continuous movements without cuts feel slow and boring.

## Common Pitfalls

1. **Camera flipping at curve endpoints**: When the look direction reverses, the camera can flip 180 degrees. Use quaternion slerp between orientations to prevent sudden flips.

2. **Speed variations with `getPoint`**: Non-uniform parameterization causes the camera to accelerate through sparse control points and slow down through dense ones.

3. **Forgetting `updateProjectionMatrix()`** when animating FOV. The camera will not reflect the new field of view without this call.

4. **Jerky lookAt transitions**: `camera.lookAt()` snaps instantly. For smooth transitions, interpolate the lookAt target position over time.

5. **Closed curves with sharp corners**: Even CatmullRom curves can produce sharp transitions at the closure point. Ensure the first and last few control points create a smooth loop.

6. **GSAP `onUpdate` not called on first frame**: The initial state may not match the animation start. Set initial camera position explicitly before the timeline starts.

## Performance Considerations

- **Curve evaluation** (`getPointAt`) is lightweight but involves arc-length table lookups. Cache the result if you need the same point multiple times per frame.
- **GSAP timelines** have negligible overhead. The performance cost comes from what you do in `onUpdate`, not from GSAP itself.
- **AnimationMixer** is efficient for predefined keyframe animations. It avoids the overhead of GSAP for simple, predetermined paths.
- **Scroll-driven animations** should use `scrub` (GSAP ScrollTrigger) rather than computing progress manually. ScrollTrigger handles debouncing and performance optimizations internally.
- **Avoid creating new `Vector3` instances** inside animation callbacks. Reuse scratch vectors declared outside the loop.

## References

- [Three.js CatmullRomCurve3 Documentation](https://threejs.org/docs/#api/en/extras/curves/CatmullRomCurve3)
- [Three.js AnimationMixer Documentation](https://threejs.org/docs/#api/en/animation/AnimationMixer)
- [GSAP + Three.js Camera Transitions - Wael Yasmina](https://waelyasmina.net/articles/animating-camera-transitions-in-three-js-using-gsap/)
- [Coding a Cinematic Camera Path - DEPT](https://www.deptagency.com/en-us/insight/coding-a-cinematic-camera-path/)
- [three-story-controls Library](https://nytimes.github.io/three-story-controls/)
- [GSAP + Three.js Motion Paths - GSAP Forums](https://gsap.com/community/forums/topic/28242-motion-paths-and-3d-objects-gsapjs-and-threejs/)
- [Camera Path Following with CatmullRomCurve3](https://github.com/ClassOutside/ThreeJS_Camera_Follow_Path)

## Related Topics

- [Camera Types and Controls](./camera-types-and-controls.md)
- [Depth of Field and Motion Blur](./depth-of-field-and-motion-blur.md)
- [Transforms and Math](../01-core-foundations/transforms-and-math.md)
- [Cameras and Projections](../01-core-foundations/cameras-and-projections.md)

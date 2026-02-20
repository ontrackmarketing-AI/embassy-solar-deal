# Keyframe Animation
> Category: 11 - Animation Systems | Difficulty: Intermediate | Three.js r170+

## Overview

Three.js has a built-in animation system based on keyframe tracks, animation clips, and a mixer/action architecture. This system is designed primarily to play back animations authored in DCC tools (Blender, Maya, 3ds Max) and exported via GLTF, FBX, or other formats. It can also be used to create animations programmatically in code.

The architecture follows a layered design: **KeyframeTrack** stores raw keyframe data (times and values for a single property), **AnimationClip** bundles multiple tracks into a named animation, **AnimationMixer** manages playback state for a scene graph, and **AnimationAction** provides playback controls (play, pause, stop, crossfade, loop modes). This separation allows mixing, blending, and crossfading between multiple clips on the same object.

This system is the standard way to handle pre-authored character animations, GLTF model animations, skeletal motion, and any animation data that comes from external tools. For programmatic or event-driven animation, libraries like GSAP or Tween.js are often more ergonomic, but the built-in system is essential when working with imported animated models.

## Prerequisites

- Three.js scene setup (scene, camera, renderer, animation loop)
- Understanding of the Three.js scene graph (Object3D hierarchy)
- Basic familiarity with 3D animation concepts (keyframes, interpolation, bones)
- Knowledge of GLTF/GLB format for working with imported animations

## Core Concepts

### KeyframeTrack

A KeyframeTrack defines how a single property changes over time. It stores two arrays: `times` (when) and `values` (what). Three.js provides typed track classes:

```js
import * as THREE from 'three';

// Position track: animate the .position property
const positionTrack = new THREE.VectorKeyframeTrack(
  '.position',           // property path
  [0, 1, 2, 3],          // times (seconds)
  [                      // values (x,y,z for each time)
    0, 0, 0,             // t=0: position (0, 0, 0)
    2, 0, 0,             // t=1: position (2, 0, 0)
    2, 2, 0,             // t=2: position (2, 2, 0)
    0, 0, 0,             // t=3: back to start
  ]
);

// Rotation track (quaternion): animate .quaternion
const axis = new THREE.Vector3(0, 1, 0);
const q0 = new THREE.Quaternion().setFromAxisAngle(axis, 0);
const q1 = new THREE.Quaternion().setFromAxisAngle(axis, Math.PI);
const q2 = new THREE.Quaternion().setFromAxisAngle(axis, Math.PI * 2);

const rotationTrack = new THREE.QuaternionKeyframeTrack(
  '.quaternion',
  [0, 1.5, 3],
  [...q0.toArray(), ...q1.toArray(), ...q2.toArray()]
);

// Scale track
const scaleTrack = new THREE.VectorKeyframeTrack(
  '.scale',
  [0, 0.5, 1, 1.5, 2],
  [
    1, 1, 1,    // t=0
    1.5, 1.5, 1.5,  // t=0.5
    1, 1, 1,    // t=1
    0.8, 0.8, 0.8,  // t=1.5
    1, 1, 1,    // t=2
  ]
);

// Color track (for material properties)
const colorTrack = new THREE.ColorKeyframeTrack(
  '.material.color',
  [0, 1, 2],
  [1, 0, 0,  0, 1, 0,  0, 0, 1]  // red -> green -> blue
);

// Boolean track (visibility toggle)
const visibilityTrack = new THREE.BooleanKeyframeTrack(
  '.visible',
  [0, 1, 2],
  [true, false, true]
);

// Number track (opacity)
const opacityTrack = new THREE.NumberKeyframeTrack(
  '.material.opacity',
  [0, 1, 2],
  [1, 0.2, 1]
);
```

Track types:
- `VectorKeyframeTrack` -- position, scale, any Vector3
- `QuaternionKeyframeTrack` -- rotation as quaternion (uses SLERP)
- `NumberKeyframeTrack` -- single numeric values (opacity, intensity)
- `ColorKeyframeTrack` -- RGB color values
- `BooleanKeyframeTrack` -- on/off toggles (visibility)
- `StringKeyframeTrack` -- string values (rarely used)

### Interpolation Modes

Each track can use different interpolation between keyframes:

```js
// Set interpolation mode
positionTrack.setInterpolation(THREE.InterpolateLinear);    // default -- linear lerp
positionTrack.setInterpolation(THREE.InterpolateSmooth);    // cubic spline
positionTrack.setInterpolation(THREE.InterpolateDiscrete);  // snap (no interpolation)
```

### AnimationClip

An AnimationClip bundles multiple KeyframeTracks into a named animation unit:

```js
const clip = new THREE.AnimationClip(
  'moveAndSpin',  // name
  3,              // duration in seconds (-1 to auto-calculate)
  [positionTrack, rotationTrack, scaleTrack]  // tracks
);

// Static helpers
THREE.AnimationClip.findByName(clips, 'walk');  // find clip by name in array
THREE.AnimationClip.toJSON(clip);               // serialize
THREE.AnimationClip.parse(json);                // deserialize
```

### AnimationMixer

The AnimationMixer is the playback engine. It manages time progression and updates the animated object's properties:

```js
const mixer = new THREE.AnimationMixer(mesh);

// IMPORTANT: update the mixer every frame in your render loop
function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  mixer.update(delta);  // advance all active actions
  renderer.render(scene, camera);
}
```

The mixer is bound to a root object. It can animate any descendant in the scene graph using dot-separated property paths.

### AnimationAction

AnimationAction is the playback controller. You get one by calling `mixer.clipAction(clip)`:

```js
const action = mixer.clipAction(clip);

// Basic playback
action.play();      // start playing
action.stop();      // stop and reset
action.paused = true;  // pause at current time
action.paused = false; // resume

// Time control
action.time = 1.5;           // jump to specific time
action.timeScale = 2;        // play at 2x speed
action.timeScale = -1;       // play in reverse
action.setDuration(5);       // stretch/compress to 5 seconds

// Weight (blend strength)
action.weight = 0.5;         // 50% influence
action.setEffectiveWeight(1); // full influence

// Reset
action.reset();              // reset time, weight, and loop count
```

### Loop Modes

```js
action.setLoop(THREE.LoopRepeat, Infinity);  // loop forever (default)
action.setLoop(THREE.LoopOnce, 1);           // play once
action.setLoop(THREE.LoopPingPong, 3);       // forward-backward, 3 times

// Hold final frame after LoopOnce
action.clampWhenFinished = true;
action.setLoop(THREE.LoopOnce, 1);
```

### Crossfading Between Clips

Smoothly transition between two animations:

```js
const walkAction = mixer.clipAction(walkClip);
const runAction = mixer.clipAction(runClip);

walkAction.play();

function crossfadeTo(fromAction, toAction, duration = 0.5) {
  toAction.reset();
  toAction.play();
  toAction.crossFadeFrom(fromAction, duration, true);
}

// Trigger crossfade on keypress
document.addEventListener('keydown', (e) => {
  if (e.key === 'r') crossfadeTo(walkAction, runAction, 0.3);
  if (e.key === 'w') crossfadeTo(runAction, walkAction, 0.3);
});
```

Alternative using `fadeIn` / `fadeOut`:

```js
function switchAnimation(fromAction, toAction, duration = 0.4) {
  fromAction.fadeOut(duration);
  toAction.reset().fadeIn(duration).play();
}
```

### Mixer Events

```js
mixer.addEventListener('finished', (e) => {
  console.log('Animation finished:', e.action.getClip().name);
});

mixer.addEventListener('loop', (e) => {
  console.log('Animation looped:', e.action.getClip().name);
});
```

## Complete Code Examples

### Example 1: Programmatic Keyframe Animation

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.4));
scene.add(new THREE.DirectionalLight(0xffffff, 0.8));

// Create the mesh to animate
const mesh = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1, 0.3, 128, 32),
  new THREE.MeshStandardMaterial({ color: 0x4488ff, metalness: 0.5, roughness: 0.3 })
);
scene.add(mesh);

// Build keyframe tracks
const posTrack = new THREE.VectorKeyframeTrack(
  '.position',
  [0, 1, 2, 3, 4],
  [
    0, 0, 0,
    3, 1, 0,
    0, 2, -2,
    -3, 1, 0,
    0, 0, 0,
  ]
);
posTrack.setInterpolation(THREE.InterpolateSmooth);

const q0 = new THREE.Quaternion();
const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0));
const q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI * 2, 0));

const rotTrack = new THREE.QuaternionKeyframeTrack(
  '.quaternion',
  [0, 2, 4],
  [...q0.toArray(), ...q1.toArray(), ...q2.toArray()]
);

const colorTrack = new THREE.ColorKeyframeTrack(
  '.material.color',
  [0, 1, 2, 3, 4],
  [
    0.27, 0.53, 1.0,   // blue
    1.0, 0.3, 0.5,     // pink
    0.3, 1.0, 0.5,     // green
    1.0, 0.8, 0.2,     // gold
    0.27, 0.53, 1.0,   // back to blue
  ]
);

// Create clip and action
const clip = new THREE.AnimationClip('orbit', 4, [posTrack, rotTrack, colorTrack]);
const mixer = new THREE.AnimationMixer(mesh);
const action = mixer.clipAction(clip);
action.setLoop(THREE.LoopRepeat, Infinity);
action.play();

// Render loop
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  mixer.update(clock.getDelta());
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Loading and Playing GLTF Animations

```js
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222222);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0);
controls.update();

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
const dirLight = new THREE.DirectionalLight(0xffffff, 1);
dirLight.position.set(5, 8, 5);
dirLight.castShadow = true;
scene.add(dirLight);

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.MeshStandardMaterial({ color: 0x555555 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

let mixer;
const actions = {};
let activeAction;
const clock = new THREE.Clock();

const loader = new GLTFLoader();
loader.load('/models/character.glb', (gltf) => {
  const model = gltf.scene;
  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
    }
  });
  scene.add(model);

  // Set up mixer
  mixer = new THREE.AnimationMixer(model);

  // Create actions for each clip
  gltf.animations.forEach((clip) => {
    const action = mixer.clipAction(clip);
    actions[clip.name] = action;
    console.log('Found animation:', clip.name, 'duration:', clip.duration);
  });

  // Play first animation
  const firstClipName = gltf.animations[0]?.name;
  if (firstClipName) {
    activeAction = actions[firstClipName];
    activeAction.play();
  }
});

// Switch animation on key press
document.addEventListener('keydown', (e) => {
  const clipNames = Object.keys(actions);
  const index = parseInt(e.key) - 1;
  if (index >= 0 && index < clipNames.length) {
    const newAction = actions[clipNames[index]];
    if (newAction && newAction !== activeAction) {
      const prev = activeAction;
      activeAction = newAction;
      prev.fadeOut(0.3);
      activeAction.reset().fadeIn(0.3).play();
    }
  }
});

function animate() {
  requestAnimationFrame(animate);
  if (mixer) mixer.update(clock.getDelta());
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Animation Blending and Time Control

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 5);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

const mesh = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0xff6600 })
);
scene.add(mesh);

// Create two clips
const bounceClip = new THREE.AnimationClip('bounce', 1, [
  new THREE.VectorKeyframeTrack('.position', [0, 0.5, 1], [
    0, 0, 0,
    0, 2, 0,
    0, 0, 0,
  ]),
]);

const spinClip = new THREE.AnimationClip('spin', 2, [
  new THREE.QuaternionKeyframeTrack('.quaternion', [0, 2], [
    ...new THREE.Quaternion().toArray(),
    ...new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI * 2, 0)).toArray(),
  ]),
]);

const mixer = new THREE.AnimationMixer(mesh);
const bounceAction = mixer.clipAction(bounceClip);
const spinAction = mixer.clipAction(spinClip);

// Start with bounce
bounceAction.play();
spinAction.play();
spinAction.setEffectiveWeight(0); // spin disabled initially

// UI for blending
const slider = document.createElement('input');
slider.type = 'range';
slider.min = '0';
slider.max = '100';
slider.value = '0';
slider.style.cssText = 'position:fixed;top:20px;left:20px;width:200px;z-index:10';
document.body.appendChild(slider);

const label = document.createElement('div');
label.style.cssText = 'position:fixed;top:50px;left:20px;color:white;z-index:10;font-family:monospace';
document.body.appendChild(label);

slider.addEventListener('input', () => {
  const blend = parseInt(slider.value) / 100;
  bounceAction.setEffectiveWeight(1 - blend);
  spinAction.setEffectiveWeight(blend);
  label.textContent = `Bounce: ${((1 - blend) * 100).toFixed(0)}% | Spin: ${(blend * 100).toFixed(0)}%`;
});

// Time scale controls
document.addEventListener('keydown', (e) => {
  if (e.key === '+' || e.key === '=') mixer.timeScale += 0.25;
  if (e.key === '-') mixer.timeScale = Math.max(0, mixer.timeScale - 0.25);
  if (e.key === ' ') {
    mixer.timeScale = mixer.timeScale === 0 ? 1 : 0; // toggle pause
    e.preventDefault();
  }
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  mixer.update(clock.getDelta());
  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Always call `mixer.update(delta)` in your render loop.** Without this, no animations will play. Use `clock.getDelta()` for frame-rate independent timing.

2. **Use `action.reset()` before `fadeIn()`.** When switching animations, resetting ensures the new action starts from the beginning with full weight.

3. **Set `clampWhenFinished = true` for one-shot animations.** Without this, the animation snaps back to the first frame when it finishes.

4. **Use clip names to look up animations.** GLTF exporters embed clip names. Use `THREE.AnimationClip.findByName(gltf.animations, 'walk')` to find them reliably.

5. **Precompute quaternions for rotation tracks.** Euler angles cause gimbal lock. Always use `QuaternionKeyframeTrack` for rotation keyframes and precompute the quaternion values.

6. **Use `InterpolateSmooth` for camera and position paths.** Cubic spline interpolation produces smoother motion than linear interpolation for spatial movement.

7. **Dispose the mixer when removing animated objects.** Call `mixer.stopAllAction()` and dereference the mixer to prevent memory leaks.

## Common Pitfalls

1. **Forgetting `mixer.update()`.** The most common mistake. Animations will not advance without this call in the render loop.

2. **Using `clock.getElapsedTime()` instead of `clock.getDelta()`.** The mixer expects a delta (time since last frame), not total elapsed time. Using elapsed time causes the animation to accelerate exponentially.

3. **Overlapping actions on the same properties without crossfading.** Two actions that both animate `.position` will fight unless you manage their weights or use crossfade methods.

4. **Not handling the 'finished' event for one-shot animations.** If you need to trigger something after an animation completes (e.g., switch back to idle), listen for the `finished` event on the mixer.

5. **Property path mismatches.** The track's name (e.g., `.position`) must match the actual property path on the animated object. For nested objects, use paths like `boneName.position`.

6. **Incorrect quaternion value count.** Quaternions have 4 components (x, y, z, w). Providing 3 values (as if Euler angles) produces incorrect animation.

## Performance Considerations

- The AnimationMixer evaluates all active actions every frame. Pause or stop actions that are not currently needed to avoid unnecessary computation.
- For characters with many bones, the mixer must update each bone's transform every frame. Use LOD to switch to simpler rigs at distance.
- `mixer.uncacheClip(clip)` and `mixer.uncacheAction(action)` free internal resources when clips are no longer needed.
- Avoid creating new clips or tracks at runtime if possible -- the track interpolation setup has startup cost.
- For large numbers of animated objects, consider sharing clips between mixers (clips are immutable data) to reduce memory usage.

## References

- [Three.js Animation System - Discover Three.js](https://discoverthreejs.com/book/first-steps/animation-system/)
- [Three.js AnimationMixer Docs](https://threejs.org/docs/#api/en/animation/AnimationMixer)
- [Three.js AnimationClip Docs](https://threejs.org/docs/#api/en/animation/AnimationClip)
- [Three.js KeyframeTrack Docs](https://threejs.org/docs/#api/en/animation/KeyframeTrack)
- [Three.js AnimationAction Docs](https://threejs.org/docs/#api/en/animation/AnimationAction)
- [Loading and Animating Models - Wael Yasmina](https://waelyasmina.net/articles/all-you-need-to-know-about-loading-and-animating-models-in-three-js/)
- [Animation Loop - sbcode.net](https://sbcode.net/threejs/animation-loop/)

## Related Topics

- [Skeletal Animation](./skeletal-animation.md)
- [Morph Target Animation](./morph-target-animation.md)
- [Procedural Animation](./procedural-animation.md)
- [GSAP + Three.js Integration](./gsap-threejs-integration.md)
- [Asset Loading](../12-asset-loading/)

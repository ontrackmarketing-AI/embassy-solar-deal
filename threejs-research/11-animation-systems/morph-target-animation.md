# Morph Target Animation
> Category: 11 - Animation Systems | Difficulty: Intermediate | Three.js r170+

## Overview

Morph targets (also called blend shapes or shape keys depending on the 3D software) are a vertex-level animation technique where the mesh stores multiple versions of its vertex positions. At runtime, the final vertex position is computed as a weighted blend between the base geometry and one or more target shapes. This is different from skeletal animation, which moves vertices indirectly through bone transforms -- morph targets store explicit vertex positions for each deformation.

Morph targets are the standard technique for facial animation, lip sync, and expressive character faces. They are also used for stylized deformation effects (bulging muscles, squash and stretch, breathing). Each target defines a complete vertex displacement, and the `morphTargetInfluences` array on the mesh controls how much each target contributes to the final shape. An influence of 0 means the target has no effect; 1 means full effect; and values can be blended smoothly.

In Three.js, morph targets integrate with the AnimationMixer system. GLTF models export shape keys from Blender as morph targets with embedded animation clips. You can also create morph targets programmatically and control their influences directly or through the animation system.

## Prerequisites

- Three.js mesh and geometry basics
- BufferGeometry attributes (position, normal)
- AnimationMixer and AnimationClip fundamentals
- Blender shape keys workflow (for GLTF pipeline)
- GLTF/GLB loading

## Core Concepts

### How Morph Targets Work

Each morph target is an additional set of vertex positions (and optionally normals and colors) stored alongside the base geometry. The GPU blends them:

```
finalPosition = basePosition
  + influence[0] * (target0Position - basePosition)
  + influence[1] * (target1Position - basePosition)
  + ...
```

In Three.js, morph target data is stored in `geometry.morphAttributes`:

```js
import * as THREE from 'three';

const baseGeometry = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4);
const basePositions = baseGeometry.attributes.position.clone();

// Create morph target 1: "bulge" (expand outward)
const bulgePositions = basePositions.clone();
for (let i = 0; i < bulgePositions.count; i++) {
  const x = bulgePositions.getX(i);
  const y = bulgePositions.getY(i);
  const z = bulgePositions.getZ(i);
  const len = Math.sqrt(x * x + y * y + z * z);
  if (len > 0) {
    const scale = 1 + 0.3 * Math.sin(y * Math.PI);
    bulgePositions.setXYZ(i, x * scale, y, z * scale);
  }
}

// Create morph target 2: "twist" (rotate around Y axis)
const twistPositions = basePositions.clone();
for (let i = 0; i < twistPositions.count; i++) {
  const x = twistPositions.getX(i);
  const y = twistPositions.getY(i);
  const z = twistPositions.getZ(i);
  const angle = y * Math.PI * 0.5;
  twistPositions.setXYZ(i,
    x * Math.cos(angle) - z * Math.sin(angle),
    y,
    x * Math.sin(angle) + z * Math.cos(angle)
  );
}

// Assign morph targets to geometry
baseGeometry.morphAttributes.position = [bulgePositions, twistPositions];

// Create mesh with morph target support
const material = new THREE.MeshStandardMaterial({
  color: 0x4488ff,
  morphTargets: true,    // enable in material
  morphNormals: true,    // recompute normals for morphed geometry
});

const mesh = new THREE.Mesh(baseGeometry, material);
mesh.morphTargetInfluences = [0, 0]; // [bulge, twist] -- both off initially

// Set morph target names for easy reference
mesh.morphTargetDictionary = { bulge: 0, twist: 1 };
```

### Controlling Influences at Runtime

```js
// Direct control
mesh.morphTargetInfluences[0] = 0.5;  // 50% bulge
mesh.morphTargetInfluences[1] = 0.3;  // 30% twist

// By name (using the dictionary)
const idx = mesh.morphTargetDictionary['bulge'];
mesh.morphTargetInfluences[idx] = 1.0;

// Animate in render loop
function animate() {
  requestAnimationFrame(animate);
  const t = performance.now() * 0.001;
  mesh.morphTargetInfluences[0] = (Math.sin(t) + 1) / 2;       // 0 to 1
  mesh.morphTargetInfluences[1] = (Math.sin(t * 0.7) + 1) / 2;
  renderer.render(scene, camera);
}
```

### Morph Targets in GLTF

Blender shape keys export as GLTF morph targets. The workflow:

1. In Blender: create shape keys on your mesh (Basis + named keys)
2. Animate shape key values on the timeline
3. Export as GLTF/GLB with "Shape Keys" enabled

Loading in Three.js:

```js
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
loader.load('/models/face.glb', (gltf) => {
  const model = gltf.scene;
  scene.add(model);

  // Find the mesh with morph targets
  let faceMesh;
  model.traverse((child) => {
    if (child.isMesh && child.morphTargetDictionary) {
      faceMesh = child;
      console.log('Morph targets:', Object.keys(child.morphTargetDictionary));
      console.log('Influences:', child.morphTargetInfluences);
    }
  });

  // Direct control
  if (faceMesh) {
    const smileIdx = faceMesh.morphTargetDictionary['smile'];
    if (smileIdx !== undefined) {
      faceMesh.morphTargetInfluences[smileIdx] = 0.8;
    }
  }

  // Or play the embedded animation
  const mixer = new THREE.AnimationMixer(model);
  gltf.animations.forEach((clip) => {
    // Morph target animations use NumberKeyframeTrack
    // with names like "faceMesh.morphTargetInfluences[smile]"
    console.log('Clip:', clip.name, 'tracks:', clip.tracks.length);
    mixer.clipAction(clip).play();
  });
});
```

### Facial Animation with ARKit Blend Shapes

Apple's ARKit defines 52 standard facial blend shapes. Many character models use this standard:

```js
// Standard ARKit blend shape names
const arkitBlendShapes = [
  'browDownLeft', 'browDownRight', 'browInnerUp',
  'browOuterUpLeft', 'browOuterUpRight',
  'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight',
  'eyeBlinkLeft', 'eyeBlinkRight',
  'eyeLookDownLeft', 'eyeLookDownRight',
  'eyeLookInLeft', 'eyeLookInRight',
  'eyeLookOutLeft', 'eyeLookOutRight',
  'eyeLookUpLeft', 'eyeLookUpRight',
  'eyeSquintLeft', 'eyeSquintRight',
  'eyeWideLeft', 'eyeWideRight',
  'jawForward', 'jawLeft', 'jawOpen', 'jawRight',
  'mouthClose', 'mouthDimpleLeft', 'mouthDimpleRight',
  'mouthFrownLeft', 'mouthFrownRight',
  'mouthFunnel', 'mouthLeft', 'mouthLowerDownLeft',
  'mouthLowerDownRight', 'mouthPressLeft', 'mouthPressRight',
  'mouthPucker', 'mouthRight', 'mouthRollLower', 'mouthRollUpper',
  'mouthShrugLower', 'mouthShrugUpper',
  'mouthSmileLeft', 'mouthSmileRight',
  'mouthStretchLeft', 'mouthStretchRight',
  'mouthUpperUpLeft', 'mouthUpperUpRight',
  'noseSneerLeft', 'noseSneerRight',
  'tongueOut',
];

function applyBlendShapes(mesh, blendShapeValues) {
  if (!mesh.morphTargetDictionary) return;

  for (const [name, value] of Object.entries(blendShapeValues)) {
    const idx = mesh.morphTargetDictionary[name];
    if (idx !== undefined) {
      mesh.morphTargetInfluences[idx] = value;
    }
  }
}

// Example: set a surprised expression
applyBlendShapes(faceMesh, {
  eyeWideLeft: 0.9,
  eyeWideRight: 0.9,
  browInnerUp: 0.7,
  browOuterUpLeft: 0.6,
  browOuterUpRight: 0.6,
  jawOpen: 0.5,
  mouthFunnel: 0.3,
});
```

### Animating Morph Targets with AnimationMixer

Create morph target animation clips programmatically:

```js
// Animate the "smile" morph target from 0 to 1 and back
const smileTrack = new THREE.NumberKeyframeTrack(
  'faceMesh.morphTargetInfluences[smile]',
  [0, 0.5, 1, 1.5, 2],
  [0, 0.8, 1, 0.8, 0]
);

const blinkTrack = new THREE.NumberKeyframeTrack(
  'faceMesh.morphTargetInfluences[eyeBlinkLeft]',
  [0, 1.8, 1.9, 2.0],
  [0, 0, 1, 0]
);

const blinkRightTrack = new THREE.NumberKeyframeTrack(
  'faceMesh.morphTargetInfluences[eyeBlinkRight]',
  [0, 1.8, 1.9, 2.0],
  [0, 0, 1, 0]
);

const expressionClip = new THREE.AnimationClip('smile_and_blink', 2, [
  smileTrack, blinkTrack, blinkRightTrack,
]);

const mixer = new THREE.AnimationMixer(model);
const action = mixer.clipAction(expressionClip);
action.setLoop(THREE.LoopRepeat, Infinity);
action.play();
```

### Morph Target Normals

When morph targets change vertex positions, normals need updating for correct lighting. Three.js can store morph normals alongside morph positions:

```js
// Compute normals for morph targets
baseGeometry.morphAttributes.position = [bulgePositions];

// Three.js can auto-compute morph normals if not provided
// But for best quality, compute them explicitly:
const bulgeNormals = new THREE.Float32BufferAttribute(
  new Float32Array(basePositions.count * 3), 3
);

// For each morph target, compute face normals from morphed positions
// (simplified -- real implementation needs face-based normal computation)
baseGeometry.morphAttributes.normal = [bulgeNormals];

// Material must enable morphNormals
const mat = new THREE.MeshStandardMaterial({
  morphTargets: true,
  morphNormals: true,
});
```

## Complete Code Examples

### Example 1: Interactive Morph Target Deformation

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 3);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);
new OrbitControls(camera, renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.4));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

// Create sphere with morph targets
const geometry = new THREE.SphereGeometry(1, 64, 64);
const basePos = geometry.attributes.position;

// Target 1: Spiky
const spikyPos = basePos.clone();
for (let i = 0; i < spikyPos.count; i++) {
  const x = spikyPos.getX(i);
  const y = spikyPos.getY(i);
  const z = spikyPos.getZ(i);
  const noise = Math.sin(x * 8) * Math.sin(y * 8) * Math.sin(z * 8);
  const scale = 1 + noise * 0.3;
  spikyPos.setXYZ(i, x * scale, y * scale, z * scale);
}

// Target 2: Cube-ish
const cubePos = basePos.clone();
for (let i = 0; i < cubePos.count; i++) {
  const x = cubePos.getX(i);
  const y = cubePos.getY(i);
  const z = cubePos.getZ(i);
  const maxComp = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
  if (maxComp > 0) {
    const s = 1 / maxComp;
    cubePos.setXYZ(i, x * s, y * s, z * s);
  }
}

// Target 3: Torus-ish
const torusPos = basePos.clone();
for (let i = 0; i < torusPos.count; i++) {
  const x = torusPos.getX(i);
  const y = torusPos.getY(i);
  const z = torusPos.getZ(i);
  const r = Math.sqrt(x * x + z * z);
  const angle = Math.atan2(z, x);
  const R = 1.0;
  const tubeR = 0.4;
  const newR = R + tubeR * (r / 1 - 1);
  torusPos.setXYZ(i, Math.cos(angle) * (R + tubeR * y), tubeR * (r - R), Math.sin(angle) * (R + tubeR * y));
}

geometry.morphAttributes.position = [spikyPos, cubePos, torusPos];

const material = new THREE.MeshStandardMaterial({
  color: 0x44aaff,
  metalness: 0.3,
  roughness: 0.5,
});

const mesh = new THREE.Mesh(geometry, material);
mesh.morphTargetDictionary = { spiky: 0, cube: 1, torus: 2 };
mesh.morphTargetInfluences = [0, 0, 0];
scene.add(mesh);

// Create sliders
const container = document.createElement('div');
container.style.cssText = 'position:fixed;top:20px;left:20px;z-index:10;font-family:monospace;color:white';
document.body.appendChild(container);

['spiky', 'cube', 'torus'].forEach((name, idx) => {
  const label = document.createElement('div');
  label.textContent = name;
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.value = '0';
  slider.style.width = '200px';
  slider.addEventListener('input', () => {
    mesh.morphTargetInfluences[idx] = parseInt(slider.value) / 100;
  });
  container.appendChild(label);
  container.appendChild(slider);
});

function animate() {
  requestAnimationFrame(animate);
  mesh.rotation.y += 0.005;
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Facial Expression Sequencer

```js
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a2a3a);
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.1, 0.6);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const keyLight = new THREE.DirectionalLight(0xffffff, 1);
keyLight.position.set(2, 2, 2);
scene.add(keyLight);

let mixer;
let faceMesh;
const clock = new THREE.Clock();

// Define expressions as morph target influence presets
const expressions = {
  neutral: {},
  happy: { mouthSmileLeft: 0.8, mouthSmileRight: 0.8, cheekSquintLeft: 0.5, cheekSquintRight: 0.5 },
  sad: { mouthFrownLeft: 0.7, mouthFrownRight: 0.7, browDownLeft: 0.5, browDownRight: 0.5 },
  surprised: { eyeWideLeft: 0.9, eyeWideRight: 0.9, browInnerUp: 0.8, jawOpen: 0.5 },
  angry: { browDownLeft: 0.9, browDownRight: 0.9, eyeSquintLeft: 0.6, eyeSquintRight: 0.6, mouthFrownLeft: 0.4, mouthFrownRight: 0.4 },
};

let currentExpression = {};
let targetExpression = {};

function setExpression(name) {
  currentExpression = { ...targetExpression };
  targetExpression = expressions[name] || {};
}

function lerpExpressions(t) {
  if (!faceMesh) return;

  // Get all unique morph target names
  const allNames = new Set([
    ...Object.keys(currentExpression),
    ...Object.keys(targetExpression),
  ]);

  allNames.forEach((name) => {
    const idx = faceMesh.morphTargetDictionary[name];
    if (idx === undefined) return;

    const from = currentExpression[name] || 0;
    const to = targetExpression[name] || 0;
    faceMesh.morphTargetInfluences[idx] = from + (to - from) * t;
  });
}

const loader = new GLTFLoader();
loader.load('/models/head.glb', (gltf) => {
  scene.add(gltf.scene);

  gltf.scene.traverse((child) => {
    if (child.isMesh && child.morphTargetDictionary) {
      faceMesh = child;
    }
  });
});

// Cycle through expressions
let expressionIndex = 0;
const expressionNames = Object.keys(expressions);
let transitionProgress = 1;

setInterval(() => {
  expressionIndex = (expressionIndex + 1) % expressionNames.length;
  setExpression(expressionNames[expressionIndex]);
  transitionProgress = 0;
}, 2000);

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();

  if (transitionProgress < 1) {
    transitionProgress = Math.min(1, transitionProgress + delta * 2);
    // Smooth step easing
    const t = transitionProgress * transitionProgress * (3 - 2 * transitionProgress);
    lerpExpressions(t);
  }

  if (mixer) mixer.update(delta);
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Combining Morph Targets with Skeletal Animation

```js
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x333344);
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.5, 3);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0);
controls.update();

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

let mixer;
let faceMesh;
const clock = new THREE.Clock();

const loader = new GLTFLoader();
loader.load('/models/character-with-face.glb', (gltf) => {
  const model = gltf.scene;
  scene.add(model);

  mixer = new THREE.AnimationMixer(model);

  // Separate body and face animations
  const bodyClips = [];
  const faceClips = [];

  gltf.animations.forEach((clip) => {
    const hasMorphTracks = clip.tracks.some(t => t.name.includes('morphTargetInfluences'));
    if (hasMorphTracks) {
      faceClips.push(clip);
    } else {
      bodyClips.push(clip);
    }
  });

  // Play body animation (skeletal)
  if (bodyClips.length > 0) {
    mixer.clipAction(bodyClips[0]).play();
  }

  // Play face animation (morph targets)
  if (faceClips.length > 0) {
    mixer.clipAction(faceClips[0]).play();
  }

  // Find face mesh for manual override
  model.traverse((child) => {
    if (child.isMesh && child.morphTargetDictionary) {
      faceMesh = child;
    }
  });
});

// Random blink
let blinkTimer = 0;
let blinkState = 0;

function updateBlink(delta) {
  if (!faceMesh) return;

  blinkTimer -= delta;
  if (blinkTimer <= 0) {
    blinkTimer = 2 + Math.random() * 4; // blink every 2-6 seconds
    blinkState = 1;
  }

  if (blinkState > 0) {
    blinkState -= delta * 8;
    const blinkValue = blinkState > 0.5
      ? (1 - blinkState) * 2  // closing
      : blinkState * 2;        // opening

    const leftIdx = faceMesh.morphTargetDictionary['eyeBlinkLeft'];
    const rightIdx = faceMesh.morphTargetDictionary['eyeBlinkRight'];
    if (leftIdx !== undefined) faceMesh.morphTargetInfluences[leftIdx] = blinkValue;
    if (rightIdx !== undefined) faceMesh.morphTargetInfluences[rightIdx] = blinkValue;
  }
}

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();

  if (mixer) mixer.update(delta);
  updateBlink(delta);

  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Name morph targets descriptively.** Use consistent naming like ARKit blend shapes or a custom convention. Names carry through from Blender shape keys to GLTF to Three.js.

2. **Keep morph target counts reasonable.** Each active morph target adds to the shader's workload. Typical limit is 4-8 active targets on the GPU simultaneously (Three.js handles this automatically by selecting the most influential).

3. **Use `morphTargetDictionary` for name-based access.** Never rely on hard-coded indices -- they can change between model exports.

4. **Blend expressions rather than switching.** Use `THREE.MathUtils.lerp` or animation clips to smoothly transition between expressions. Abrupt changes look unnatural.

5. **Separate body and face animation clips.** This allows independent control over skeletal (body) and morph target (face) animations.

6. **Apply shape keys in Blender with "Basis" as the default.** The Basis shape key defines the rest state. All other keys are deltas from Basis.

## Common Pitfalls

1. **Exceeding GPU morph target limits.** Three.js r170+ uses a texture-based approach for morph targets, supporting up to 8 active targets by default. Older versions or certain devices may support fewer. Check `renderer.capabilities.maxVertexTextures`.

2. **Blender modifiers with shape keys.** If you apply a Mirror or Subdivision modifier after creating shape keys in Blender, the shape keys may break. Apply modifiers before creating shape keys, or use the "Apply as Shape Key" workflow.

3. **Morph target animation tracks not found.** The track name must match exactly: `meshName.morphTargetInfluences[targetName]`. If the mesh name changed during export, tracks will not bind.

4. **Forgetting to set material flags.** In older Three.js versions, `morphTargets: true` must be set on the material. In recent versions, this is auto-detected but should still be verified.

5. **Normals not updating.** If morph targets change geometry significantly but normals are not morphed, lighting will look wrong. Either include morph normals or recompute them.

6. **Conflicting morph targets.** Two morph targets that both affect the same vertices in opposite directions can produce artifacts when both are active. Design targets to be combinable.

## Performance Considerations

- Three.js uses a texture-based morph target system that uploads morph data to the GPU. The maximum number of simultaneously active targets is controlled by `maxMorphTargets` (default 8 for position, 4 for normals).
- Morph targets increase GPU memory proportionally: each target stores a full copy of affected vertex attributes. A 100K vertex mesh with 50 morph targets uses significant VRAM.
- Use `mesh.updateMorphTargets()` only when the morph target data has been modified. This method rebuilds internal data structures.
- For facial animation with many targets (50+), consider a two-pass approach: compute a subset of active targets each frame rather than evaluating all 50.
- Morph target animations via AnimationMixer are efficient because only the influence values (numbers) are interpolated, not the vertex data itself.

## References

- [Three.js Morph Targets Example](https://threejs.org/examples/#webgl_morphtargets)
- [Three.js BufferGeometry.morphAttributes](https://threejs.org/docs/#api/en/core/BufferGeometry.morphAttributes)
- [GLTF Morph Targets Specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#morph-targets)
- [Blender Shape Keys Documentation](https://docs.blender.org/manual/en/latest/animation/shape_keys/index.html)
- [ARKit Blend Shape Reference](https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapelocation)
- [Ready Player Me Blend Shapes Guide](https://forum.readyplayer.me/t/guide-blendshapes-morph-targets-and-shape-keys/222)

## Related Topics

- [Keyframe Animation](./keyframe-animation.md)
- [Skeletal Animation](./skeletal-animation.md)
- [Procedural Animation](./procedural-animation.md)
- [Asset Loading](../12-asset-loading/)

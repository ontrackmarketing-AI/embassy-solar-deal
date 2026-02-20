# Skeletal Animation
> Category: 11 - Animation Systems | Difficulty: Advanced | Three.js r170+

## Overview

Skeletal animation (also called bone-based animation or rigging) is the standard technique for animating articulated characters in 3D. A skeleton is a hierarchy of Bone objects that form a tree structure resembling a body's joints. A SkinnedMesh wraps a geometry around this skeleton, with each vertex influenced by one or more bones according to skinning weights. When bones move, the mesh deforms accordingly.

In Three.js, the skeletal system consists of three core classes: `Bone` (a specialized Object3D that acts as a joint), `Skeleton` (a collection of bones with their inverse bind matrices), and `SkinnedMesh` (a mesh that deforms based on bone transforms). This system integrates with the AnimationMixer to play back bone animations from GLTF, FBX, and other formats.

Most skeletal animations are authored in DCC tools like Blender, Maya, or Mixamo and exported to GLTF/GLB format. Three.js loads these models with their embedded skeleton and animation clips, which can then be played, blended, and controlled at runtime. Understanding the underlying bone system is essential for advanced techniques like procedural IK, bone attachments (attaching weapons or accessories), and animation retargeting.

## Prerequisites

- Three.js animation system fundamentals (AnimationMixer, AnimationClip, AnimationAction)
- Scene graph hierarchy and transforms (Object3D parent-child relationships)
- Matrix math basics (local vs world transforms, inverse matrices)
- GLTF loading and model inspection
- Basic understanding of rigging concepts from a 3D tool

## Core Concepts

### Bone Hierarchy

A `Bone` is an `Object3D` subclass. It has position, rotation, and scale like any 3D object, and bones are connected through parent-child relationships:

```js
import * as THREE from 'three';

// Create a simple bone chain (e.g., an arm)
const shoulder = new THREE.Bone();
shoulder.name = 'shoulder';

const upperArm = new THREE.Bone();
upperArm.name = 'upperArm';
upperArm.position.y = 2; // offset from parent

const forearm = new THREE.Bone();
forearm.name = 'forearm';
forearm.position.y = 1.5;

const hand = new THREE.Bone();
hand.name = 'hand';
hand.position.y = 1;

// Build hierarchy
shoulder.add(upperArm);
upperArm.add(forearm);
forearm.add(hand);

// Rotating the shoulder rotates everything below it
shoulder.rotation.z = Math.PI / 6; // tilts the entire arm
```

### Skeleton

The `Skeleton` manages a flat array of bones and computes the bone matrices needed for vertex skinning:

```js
const bones = [shoulder, upperArm, forearm, hand];
const skeleton = new THREE.Skeleton(bones);

// The skeleton stores:
// - bones: array of Bone references
// - boneInverses: array of Matrix4 (inverse bind matrices)
// - boneMatrices: Float32Array for GPU upload
// - boneTexture: DataTexture used by the shader
```

The **inverse bind matrix** for each bone records the bone's initial (rest/bind pose) transform inverted. During animation, the shader computes: `finalVertexPosition = boneMatrix * inverseBind * restPoseVertex`.

### SkinnedMesh

A `SkinnedMesh` extends `Mesh` with skinning capabilities. Each vertex can be influenced by up to 4 bones:

```js
// Create a simple skinned cylinder
const geometry = new THREE.CylinderGeometry(0.3, 0.3, 4.5, 8, 15);
const material = new THREE.MeshStandardMaterial({ color: 0x88aacc, skinning: true });

// Assign skin weights and indices
const position = geometry.attributes.position;
const skinIndices = [];
const skinWeights = [];

for (let i = 0; i < position.count; i++) {
  const y = position.getY(i);

  // Map vertex Y position to bone influence
  // Each vertex gets 4 bone indices and 4 weights
  if (y < 0.5) {
    skinIndices.push(0, 0, 0, 0);
    skinWeights.push(1, 0, 0, 0);
  } else if (y < 2.0) {
    const t = (y - 0.5) / 1.5;
    skinIndices.push(0, 1, 0, 0);
    skinWeights.push(1 - t, t, 0, 0);
  } else if (y < 3.5) {
    const t = (y - 2.0) / 1.5;
    skinIndices.push(1, 2, 0, 0);
    skinWeights.push(1 - t, t, 0, 0);
  } else {
    const t = Math.min(1, (y - 3.5) / 1.0);
    skinIndices.push(2, 3, 0, 0);
    skinWeights.push(1 - t, t, 0, 0);
  }
}

geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

const skinnedMesh = new THREE.SkinnedMesh(geometry, material);
skinnedMesh.add(shoulder); // add root bone as child
skinnedMesh.bind(skeleton);

scene.add(skinnedMesh);
```

The `skinIndex` attribute holds 4 bone indices per vertex, and `skinWeight` holds 4 corresponding weights that must sum to 1.

### Loading Skinned Models from GLTF

In practice, you almost always load pre-rigged models:

```js
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
loader.load('/models/character.glb', (gltf) => {
  const model = gltf.scene;
  scene.add(model);

  // Find the SkinnedMesh
  model.traverse((child) => {
    if (child.isSkinnedMesh) {
      console.log('Found SkinnedMesh:', child.name);
      console.log('Bones:', child.skeleton.bones.map(b => b.name));
      console.log('Bone count:', child.skeleton.bones.length);
    }
  });

  // Set up animation
  const mixer = new THREE.AnimationMixer(model);
  gltf.animations.forEach((clip) => {
    console.log('Animation:', clip.name, 'Duration:', clip.duration);
  });

  // Play the first animation
  if (gltf.animations.length > 0) {
    const action = mixer.clipAction(gltf.animations[0]);
    action.play();
  }
});
```

### Bone Transforms at Runtime

You can modify individual bone transforms at runtime for procedural animation:

```js
const skinnedMesh = model.getObjectByProperty('type', 'SkinnedMesh');
const skeleton = skinnedMesh.skeleton;

// Find a specific bone by name
const headBone = skeleton.getBoneByName('Head');
const spineBone = skeleton.getBoneByName('Spine');

// Rotate the head to look around
function updateHeadLook(targetPosition) {
  if (headBone) {
    // Get world position of head
    const headWorld = new THREE.Vector3();
    headBone.getWorldPosition(headWorld);

    // Calculate direction to target
    const dir = targetPosition.clone().sub(headWorld).normalize();

    // Apply limited rotation (procedural head tracking)
    const angle = Math.atan2(dir.x, dir.z);
    headBone.rotation.y = THREE.MathUtils.clamp(angle, -Math.PI / 3, Math.PI / 3);
  }
}
```

### Bone Attachments

Attach objects (weapons, accessories) to bones so they follow the skeleton:

```js
function attachToBone(skeleton, boneName, object3D) {
  const bone = skeleton.getBoneByName(boneName);
  if (bone) {
    bone.add(object3D);
    // Adjust local position/rotation relative to the bone
    object3D.position.set(0, 0, 0.1);
    object3D.rotation.set(0, 0, 0);
  }
}

// Example: attach a sword to the right hand
const swordGeometry = new THREE.BoxGeometry(0.05, 0.8, 0.05);
const swordMaterial = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9 });
const sword = new THREE.Mesh(swordGeometry, swordMaterial);
sword.position.set(0, 0.4, 0); // offset from hand bone center

attachToBone(skeleton, 'RightHand', sword);
```

### Simple Inverse Kinematics (IK)

IK calculates bone rotations to reach a target position. Here is a basic two-bone IK solver (common for arms and legs):

```js
function solveTwoBoneIK(boneA, boneB, target, poleTarget) {
  // boneA = upper (shoulder/hip), boneB = lower (elbow/knee)
  // target = world position to reach
  // poleTarget = direction hint for elbow/knee bend

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  boneA.getWorldPosition(a);
  boneB.getWorldPosition(b);

  const lenA = a.distanceTo(b);
  const endEffector = new THREE.Vector3();
  boneB.children[0]?.getWorldPosition(endEffector);
  const lenB = b.distanceTo(endEffector);

  const distToTarget = a.distanceTo(target);

  // Clamp to reachable range
  const reach = Math.min(distToTarget, lenA + lenB - 0.001);

  // Law of cosines for joint angles
  const cosAngleA = (lenA * lenA + reach * reach - lenB * lenB) / (2 * lenA * reach);
  const cosAngleB = (lenA * lenA + lenB * lenB - reach * reach) / (2 * lenA * lenB);

  const angleA = Math.acos(THREE.MathUtils.clamp(cosAngleA, -1, 1));
  const angleB = Math.acos(THREE.MathUtils.clamp(cosAngleB, -1, 1));

  // Apply rotations (simplified -- real IK needs proper axis calculation)
  const dir = target.clone().sub(a).normalize();
  boneA.lookAt(target);
  boneA.rotateX(-angleA);
  boneB.rotation.x = Math.PI - angleB;
}
```

For production IK, consider using libraries like [three-ik](https://github.com/jsantell/THREE.IK) or implementing CCD (Cyclic Coordinate Descent) or FABRIK algorithms.

### Animation Retargeting

Retargeting applies animations from one skeleton to another with a different bone structure. The basic approach:

```js
function createBoneMapping(sourceSkeleton, targetSkeleton) {
  // Map bones by name convention
  const mapping = {};
  const nameMap = {
    'mixamorig:Hips': 'Hips',
    'mixamorig:Spine': 'Spine',
    'mixamorig:Head': 'Head',
    'mixamorig:LeftArm': 'LeftUpperArm',
    'mixamorig:LeftForeArm': 'LeftLowerArm',
    // ... more mappings
  };

  sourceSkeleton.bones.forEach((srcBone) => {
    const targetName = nameMap[srcBone.name];
    if (targetName) {
      const tgtBone = targetSkeleton.getBoneByName(targetName);
      if (tgtBone) {
        mapping[srcBone.name] = tgtBone;
      }
    }
  });

  return mapping;
}

function retargetAnimation(clip, mapping, sourceSkeleton, targetSkeleton) {
  const newTracks = [];

  clip.tracks.forEach((track) => {
    // Extract bone name from track name (e.g., "mixamorig:Hips.position")
    const parts = track.name.split('.');
    const boneName = parts[0];
    const property = parts.slice(1).join('.');

    const targetBone = mapping[boneName];
    if (targetBone) {
      // Create a new track with the target bone's name
      const newTrack = track.clone();
      newTrack.name = targetBone.name + '.' + property;
      newTracks.push(newTrack);
    }
  });

  return new THREE.AnimationClip(clip.name + '_retargeted', clip.duration, newTracks);
}
```

## Complete Code Examples

### Example 1: Programmatic Skeleton with Animation

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222233);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 6);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2, 0);
controls.update();

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
const dirLight = new THREE.DirectionalLight(0xffffff, 1);
dirLight.position.set(3, 5, 3);
scene.add(dirLight);

// Create bone chain (spine)
const boneCount = 6;
const boneLength = 0.7;
const bones = [];

for (let i = 0; i < boneCount; i++) {
  const bone = new THREE.Bone();
  bone.name = `spine_${i}`;
  if (i > 0) {
    bone.position.y = boneLength;
    bones[i - 1].add(bone);
  }
  bones.push(bone);
}

// Create skinned cylinder
const height = boneLength * (boneCount - 1);
const geometry = new THREE.CylinderGeometry(0.3, 0.4, height, 12, boneCount * 4);
const position = geometry.attributes.position;

const skinIndices = new Float32Array(position.count * 4);
const skinWeights = new Float32Array(position.count * 4);

for (let i = 0; i < position.count; i++) {
  const y = position.getY(i) + height / 2; // normalize to 0..height
  const boneFloat = (y / height) * (boneCount - 1);
  const boneIndex = Math.floor(THREE.MathUtils.clamp(boneFloat, 0, boneCount - 2));
  const weight = boneFloat - boneIndex;

  skinIndices[i * 4] = boneIndex;
  skinIndices[i * 4 + 1] = boneIndex + 1;
  skinIndices[i * 4 + 2] = 0;
  skinIndices[i * 4 + 3] = 0;

  skinWeights[i * 4] = 1 - weight;
  skinWeights[i * 4 + 1] = weight;
  skinWeights[i * 4 + 2] = 0;
  skinWeights[i * 4 + 3] = 0;
}

geometry.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(skinIndices), 4));
geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));

const material = new THREE.MeshStandardMaterial({
  color: 0x44aa88,
  roughness: 0.5,
  metalness: 0.2,
});

const skinnedMesh = new THREE.SkinnedMesh(geometry, material);
const skeleton = new THREE.Skeleton(bones);
skinnedMesh.add(bones[0]);
skinnedMesh.bind(skeleton);
scene.add(skinnedMesh);

// Add bone visualization
const skeletonHelper = new THREE.SkeletonHelper(skinnedMesh);
scene.add(skeletonHelper);

// Animate bones procedurally
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Wave motion through the spine
  bones.forEach((bone, i) => {
    if (i > 0) {
      bone.rotation.z = Math.sin(t * 2 + i * 0.8) * 0.15;
      bone.rotation.x = Math.cos(t * 1.5 + i * 0.6) * 0.1;
    }
  });

  renderer.render(scene, camera);
}
animate();
```

### Example 2: GLTF Character with Animation Switching

```js
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x333333);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 4);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0);
controls.update();

scene.add(new THREE.AmbientLight(0xffffff, 0.4));
const light = new THREE.DirectionalLight(0xffffff, 1.2);
light.position.set(3, 5, 3);
light.castShadow = true;
scene.add(light);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.MeshStandardMaterial({ color: 0x666666 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

let mixer;
const actions = {};
let currentAction;
const clock = new THREE.Clock();

// Animation state machine
const transitions = {
  idle: { walk: 0.4, run: 0.3, jump: 0.1 },
  walk: { idle: 0.4, run: 0.3 },
  run: { walk: 0.3, idle: 0.5 },
  jump: { idle: 0.2 },
};

function switchTo(name) {
  const nextAction = actions[name];
  if (!nextAction || nextAction === currentAction) return;

  const prev = currentAction;
  currentAction = nextAction;

  if (prev) {
    prev.fadeOut(transitions[prev.getClip().name]?.[name] || 0.3);
  }

  currentAction.reset();
  currentAction.fadeIn(0.3);
  currentAction.play();

  // Handle one-shot animations
  if (name === 'jump') {
    currentAction.setLoop(THREE.LoopOnce, 1);
    currentAction.clampWhenFinished = true;
  }
}

const loader = new GLTFLoader();
loader.load('/models/character.glb', (gltf) => {
  const model = gltf.scene;
  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  scene.add(model);

  mixer = new THREE.AnimationMixer(model);

  gltf.animations.forEach((clip) => {
    actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
  });

  // Return to idle after jump finishes
  mixer.addEventListener('finished', (e) => {
    if (e.action.getClip().name.toLowerCase() === 'jump') {
      switchTo('idle');
    }
  });

  switchTo('idle');
});

// Keyboard controls
document.addEventListener('keydown', (e) => {
  switch (e.key.toLowerCase()) {
    case '1': switchTo('idle'); break;
    case '2': switchTo('walk'); break;
    case '3': switchTo('run'); break;
    case ' ': switchTo('jump'); break;
  }
});

function animate() {
  requestAnimationFrame(animate);
  if (mixer) mixer.update(clock.getDelta());
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Procedural Bone Modification with IK Target

```js
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 4);
camera.lookAt(0, 1, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

// IK target sphere (visual indicator)
const targetMesh = new THREE.Mesh(
  new THREE.SphereGeometry(0.1, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xff0000 })
);
targetMesh.position.set(1, 1.5, 0.5);
scene.add(targetMesh);

let mixer;
let headBone;
const clock = new THREE.Clock();

const loader = new GLTFLoader();
loader.load('/models/character.glb', (gltf) => {
  const model = gltf.scene;
  scene.add(model);

  mixer = new THREE.AnimationMixer(model);

  // Play idle animation
  if (gltf.animations.length > 0) {
    const idle = mixer.clipAction(gltf.animations[0]);
    idle.play();
  }

  // Find the head bone
  model.traverse((child) => {
    if (child.isBone && child.name.toLowerCase().includes('head')) {
      headBone = child;
    }
  });
});

// Move target with mouse
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

renderer.domElement.addEventListener('mousemove', (event) => {
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const point = new THREE.Vector3();
  raycaster.ray.intersectPlane(plane, point);

  if (point) {
    targetMesh.position.x = point.x;
    targetMesh.position.y = Math.max(0.5, point.y);
  }
});

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();

  if (mixer) mixer.update(delta);

  // After mixer updates bones, apply procedural head look
  if (headBone) {
    const headWorld = new THREE.Vector3();
    headBone.getWorldPosition(headWorld);

    const dir = targetMesh.position.clone().sub(headWorld);
    const angle = Math.atan2(dir.x, dir.z);
    const pitch = Math.atan2(dir.y, Math.sqrt(dir.x * dir.x + dir.z * dir.z));

    // Blend procedural rotation with animation
    headBone.rotation.y = THREE.MathUtils.lerp(headBone.rotation.y,
      THREE.MathUtils.clamp(angle, -0.8, 0.8), 0.1);
    headBone.rotation.x = THREE.MathUtils.lerp(headBone.rotation.x,
      THREE.MathUtils.clamp(-pitch, -0.4, 0.4), 0.1);
  }

  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Use GLTF/GLB for skeletal models.** GLTF is the recommended format for Three.js. It preserves skeleton hierarchy, skin weights, and animation clips faithfully.

2. **Visualize skeletons with SkeletonHelper.** During development, add `new THREE.SkeletonHelper(skinnedMesh)` to see the bone structure and verify deformation.

3. **Apply procedural modifications after mixer.update().** The mixer overwrites bone transforms each frame. Apply IK or look-at adjustments after the mixer update in your render loop.

4. **Limit bone influence to 4 per vertex.** The WebGL shader supports a maximum of 4 bone influences per vertex. DCC tools may use more -- reduce before exporting.

5. **Use bone name conventions.** Stick to standard naming (Mixamo, Unreal Mannequin, or custom) to make retargeting and code-based bone lookup reliable.

6. **Normalize skin weights.** The four weights per vertex should sum to 1.0. Most exporters handle this, but manual setups need explicit normalization.

7. **Cache bone references.** Do not call `skeleton.getBoneByName()` every frame. Look up bones once and store them in variables.

## Common Pitfalls

1. **Editing bones before calling `skeleton.update()`.** If you modify bones programmatically, the skeleton's `boneMatrices` must be recalculated. The AnimationMixer handles this, but manual changes may need an explicit update.

2. **Wrong bind pose.** If the model appears stretched or deformed at rest, the inverse bind matrices may not match the initial bone positions. Re-export the model with the correct rest pose.

3. **Mixing local and world space.** Bone rotations are in local space (relative to parent bone). Applying world-space rotations directly produces incorrect results.

4. **Too many bones for mobile.** Mobile GPUs may struggle with skeletons of 60+ bones. Use simpler rigs for mobile targets.

5. **Forgetting to add root bone as child of SkinnedMesh.** The root bone must be in the SkinnedMesh's subtree for transforms to propagate correctly.

6. **Disposing incorrectly.** When removing a skinned character, dispose the geometry, material, and call `skeleton.dispose()` to free the bone texture.

## Performance Considerations

- Each SkinnedMesh requires per-vertex bone matrix computation on the GPU. Reduce bone count where possible.
- Use `skeleton.boneTexture` (enabled by default in modern Three.js) to pass bone matrices as a texture rather than uniforms, supporting more bones per mesh.
- For crowds, consider instanced SkinnedMesh (available in Three.js r151+) or baking animations to vertex positions.
- LOD switching between detailed and simplified skeletons at distance significantly improves performance for multiple characters.
- Avoid updating bone transforms for offscreen characters. Check visibility before computing IK or procedural animation.

## References

- [Three.js Skeleton Docs](https://threejs.org/docs/#api/en/objects/Skeleton)
- [Three.js Bone Docs](https://threejs.org/docs/#api/en/objects/Bone)
- [Three.js SkinnedMesh Docs](https://threejs.org/docs/#api/en/objects/SkinnedMesh)
- [Skeletal Animation & Skinning - DeepWiki](https://deepwiki.com/mrdoob/three.js/5.2-skeletal-animation-and-skinning)
- [Three.js SkeletonHelper Example](https://threejs.org/examples/#webgl_animation_skinning_blending)
- [Mixamo - Free Character Animations](https://www.mixamo.com/)

## Related Topics

- [Keyframe Animation](./keyframe-animation.md)
- [Morph Target Animation](./morph-target-animation.md)
- [Procedural Animation](./procedural-animation.md)
- [Asset Loading](../12-asset-loading/)

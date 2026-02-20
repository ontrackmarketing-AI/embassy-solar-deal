# Custom Geometry and Morph Targets
> Category: 03 - Geometry and Meshes | Difficulty: Intermediate | Three.js r170+

## Overview

While Three.js provides many built-in geometries, real-world applications often require shapes that cannot be described by standard primitives. Custom geometry creation involves building vertex data from scratch using BufferGeometry and BufferAttribute, calculating normals and UVs manually, and organizing indices for efficient rendering.

Morph targets (also called blend shapes) extend this by defining alternate vertex positions for a single geometry. By interpolating between the base geometry and morph targets, you can create smooth shape transitions -- facial expressions, muscle deformations, shape-key animations, and other effects that would be difficult to achieve with bone-based skeletal animation alone.

This guide covers procedural mesh generation techniques, morph target setup and animation, and practical patterns for combining both in production Three.js applications.

## Prerequisites

- Strong understanding of BufferGeometry and BufferAttribute (see [Buffer Geometry Deep Dive](./buffer-geometry-deep-dive.md))
- Knowledge of vector math (cross products, normalization)
- Familiarity with the Three.js animation system (AnimationMixer, AnimationClip, KeyframeTrack)
- Understanding of trigonometry for procedural shape generation

## Core Concepts

### Procedural Mesh Generation

Procedural geometry is created algorithmically rather than modeled in a 3D tool. Common approaches include parametric surfaces, revolution surfaces, and algorithmic construction.

#### Parametric Surface

A parametric surface maps two parameters (u, v) to 3D coordinates.

```javascript
import * as THREE from 'three';

function createParametricSurface(fn, uSegments, vSegments) {
  const geometry = new THREE.BufferGeometry();

  const vertexCount = (uSegments + 1) * (vSegments + 1);
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices = [];

  let idx = 0;
  for (let j = 0; j <= vSegments; j++) {
    const v = j / vSegments;
    for (let i = 0; i <= uSegments; i++) {
      const u = i / uSegments;
      const point = fn(u, v);

      positions[idx * 3]     = point.x;
      positions[idx * 3 + 1] = point.y;
      positions[idx * 3 + 2] = point.z;

      uvs[idx * 2]     = u;
      uvs[idx * 2 + 1] = v;
      idx++;
    }
  }

  for (let j = 0; j < vSegments; j++) {
    for (let i = 0; i < uSegments; i++) {
      const a = j * (uSegments + 1) + i;
      const b = a + 1;
      const c = a + (uSegments + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return geometry;
}

// Klein bottle surface
function kleinBottle(u, v) {
  u *= Math.PI * 2;
  v *= Math.PI * 2;

  const r = 4 * (1 - Math.cos(u) / 2);
  let x, y, z;

  if (u < Math.PI) {
    x = 6 * Math.cos(u) * (1 + Math.sin(u)) + r * Math.cos(u) * Math.cos(v);
    z = 16 * Math.sin(u) + r * Math.sin(u) * Math.cos(v);
  } else {
    x = 6 * Math.cos(u) * (1 + Math.sin(u)) + r * Math.cos(v + Math.PI);
    z = 16 * Math.sin(u);
  }
  y = r * Math.sin(v);

  return new THREE.Vector3(x * 0.1, y * 0.1, z * 0.1);
}

const kleinGeo = createParametricSurface(kleinBottle, 64, 32);
```

#### Revolution Surface (Custom Lathe)

Generate geometry by revolving a profile curve around an axis.

```javascript
function createRevolutionSurface(profileFn, segments, revolutions) {
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  const uvs = [];
  const indices = [];

  const profilePoints = segments + 1;
  const radialSteps = segments;

  for (let r = 0; r <= radialSteps; r++) {
    const angle = (r / radialSteps) * Math.PI * 2 * revolutions;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    for (let p = 0; p <= segments; p++) {
      const t = p / segments;
      const profile = profileFn(t); // Returns { x: radius, y: height }

      positions.push(
        profile.x * cosA,
        profile.y,
        profile.x * sinA
      );

      uvs.push(r / radialSteps, t);
    }
  }

  for (let r = 0; r < radialSteps; r++) {
    for (let p = 0; p < segments; p++) {
      const a = r * profilePoints + p;
      const b = a + 1;
      const c = a + profilePoints;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Vase profile
const vaseGeo = createRevolutionSurface(
  (t) => ({
    x: 0.3 + Math.sin(t * Math.PI) * 0.5 + Math.sin(t * Math.PI * 3) * 0.1,
    y: t * 3 - 1.5
  }),
  48, 1
);
```

### Computing Normals Manually

When `computeVertexNormals()` does not produce the desired result, you can compute normals yourself.

```javascript
function computeSmoothNormals(geometry) {
  const posAttr = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const normals = new Float32Array(posAttr.count * 3);

  const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pC = new THREE.Vector3();
  const cb = new THREE.Vector3(), ab = new THREE.Vector3();

  const triCount = index ? index.count / 3 : posAttr.count / 3;

  for (let i = 0; i < triCount; i++) {
    const a = index ? index.getX(i * 3) : i * 3;
    const b = index ? index.getX(i * 3 + 1) : i * 3 + 1;
    const c = index ? index.getX(i * 3 + 2) : i * 3 + 2;

    pA.fromBufferAttribute(posAttr, a);
    pB.fromBufferAttribute(posAttr, b);
    pC.fromBufferAttribute(posAttr, c);

    cb.subVectors(pC, pB);
    ab.subVectors(pA, pB);
    cb.cross(ab); // Face normal (not normalized -- area-weighted)

    normals[a * 3]     += cb.x;
    normals[a * 3 + 1] += cb.y;
    normals[a * 3 + 2] += cb.z;
    normals[b * 3]     += cb.x;
    normals[b * 3 + 1] += cb.y;
    normals[b * 3 + 2] += cb.z;
    normals[c * 3]     += cb.x;
    normals[c * 3 + 1] += cb.y;
    normals[c * 3 + 2] += cb.z;
  }

  // Normalize
  const n = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    n.set(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]).normalize();
    normals[i * 3]     = n.x;
    normals[i * 3 + 1] = n.y;
    normals[i * 3 + 2] = n.z;
  }

  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
}
```

### Morph Targets

Morph targets define alternate vertex positions for a geometry. At runtime, you blend between the base shape and target shapes using `morphTargetInfluences`.

#### Setting Up Morph Targets

```javascript
const geometry = new THREE.BoxGeometry(2, 2, 2, 4, 4, 4);
const positionAttribute = geometry.getAttribute('position');

// Create morph target 0: inflated sphere
const sphereTarget = new Float32Array(positionAttribute.count * 3);
for (let i = 0; i < positionAttribute.count; i++) {
  const x = positionAttribute.getX(i);
  const y = positionAttribute.getY(i);
  const z = positionAttribute.getZ(i);
  const len = Math.sqrt(x * x + y * y + z * z);
  const scale = 1.5 / len; // Normalize to sphere of radius 1.5
  sphereTarget[i * 3]     = x * scale;
  sphereTarget[i * 3 + 1] = y * scale;
  sphereTarget[i * 3 + 2] = z * scale;
}

// Create morph target 1: squashed
const squashTarget = new Float32Array(positionAttribute.count * 3);
for (let i = 0; i < positionAttribute.count; i++) {
  squashTarget[i * 3]     = positionAttribute.getX(i) * 1.5;
  squashTarget[i * 3 + 1] = positionAttribute.getY(i) * 0.3;
  squashTarget[i * 3 + 2] = positionAttribute.getZ(i) * 1.5;
}

// Assign morph targets
geometry.morphAttributes.position = [
  new THREE.BufferAttribute(sphereTarget, 3),
  new THREE.BufferAttribute(squashTarget, 3)
];

// Morph normals are auto-computed if morphAttributes.position is set
// and the material has morphNormals enabled

const material = new THREE.MeshStandardMaterial({
  color: 0x3498db,
  morphTargets: true,  // Deprecated flag name in older versions
  morphNormals: true
});

const mesh = new THREE.Mesh(geometry, material);
scene.add(mesh);
```

#### Animating Morph Targets Manually

```javascript
// Direct control via morphTargetInfluences array
function animate(time) {
  const t = time * 0.001;

  // Blend between base shape and sphere (target 0)
  mesh.morphTargetInfluences[0] = (Math.sin(t) + 1) / 2; // 0 to 1

  // Blend between base shape and squash (target 1)
  mesh.morphTargetInfluences[1] = (Math.cos(t * 1.5) + 1) / 2;

  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate(0);
```

#### Animating Morph Targets with AnimationClip

```javascript
import * as THREE from 'three';

// Create keyframe tracks for morph target weights
const times = [0, 1, 2, 3, 4]; // seconds

// Track for morph target 0 (sphere)
const sphereValues = [0, 1, 0, 0, 0];
const sphereTrack = new THREE.NumberKeyframeTrack(
  '.morphTargetInfluences[0]',
  times,
  sphereValues
);

// Track for morph target 1 (squash)
const squashValues = [0, 0, 0, 1, 0];
const squashTrack = new THREE.NumberKeyframeTrack(
  '.morphTargetInfluences[1]',
  times,
  squashValues
);

const clip = new THREE.AnimationClip('morphAnim', 4, [sphereTrack, squashTrack]);

const mixer = new THREE.AnimationMixer(mesh);
const action = mixer.clipAction(clip);
action.play();

function animate(time) {
  const delta = clock.getDelta();
  mixer.update(delta);
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
```

### Morph Target Normals

When positions change via morph targets, normals should also change for correct lighting. Three.js can compute morph normals automatically, but you can also provide explicit morph normal data.

```javascript
// Explicit morph normals
const morphNormals0 = new Float32Array(positionAttribute.count * 3);
// ... compute normals for the morphed shape ...

geometry.morphAttributes.normal = [
  new THREE.BufferAttribute(morphNormals0, 3)
];
```

If `morphAttributes.normal` is not provided, Three.js will compute approximate normals for morphed positions in the vertex shader.

### Named Morph Targets (morphTargetDictionary)

When loading models with named morph targets (common in glTF files), you can reference them by name.

```javascript
// After loading a glTF model with morph targets
const mesh = gltfScene.children[0];

// morphTargetDictionary maps names to indices
console.log(mesh.morphTargetDictionary);
// { "smile": 0, "frown": 1, "blink": 2 }

// Use by name
const smileIndex = mesh.morphTargetDictionary['smile'];
mesh.morphTargetInfluences[smileIndex] = 0.8;
```

## Complete Code Examples

### Example 1: Procedural Mountain

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 5, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Simple hash-based pseudo-noise
function noise2D(x, z) {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function smoothNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);

  const n00 = noise2D(ix, iz);
  const n10 = noise2D(ix + 1, iz);
  const n01 = noise2D(ix, iz + 1);
  const n11 = noise2D(ix + 1, iz + 1);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sz;
}

function fbm(x, z, octaves) {
  let value = 0, amplitude = 1, frequency = 1, maxValue = 0;
  for (let i = 0; i < octaves; i++) {
    value += smoothNoise(x * frequency, z * frequency) * amplitude;
    maxValue += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return value / maxValue;
}

// Create terrain geometry
const size = 20, segments = 128;
const geometry = new THREE.BufferGeometry();
const vertices = [];
const uvs = [];
const indices = [];
const colors = [];

for (let z = 0; z <= segments; z++) {
  for (let x = 0; x <= segments; x++) {
    const px = (x / segments - 0.5) * size;
    const pz = (z / segments - 0.5) * size;
    const height = fbm(x / segments * 4, z / segments * 4, 6) * 4;

    vertices.push(px, height, pz);
    uvs.push(x / segments, z / segments);

    // Color by height
    const t = height / 4;
    if (t < 0.3) colors.push(0.2, 0.5, 0.1); // Green lowlands
    else if (t < 0.6) colors.push(0.4, 0.35, 0.2); // Brown hills
    else colors.push(0.9, 0.9, 0.95); // Snow peaks
  }
}

for (let z = 0; z < segments; z++) {
  for (let x = 0; x < segments; x++) {
    const a = z * (segments + 1) + x;
    const b = a + 1;
    const c = a + (segments + 1);
    const d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
}

geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
geometry.setIndex(indices);
geometry.computeVertexNormals();

const terrain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: false
}));
scene.add(terrain);

// Lighting
scene.add(new THREE.AmbientLight(0x404040, 2));
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.position.set(5, 10, 5);
scene.add(sun);

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Morph Target Shape Transitions

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 2, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Base geometry: icosahedron with enough segments for smooth morphing
const detail = 4;
const geometry = new THREE.IcosahedronGeometry(1.5, detail);
const posAttr = geometry.getAttribute('position');
const count = posAttr.count;

// Morph target 0: Star shape (extruded spikes)
const starPositions = new Float32Array(count * 3);
for (let i = 0; i < count; i++) {
  const x = posAttr.getX(i);
  const y = posAttr.getY(i);
  const z = posAttr.getZ(i);
  const len = Math.sqrt(x * x + y * y + z * z);
  const nx = x / len, ny = y / len, nz = z / len;

  // Create spikes at certain angles
  const angle = Math.atan2(nz, nx);
  const spike = Math.pow(Math.abs(Math.sin(angle * 3)) * Math.abs(Math.sin(Math.acos(ny) * 4)), 3);
  const scale = 1 + spike * 0.8;

  starPositions[i * 3]     = x * scale;
  starPositions[i * 3 + 1] = y * scale;
  starPositions[i * 3 + 2] = z * scale;
}

// Morph target 1: Cube shape
const cubePositions = new Float32Array(count * 3);
for (let i = 0; i < count; i++) {
  const x = posAttr.getX(i);
  const y = posAttr.getY(i);
  const z = posAttr.getZ(i);
  const len = Math.sqrt(x * x + y * y + z * z);
  const nx = x / len, ny = y / len, nz = z / len;

  // Project onto cube surface
  const maxComp = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz));
  cubePositions[i * 3]     = (nx / maxComp) * 1.5;
  cubePositions[i * 3 + 1] = (ny / maxComp) * 1.5;
  cubePositions[i * 3 + 2] = (nz / maxComp) * 1.5;
}

geometry.morphAttributes.position = [
  new THREE.BufferAttribute(starPositions, 3),
  new THREE.BufferAttribute(cubePositions, 3)
];

const material = new THREE.MeshStandardMaterial({
  color: 0x6c5ce7,
  metalness: 0.3,
  roughness: 0.4
});

const mesh = new THREE.Mesh(geometry, material);
scene.add(mesh);

// GUI for manual control
const params = { star: 0, cube: 0 };
const gui = new GUI();
gui.add(params, 'star', 0, 1).onChange(v => mesh.morphTargetInfluences[0] = v);
gui.add(params, 'cube', 0, 1).onChange(v => mesh.morphTargetInfluences[1] = v);

// Lighting
scene.add(new THREE.AmbientLight(0x404040, 2));
const light = new THREE.DirectionalLight(0xffffff, 3);
light.position.set(3, 5, 3);
scene.add(light);

function animate() {
  requestAnimationFrame(animate);
  mesh.rotation.y += 0.005;
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Procedural Gear Geometry

```javascript
import * as THREE from 'three';

function createGearGeometry(innerRadius, outerRadius, toothHeight, teeth, thickness) {
  const positions = [];
  const indices = [];
  const normals = [];

  const toothAngle = (Math.PI * 2) / teeth;
  const halfTooth = toothAngle * 0.3;

  // Generate 2D profile points
  const profile = [];
  for (let i = 0; i < teeth; i++) {
    const baseAngle = i * toothAngle;

    // Inner arc before tooth
    profile.push({ angle: baseAngle - halfTooth, r: outerRadius });
    // Tooth tip
    profile.push({ angle: baseAngle - halfTooth * 0.6, r: outerRadius + toothHeight });
    profile.push({ angle: baseAngle + halfTooth * 0.6, r: outerRadius + toothHeight });
    // Inner arc after tooth
    profile.push({ angle: baseAngle + halfTooth, r: outerRadius });
  }

  const halfThick = thickness / 2;

  // Create front and back faces with extrusion
  for (let side = 0; side < 2; side++) {
    const z = side === 0 ? halfThick : -halfThick;
    const flip = side === 0 ? 1 : -1;
    const baseIdx = positions.length / 3;

    // Center vertex
    positions.push(0, 0, z);
    normals.push(0, 0, flip);

    // Profile vertices
    for (const p of profile) {
      positions.push(Math.cos(p.angle) * p.r, Math.sin(p.angle) * p.r, z);
      normals.push(0, 0, flip);
    }

    // Fan triangles
    const n = profile.length;
    for (let i = 0; i < n; i++) {
      const a = baseIdx;
      const b = baseIdx + 1 + i;
      const c = baseIdx + 1 + ((i + 1) % n);
      if (side === 0) indices.push(a, b, c);
      else indices.push(a, c, b);
    }
  }

  // Side walls connecting front and back
  const n = profile.length;
  const frontStart = 1; // Skip center vertex
  const backStart = 1 + n + 1; // Skip center vertex of back face

  for (let i = 0; i < n; i++) {
    const nextI = (i + 1) % n;
    const a = frontStart + i;
    const b = frontStart + nextI;
    const c = backStart + i;
    const d = backStart + nextI;

    // Side quad (two triangles)
    const baseIdx = positions.length / 3;

    // Duplicate vertices for sharp side normals
    const ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
    const bx = positions[b * 3], by = positions[b * 3 + 1], bz = positions[b * 3 + 2];
    const cx = positions[c * 3], cy = positions[c * 3 + 1], cz = positions[c * 3 + 2];
    const dx = positions[d * 3], dy = positions[d * 3 + 1], dz = positions[d * 3 + 2];

    // Compute side normal
    const edge1 = new THREE.Vector3(bx - ax, by - ay, bz - az);
    const edge2 = new THREE.Vector3(cx - ax, cy - ay, cz - az);
    const sideNormal = new THREE.Vector3().crossVectors(edge1, edge2).normalize();

    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
    for (let j = 0; j < 4; j++) {
      normals.push(sideNormal.x, sideNormal.y, sideNormal.z);
    }

    indices.push(baseIdx, baseIdx + 1, baseIdx + 2);
    indices.push(baseIdx + 1, baseIdx + 3, baseIdx + 2);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);

  // Add hole
  // (simplified -- a production version would boolean-subtract an inner cylinder)

  return geometry;
}

const gear = new THREE.Mesh(
  createGearGeometry(0.3, 1.0, 0.3, 12, 0.3),
  new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8, roughness: 0.3 })
);
scene.add(gear);
```

## Best Practices

1. **Always compute normals** after creating custom geometry. Use `computeVertexNormals()` for smooth shading or provide explicit normals for flat shading.
2. **Use indexed geometry** when vertices are shared. For a grid of N x N quads, indexing reduces vertex count from 6*N*N to (N+1)*(N+1).
3. **Keep morph target count reasonable.** The GPU processes all active morph targets per vertex. Three.js limits active morphs to 8 by default (configurable via `renderer.morphTargets`).
4. **Name morph targets** using `morphTargetDictionary` when you have many targets. This makes code self-documenting and easier to maintain.
5. **Provide morph normals** for morph targets that significantly change the surface orientation. Without them, lighting artifacts are visible during transitions.
6. **Use Float32BufferAttribute shorthand** (`new THREE.Float32BufferAttribute(array, itemSize)`) instead of `new THREE.BufferAttribute(new Float32Array(array), itemSize)` for cleaner code.

## Common Pitfalls

1. **Incorrect winding order.** Triangles with clockwise winding (from the viewer's perspective) are back-faces and will be culled by default. Ensure consistent counter-clockwise winding.
2. **Morph targets with different vertex counts.** Morph target arrays must have exactly the same number of vertices as the base geometry. Mismatched counts cause silent rendering errors.
3. **Forgetting `needsUpdate` on morph target influences.** When using `InstancedMesh` with morph targets, the influence array does not auto-upload. Set `mesh.morphTargetInfluences` directly for regular meshes.
4. **Degenerate triangles.** Triangles where two or more vertices are at the same position produce NaN normals and rendering artifacts. Validate your geometry.
5. **UV seams on revolution surfaces.** Vertices at the seam where u wraps from 1 back to 0 need duplicated vertices with different UV coordinates to avoid texture stretching.
6. **Not disposing morph target geometry.** Morph attributes consume GPU memory just like regular attributes. Call `geometry.dispose()` when removing morphed meshes.

## Performance Considerations

- Morph targets add per-vertex shader cost proportional to the number of active targets. Keep the number of simultaneously active morph targets low (under 4 for mobile, under 8 for desktop).
- For characters with many blend shapes (facial animation), consider using texture-based morph targets where morph deltas are stored in textures and sampled in the vertex shader.
- Procedural geometry generation should happen during loading or initialization, not during the render loop. Cache the result.
- If morph target influences are zero, Three.js skips their processing. Set unused influences to exactly 0.0.
- For large procedural meshes, consider using Web Workers to generate vertex data off the main thread, then transfer the ArrayBuffer to the main thread for BufferAttribute creation.

## References

- [Three.js BufferGeometry Documentation](https://threejs.org/docs/#api/en/core/BufferGeometry)
- [Three.js Morph Targets Example](https://threejs.org/examples/#webgl_morphtargets)
- [Three.js Animation System Documentation](https://threejs.org/docs/#manual/en/introduction/Animation-system)
- [Discover Three.js: Animation System](https://discoverthreejs.com/book/first-steps/animation-system/)
- [Three.js Custom BufferGeometry Tutorial](https://threejsfundamentals.org/threejs/lessons/threejs-custom-buffergeometry.html)

## Related Topics

- [Built-in Geometries](./built-in-geometries.md)
- [Buffer Geometry Deep Dive](./buffer-geometry-deep-dive.md)
- [Instanced Mesh](./instanced-mesh.md)

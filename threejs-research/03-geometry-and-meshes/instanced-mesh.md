# Instanced Mesh
> Category: 03 - Geometry and Meshes | Difficulty: Intermediate | Three.js r170+

## Overview

Instanced rendering is one of the most powerful performance techniques in Three.js. Instead of creating thousands of separate Mesh objects (each requiring its own draw call), `InstancedMesh` renders many copies of the same geometry in a single draw call. Each instance can have its own transformation matrix and color, making it ideal for forests, particle-like objects, crowds, city buildings, asteroids, and any scene with repeated geometry.

Three.js provides two levels of instancing: `InstancedMesh` for high-level use (recommended for most cases) and `InstancedBufferGeometry` with `InstancedBufferAttribute` for low-level control when you need custom per-instance data beyond position and color.

The performance gains from instancing are dramatic. A scene with 10,000 individual meshes might require 10,000 draw calls and cause severe CPU bottlenecks. The same scene with InstancedMesh uses a single draw call, shifting the workload to the GPU where it can be parallelized efficiently.

## Prerequisites

- Understanding of BufferGeometry and BufferAttribute
- Knowledge of transformation matrices (Matrix4 in Three.js)
- Familiarity with Three.js rendering pipeline and draw calls
- Basic understanding of GPU instancing concepts

## Core Concepts

### InstancedMesh Basics

```javascript
import * as THREE from 'three';

// Constructor: InstancedMesh(geometry, material, count)
const geometry = new THREE.BoxGeometry(0.5, 0.5, 0.5);
const material = new THREE.MeshStandardMaterial({ color: 0x44aa88 });
const count = 1000;

const instancedMesh = new THREE.InstancedMesh(geometry, material, count);
scene.add(instancedMesh);
```

The `count` parameter sets the maximum number of instances. You can render fewer by setting `instancedMesh.count` to a lower value at runtime.

### Setting Instance Transforms with Matrices

Each instance has a 4x4 transformation matrix that controls its position, rotation, and scale.

```javascript
const dummy = new THREE.Object3D();
const matrix = new THREE.Matrix4();

for (let i = 0; i < count; i++) {
  // Set position
  dummy.position.set(
    (Math.random() - 0.5) * 20,
    (Math.random() - 0.5) * 20,
    (Math.random() - 0.5) * 20
  );

  // Set rotation
  dummy.rotation.set(
    Math.random() * Math.PI,
    Math.random() * Math.PI,
    0
  );

  // Set scale
  const scale = 0.5 + Math.random() * 1.5;
  dummy.scale.setScalar(scale);

  // Compute the matrix from position/rotation/scale
  dummy.updateMatrix();

  // Apply the matrix to the instance
  instancedMesh.setMatrixAt(i, dummy.matrix);
}

// Signal that instance matrices have been updated
instancedMesh.instanceMatrix.needsUpdate = true;
```

You can also compose matrices directly:

```javascript
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const scale = new THREE.Vector3();

for (let i = 0; i < count; i++) {
  position.set(Math.random() * 10, 0, Math.random() * 10);
  quaternion.setFromEuler(new THREE.Euler(0, Math.random() * Math.PI * 2, 0));
  scale.setScalar(0.5 + Math.random());

  matrix.compose(position, quaternion, scale);
  instancedMesh.setMatrixAt(i, matrix);
}
instancedMesh.instanceMatrix.needsUpdate = true;
```

### Per-Instance Colors

```javascript
const color = new THREE.Color();

for (let i = 0; i < count; i++) {
  // Set a unique color per instance
  color.setHSL(Math.random(), 0.8, 0.5);
  instancedMesh.setColorAt(i, color);
}

// Signal that instance colors have been updated
instancedMesh.instanceColor.needsUpdate = true;
```

When using per-instance colors, the material's base color is multiplied by the instance color. If you want only the instance color, set the material color to white.

### Reading Instance Data

```javascript
const readMatrix = new THREE.Matrix4();
const readColor = new THREE.Color();

// Read matrix for instance 42
instancedMesh.getMatrixAt(42, readMatrix);

// Decompose to get position/rotation/scale
const pos = new THREE.Vector3();
const quat = new THREE.Quaternion();
const scl = new THREE.Vector3();
readMatrix.decompose(pos, quat, scl);

// Read color for instance 42
instancedMesh.getColorAt(42, readColor);
```

### Dynamic Instance Count

You can dynamically show or hide instances by adjusting the count:

```javascript
// Only render the first 500 instances
instancedMesh.count = 500;

// Render all instances
instancedMesh.count = 1000;
```

### Raycasting with InstancedMesh

InstancedMesh supports raycasting. The intersection result includes an `instanceId` property.

```javascript
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

function onMouseClick(event) {
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObject(instancedMesh);

  if (intersects.length > 0) {
    const instanceId = intersects[0].instanceId;
    console.log('Clicked instance:', instanceId);

    // Highlight clicked instance
    const highlightColor = new THREE.Color(0xff0000);
    instancedMesh.setColorAt(instanceId, highlightColor);
    instancedMesh.instanceColor.needsUpdate = true;
  }
}
```

### Frustum Culling

By default, InstancedMesh uses a single bounding sphere for frustum culling that encompasses all instances. This means either all instances are rendered or none.

For better culling, compute the bounding sphere/box after positioning all instances:

```javascript
// After setting all matrices
instancedMesh.computeBoundingBox();
instancedMesh.computeBoundingSphere();
```

For large spatial distributions, consider splitting instances into multiple InstancedMesh objects grouped by spatial region, so that groups outside the frustum can be culled individually.

### InstancedBufferGeometry (Low-Level)

For custom per-instance data beyond matrices and colors, use `InstancedBufferGeometry` with `InstancedBufferAttribute`.

```javascript
// Start with a base geometry
const baseGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);

// Create instanced version
const instancedGeo = new THREE.InstancedBufferGeometry();
instancedGeo.index = baseGeo.index;
instancedGeo.attributes.position = baseGeo.attributes.position;
instancedGeo.attributes.normal = baseGeo.attributes.normal;
instancedGeo.attributes.uv = baseGeo.attributes.uv;

// Add custom per-instance attribute
const instanceCount = 1000;
const offsets = new Float32Array(instanceCount * 3);
const scales = new Float32Array(instanceCount);
const instanceColors = new Float32Array(instanceCount * 3);

for (let i = 0; i < instanceCount; i++) {
  offsets[i * 3]     = (Math.random() - 0.5) * 20;
  offsets[i * 3 + 1] = (Math.random() - 0.5) * 20;
  offsets[i * 3 + 2] = (Math.random() - 0.5) * 20;

  scales[i] = 0.5 + Math.random() * 2;

  instanceColors[i * 3]     = Math.random();
  instanceColors[i * 3 + 1] = Math.random();
  instanceColors[i * 3 + 2] = Math.random();
}

instancedGeo.setAttribute('instanceOffset',
  new THREE.InstancedBufferAttribute(offsets, 3));
instancedGeo.setAttribute('instanceScale',
  new THREE.InstancedBufferAttribute(scales, 1));
instancedGeo.setAttribute('instanceColor',
  new THREE.InstancedBufferAttribute(instanceColors, 3));

// Custom shader material to use the per-instance attributes
const instanceMaterial = new THREE.ShaderMaterial({
  vertexShader: `
    attribute vec3 instanceOffset;
    attribute float instanceScale;
    attribute vec3 instanceColor;
    varying vec3 vColor;
    varying vec3 vNormal;

    void main() {
      vColor = instanceColor;
      vNormal = normalMatrix * normal;
      vec3 transformed = position * instanceScale + instanceOffset;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
    }
  `,
  fragmentShader: `
    varying vec3 vColor;
    varying vec3 vNormal;

    void main() {
      float light = dot(normalize(vNormal), normalize(vec3(1.0, 1.0, 1.0)));
      light = 0.5 + 0.5 * light;
      gl_FragColor = vec4(vColor * light, 1.0);
    }
  `
});

const instancedMesh = new THREE.Mesh(instancedGeo, instanceMaterial);
scene.add(instancedMesh);
```

### Per-Instance Uniforms with Custom Data

For more complex per-instance data, you can encode information into textures and sample them in shaders using the instance ID.

```javascript
// Create a data texture with per-instance data
const dataSize = Math.ceil(Math.sqrt(instanceCount));
const data = new Float32Array(dataSize * dataSize * 4); // RGBA

for (let i = 0; i < instanceCount; i++) {
  data[i * 4]     = Math.random(); // Custom property 1
  data[i * 4 + 1] = Math.random(); // Custom property 2
  data[i * 4 + 2] = Math.random(); // Custom property 3
  data[i * 4 + 3] = 1.0;           // Custom property 4
}

const dataTexture = new THREE.DataTexture(
  data, dataSize, dataSize,
  THREE.RGBAFormat, THREE.FloatType
);
dataTexture.needsUpdate = true;

// In the vertex shader, use gl_InstanceID to look up per-instance data
```

## Complete Code Examples

### Example 1: Instanced Forest

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 30, 80);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 10, 20);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Trunk instances
const trunkGeo = new THREE.CylinderGeometry(0.1, 0.15, 2, 8);
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
const trunkCount = 5000;
const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, trunkCount);
trunks.castShadow = true;
trunks.receiveShadow = true;

// Foliage instances
const foliageGeo = new THREE.ConeGeometry(0.8, 2, 8);
const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff }); // White, tinted by instance color
const foliage = new THREE.InstancedMesh(foliageGeo, foliageMat, trunkCount);
foliage.castShadow = true;

const dummy = new THREE.Object3D();
const color = new THREE.Color();

for (let i = 0; i < trunkCount; i++) {
  const x = (Math.random() - 0.5) * 60;
  const z = (Math.random() - 0.5) * 60;
  const scale = 0.8 + Math.random() * 0.6;
  const rotY = Math.random() * Math.PI * 2;

  // Trunk
  dummy.position.set(x, scale, z);
  dummy.rotation.set(0, rotY, 0);
  dummy.scale.set(1, scale, 1);
  dummy.updateMatrix();
  trunks.setMatrixAt(i, dummy.matrix);

  // Foliage (above trunk)
  dummy.position.set(x, scale * 2 + 0.8, z);
  dummy.scale.set(scale, scale, scale);
  dummy.updateMatrix();
  foliage.setMatrixAt(i, dummy.matrix);

  // Vary green color
  color.setHSL(0.28 + Math.random() * 0.08, 0.6 + Math.random() * 0.3, 0.3 + Math.random() * 0.2);
  foliage.setColorAt(i, color);
}

trunks.instanceMatrix.needsUpdate = true;
foliage.instanceMatrix.needsUpdate = true;
foliage.instanceColor.needsUpdate = true;

scene.add(trunks);
scene.add(foliage);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: 0x4a7c3f })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Lighting
scene.add(new THREE.AmbientLight(0x6688aa, 1.5));
const sun = new THREE.DirectionalLight(0xffffcc, 3);
sun.position.set(10, 20, 10);
sun.castShadow = true;
sun.shadow.camera.left = -30;
sun.shadow.camera.right = 30;
sun.shadow.camera.top = 30;
sun.shadow.camera.bottom = -30;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Dynamic Instancing with Selection

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 15, 25);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Create instanced grid of spheres
const sphereGeo = new THREE.SphereGeometry(0.4, 16, 16);
const sphereMat = new THREE.MeshStandardMaterial();
const gridSize = 20;
const totalInstances = gridSize * gridSize;
const spheres = new THREE.InstancedMesh(sphereGeo, sphereMat, totalInstances);

const dummy = new THREE.Object3D();
const color = new THREE.Color();
const baseColors = []; // Store original colors

for (let z = 0; z < gridSize; z++) {
  for (let x = 0; x < gridSize; x++) {
    const i = z * gridSize + x;
    dummy.position.set(x - gridSize / 2, 0, z - gridSize / 2);
    dummy.updateMatrix();
    spheres.setMatrixAt(i, dummy.matrix);

    const c = color.setHSL(x / gridSize, 0.8, 0.5);
    spheres.setColorAt(i, c);
    baseColors.push(c.clone());
  }
}

spheres.instanceMatrix.needsUpdate = true;
spheres.instanceColor.needsUpdate = true;
scene.add(spheres);

// Animate: wave motion
const clock = new THREE.Clock();
const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const quat = new THREE.Quaternion();
const scl = new THREE.Vector3(1, 1, 1);

// Raycaster for hover
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let hoveredId = -1;

window.addEventListener('mousemove', (event) => {
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
});

// Lighting
scene.add(new THREE.AmbientLight(0x404040, 2));
const dirLight = new THREE.DirectionalLight(0xffffff, 3);
dirLight.position.set(5, 10, 5);
scene.add(dirLight);

function animate() {
  requestAnimationFrame(animate);
  const time = clock.getElapsedTime();

  // Animate positions (wave)
  for (let z = 0; z < gridSize; z++) {
    for (let x = 0; x < gridSize; x++) {
      const i = z * gridSize + x;
      const px = x - gridSize / 2;
      const pz = z - gridSize / 2;
      const py = Math.sin(px * 0.5 + time) * 0.5 + Math.cos(pz * 0.5 + time * 0.7) * 0.5;

      position.set(px, py, pz);
      matrix.compose(position, quat, scl);
      spheres.setMatrixAt(i, matrix);
    }
  }
  spheres.instanceMatrix.needsUpdate = true;

  // Raycast for hover highlight
  raycaster.setFromCamera(mouse, camera);
  const intersects = raycaster.intersectObject(spheres);

  // Reset previous hover
  if (hoveredId >= 0) {
    spheres.setColorAt(hoveredId, baseColors[hoveredId]);
  }

  if (intersects.length > 0) {
    hoveredId = intersects[0].instanceId;
    spheres.setColorAt(hoveredId, new THREE.Color(0xffffff));
    spheres.instanceColor.needsUpdate = true;
  } else {
    if (hoveredId >= 0) {
      spheres.instanceColor.needsUpdate = true;
      hoveredId = -1;
    }
  }

  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 3: LOD with Multiple InstancedMesh Groups

```javascript
import * as THREE from 'three';

// Create LOD levels of the same object
const highDetail = new THREE.SphereGeometry(0.5, 32, 32);   // 32x32 = ~2k tris
const medDetail = new THREE.SphereGeometry(0.5, 16, 16);    // 16x16 = ~512 tris
const lowDetail = new THREE.SphereGeometry(0.5, 8, 8);      // 8x8 = ~128 tris

const material = new THREE.MeshStandardMaterial({ color: 0x44aa88 });

const maxPerGroup = 5000;
const nearInstances = new THREE.InstancedMesh(highDetail, material, maxPerGroup);
const midInstances = new THREE.InstancedMesh(medDetail, material, maxPerGroup);
const farInstances = new THREE.InstancedMesh(lowDetail, material, maxPerGroup);

scene.add(nearInstances, midInstances, farInstances);

// All instance positions
const allPositions = [];
for (let i = 0; i < 10000; i++) {
  allPositions.push(new THREE.Vector3(
    (Math.random() - 0.5) * 100,
    Math.random() * 2,
    (Math.random() - 0.5) * 100
  ));
}

const dummy = new THREE.Object3D();

function updateLOD(cameraPosition) {
  let nearCount = 0, midCount = 0, farCount = 0;

  for (const pos of allPositions) {
    const dist = pos.distanceTo(cameraPosition);

    dummy.position.copy(pos);
    dummy.updateMatrix();

    if (dist < 15) {
      if (nearCount < maxPerGroup) {
        nearInstances.setMatrixAt(nearCount, dummy.matrix);
        nearCount++;
      }
    } else if (dist < 40) {
      if (midCount < maxPerGroup) {
        midInstances.setMatrixAt(midCount, dummy.matrix);
        midCount++;
      }
    } else {
      if (farCount < maxPerGroup) {
        farInstances.setMatrixAt(farCount, dummy.matrix);
        farCount++;
      }
    }
  }

  nearInstances.count = nearCount;
  midInstances.count = midCount;
  farInstances.count = farCount;

  nearInstances.instanceMatrix.needsUpdate = true;
  midInstances.instanceMatrix.needsUpdate = true;
  farInstances.instanceMatrix.needsUpdate = true;
}

function animate() {
  requestAnimationFrame(animate);
  updateLOD(camera.position);
  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Use InstancedMesh over individual meshes** whenever you have more than ~10 copies of the same geometry. The draw call reduction pays for itself quickly.
2. **Pre-allocate the maximum instance count.** Changing the count at runtime is cheap, but changing the buffer size requires creating a new InstancedMesh.
3. **Use the Object3D dummy pattern** for setting instance matrices. It is more readable and less error-prone than composing Matrix4 objects manually.
4. **Set `needsUpdate` only when data changes.** If instances are static after initial setup, never set `needsUpdate` again.
5. **Combine instancing with LOD** for large outdoor scenes. Use higher-detail geometry for near instances and lower-detail for far ones.
6. **Use `setColorAt` for visual variation** rather than creating multiple materials. Per-instance colors are free from a draw call perspective.
7. **Call `dispose()` on the InstancedMesh** when removing it from the scene to free the instance buffers.

## Common Pitfalls

1. **Forgetting `instanceMatrix.needsUpdate = true`.** Without this, changes to instance matrices are not uploaded to the GPU and nothing visually changes.
2. **Forgetting `instanceColor.needsUpdate = true`.** Same issue as above, but for per-instance colors.
3. **Using per-instance colors without initializing.** If you call `setColorAt` for only some instances, uninitialized instances may have garbage colors. Initialize all instances.
4. **Not calling `computeBoundingSphere()`.** Without an accurate bounding sphere, the entire InstancedMesh may be frustum-culled when any instance is off-screen.
5. **Exceeding the initial count.** You cannot render more instances than the initial `count` parameter. Plan for the maximum and use `instancedMesh.count` to render fewer.
6. **Modifying the shared geometry.** All instances share the same geometry. Modifying the geometry affects all instances. If you need different shapes, use separate InstancedMesh objects.
7. **Heavy raycasting with many instances.** Raycasting against InstancedMesh tests every instance. For large counts, use spatial indexing (BVH, octree) to pre-filter candidates.

## Performance Considerations

- Instancing reduces CPU overhead (draw calls) but not GPU vertex processing. Each instance still processes all vertices of the geometry. Use simpler geometry for large instance counts.
- The break-even point for instancing vs. merged geometry depends on whether instances change. Static scenes benefit more from geometry merging. Dynamic scenes benefit from instancing.
- For millions of instances, consider GPU-driven rendering where instance data is generated on the GPU using compute shaders.
- `InstancedBufferAttribute` with `meshPerAttribute` > 1 allows sharing instance data across multiple vertices, reducing per-instance memory.
- On mobile GPUs, keep instance counts under 10,000 and geometry complexity under 500 triangles per instance for smooth 60fps performance.
- When dynamically sorting instances (for transparency), use the Object3D dummy pattern and rebuild the instance matrix buffer each frame. This is still faster than managing thousands of individual meshes.

## References

- [Three.js InstancedMesh Documentation](https://threejs.org/docs/#api/en/objects/InstancedMesh)
- [Three.js InstancedBufferGeometry Documentation](https://threejs.org/docs/#api/en/core/InstancedBufferGeometry)
- [Three.js InstancedBufferAttribute Documentation](https://threejs.org/docs/#api/en/core/InstancedBufferAttribute)
- [Three.js Instancing Examples](https://threejs.org/examples/?q=instanc)
- [Instancing with Three.js (Medium Article)](https://medium.com/@pailhead011/instancing-with-three-js-36b4b62bc127)

## Related Topics

- [Built-in Geometries](./built-in-geometries.md)
- [Buffer Geometry Deep Dive](./buffer-geometry-deep-dive.md)
- [Custom Geometry and Morph Targets](./custom-geometry-and-morph-targets.md)

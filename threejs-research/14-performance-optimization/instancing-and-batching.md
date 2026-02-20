# Instancing and Batching
> Category: 14 - Performance Optimization | Difficulty: Intermediate | Three.js r170+

## Overview

Rendering thousands of objects in Three.js quickly becomes a performance bottleneck because every visible mesh with a unique material generates at least one draw call -- a CPU-to-GPU command that carries significant overhead. Instancing and batching are the two primary techniques for reducing draw calls by combining multiple objects into fewer rendering operations.

**InstancedMesh** renders many copies of the same geometry with different transforms using a single draw call. **BatchedMesh** (introduced in r155) combines objects with different geometries but the same material into a single draw call. **Geometry merging** via `BufferGeometryUtils.mergeGeometries()` permanently fuses separate meshes into one static mesh. Each technique has distinct strengths, limitations, and use cases.

Understanding when to use each approach is critical for building scenes with hundreds or thousands of objects while maintaining 60fps. This guide covers all three techniques with practical examples and performance comparisons.

## Prerequisites

- Understanding of Three.js rendering pipeline (scene graph, draw calls)
- Knowledge of BufferGeometry and attributes
- Familiarity with `THREE.Matrix4` and 3D transformations
- Basic understanding of GPU rendering concepts

## Core Concepts

### Understanding Draw Calls

Every time Three.js renders a mesh, it issues a draw call to the GPU. Each draw call involves:
1. Binding the shader program (material)
2. Uploading uniforms (transforms, material properties)
3. Binding textures
4. Binding vertex/index buffers (geometry)
5. Issuing the actual draw command

The overhead is primarily on the CPU side. Aim for under 100-200 draw calls for smooth performance on most hardware.

### InstancedMesh

`InstancedMesh` renders N copies of the same geometry and material, each with its own transform matrix, using a single draw call. This is ideal for repeated objects like trees, rocks, particles, or building windows.

```javascript
import * as THREE from 'three';

// Create 10,000 cubes with a single draw call
const geometry = new THREE.BoxGeometry(1, 1, 1);
const material = new THREE.MeshStandardMaterial({ color: 0x44aa88 });
const count = 10000;

const instancedMesh = new THREE.InstancedMesh(geometry, material, count);

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const rotation = new THREE.Euler();
const quaternion = new THREE.Quaternion();
const scale = new THREE.Vector3(1, 1, 1);

for (let i = 0; i < count; i++) {
  position.set(
    (Math.random() - 0.5) * 100,
    (Math.random() - 0.5) * 100,
    (Math.random() - 0.5) * 100
  );
  rotation.set(
    Math.random() * Math.PI,
    Math.random() * Math.PI,
    0
  );
  quaternion.setFromEuler(rotation);

  matrix.compose(position, quaternion, scale);
  instancedMesh.setMatrixAt(i, matrix);
}

instancedMesh.instanceMatrix.needsUpdate = true;
scene.add(instancedMesh);
```

**Per-instance color:**

```javascript
const instancedMesh = new THREE.InstancedMesh(geometry, material, count);
const color = new THREE.Color();

for (let i = 0; i < count; i++) {
  color.setHSL(Math.random(), 0.7, 0.5);
  instancedMesh.setColorAt(i, color);
}

instancedMesh.instanceColor.needsUpdate = true;
```

**Updating instance transforms at runtime:**

```javascript
const tempMatrix = new THREE.Matrix4();
const tempPosition = new THREE.Vector3();

function animate() {
  for (let i = 0; i < count; i++) {
    instancedMesh.getMatrixAt(i, tempMatrix);
    tempPosition.setFromMatrixPosition(tempMatrix);

    // Animate Y position
    tempPosition.y += Math.sin(Date.now() * 0.001 + i) * 0.01;

    tempMatrix.setPosition(tempPosition);
    instancedMesh.setMatrixAt(i, tempMatrix);
  }
  instancedMesh.instanceMatrix.needsUpdate = true;
}
```

### BatchedMesh

`BatchedMesh` (r155+) combines multiple different geometries that share the same material into a single draw call. Unlike InstancedMesh, each instance can have a unique geometry:

```javascript
import * as THREE from 'three';

const material = new THREE.MeshStandardMaterial({ color: 0xffffff });

// Create BatchedMesh with capacity estimates
const maxGeometryCount = 100;   // Max different geometries
const maxVertexCount = 50000;   // Total vertex budget
const maxIndexCount = 100000;   // Total index budget

const batchedMesh = new THREE.BatchedMesh(
  maxGeometryCount,
  maxVertexCount,
  maxIndexCount,
  material
);

// Define different geometries
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const sphereGeo = new THREE.SphereGeometry(0.5, 16, 16);
const cylinderGeo = new THREE.CylinderGeometry(0.3, 0.3, 1, 16);

// Add geometries to the batch - returns a geometry ID
const boxId = batchedMesh.addGeometry(boxGeo);
const sphereId = batchedMesh.addGeometry(sphereGeo);
const cylinderId = batchedMesh.addGeometry(cylinderGeo);

// Add instances of each geometry with transforms
const matrix = new THREE.Matrix4();

for (let i = 0; i < 20; i++) {
  matrix.makeTranslation(i * 2, 0, 0);
  batchedMesh.addInstance(boxId, matrix);
}

for (let i = 0; i < 20; i++) {
  matrix.makeTranslation(i * 2, 0, 3);
  batchedMesh.addInstance(sphereId, matrix);
}

for (let i = 0; i < 20; i++) {
  matrix.makeTranslation(i * 2, 0, 6);
  batchedMesh.addInstance(cylinderId, matrix);
}

scene.add(batchedMesh);
// Result: 60 objects rendered in 1 draw call
```

**Dynamic instance management:**

```javascript
// Remove an instance
batchedMesh.deleteInstance(instanceId);

// Update an instance's transform
const newMatrix = new THREE.Matrix4();
newMatrix.makeTranslation(5, 2, 0);
batchedMesh.setMatrixAt(instanceId, newMatrix);

// Set visibility per instance
batchedMesh.setVisibleAt(instanceId, false);

// Set per-instance color
batchedMesh.setColorAt(instanceId, new THREE.Color(0xff0000));
```

### Geometry Merging (Static Batching)

For objects that never move, merging geometries into a single BufferGeometry eliminates draw calls permanently:

```javascript
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const geometries = [];
const material = new THREE.MeshStandardMaterial({ color: 0x888888 });

// Create 100 positioned box geometries
for (let i = 0; i < 100; i++) {
  const geo = new THREE.BoxGeometry(1, 1, 1);

  // Apply transform to the geometry itself (not a mesh)
  const matrix = new THREE.Matrix4();
  matrix.makeTranslation(
    (Math.random() - 0.5) * 50,
    0,
    (Math.random() - 0.5) * 50
  );
  geo.applyMatrix4(matrix);

  geometries.push(geo);
}

// Merge all geometries into one
const mergedGeometry = mergeGeometries(geometries);
const mergedMesh = new THREE.Mesh(mergedGeometry, material);
scene.add(mergedMesh);
// Result: 100 boxes rendered in 1 draw call

// Clean up individual geometries
geometries.forEach((geo) => geo.dispose());
```

### When to Use Each Approach

| Scenario | Technique | Why |
|----------|-----------|-----|
| 10,000 identical trees | InstancedMesh | Same geometry, different transforms |
| Mixed furniture (chairs, tables, lamps) sharing one material | BatchedMesh | Different geometries, same material |
| Static building walls that never move | Geometry merge | Maximum performance, no per-object overhead |
| Particle system | InstancedMesh | Per-particle transforms updated each frame |
| City blocks with varied building shapes | BatchedMesh | Many geometries, dynamic visibility |
| A single complex static environment | Geometry merge | Bake everything into one mesh |

## Complete Code Examples

### Example 1: Instanced Forest

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

async function createForest(scene, treeCount = 5000) {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('models/tree.glb');

  // Extract geometry and material from loaded model
  let treeGeometry, treeMaterial;
  gltf.scene.traverse((child) => {
    if (child.isMesh) {
      treeGeometry = child.geometry;
      treeMaterial = child.material;
    }
  });

  const forest = new THREE.InstancedMesh(
    treeGeometry,
    treeMaterial,
    treeCount
  );

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const color = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    // Random position in a circular area
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * 200;
    position.set(
      Math.cos(angle) * radius,
      0,
      Math.sin(angle) * radius
    );

    // Random Y rotation
    quaternion.setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      Math.random() * Math.PI * 2
    );

    // Random scale variation (80%-120%)
    const s = 0.8 + Math.random() * 0.4;
    scale.set(s, s + Math.random() * 0.3, s);

    matrix.compose(position, quaternion, scale);
    forest.setMatrixAt(i, matrix);

    // Slight color variation
    color.setHSL(0.25 + Math.random() * 0.1, 0.6, 0.35 + Math.random() * 0.15);
    forest.setColorAt(i, color);
  }

  forest.instanceMatrix.needsUpdate = true;
  forest.instanceColor.needsUpdate = true;

  // Enable frustum culling for the entire group
  forest.frustumCulled = true;
  forest.castShadow = true;
  forest.receiveShadow = true;

  // Compute bounding sphere for frustum culling
  forest.computeBoundingSphere();

  scene.add(forest);
  return forest;
}
```

### Example 2: BatchedMesh City Builder

```javascript
import * as THREE from 'three';

class CityBuilder {
  constructor(scene) {
    this.scene = scene;

    const material = new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      roughness: 0.7,
      metalness: 0.1
    });

    this.batchedMesh = new THREE.BatchedMesh(
      50,      // max geometry types
      200000,  // max total vertices
      400000,  // max total indices
      material
    );

    this.geometryIds = new Map();
    this.instanceIds = [];

    this.registerBuildingTypes();
    this.scene.add(this.batchedMesh);
  }

  registerBuildingTypes() {
    // Small house
    const house = new THREE.BoxGeometry(4, 3, 4);
    this.geometryIds.set('house', this.batchedMesh.addGeometry(house));

    // Tall office
    const office = new THREE.BoxGeometry(6, 15, 6);
    this.geometryIds.set('office', this.batchedMesh.addGeometry(office));

    // Skyscraper
    const skyscraper = new THREE.BoxGeometry(8, 40, 8);
    this.geometryIds.set('skyscraper', this.batchedMesh.addGeometry(skyscraper));

    // Wide warehouse
    const warehouse = new THREE.BoxGeometry(12, 5, 20);
    this.geometryIds.set('warehouse', this.batchedMesh.addGeometry(warehouse));

    // Clean up source geometries
    house.dispose();
    office.dispose();
    skyscraper.dispose();
    warehouse.dispose();
  }

  placeBuilding(type, x, z, rotationY = 0) {
    const geoId = this.geometryIds.get(type);
    if (geoId === undefined) {
      console.warn(`Unknown building type: ${type}`);
      return -1;
    }

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3(x, 0, z);
    const quaternion = new THREE.Quaternion();
    quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotationY);
    const scale = new THREE.Vector3(1, 1, 1);

    matrix.compose(position, quaternion, scale);

    const instanceId = this.batchedMesh.addInstance(geoId, matrix);
    this.instanceIds.push(instanceId);

    return instanceId;
  }

  removeBuilding(instanceId) {
    this.batchedMesh.deleteInstance(instanceId);
    const index = this.instanceIds.indexOf(instanceId);
    if (index !== -1) this.instanceIds.splice(index, 1);
  }

  generateCity(gridSize = 10, spacing = 15) {
    const types = ['house', 'office', 'skyscraper', 'warehouse'];

    for (let x = 0; x < gridSize; x++) {
      for (let z = 0; z < gridSize; z++) {
        const type = types[Math.floor(Math.random() * types.length)];
        const rotation = (Math.floor(Math.random() * 4)) * Math.PI / 2;
        this.placeBuilding(
          type,
          (x - gridSize / 2) * spacing,
          (z - gridSize / 2) * spacing,
          rotation
        );
      }
    }
  }
}

// Usage
const city = new CityBuilder(scene);
city.generateCity(20, 15);
// Result: 400 buildings with 4 geometry types, rendered in 1 draw call
```

### Example 3: Performance Comparison

```javascript
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import Stats from 'three/addons/libs/stats.module.js';

function benchmarkApproaches(scene, renderer) {
  const COUNT = 5000;
  const geometry = new THREE.SphereGeometry(0.5, 8, 8);
  const material = new THREE.MeshStandardMaterial({ color: 0x44aa88 });
  const results = {};

  // Approach 1: Individual Meshes (worst)
  function testIndividual() {
    const group = new THREE.Group();
    for (let i = 0; i < COUNT; i++) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(
        (Math.random() - 0.5) * 100,
        (Math.random() - 0.5) * 100,
        (Math.random() - 0.5) * 100
      );
      group.add(mesh);
    }
    return group;
  }

  // Approach 2: InstancedMesh (best for identical geometry)
  function testInstanced() {
    const instanced = new THREE.InstancedMesh(geometry, material, COUNT);
    const matrix = new THREE.Matrix4();

    for (let i = 0; i < COUNT; i++) {
      matrix.makeTranslation(
        (Math.random() - 0.5) * 100,
        (Math.random() - 0.5) * 100,
        (Math.random() - 0.5) * 100
      );
      instanced.setMatrixAt(i, matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
    return instanced;
  }

  // Approach 3: Merged Geometry (best for static)
  function testMerged() {
    const geometries = [];
    for (let i = 0; i < COUNT; i++) {
      const geo = geometry.clone();
      const matrix = new THREE.Matrix4();
      matrix.makeTranslation(
        (Math.random() - 0.5) * 100,
        (Math.random() - 0.5) * 100,
        (Math.random() - 0.5) * 100
      );
      geo.applyMatrix4(matrix);
      geometries.push(geo);
    }
    const merged = mergeGeometries(geometries);
    geometries.forEach((g) => g.dispose());
    return new THREE.Mesh(merged, material);
  }

  // Measure each approach
  function measure(name, createFn) {
    const start = performance.now();
    const object = createFn();
    const createTime = performance.now() - start;

    scene.add(object);
    renderer.render(scene, camera);
    const info = renderer.info.render;

    results[name] = {
      createTime: `${createTime.toFixed(1)}ms`,
      drawCalls: info.calls,
      triangles: info.triangles
    };

    // Clean up
    scene.remove(object);
  }

  measure('Individual Meshes', testIndividual);
  measure('InstancedMesh', testInstanced);
  measure('Merged Geometry', testMerged);

  console.table(results);
  // Expected results:
  // Individual: 5000 draw calls, slow
  // Instanced: 1 draw call, fast setup
  // Merged: 1 draw call, slowest setup but best runtime
}
```

## Best Practices

1. **Start with InstancedMesh** - It covers the most common case (repeated objects) and is easiest to implement and modify at runtime.
2. **Use BatchedMesh for mixed geometry scenes** - When objects share a material but have different shapes, BatchedMesh avoids the need for separate draw calls per geometry type.
3. **Reserve geometry merging for truly static content** - Merged geometry cannot be moved, removed, or modified per-object. Use it for terrain, buildings, and other permanent scene elements.
4. **Pre-allocate capacity** - Both InstancedMesh and BatchedMesh require capacity specified at creation. Overestimate slightly rather than recreating with larger capacity later.
5. **Update `instanceMatrix.needsUpdate` after changes** - Forgetting this flag is the most common reason instanced objects do not move.
6. **Use frustum culling** - InstancedMesh with `frustumCulled = true` culls the entire batch if its bounding sphere is outside the camera frustum. Compute the bounding sphere after setup.
7. **Combine with LOD** - Use lower-polygon geometry for instanced objects far from the camera to reduce vertex processing load.

## Common Pitfalls

1. **Exceeding BatchedMesh capacity** - Adding more vertices or instances than the allocated maximum causes errors. Plan capacity based on the worst case for your scene.
2. **Using different materials with InstancedMesh** - InstancedMesh only supports one material. For per-instance material variation, use per-instance color or custom shader attributes.
3. **Forgetting to call `computeBoundingSphere()`** - Without a valid bounding sphere, frustum culling on InstancedMesh either does not work or culls incorrectly.
4. **Memory waste from over-allocation** - Allocating BatchedMesh with 1M vertices when you only use 10K wastes GPU memory on the large internal buffers.
5. **Trying to raycast individual instances** - InstancedMesh raycasting returns the instance ID but requires special handling. Consider the `@agargaro/instanced-mesh` library for enhanced raycasting and frustum culling per instance.
6. **Merging geometries with different attributes** - `mergeGeometries` requires all geometries to have the same set of attributes (position, normal, uv, etc.) or it will fail.
7. **Not disposing old geometries after merge** - The source geometries are still in memory after merging. Call `dispose()` on each one.

## Performance Considerations

- **InstancedMesh overhead**: Each instance adds only a 4x4 matrix (64 bytes) plus optional color (12 bytes). 100,000 instances use about 7.5MB of GPU memory for transforms.
- **BatchedMesh overhead**: Internal buffers are allocated at the maximum capacity. A BatchedMesh with 1M vertex capacity allocates buffers for 1M vertices even if only 1000 are used.
- **CPU vs GPU bottleneck**: Instancing eliminates CPU-side draw call overhead but does not reduce GPU vertex processing. If your scene is GPU-bound (complex shaders, high triangle count), instancing alone may not help.
- **Dynamic updates**: InstancedMesh transform updates every frame are efficient because only the instance matrix buffer is uploaded. BatchedMesh updates are also efficient per-instance but re-uploading many geometry slots is more expensive.
- **Frustum culling granularity**: Built-in frustum culling works on the entire InstancedMesh/BatchedMesh as one object. For large spatial distributions, consider splitting into multiple InstancedMesh groups by region.
- **WebGPU improvements**: BatchedMesh benefits significantly from WebGPU's reduced driver overhead, making it even more effective on WebGPU-capable browsers.

## References

- [Three.js InstancedMesh Documentation](https://threejs.org/docs/#api/en/objects/InstancedMesh)
- [Three.js BatchedMesh Documentation](https://threejs.org/docs/#api/en/objects/BatchedMesh)
- [BufferGeometryUtils.mergeGeometries](https://threejs.org/docs/#examples/en/utils/BufferGeometryUtils.mergeGeometries)
- [BatchedMesh for High-Performance Rendering (Wael Yasmina)](https://waelyasmina.net/articles/batchedmesh-for-high-performance-rendering-in-three-js/)
- [Three.js Instances: Rendering Multiple Objects Simultaneously (Codrops)](https://tympanus.net/codrops/2025/07/10/three-js-instances-rendering-multiple-objects-simultaneously/)
- [Enhanced InstancedMesh (@agargaro)](https://github.com/agargaro/instanced-mesh)

## Related Topics

- [LOD and Culling](./lod-and-culling.md)
- [Draw Call Optimization](./draw-call-optimization.md)
- [Profiling and Monitoring](./profiling-and-monitoring.md)
- [glTF/GLB Pipeline](../12-asset-loading/gltf-glb-pipeline.md)

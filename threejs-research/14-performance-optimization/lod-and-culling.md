# LOD and Culling
> Category: 14 - Performance Optimization | Difficulty: Intermediate | Three.js r170+

## Overview

Level of Detail (LOD) and culling are complementary rendering optimization techniques that reduce the amount of geometry the GPU must process each frame. LOD swaps high-polygon models for simpler versions as they move farther from the camera, while culling eliminates objects entirely when they are not visible.

Three.js has built-in frustum culling enabled by default and provides the `THREE.LOD` object for distance-based model switching. Together, these techniques can reduce draw calls by 50% and triangle counts by 60-80% in large scenes without perceptible visual quality loss. Studies of game engine performance show that frustum culling alone can eliminate up to 50% of non-visible objects, and LOD can reduce vertex processing by 40% or more in environments with many distant objects.

This guide covers Three.js's built-in LOD system, camera frustum culling, manual occlusion culling approaches, spatial partitioning for faster culling, and adaptive LOD strategies.

## Prerequisites

- Understanding of Three.js scene graphs and camera systems
- Knowledge of 3D geometry complexity (vertex/triangle counts)
- Familiarity with bounding volumes (boxes, spheres)
- Basic understanding of the rendering pipeline

## Core Concepts

### THREE.LOD (Level of Detail)

The `THREE.LOD` object automatically shows or hides child objects based on their distance from the camera:

```javascript
import * as THREE from 'three';

const lod = new THREE.LOD();

// High detail: 0-50 units from camera
const highDetail = new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 64),  // 8,192 triangles
  new THREE.MeshStandardMaterial({ color: 0x44aa88 })
);
lod.addLevel(highDetail, 0);

// Medium detail: 50-150 units
const mediumDetail = new THREE.Mesh(
  new THREE.SphereGeometry(1, 16, 16),  // 512 triangles
  new THREE.MeshStandardMaterial({ color: 0x44aa88 })
);
lod.addLevel(mediumDetail, 50);

// Low detail: 150+ units
const lowDetail = new THREE.Mesh(
  new THREE.SphereGeometry(1, 8, 8),    // 128 triangles
  new THREE.MeshStandardMaterial({ color: 0x44aa88 })
);
lod.addLevel(lowDetail, 150);

scene.add(lod);

// LOD must be updated each frame
function animate() {
  lod.update(camera);
  renderer.render(scene, camera);
}
```

**LOD with loaded models:**

```javascript
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

async function createLODFromModels(highUrl, medUrl, lowUrl) {
  const loader = new GLTFLoader();

  const [high, med, low] = await Promise.all([
    loader.loadAsync(highUrl),
    loader.loadAsync(medUrl),
    loader.loadAsync(lowUrl)
  ]);

  const lod = new THREE.LOD();
  lod.addLevel(high.scene, 0);
  lod.addLevel(med.scene, 30);
  lod.addLevel(low.scene, 100);

  return lod;
}

const treeLOD = await createLODFromModels(
  'models/tree-high.glb',   // 5000 tris
  'models/tree-medium.glb', // 500 tris
  'models/tree-low.glb'     // 50 tris
);
scene.add(treeLOD);
```

### Frustum Culling

Frustum culling is enabled by default in Three.js. Objects outside the camera's viewing pyramid (frustum) are automatically skipped during rendering:

```javascript
// Enabled by default on all Object3D
mesh.frustumCulled = true;  // default

// Disable for objects that should always render (skyboxes, full-screen quads)
skybox.frustumCulled = false;
```

The frustum test uses each object's bounding sphere. If the bounding sphere is outside the frustum, the object is not rendered:

```javascript
// Force bounding sphere computation after geometry changes
mesh.geometry.computeBoundingSphere();

// Manual frustum check
const frustum = new THREE.Frustum();
const projScreenMatrix = new THREE.Matrix4();

projScreenMatrix.multiplyMatrices(
  camera.projectionMatrix,
  camera.matrixWorldInverse
);
frustum.setFromProjectionMatrix(projScreenMatrix);

if (frustum.intersectsObject(mesh)) {
  console.log('Object is visible');
} else {
  console.log('Object is culled');
}
```

### Object Visibility Optimization

For scenes where you know certain objects should not render under specific conditions, manually setting `visible = false` is more efficient than relying on frustum culling:

```javascript
// Skip entire subtrees
interiorGroup.visible = isInteriorView;

// Distance-based visibility
const distanceToCamera = mesh.position.distanceTo(camera.position);
mesh.visible = distanceToCamera < 500;
```

### Spatial Partitioning for Faster Culling

For scenes with thousands of objects, testing every object against the frustum is itself expensive. Spatial partitioning structures like Octrees and BVH (Bounding Volume Hierarchies) reduce the number of tests:

```javascript
class SimpleOctree {
  constructor(bounds, maxDepth = 5, maxObjects = 8) {
    this.bounds = bounds; // THREE.Box3
    this.maxDepth = maxDepth;
    this.maxObjects = maxObjects;
    this.objects = [];
    this.children = null;
    this.depth = 0;
  }

  insert(object) {
    // Compute bounding box if needed
    if (!object.userData.bounds) {
      const box = new THREE.Box3().setFromObject(object);
      object.userData.bounds = box;
    }

    if (!this.bounds.intersectsBox(object.userData.bounds)) {
      return false;
    }

    if (this.children) {
      for (const child of this.children) {
        child.insert(object);
      }
      return true;
    }

    this.objects.push(object);

    if (this.objects.length > this.maxObjects && this.depth < this.maxDepth) {
      this.subdivide();
    }

    return true;
  }

  subdivide() {
    const min = this.bounds.min;
    const max = this.bounds.max;
    const mid = new THREE.Vector3().addVectors(min, max).multiplyScalar(0.5);

    this.children = [];

    // Create 8 child octants
    for (let x = 0; x < 2; x++) {
      for (let y = 0; y < 2; y++) {
        for (let z = 0; z < 2; z++) {
          const childMin = new THREE.Vector3(
            x === 0 ? min.x : mid.x,
            y === 0 ? min.y : mid.y,
            z === 0 ? min.z : mid.z
          );
          const childMax = new THREE.Vector3(
            x === 0 ? mid.x : max.x,
            y === 0 ? mid.y : max.y,
            z === 0 ? mid.z : max.z
          );

          const child = new SimpleOctree(
            new THREE.Box3(childMin, childMax),
            this.maxDepth,
            this.maxObjects
          );
          child.depth = this.depth + 1;
          this.children.push(child);
        }
      }
    }

    // Re-insert existing objects into children
    for (const obj of this.objects) {
      for (const child of this.children) {
        child.insert(obj);
      }
    }
    this.objects = [];
  }

  queryFrustum(frustum, results = []) {
    if (!frustum.intersectsBox(this.bounds)) {
      return results;
    }

    for (const obj of this.objects) {
      if (frustum.intersectsBox(obj.userData.bounds)) {
        results.push(obj);
      }
    }

    if (this.children) {
      for (const child of this.children) {
        child.queryFrustum(frustum, results);
      }
    }

    return results;
  }
}
```

### Occlusion Culling

Occlusion culling skips objects that are behind other objects (occluded). Three.js does not have built-in occlusion culling, but you can implement approximate versions:

```javascript
// Simple ray-based occlusion check
function isOccluded(object, camera, occluders, raycaster) {
  const direction = new THREE.Vector3();
  direction.subVectors(object.position, camera.position).normalize();

  raycaster.set(camera.position, direction);

  const distance = camera.position.distanceTo(object.position);
  const intersections = raycaster.intersectObjects(occluders, true);

  // Object is occluded if something closer blocks the line of sight
  return intersections.length > 0 && intersections[0].distance < distance;
}

// Usage (expensive - use sparingly, e.g., every 10 frames)
let frameCount = 0;
function animate() {
  frameCount++;

  if (frameCount % 10 === 0) {
    const raycaster = new THREE.Raycaster();
    const walls = scene.getObjectByName('walls');

    smallObjects.forEach((obj) => {
      obj.visible = !isOccluded(obj, camera, [walls], raycaster);
    });
  }

  renderer.render(scene, camera);
}
```

### Adaptive LOD

Adjust LOD distances based on device performance:

```javascript
class AdaptiveLOD {
  constructor() {
    this.fpsHistory = [];
    this.targetFPS = 60;
    this.lodBias = 1.0; // Multiplier for LOD distances
  }

  updatePerformance(fps) {
    this.fpsHistory.push(fps);
    if (this.fpsHistory.length > 60) {
      this.fpsHistory.shift();
    }

    const avgFPS = this.fpsHistory.reduce((a, b) => a + b, 0) / this.fpsHistory.length;

    if (avgFPS < this.targetFPS * 0.8) {
      // Performance is poor: use lower detail earlier
      this.lodBias = Math.min(this.lodBias * 1.05, 3.0);
    } else if (avgFPS > this.targetFPS * 0.95) {
      // Performance is good: allow higher detail
      this.lodBias = Math.max(this.lodBias * 0.98, 0.5);
    }
  }

  getAdjustedDistance(baseDistance) {
    return baseDistance / this.lodBias;
  }

  applyToLOD(lodObject) {
    // Adjust all LOD levels based on current performance
    for (const level of lodObject.levels) {
      level.distance = level.object.userData.baseDistance * this.lodBias;
    }
  }
}

// Usage
const adaptiveLOD = new AdaptiveLOD();
const clock = new THREE.Clock();
let frames = 0;
let lastTime = performance.now();

function animate() {
  requestAnimationFrame(animate);

  frames++;
  const now = performance.now();
  if (now - lastTime >= 1000) {
    const fps = frames;
    frames = 0;
    lastTime = now;

    adaptiveLOD.updatePerformance(fps);

    // Apply bias to all LOD objects
    lodObjects.forEach((lod) => adaptiveLOD.applyToLOD(lod));
  }

  lodObjects.forEach((lod) => lod.update(camera));
  renderer.render(scene, camera);
}
```

## Complete Code Examples

### Example 1: LOD System with Automatic Level Generation

```javascript
import * as THREE from 'three';
import { SimplifyModifier } from 'three/addons/modifiers/SimplifyModifier.js';

class LODGenerator {
  constructor() {
    this.simplifier = new SimplifyModifier();
  }

  createLOD(geometry, material, levels = 3) {
    const lod = new THREE.LOD();
    const originalVertexCount = geometry.attributes.position.count;

    for (let i = 0; i < levels; i++) {
      const ratio = 1.0 / Math.pow(4, i); // 100%, 25%, 6.25%
      const targetCount = Math.max(
        Math.floor(originalVertexCount * ratio),
        100  // minimum vertex count
      );

      let levelGeo;
      if (i === 0) {
        levelGeo = geometry;
      } else {
        const reduction = originalVertexCount - targetCount;
        levelGeo = this.simplifier.modify(geometry.clone(), reduction);
      }

      const mesh = new THREE.Mesh(levelGeo, material);
      const distance = i * 50; // 0, 50, 100

      // Store base distance for adaptive LOD
      mesh.userData.baseDistance = distance;

      lod.addLevel(mesh, distance);

      console.log(
        `LOD ${i}: ${levelGeo.attributes.position.count} vertices at distance ${distance}`
      );
    }

    return lod;
  }
}

// Usage
const generator = new LODGenerator();
const detailedGeo = new THREE.TorusKnotGeometry(1, 0.3, 256, 64);
const material = new THREE.MeshStandardMaterial({ color: 0xff6600 });

const lodObject = generator.createLOD(detailedGeo, material, 4);
lodObject.position.set(0, 2, 0);
scene.add(lodObject);
```

### Example 2: Region-Based Visibility Management

```javascript
import * as THREE from 'three';

class RegionManager {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.regions = new Map();
    this.activeRegions = new Set();
    this.viewDistance = 200;
  }

  createRegion(name, bounds, objects) {
    const group = new THREE.Group();
    group.name = name;

    objects.forEach((obj) => group.add(obj));
    group.visible = false;

    this.regions.set(name, {
      group,
      bounds, // THREE.Box3
      center: new THREE.Vector3(),
      objects
    });

    bounds.getCenter(this.regions.get(name).center);
    this.scene.add(group);
  }

  update() {
    const cameraPos = this.camera.position;
    const frustum = new THREE.Frustum();
    const matrix = new THREE.Matrix4();

    matrix.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse
    );
    frustum.setFromProjectionMatrix(matrix);

    for (const [name, region] of this.regions) {
      const distance = cameraPos.distanceTo(region.center);
      const inRange = distance < this.viewDistance;
      const inFrustum = frustum.intersectsBox(region.bounds);

      const shouldBeVisible = inRange && inFrustum;

      if (shouldBeVisible && !this.activeRegions.has(name)) {
        // Region becoming visible
        region.group.visible = true;
        this.activeRegions.add(name);
      } else if (!shouldBeVisible && this.activeRegions.has(name)) {
        // Region becoming hidden
        region.group.visible = false;
        this.activeRegions.delete(name);
      }
    }
  }
}

// Usage
const regionManager = new RegionManager(scene, camera);

// Define regions with bounding boxes
regionManager.createRegion(
  'north-district',
  new THREE.Box3(
    new THREE.Vector3(-100, 0, 0),
    new THREE.Vector3(100, 50, 100)
  ),
  northBuildingMeshes
);

regionManager.createRegion(
  'south-district',
  new THREE.Box3(
    new THREE.Vector3(-100, 0, -100),
    new THREE.Vector3(100, 50, 0)
  ),
  southBuildingMeshes
);

// Update in render loop
function animate() {
  regionManager.update();
  renderer.render(scene, camera);
}
```

### Example 3: Combined LOD + Instancing

```javascript
import * as THREE from 'three';

class LODInstancedSystem {
  constructor(geometry, material, camera) {
    this.camera = camera;
    this.positions = [];
    this.lodDistances = [0, 30, 80, 200];

    // Create LOD geometry variants
    this.lodGeometries = [
      geometry,
      this.simplifyGeometry(geometry, 0.25),
      this.simplifyGeometry(geometry, 0.06),
      this.simplifyGeometry(geometry, 0.01)
    ];

    // Create InstancedMesh for each LOD level
    this.lodMeshes = this.lodGeometries.map((geo) => {
      const mesh = new THREE.InstancedMesh(geo, material, 0);
      mesh.count = 0;
      return mesh;
    });
  }

  simplifyGeometry(geo, ratio) {
    // Simplified placeholder - use actual SimplifyModifier in production
    const segments = Math.max(Math.floor(16 * ratio), 3);
    if (geo.type === 'SphereGeometry') {
      return new THREE.SphereGeometry(
        geo.parameters.radius,
        segments,
        segments
      );
    }
    return geo.clone();
  }

  setPositions(positions) {
    this.positions = positions;

    // Allocate max capacity for each LOD level
    const maxCount = positions.length;
    this.lodMeshes.forEach((mesh, i) => {
      mesh.dispose();
      mesh = new THREE.InstancedMesh(
        this.lodGeometries[i],
        mesh.material,
        maxCount
      );
      mesh.count = 0;
      this.lodMeshes[i] = mesh;
    });
  }

  update() {
    // Reset all counts
    this.lodMeshes.forEach((mesh) => { mesh.count = 0; });

    const matrix = new THREE.Matrix4();
    const cameraPos = this.camera.position;

    for (const pos of this.positions) {
      const distance = cameraPos.distanceTo(pos);

      // Determine LOD level
      let lodLevel = this.lodDistances.length - 1;
      for (let i = 0; i < this.lodDistances.length - 1; i++) {
        if (distance < this.lodDistances[i + 1]) {
          lodLevel = i;
          break;
        }
      }

      // Skip if beyond max distance
      if (distance > 500) continue;

      const mesh = this.lodMeshes[lodLevel];
      matrix.makeTranslation(pos.x, pos.y, pos.z);
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.count++;
    }

    // Mark for update
    this.lodMeshes.forEach((mesh) => {
      if (mesh.count > 0) {
        mesh.instanceMatrix.needsUpdate = true;
      }
    });
  }

  addToScene(scene) {
    this.lodMeshes.forEach((mesh) => scene.add(mesh));
  }
}

// Usage
const rockGeo = new THREE.SphereGeometry(1, 32, 32);
const rockMat = new THREE.MeshStandardMaterial({ color: 0x888888 });

const rockSystem = new LODInstancedSystem(rockGeo, rockMat, camera);

// Generate random positions
const rockPositions = Array.from({ length: 2000 }, () =>
  new THREE.Vector3(
    (Math.random() - 0.5) * 400,
    0,
    (Math.random() - 0.5) * 400
  )
);

rockSystem.setPositions(rockPositions);
rockSystem.addToScene(scene);

function animate() {
  rockSystem.update();
  renderer.render(scene, camera);
}
```

## Best Practices

1. **Use 3-4 LOD levels** - More levels add complexity without significant visual benefit. Typical setup: high (0-30m), medium (30-80m), low (80-200m), billboard (200m+).
2. **Ensure LOD transitions are not jarring** - Use consistent silhouette shapes across LOD levels. The mesh can simplify internally, but the outline should remain recognizable.
3. **Combine LOD with instancing** - For large numbers of repeated objects (forests, crowds), maintain separate InstancedMesh per LOD level and redistribute instances each frame based on distance.
4. **Profile before implementing occlusion culling** - Frustum culling and LOD often provide enough performance. Occlusion culling adds CPU overhead and complexity that may not be justified.
5. **Use `object.visible = false` over removing from scene** - Setting visibility is much cheaper than calling `scene.remove()` and `scene.add()` repeatedly.
6. **Compute bounding volumes after geometry setup** - Always call `geometry.computeBoundingSphere()` and `geometry.computeBoundingBox()` after modifying geometry so frustum culling works correctly.
7. **Test LOD on target hardware** - LOD distances that look fine on a desktop GPU may need to be halved on mobile devices to maintain frame rate.

## Common Pitfalls

1. **Forgetting `lod.update(camera)` in the render loop** - Without this call, LOD objects never switch levels. They stay at whatever level was active when the LOD was created.
2. **LOD children not having matching materials** - If LOD levels use different materials, visual popping becomes very noticeable during transitions.
3. **Incorrect bounding sphere on InstancedMesh** - InstancedMesh uses its base geometry's bounding sphere for frustum culling. If instances are spread across a large area, the bounding sphere may be too small, causing visible culling artifacts. Call `computeBoundingSphere()` after setting all instance matrices.
4. **Over-culling with aggressive distance** - Setting `mesh.visible = false` for objects just outside view can cause visible popping when the camera turns quickly. Add a small margin to visibility distances.
5. **Spatial partitioning overhead for small scenes** - An octree or BVH has setup and maintenance costs. For scenes with fewer than 1000 objects, simple frustum culling is sufficient.
6. **Not accounting for shadow-casting objects** - An object outside the camera frustum might still cast shadows into the view. Do not cull shadow-casting objects based only on camera frustum.

## Performance Considerations

- **LOD triangle savings**: A 4-level LOD system typically reduces total triangle count by 60-80% across a scene where most objects are at medium to far distances.
- **Frustum culling cost**: Testing one object against the frustum is trivial (6 plane tests against a bounding sphere). The cost only matters with tens of thousands of objects.
- **Occlusion culling trade-off**: GPU-based occlusion queries add latency (results come back 1-2 frames later). CPU raycasting is immediate but expensive. Choose based on your scene complexity.
- **Billboard LOD**: For very distant objects, replace 3D geometry with a textured billboard (flat quad facing the camera). This reduces a 5000-triangle tree to 2 triangles.
- **LOD hysteresis**: Add a small hysteresis zone to LOD switching distances to prevent rapid switching when an object is exactly at a threshold distance. Example: switch to medium at 50m, but switch back to high only at 45m.

## References

- [Three.js LOD Documentation](https://threejs.org/docs/#api/en/objects/LOD)
- [Three.js Frustum Documentation](https://threejs.org/docs/#api/en/math/Frustum)
- [Three.js SimplifyModifier](https://threejs.org/docs/#examples/en/modifiers/SimplifyModifier)
- [Mastering Culling in Computer Graphics](https://www.numberanalytics.com/blog/ultimate-guide-to-culling-in-computer-graphics)
- [100 Three.js Tips That Actually Improve Performance (2026)](https://www.utsubo.com/blog/threejs-best-practices-100-tips)

## Related Topics

- [Instancing and Batching](./instancing-and-batching.md)
- [Draw Call Optimization](./draw-call-optimization.md)
- [Profiling and Monitoring](./profiling-and-monitoring.md)

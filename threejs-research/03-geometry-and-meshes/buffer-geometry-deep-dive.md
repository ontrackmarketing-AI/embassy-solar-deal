# Buffer Geometry Deep Dive
> Category: 03 - Geometry and Meshes | Difficulty: Intermediate | Three.js r170+

## Overview

`BufferGeometry` is the foundational class for all geometry in Three.js. Every built-in geometry (BoxGeometry, SphereGeometry, etc.) extends it. Understanding BufferGeometry at a deep level is essential for creating custom shapes, optimizing rendering performance, and manipulating vertex data directly.

At its core, BufferGeometry stores vertex data in flat typed arrays (`Float32Array`, `Uint16Array`, etc.) wrapped in `BufferAttribute` objects. These arrays map directly to WebGL buffer objects on the GPU, eliminating the overhead of converting JavaScript objects to GPU-compatible formats. This architecture replaced the older `Geometry` class (removed in r125) and provides significantly better performance.

This guide covers the internal architecture of BufferGeometry, how to create and manipulate attributes, indexing strategies, interleaved buffers, and the various compute methods for normals and bounding volumes.

## Prerequisites

- Understanding of typed arrays in JavaScript (`Float32Array`, `Uint16Array`)
- Basic knowledge of how triangles form 3D meshes
- Familiarity with vertex attributes (position, normal, UV coordinates)
- Understanding of the WebGL rendering pipeline at a conceptual level

## Core Concepts

### BufferGeometry Architecture

A BufferGeometry is fundamentally a container for named `BufferAttribute` objects. Each attribute represents a parallel array of per-vertex data. The most common attributes are:

| Attribute Name | Components | Purpose |
|---------------|------------|---------|
| `position` | 3 (x, y, z) | Vertex positions in local space |
| `normal` | 3 (nx, ny, nz) | Surface normals for lighting |
| `uv` | 2 (u, v) | Texture coordinates |
| `color` | 3 (r, g, b) | Per-vertex colors |
| `index` | 1 | Indices into attribute arrays |

### BufferAttribute

A `BufferAttribute` wraps a typed array and tells the renderer how to interpret it.

```javascript
import * as THREE from 'three';

// Constructor: BufferAttribute(array, itemSize, normalized)
const positions = new Float32Array([
  0, 0, 0,   // vertex 0
  1, 0, 0,   // vertex 1
  0, 1, 0    // vertex 2
]);

const positionAttribute = new THREE.BufferAttribute(positions, 3); // 3 components per vertex
```

Key properties:
- `array` - The underlying typed array
- `itemSize` - Number of components per vertex (3 for positions, 2 for UVs, etc.)
- `count` - Number of vertices (computed: `array.length / itemSize`)
- `normalized` - Whether integer values should be normalized to [0, 1] or [-1, 1]
- `needsUpdate` - Set to `true` after modifying the array to upload changes to GPU

### Creating Geometry from Scratch

#### Non-Indexed Geometry (Explicit Triangles)

Every three consecutive vertices form one triangle. Vertices shared by multiple triangles are duplicated.

```javascript
const geometry = new THREE.BufferGeometry();

// A simple triangle
const vertices = new Float32Array([
  -1, -1, 0,   // vertex 0
   1, -1, 0,   // vertex 1
   0,  1, 0    // vertex 2
]);

geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
geometry.computeVertexNormals(); // Auto-compute normals from face orientation

const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0xff0000 }));
```

#### Indexed Geometry (Shared Vertices)

An index buffer references vertices by their index, allowing vertex reuse. This saves memory when vertices are shared between triangles.

```javascript
const geometry = new THREE.BufferGeometry();

// 4 unique vertices for a quad
const vertices = new Float32Array([
  -1, -1, 0,   // vertex 0 (bottom-left)
   1, -1, 0,   // vertex 1 (bottom-right)
   1,  1, 0,   // vertex 2 (top-right)
  -1,  1, 0    // vertex 3 (top-left)
]);

// 2 triangles forming a quad, referencing vertices by index
const indices = new Uint16Array([
  0, 1, 2,   // triangle 1
  0, 2, 3    // triangle 2
]);

geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
geometry.setIndex(new THREE.BufferAttribute(indices, 1));
geometry.computeVertexNormals();
```

Use `Uint16Array` for meshes with fewer than 65,536 vertices, `Uint32Array` for larger meshes.

### Position Attribute

The position attribute defines where each vertex is located in the geometry's local coordinate space.

```javascript
// Access position data from an existing geometry
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const posAttr = boxGeo.getAttribute('position');

// Read vertex positions
for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i);
  const y = posAttr.getY(i);
  const z = posAttr.getZ(i);
  console.log(`Vertex ${i}: (${x}, ${y}, ${z})`);
}

// Modify vertex positions
for (let i = 0; i < posAttr.count; i++) {
  const y = posAttr.getY(i);
  posAttr.setY(i, y + Math.random() * 0.1); // Jitter Y positions
}
posAttr.needsUpdate = true; // Signal GPU update
```

### Normal Attribute

Normals are unit vectors perpendicular to the surface at each vertex. They are critical for lighting calculations.

```javascript
// Manually set normals
const normals = new Float32Array([
  0, 0, 1,   // vertex 0 faces +Z
  0, 0, 1,   // vertex 1 faces +Z
  0, 0, 1    // vertex 2 faces +Z
]);
geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));

// Or auto-compute from geometry (flat shading from face normals, then averaged at shared vertices)
geometry.computeVertexNormals();
```

`computeVertexNormals()` calculates face normals using cross products, then averages them at shared vertices (for indexed geometry) to produce smooth shading. For flat shading, you need non-indexed geometry where each triangle has its own set of vertices.

### UV Attribute

UV coordinates map texture pixels to vertices. Values typically range from 0 to 1.

```javascript
const uvs = new Float32Array([
  0, 0,   // vertex 0 -> bottom-left of texture
  1, 0,   // vertex 1 -> bottom-right
  1, 1,   // vertex 2 -> top-right
  0, 1    // vertex 3 -> top-left
]);
geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); // 2 components per vertex
```

Multiple UV channels are supported as `uv`, `uv1`, `uv2`, etc. The second UV set (`uv1`) is often used for lightmaps.

### Index Attribute

The index controls how vertices are assembled into triangles.

```javascript
// Set index
geometry.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1));

// Or using a plain array (Three.js auto-selects Uint16/Uint32)
geometry.setIndex([0, 1, 2, 0, 2, 3]);

// Get index
const index = geometry.getIndex();

// Convert indexed to non-indexed (duplicate shared vertices)
const nonIndexed = geometry.toNonIndexed();
```

### Interleaved Buffers

Instead of separate arrays for each attribute, interleaved buffers pack all vertex data into a single array. This can improve cache coherency on the GPU.

```javascript
// Interleaved layout: [px, py, pz, nx, ny, nz, u, v, px, py, pz, ...]
// Stride = 8 floats per vertex (3 position + 3 normal + 2 uv)

const stride = 8;
const vertexCount = 3;
const buffer = new Float32Array(vertexCount * stride);

// Vertex 0: position (0,0,0), normal (0,0,1), uv (0,0)
buffer.set([0, 0, 0, 0, 0, 1, 0, 0], 0 * stride);
// Vertex 1: position (1,0,0), normal (0,0,1), uv (1,0)
buffer.set([1, 0, 0, 0, 0, 1, 1, 0], 1 * stride);
// Vertex 2: position (0,1,0), normal (0,0,1), uv (0.5,1)
buffer.set([0, 1, 0, 0, 0, 1, 0.5, 1], 2 * stride);

const interleavedBuffer = new THREE.InterleavedBuffer(buffer, stride);

geometry.setAttribute('position',
  new THREE.InterleavedBufferAttribute(interleavedBuffer, 3, 0)); // 3 components, offset 0
geometry.setAttribute('normal',
  new THREE.InterleavedBufferAttribute(interleavedBuffer, 3, 3)); // 3 components, offset 3
geometry.setAttribute('uv',
  new THREE.InterleavedBufferAttribute(interleavedBuffer, 2, 6)); // 2 components, offset 6
```

### Bounding Box and Bounding Sphere

Bounding volumes are used for frustum culling (determining if an object is visible) and raycasting.

```javascript
// Compute bounding box (axis-aligned)
geometry.computeBoundingBox();
console.log(geometry.boundingBox); // Box3 { min: Vector3, max: Vector3 }

// Compute bounding sphere
geometry.computeBoundingSphere();
console.log(geometry.boundingSphere); // Sphere { center: Vector3, radius: number }
```

These are computed lazily and cached. If you modify vertex positions, you must recompute them.

### Groups (Multi-Material)

Groups define sub-ranges of the geometry that use different materials.

```javascript
// group(start, count, materialIndex)
geometry.addGroup(0, 6, 0);   // First 6 indices use material 0
geometry.addGroup(6, 6, 1);   // Next 6 indices use material 1

const mesh = new THREE.Mesh(geometry, [
  new THREE.MeshStandardMaterial({ color: 0xff0000 }),
  new THREE.MeshStandardMaterial({ color: 0x0000ff })
]);
```

## Complete Code Examples

### Example 1: Procedural Grid Mesh

```javascript
import * as THREE from 'three';

function createGrid(width, height, segmentsX, segmentsZ) {
  const geometry = new THREE.BufferGeometry();

  const vertexCount = (segmentsX + 1) * (segmentsZ + 1);
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices = [];

  // Generate vertices
  let vertIndex = 0;
  for (let z = 0; z <= segmentsZ; z++) {
    for (let x = 0; x <= segmentsX; x++) {
      const px = (x / segmentsX - 0.5) * width;
      const pz = (z / segmentsZ - 0.5) * height;
      const py = 0;

      positions[vertIndex * 3]     = px;
      positions[vertIndex * 3 + 1] = py;
      positions[vertIndex * 3 + 2] = pz;

      uvs[vertIndex * 2]     = x / segmentsX;
      uvs[vertIndex * 2 + 1] = z / segmentsZ;

      vertIndex++;
    }
  }

  // Generate indices
  for (let z = 0; z < segmentsZ; z++) {
    for (let x = 0; x < segmentsX; x++) {
      const a = z * (segmentsX + 1) + x;
      const b = a + 1;
      const c = a + (segmentsX + 1);
      const d = c + 1;

      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return geometry;
}

const gridMesh = new THREE.Mesh(
  createGrid(10, 10, 32, 32),
  new THREE.MeshStandardMaterial({ color: 0x44aa88, wireframe: false })
);
scene.add(gridMesh);
```

### Example 2: Dynamic Vertex Animation

```javascript
import * as THREE from 'three';

const geometry = new THREE.PlaneGeometry(10, 10, 64, 64);
geometry.rotateX(-Math.PI / 2);

const material = new THREE.MeshStandardMaterial({
  color: 0x2196f3,
  wireframe: true
});
const mesh = new THREE.Mesh(geometry, material);
scene.add(mesh);

const posAttr = geometry.getAttribute('position');
const originalPositions = posAttr.array.slice(); // Store original Y values

function animate(time) {
  requestAnimationFrame(animate);

  const t = time * 0.001;

  for (let i = 0; i < posAttr.count; i++) {
    const x = originalPositions[i * 3];
    const z = originalPositions[i * 3 + 2];

    // Wave displacement
    const y = Math.sin(x * 0.5 + t) * 0.5 + Math.cos(z * 0.5 + t * 0.7) * 0.3;
    posAttr.setY(i, y);
  }

  posAttr.needsUpdate = true;
  geometry.computeVertexNormals(); // Recompute normals for correct lighting

  renderer.render(scene, camera);
}
animate(0);
```

### Example 3: Merging Geometries with BufferGeometryUtils

```javascript
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Create several translated geometries
const geos = [];

for (let i = 0; i < 10; i++) {
  const geo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  geo.translate(Math.random() * 10 - 5, 0.25, Math.random() * 10 - 5);
  geos.push(geo);
}

// Merge into a single geometry (single draw call)
const mergedGeo = mergeGeometries(geos);
const mergedMesh = new THREE.Mesh(
  mergedGeo,
  new THREE.MeshStandardMaterial({ color: 0xff6600 })
);
scene.add(mergedMesh);

// Clean up individual geometries
geos.forEach(g => g.dispose());
```

## Best Practices

1. **Use indexed geometry** whenever vertices are shared between triangles. A typical mesh saves 30-50% memory with indexing.
2. **Use `Float32Array` for positions, normals, and UVs.** Use `Uint8Array` with `normalized: true` for vertex colors to save memory.
3. **Set `needsUpdate = true`** on attributes after modifying their arrays. Only set it on the frame you change data, not every frame.
4. **Use `setUsage(THREE.DynamicDrawUsage)`** on attributes that change frequently. This hints the GPU to store the buffer in a way optimized for frequent updates.
5. **Call `dispose()`** on geometries when they are no longer needed to free GPU memory.
6. **Merge static geometries** into a single BufferGeometry to reduce draw calls using `mergeGeometries()` from BufferGeometryUtils.
7. **Use `Uint16Array` for indices** when vertex count is under 65,536. Use `Uint32Array` only when necessary.

## Common Pitfalls

1. **Forgetting `needsUpdate`.** Modifying the typed array does not automatically upload data to the GPU. You must set `attribute.needsUpdate = true`.
2. **Setting `needsUpdate` every frame unnecessarily.** This forces a GPU upload even when data has not changed, wasting bandwidth.
3. **Changing array length after creation.** BufferAttributes have a fixed size once created. To change the number of vertices, create a new BufferAttribute. You can use `geometry.setAttribute()` to replace it.
4. **Not recomputing normals after moving vertices.** Lighting will be incorrect if normals do not match the new surface orientation.
5. **Confusing `count` and array length.** `attribute.count` is `array.length / itemSize`. A position attribute with 9 floats has count=3 (three vertices).
6. **Using the wrong typed array for indices.** `Uint16Array` supports max index 65,535. Use `Uint32Array` for larger meshes, but be aware of GPU memory implications.
7. **Not computing bounding sphere.** If you skip `computeBoundingSphere()` on custom geometry, frustum culling may not work correctly and the mesh may disappear at certain camera angles.

## Performance Considerations

- Minimize the number of attributes per geometry. Each attribute is a separate buffer on the GPU. Interleaved buffers can improve vertex fetch performance.
- For static geometry, call `geometry.computeBoundingSphere()` once after creation. Three.js computes it lazily, but doing it upfront avoids a stall on first render.
- When animating vertices, consider whether you truly need smooth normals updated every frame. For some effects (water ripples with a dedicated shader), you can compute normals in the vertex shader instead.
- `toNonIndexed()` duplicates vertices and can significantly increase memory usage. Use it sparingly, primarily when you need flat shading on otherwise smooth geometry.
- Buffer uploads are expensive. If only a portion of the array changes, use `attribute.updateRange` to specify the sub-range to upload instead of the entire array.
- Use `BufferGeometryUtils.mergeGeometries()` to batch static objects into a single draw call. This is one of the most impactful optimizations for scenes with many small objects.

## References

- [Three.js BufferGeometry Documentation](https://threejs.org/docs/#api/en/core/BufferGeometry)
- [Three.js BufferAttribute Documentation](https://threejs.org/docs/#api/en/core/BufferAttribute)
- [Three.js InterleavedBuffer Documentation](https://threejs.org/docs/#api/en/core/InterleavedBuffer)
- [Three.js Custom BufferGeometry Tutorial](https://threejsfundamentals.org/threejs/lessons/threejs-custom-buffergeometry.html)
- [BufferGeometryUtils](https://threejs.org/docs/#examples/en/utils/BufferGeometryUtils)

## Related Topics

- [Built-in Geometries](./built-in-geometries.md)
- [Custom Geometry and Morph Targets](./custom-geometry-and-morph-targets.md)
- [Instanced Mesh](./instanced-mesh.md)

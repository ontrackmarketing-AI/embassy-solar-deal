# Built-in Geometries
> Category: 03 - Geometry and Meshes | Difficulty: Beginner | Three.js r170+

## Overview

Three.js ships with a rich library of built-in geometry classes that cover the most common 3D shapes used in real-time applications. Every built-in geometry extends `BufferGeometry`, which stores vertex data in GPU-friendly typed arrays. This means all built-in geometries benefit from the same efficient memory layout and rendering pipeline.

Understanding the parameters of each geometry class is essential for controlling the visual fidelity and performance of your scenes. More segments mean smoother curves and better lighting interpolation, but also more vertices to process. Choosing the right geometry with the right level of detail is one of the first optimization decisions you make when building a Three.js application.

The geometries can be grouped into four categories: basic primitives (boxes, spheres, planes), cylindrical and toroidal shapes, polyhedra (platonic solids), and path-based geometries (extrusions, lathes, tubes). Additionally, several addon geometries are available in the examples directory.

## Prerequisites

- Basic understanding of 3D coordinate systems (x, y, z)
- Familiarity with Three.js scene setup (Scene, Camera, Renderer)
- Knowledge of materials (MeshStandardMaterial, MeshBasicMaterial)

## Core Concepts

### Basic Primitives

#### BoxGeometry

The most commonly used geometry. Creates a rectangular cuboid defined by width, height, and depth with optional segment subdivision.

```javascript
import * as THREE from 'three';

// BoxGeometry(width, height, depth, widthSegments, heightSegments, depthSegments)
const box = new THREE.BoxGeometry(2, 2, 2);         // Simple 2x2x2 cube
const detailed = new THREE.BoxGeometry(2, 2, 2, 4, 4, 4); // 4 segments per axis
```

Parameters:
- `width` (default: 1) - Size along X axis
- `height` (default: 1) - Size along Y axis
- `depth` (default: 1) - Size along Z axis
- `widthSegments` (default: 1) - Subdivisions along width
- `heightSegments` (default: 1) - Subdivisions along height
- `depthSegments` (default: 1) - Subdivisions along depth

#### SphereGeometry

Creates a sphere (or partial sphere) from UV mapping. The number of width and height segments determines smoothness.

```javascript
// SphereGeometry(radius, widthSegments, heightSegments, phiStart, phiLength, thetaStart, thetaLength)
const sphere = new THREE.SphereGeometry(1, 32, 32);

// Hemisphere (half sphere)
const hemisphere = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);

// Partial sphere (wedge)
const wedge = new THREE.SphereGeometry(1, 32, 32, 0, Math.PI / 2);
```

Parameters:
- `radius` (default: 1) - Sphere radius
- `widthSegments` (default: 32) - Horizontal segments (min 3)
- `heightSegments` (default: 16) - Vertical segments (min 2)
- `phiStart` (default: 0) - Horizontal start angle
- `phiLength` (default: 2*PI) - Horizontal sweep angle
- `thetaStart` (default: 0) - Vertical start angle
- `thetaLength` (default: PI) - Vertical sweep angle

#### PlaneGeometry

A flat rectangular surface, commonly used for floors, walls, and terrain.

```javascript
// PlaneGeometry(width, height, widthSegments, heightSegments)
const floor = new THREE.PlaneGeometry(10, 10);
const terrain = new THREE.PlaneGeometry(100, 100, 128, 128); // High segment count for displacement
```

Parameters:
- `width` (default: 1) - Size along X
- `height` (default: 1) - Size along Y
- `widthSegments` (default: 1) - Subdivisions along width
- `heightSegments` (default: 1) - Subdivisions along height

Note: PlaneGeometry is created in the XY plane facing +Z. Rotate it to use as a floor:

```javascript
const plane = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.MeshStandardMaterial()
);
plane.rotation.x = -Math.PI / 2; // Lay flat
```

#### CircleGeometry

A flat disc or partial disc (arc).

```javascript
// CircleGeometry(radius, segments, thetaStart, thetaLength)
const disc = new THREE.CircleGeometry(1, 32);
const pacman = new THREE.CircleGeometry(1, 32, Math.PI / 6, Math.PI * 5 / 3);
```

### Cylindrical and Toroidal Shapes

#### CylinderGeometry

A cylinder with configurable top and bottom radii, enabling cones and frustums.

```javascript
// CylinderGeometry(radiusTop, radiusBottom, height, radialSegments, heightSegments, openEnded, thetaStart, thetaLength)
const cylinder = new THREE.CylinderGeometry(1, 1, 3, 32);
const frustum = new THREE.CylinderGeometry(0.5, 1, 3, 32);
const openCylinder = new THREE.CylinderGeometry(1, 1, 3, 32, 1, true);
```

#### ConeGeometry

A specialized cylinder with a zero-radius top.

```javascript
// ConeGeometry(radius, height, radialSegments, heightSegments, openEnded, thetaStart, thetaLength)
const cone = new THREE.ConeGeometry(1, 3, 32);
```

#### CapsuleGeometry

A capsule shape (cylinder with hemisphere caps). Added in more recent Three.js versions.

```javascript
// CapsuleGeometry(radius, length, capSegments, radialSegments)
const capsule = new THREE.CapsuleGeometry(0.5, 2, 16, 32);
```

#### TorusGeometry

A donut shape defined by a major radius (ring) and a minor radius (tube).

```javascript
// TorusGeometry(radius, tube, radialSegments, tubularSegments, arc)
const torus = new THREE.TorusGeometry(2, 0.5, 16, 100);
const halfTorus = new THREE.TorusGeometry(2, 0.5, 16, 100, Math.PI);
```

#### TorusKnotGeometry

A mathematical torus knot defined by p and q winding parameters.

```javascript
// TorusKnotGeometry(radius, tube, tubularSegments, radialSegments, p, q)
const trefoil = new THREE.TorusKnotGeometry(2, 0.5, 100, 16, 2, 3);
const cinquefoil = new THREE.TorusKnotGeometry(2, 0.5, 100, 16, 2, 5);
```

- `p` - How many times the geometry winds around its axis of rotational symmetry
- `q` - How many times the geometry winds around a circle in the interior of the torus

#### RingGeometry

A flat ring (annulus), like a washer.

```javascript
// RingGeometry(innerRadius, outerRadius, thetaSegments, phiSegments, thetaStart, thetaLength)
const ring = new THREE.RingGeometry(0.5, 1, 32, 1);
```

### Polyhedra (Platonic Solids)

All polyhedra take `(radius, detail)` parameters, where `detail` controls subdivision level.

```javascript
const tetrahedron = new THREE.TetrahedronGeometry(1, 0);   // 4 faces
const octahedron = new THREE.OctahedronGeometry(1, 0);     // 8 faces
const icosahedron = new THREE.IcosahedronGeometry(1, 0);   // 20 faces
const dodecahedron = new THREE.DodecahedronGeometry(1, 0); // 12 faces
```

When `detail` is increased, each face is subdivided into smaller triangles, producing a rounder shape. An icosahedron with detail=4 is a common way to create a smooth sphere with more uniform triangle distribution than SphereGeometry.

```javascript
// Icosphere approach - more uniform triangles than SphereGeometry
const icosphere = new THREE.IcosahedronGeometry(1, 4);
```

#### PolyhedronGeometry

Create a custom polyhedron from arbitrary vertices and face indices.

```javascript
const vertices = [
  1, 1, 1,  -1, -1, 1,  -1, 1, -1,  1, -1, -1
];
const indices = [
  2, 1, 0,  0, 3, 2,  1, 3, 0,  2, 3, 1
];
const custom = new THREE.PolyhedronGeometry(vertices, indices, 1, 2);
```

### Path-Based Geometries

#### ExtrudeGeometry

Extrudes a 2D shape along a path or into the Z direction.

```javascript
import { Shape } from 'three';

const shape = new Shape();
shape.moveTo(0, 0);
shape.lineTo(2, 0);
shape.lineTo(2, 2);
shape.lineTo(0, 2);
shape.lineTo(0, 0);

const extruded = new THREE.ExtrudeGeometry(shape, {
  depth: 1,
  bevelEnabled: true,
  bevelThickness: 0.1,
  bevelSize: 0.1,
  bevelSegments: 3,
  steps: 1
});
```

#### ShapeGeometry

Creates a flat 2D shape from a Shape path.

```javascript
const heartShape = new Shape();
heartShape.moveTo(0, 0);
heartShape.bezierCurveTo(0, -0.5, -1, -1.5, -2, -1.5);
heartShape.bezierCurveTo(-4, -1.5, -4, 1, -4, 1);
heartShape.bezierCurveTo(-4, 3, -2, 4.5, 0, 6);
heartShape.bezierCurveTo(2, 4.5, 4, 3, 4, 1);
heartShape.bezierCurveTo(4, 1, 4, -1.5, 2, -1.5);
heartShape.bezierCurveTo(1, -1.5, 0, -0.5, 0, 0);

const heartGeo = new THREE.ShapeGeometry(heartShape);
```

#### LatheGeometry

Creates geometry by rotating a set of 2D points around the Y axis (lathe operation).

```javascript
const points = [];
for (let i = 0; i < 10; i++) {
  points.push(new THREE.Vector2(Math.sin(i * 0.2) * 0.5 + 0.5, i * 0.2));
}

// LatheGeometry(points, segments, phiStart, phiLength)
const lathe = new THREE.LatheGeometry(points, 32);
```

#### TubeGeometry

Creates a tube that follows a 3D curve.

```javascript
class CustomCurve extends THREE.Curve {
  getPoint(t) {
    const tx = t * 3 - 1.5;
    const ty = Math.sin(2 * Math.PI * t);
    const tz = 0;
    return new THREE.Vector3(tx, ty, tz);
  }
}

// TubeGeometry(path, tubularSegments, radius, radialSegments, closed)
const tube = new THREE.TubeGeometry(new CustomCurve(), 64, 0.1, 16, false);
```

### Utility Geometries

#### EdgesGeometry

Extracts edge lines from a geometry, only showing edges where face normals differ beyond a threshold angle.

```javascript
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const edges = new THREE.EdgesGeometry(boxGeo, 15); // 15 degree threshold
const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xffffff }));
```

#### WireframeGeometry

Shows all edges of a geometry as a wireframe (including internal edges within coplanar faces).

```javascript
const wireframe = new THREE.WireframeGeometry(new THREE.SphereGeometry(1, 16, 16));
const wire = new THREE.LineSegments(wireframe, new THREE.LineBasicMaterial({ color: 0x00ff00 }));
```

### Addon Geometries (from examples/jsm)

```javascript
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js';
```

## Complete Code Examples

### Example 1: Geometry Showcase Scene

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 8, 16);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0x404040, 2);
scene.add(ambientLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 3);
dirLight.position.set(5, 10, 5);
scene.add(dirLight);

// Material palette
const materials = [
  new THREE.MeshStandardMaterial({ color: 0xe74c3c }),
  new THREE.MeshStandardMaterial({ color: 0x3498db }),
  new THREE.MeshStandardMaterial({ color: 0x2ecc71 }),
  new THREE.MeshStandardMaterial({ color: 0xf39c12 }),
  new THREE.MeshStandardMaterial({ color: 0x9b59b6 }),
  new THREE.MeshStandardMaterial({ color: 0x1abc9c }),
];

// Array of built-in geometries
const geometries = [
  { geo: new THREE.BoxGeometry(1.5, 1.5, 1.5), name: 'Box' },
  { geo: new THREE.SphereGeometry(1, 32, 32), name: 'Sphere' },
  { geo: new THREE.ConeGeometry(1, 2, 32), name: 'Cone' },
  { geo: new THREE.CylinderGeometry(0.5, 1, 2, 32), name: 'Cylinder' },
  { geo: new THREE.TorusGeometry(1, 0.4, 16, 48), name: 'Torus' },
  { geo: new THREE.TorusKnotGeometry(0.8, 0.3, 64, 16), name: 'TorusKnot' },
  { geo: new THREE.IcosahedronGeometry(1, 0), name: 'Icosahedron' },
  { geo: new THREE.DodecahedronGeometry(1, 0), name: 'Dodecahedron' },
  { geo: new THREE.OctahedronGeometry(1, 0), name: 'Octahedron' },
  { geo: new THREE.TetrahedronGeometry(1, 0), name: 'Tetrahedron' },
  { geo: new THREE.RingGeometry(0.5, 1.2, 32), name: 'Ring' },
  { geo: new THREE.CapsuleGeometry(0.5, 1, 16, 32), name: 'Capsule' },
];

// Place geometries in a grid
const cols = 4;
const spacing = 4;
geometries.forEach((item, i) => {
  const row = Math.floor(i / cols);
  const col = i % cols;
  const mesh = new THREE.Mesh(item.geo, materials[i % materials.length]);
  mesh.position.set(
    (col - (cols - 1) / 2) * spacing,
    1.5,
    (row - Math.floor(geometries.length / cols) / 2) * spacing
  );
  scene.add(mesh);
});

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: 0x333344 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

function animate() {
  requestAnimationFrame(animate);
  scene.children.forEach(child => {
    if (child.isMesh && child !== floor) {
      child.rotation.y += 0.005;
    }
  });
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Custom Shape with ExtrudeGeometry

```javascript
import * as THREE from 'three';

// Create a star shape
function createStarShape(outerRadius, innerRadius, points) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

const starShape = createStarShape(2, 0.8, 5);

const extrudeSettings = {
  depth: 0.5,
  bevelEnabled: true,
  bevelThickness: 0.1,
  bevelSize: 0.1,
  bevelSegments: 5,
  steps: 1
};

const starGeo = new THREE.ExtrudeGeometry(starShape, extrudeSettings);
const starMaterial = new THREE.MeshStandardMaterial({
  color: 0xffd700,
  metalness: 0.7,
  roughness: 0.3
});
const starMesh = new THREE.Mesh(starGeo, starMaterial);
scene.add(starMesh);
```

### Example 3: Lathe Geometry Wine Glass

```javascript
import * as THREE from 'three';

// Define the wine glass profile
const points = [];
// Base
points.push(new THREE.Vector2(0.6, 0));
points.push(new THREE.Vector2(0.6, 0.05));
points.push(new THREE.Vector2(0.1, 0.05));
// Stem
points.push(new THREE.Vector2(0.08, 0.1));
points.push(new THREE.Vector2(0.08, 1.2));
// Bowl
points.push(new THREE.Vector2(0.1, 1.3));
points.push(new THREE.Vector2(0.3, 1.6));
points.push(new THREE.Vector2(0.5, 2.0));
points.push(new THREE.Vector2(0.55, 2.3));
points.push(new THREE.Vector2(0.5, 2.5));
// Rim
points.push(new THREE.Vector2(0.45, 2.6));

const glassGeo = new THREE.LatheGeometry(points, 64);
const glassMaterial = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  transmission: 0.95,
  roughness: 0.05,
  thickness: 0.1,
  side: THREE.DoubleSide
});
const glass = new THREE.Mesh(glassGeo, glassMaterial);
scene.add(glass);
```

## Best Practices

1. **Start with the minimum segment count** that produces acceptable visual quality. A sphere with 8 segments looks faceted; 32 segments is usually sufficient; 128 is wasteful for most use cases.
2. **Use `detail` on polyhedra carefully.** Each increase in detail quadruples the triangle count. IcosahedronGeometry with detail=5 produces over 20,000 triangles.
3. **Choose IcosahedronGeometry over SphereGeometry** when uniform triangle distribution matters (physics simulations, subdivision surfaces). SphereGeometry has polar pinching.
4. **Use CapsuleGeometry for character controllers** and collision shapes instead of combining cylinders and spheres.
5. **Use EdgesGeometry over WireframeGeometry** for cleaner visual outlines. WireframeGeometry shows all triangle edges including interior ones.
6. **Reuse geometry instances** across multiple meshes that share the same shape. Only the Mesh wrapper needs to be unique.
7. **Call `geometry.dispose()`** when removing a geometry from the scene to free GPU memory.

## Common Pitfalls

1. **Forgetting PlaneGeometry orientation.** It faces +Z by default. Rotate by `-Math.PI / 2` on X to use as a floor.
2. **Too many segments for off-screen objects.** Objects far from the camera do not need high segment counts.
3. **Not understanding `openEnded` on CylinderGeometry/ConeGeometry.** When true, the top and bottom caps are not generated, which is useful for pipes but looks wrong for solid objects.
4. **Confusing `phiLength` and `thetaLength`.** On SphereGeometry, phi controls horizontal (longitude) sweep and theta controls vertical (latitude) sweep.
5. **Using TorusKnotGeometry with unsuitable p/q values.** Not all p/q combinations produce valid knots. Common pairs: (2,3) trefoil, (3,2) cinquefoil, (2,5).
6. **Creating multiple identical geometries.** Geometry objects can be shared across meshes. Create once, use many times.

## Performance Considerations

- Vertex count is the primary performance cost. Segment parameters control vertex count quadratically in most geometries (doubling segments roughly quadruples vertices).
- For distant objects, use lower segment counts or switch to LOD (Level of Detail).
- EdgesGeometry and WireframeGeometry create new geometry on construction. Cache the result rather than recreating every frame.
- ExtrudeGeometry with high bevel segments and many steps can produce unexpectedly large geometries. Profile vertex count with `geometry.attributes.position.count`.
- Built-in geometries compute normals and UVs automatically. No need to call `computeVertexNormals()` on them.

## References

- [Three.js BoxGeometry Documentation](https://threejs.org/docs/#api/en/geometries/BoxGeometry)
- [Three.js SphereGeometry Documentation](https://threejs.org/docs/#api/en/geometries/SphereGeometry)
- [Three.js BufferGeometry Documentation](https://threejs.org/docs/#api/en/core/BufferGeometry)
- [Discover Three.js: Built-in Geometries](https://discoverthreejs.com/book/first-steps/built-in-geometries/)
- [Three.js Journey: Geometries Lesson](https://threejs-journey.com/lessons/geometries)
- [Three.js Examples](https://threejs.org/examples/)

## Related Topics

- [Buffer Geometry Deep Dive](./buffer-geometry-deep-dive.md)
- [Custom Geometry and Morph Targets](./custom-geometry-and-morph-targets.md)
- [Instanced Mesh](./instanced-mesh.md)

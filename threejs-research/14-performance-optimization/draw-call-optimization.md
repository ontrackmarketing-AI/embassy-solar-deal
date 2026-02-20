# Draw Call Optimization
> Category: 14 - Performance Optimization | Difficulty: Intermediate | Three.js r170+

## Overview

A draw call is a command from the CPU to the GPU instructing it to render a set of vertices with a specific shader, textures, and state configuration. Each draw call carries overhead: the CPU must validate state, upload uniforms, bind resources, and issue the command through the graphics driver. Even if the actual GPU rendering is fast, the CPU overhead of issuing many draw calls can become the dominant bottleneck.

In Three.js, every visible mesh with a unique material typically generates one draw call. A scene with 1000 separate meshes using 1000 different materials produces 1000 draw calls -- far too many for smooth performance on most hardware. The target for solid 60fps performance is typically under 100-200 draw calls on desktop and under 50-100 on mobile.

This guide covers the techniques for reducing draw calls in Three.js: texture atlasing, geometry merging, material consolidation, reducing state changes, and tools for analyzing draw calls. These optimizations often yield the largest performance improvements in Three.js applications.

## Prerequisites

- Understanding of Three.js rendering pipeline
- Familiarity with materials, textures, and geometry
- Knowledge of instancing and batching concepts
- Basic understanding of WebGL state machine

## Core Concepts

### What Constitutes a Draw Call

In Three.js, you can monitor draw calls via `renderer.info`:

```javascript
// After each render
renderer.render(scene, camera);

console.log('Draw calls:', renderer.info.render.calls);
console.log('Triangles:', renderer.info.render.triangles);
console.log('Points:', renderer.info.render.points);
console.log('Lines:', renderer.info.render.lines);

// Memory usage
console.log('Geometries:', renderer.info.memory.geometries);
console.log('Textures:', renderer.info.memory.textures);
```

Each draw call happens when Three.js encounters:
- A mesh with a material different from the previous mesh
- A mesh with different geometry from the previous mesh
- A mesh requiring different shader uniforms
- A mesh with different textures bound

### Material Consolidation

The most impactful optimization is reducing the number of unique materials. Objects that share the same material instance share the same shader, texture bindings, and uniforms, allowing the GPU to batch them more efficiently:

```javascript
// BAD: Each mesh creates its own material (5 materials = 5 draw calls)
for (let i = 0; i < 5; i++) {
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color: 0x888888 }) // NEW material each time
  );
  scene.add(mesh);
}

// GOOD: Share one material instance (1 material, but still 5 draw calls for 5 geometries)
const sharedMaterial = new THREE.MeshStandardMaterial({ color: 0x888888 });
for (let i = 0; i < 5; i++) {
  const mesh = new THREE.Mesh(geometry, sharedMaterial); // SAME material reference
  scene.add(mesh);
}
```

**Consolidating similar materials:**

```javascript
// Before: 10 materials that differ only in color
const materials = colors.map((c) => new THREE.MeshStandardMaterial({ color: c }));

// After: 1 material with per-instance color via InstancedMesh
const material = new THREE.MeshStandardMaterial({ vertexColors: true });
const instancedMesh = new THREE.InstancedMesh(geometry, material, colors.length);
colors.forEach((c, i) => {
  instancedMesh.setColorAt(i, new THREE.Color(c));
});
```

### Texture Atlasing

Texture atlases combine multiple textures into a single large texture. This allows meshes with different visual appearances to share one material and one texture binding:

```javascript
import * as THREE from 'three';

class TextureAtlas {
  constructor(atlasSize = 2048) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = atlasSize;
    this.canvas.height = atlasSize;
    this.ctx = this.canvas.getContext('2d');
    this.regions = new Map();
    this.nextX = 0;
    this.nextY = 0;
    this.rowHeight = 0;
    this.atlasSize = atlasSize;
  }

  async addImage(name, url, tileSize = 256) {
    const img = await this.loadImage(url);

    // Simple row-based packing
    if (this.nextX + tileSize > this.atlasSize) {
      this.nextX = 0;
      this.nextY += this.rowHeight;
      this.rowHeight = 0;
    }

    this.ctx.drawImage(img, this.nextX, this.nextY, tileSize, tileSize);

    // Store UV region (normalized 0-1)
    this.regions.set(name, {
      u: this.nextX / this.atlasSize,
      v: this.nextY / this.atlasSize,
      w: tileSize / this.atlasSize,
      h: tileSize / this.atlasSize
    });

    this.nextX += tileSize;
    this.rowHeight = Math.max(this.rowHeight, tileSize);
  }

  loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  }

  createTexture() {
    const texture = new THREE.CanvasTexture(this.canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    return texture;
  }

  getUVRegion(name) {
    return this.regions.get(name);
  }

  remapUVs(geometry, regionName) {
    const region = this.regions.get(regionName);
    if (!region) throw new Error(`Unknown region: ${regionName}`);

    const uvAttr = geometry.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      const u = uvAttr.getX(i);
      const v = uvAttr.getY(i);

      // Remap from 0-1 to the atlas region
      uvAttr.setX(i, region.u + u * region.w);
      uvAttr.setY(i, region.v + v * region.h);
    }

    uvAttr.needsUpdate = true;
    return geometry;
  }
}

// Usage
const atlas = new TextureAtlas(2048);
await atlas.addImage('brick', 'textures/brick.jpg', 512);
await atlas.addImage('wood', 'textures/wood.jpg', 512);
await atlas.addImage('stone', 'textures/stone.jpg', 512);
await atlas.addImage('metal', 'textures/metal.jpg', 512);

const atlasTexture = atlas.createTexture();
const atlasMaterial = new THREE.MeshStandardMaterial({ map: atlasTexture });

// Create meshes with remapped UVs - all share one material
const wall1 = new THREE.Mesh(
  atlas.remapUVs(new THREE.PlaneGeometry(10, 5).clone(), 'brick'),
  atlasMaterial
);
const wall2 = new THREE.Mesh(
  atlas.remapUVs(new THREE.PlaneGeometry(10, 5).clone(), 'stone'),
  atlasMaterial
);
// Both walls use 1 draw call instead of 2
```

### Geometry Merging

Combining multiple geometries into one eliminates per-mesh draw call overhead:

```javascript
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Merge static level geometry
function mergeStaticGeometry(meshes) {
  const byMaterial = new Map();

  // Group meshes by material
  meshes.forEach((mesh) => {
    const matId = mesh.material.uuid;
    if (!byMaterial.has(matId)) {
      byMaterial.set(matId, { material: mesh.material, geometries: [] });
    }

    // Clone geometry and apply the mesh's world transform
    const geo = mesh.geometry.clone();
    mesh.updateMatrixWorld();
    geo.applyMatrix4(mesh.matrixWorld);
    byMaterial.get(matId).geometries.push(geo);
  });

  // Merge geometries per material group
  const mergedMeshes = [];
  byMaterial.forEach(({ material, geometries }) => {
    const merged = mergeGeometries(geometries, false);
    if (merged) {
      mergedMeshes.push(new THREE.Mesh(merged, material));
    }
    // Dispose source geometries
    geometries.forEach((g) => g.dispose());
  });

  return mergedMeshes;
}

// Usage
const staticMeshes = [];
// ... add wall, floor, ceiling meshes to staticMeshes ...

const mergedResults = mergeStaticGeometry(staticMeshes);
// Remove original meshes
staticMeshes.forEach((m) => scene.remove(m));
// Add merged meshes
mergedResults.forEach((m) => scene.add(m));
```

### Reducing State Changes

State changes occur when the GPU must switch between different configurations. Minimizing these changes reduces overhead:

```javascript
// Sort objects by material to minimize state changes
// Three.js does this automatically with renderOrder, but you can help

// Group objects by material type for render order
function optimizeRenderOrder(scene) {
  const materialGroups = new Map();

  scene.traverse((child) => {
    if (child.isMesh) {
      const matId = child.material.uuid;
      if (!materialGroups.has(matId)) {
        materialGroups.set(matId, []);
      }
      materialGroups.get(matId).push(child);
    }
  });

  // Assign sequential renderOrder to group same-material objects together
  let order = 0;
  materialGroups.forEach((meshes) => {
    meshes.forEach((mesh) => {
      mesh.renderOrder = order;
    });
    order++;
  });
}

// Reduce transparent object overhead
// Transparent objects are sorted back-to-front every frame (expensive)
// Minimize the number of transparent objects
function optimizeTransparency(mesh) {
  // Use alphaTest instead of transparency when possible
  // alphaTest does not require sorting
  mesh.material.transparent = false;
  mesh.material.alphaTest = 0.5;
}
```

### Multi-Material Meshes

Some imported models have meshes with multiple materials (one per face group). Each sub-material triggers an additional draw call:

```javascript
// Check for multi-material meshes in loaded models
gltf.scene.traverse((child) => {
  if (child.isMesh && Array.isArray(child.material)) {
    console.warn(
      `Multi-material mesh "${child.name}": ${child.material.length} materials = ${child.material.length} draw calls`
    );
  }
});

// Fix: In Blender, join objects that share the same material
// Fix: Use texture atlases to reduce material count
```

## Complete Code Examples

### Example 1: Draw Call Analyzer

```javascript
import * as THREE from 'three';

class DrawCallAnalyzer {
  constructor(renderer) {
    this.renderer = renderer;
    this.history = [];
    this.maxHistory = 120; // 2 seconds at 60fps
  }

  snapshot() {
    const info = this.renderer.info;
    const frame = {
      timestamp: performance.now(),
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length || 0
    };

    this.history.push(frame);
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }

    return frame;
  }

  getAverages() {
    if (this.history.length === 0) return null;

    const sum = this.history.reduce(
      (acc, frame) => ({
        drawCalls: acc.drawCalls + frame.drawCalls,
        triangles: acc.triangles + frame.triangles
      }),
      { drawCalls: 0, triangles: 0 }
    );

    return {
      avgDrawCalls: (sum.drawCalls / this.history.length).toFixed(1),
      avgTriangles: (sum.triangles / this.history.length).toFixed(0),
      peakDrawCalls: Math.max(...this.history.map((f) => f.drawCalls)),
      peakTriangles: Math.max(...this.history.map((f) => f.triangles))
    };
  }

  analyzeScene(scene) {
    const analysis = {
      totalMeshes: 0,
      uniqueMaterials: new Set(),
      uniqueGeometries: new Set(),
      multiMaterialMeshes: [],
      transparentObjects: 0,
      visibleObjects: 0,
      suggestions: []
    };

    scene.traverse((child) => {
      if (child.isMesh && child.visible) {
        analysis.totalMeshes++;
        analysis.visibleObjects++;

        if (Array.isArray(child.material)) {
          child.material.forEach((m) => analysis.uniqueMaterials.add(m.uuid));
          analysis.multiMaterialMeshes.push({
            name: child.name,
            materialCount: child.material.length
          });
        } else {
          analysis.uniqueMaterials.add(child.material.uuid);
          if (child.material.transparent) {
            analysis.transparentObjects++;
          }
        }

        analysis.uniqueGeometries.add(child.geometry.uuid);
      }
    });

    // Generate suggestions
    if (analysis.uniqueMaterials.size > 50) {
      analysis.suggestions.push(
        `${analysis.uniqueMaterials.size} unique materials detected. Consider texture atlasing to consolidate.`
      );
    }

    if (analysis.multiMaterialMeshes.length > 0) {
      analysis.suggestions.push(
        `${analysis.multiMaterialMeshes.length} multi-material meshes found. Consider joining in your DCC tool.`
      );
    }

    if (analysis.transparentObjects > 20) {
      analysis.suggestions.push(
        `${analysis.transparentObjects} transparent objects require per-frame sorting. Use alphaTest where possible.`
      );
    }

    const geoReuse = analysis.totalMeshes / analysis.uniqueGeometries.size;
    if (geoReuse > 5) {
      analysis.suggestions.push(
        `Geometry reuse ratio of ${geoReuse.toFixed(1)}x detected. Consider InstancedMesh.`
      );
    }

    return {
      totalMeshes: analysis.totalMeshes,
      uniqueMaterials: analysis.uniqueMaterials.size,
      uniqueGeometries: analysis.uniqueGeometries.size,
      multiMaterialMeshes: analysis.multiMaterialMeshes,
      transparentObjects: analysis.transparentObjects,
      suggestions: analysis.suggestions
    };
  }
}

// Usage
const analyzer = new DrawCallAnalyzer(renderer);

function animate() {
  renderer.render(scene, camera);
  const frame = analyzer.snapshot();

  // Log every 60 frames
  if (analyzer.history.length % 60 === 0) {
    console.log('Performance:', analyzer.getAverages());
  }
}

// Run scene analysis once
const report = analyzer.analyzeScene(scene);
console.log('Scene Analysis:', report);
```

### Example 2: Automatic Scene Optimizer

```javascript
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

class SceneOptimizer {
  constructor(scene) {
    this.scene = scene;
  }

  optimize() {
    const before = this.countDrawCalls();

    this.deduplicateMaterials();
    this.mergeStaticMeshes();
    this.convertToInstances();

    const after = this.countDrawCalls();
    console.log(`Optimization: ${before} -> ${after} estimated draw calls`);
  }

  countDrawCalls() {
    let count = 0;
    this.scene.traverse((child) => {
      if (child.isMesh && child.visible) {
        count += Array.isArray(child.material) ? child.material.length : 1;
      }
    });
    return count;
  }

  deduplicateMaterials() {
    // Find materials with identical properties and share references
    const materialMap = new Map();

    this.scene.traverse((child) => {
      if (child.isMesh && !Array.isArray(child.material)) {
        const mat = child.material;
        const key = this.getMaterialKey(mat);

        if (materialMap.has(key)) {
          child.material = materialMap.get(key);
        } else {
          materialMap.set(key, mat);
        }
      }
    });

    console.log(`Material deduplication: ${materialMap.size} unique materials`);
  }

  getMaterialKey(material) {
    // Create a key based on material properties
    return JSON.stringify({
      type: material.type,
      color: material.color?.getHex(),
      roughness: material.roughness,
      metalness: material.metalness,
      map: material.map?.uuid,
      normalMap: material.normalMap?.uuid,
      transparent: material.transparent,
      opacity: material.opacity
    });
  }

  mergeStaticMeshes() {
    // Find meshes tagged as static
    const staticByMaterial = new Map();

    this.scene.traverse((child) => {
      if (child.isMesh && child.userData.static === true) {
        const matKey = child.material.uuid;
        if (!staticByMaterial.has(matKey)) {
          staticByMaterial.set(matKey, {
            material: child.material,
            meshes: []
          });
        }
        staticByMaterial.get(matKey).meshes.push(child);
      }
    });

    staticByMaterial.forEach(({ material, meshes }) => {
      if (meshes.length < 2) return;

      const geometries = meshes.map((mesh) => {
        const geo = mesh.geometry.clone();
        mesh.updateMatrixWorld();
        geo.applyMatrix4(mesh.matrixWorld);
        return geo;
      });

      const merged = mergeGeometries(geometries);
      if (merged) {
        const mergedMesh = new THREE.Mesh(merged, material);
        this.scene.add(mergedMesh);

        meshes.forEach((mesh) => {
          mesh.parent.remove(mesh);
          mesh.geometry.dispose();
        });
        geometries.forEach((g) => g.dispose());

        console.log(`Merged ${meshes.length} static meshes`);
      }
    });
  }

  convertToInstances() {
    // Find identical geometry used by multiple meshes
    const geometryUsers = new Map();

    this.scene.traverse((child) => {
      if (child.isMesh && !child.userData.static) {
        const geoId = child.geometry.uuid;
        if (!geometryUsers.has(geoId)) {
          geometryUsers.set(geoId, {
            geometry: child.geometry,
            meshes: []
          });
        }
        geometryUsers.get(geoId).meshes.push(child);
      }
    });

    geometryUsers.forEach(({ geometry, meshes }) => {
      if (meshes.length < 5) return; // Only worth instancing for 5+
      if (!meshes.every((m) => m.material === meshes[0].material)) return;

      const instanced = new THREE.InstancedMesh(
        geometry,
        meshes[0].material,
        meshes.length
      );

      const matrix = new THREE.Matrix4();
      meshes.forEach((mesh, i) => {
        mesh.updateMatrixWorld();
        instanced.setMatrixAt(i, mesh.matrixWorld);
        mesh.parent.remove(mesh);
      });

      instanced.instanceMatrix.needsUpdate = true;
      this.scene.add(instanced);

      console.log(`Converted ${meshes.length} meshes to InstancedMesh`);
    });
  }
}

// Usage: tag static meshes before optimizing
scene.traverse((child) => {
  if (child.isMesh && child.name.startsWith('static_')) {
    child.userData.static = true;
  }
});

const optimizer = new SceneOptimizer(scene);
optimizer.optimize();
```

### Example 3: Real-Time Draw Call HUD

```javascript
import * as THREE from 'three';

class PerformanceHUD {
  constructor(renderer) {
    this.renderer = renderer;
    this.element = this.createHUDElement();
    this.frameCount = 0;
    this.lastTime = performance.now();
    this.fps = 0;
  }

  createHUDElement() {
    const div = document.createElement('div');
    div.style.cssText = `
      position: fixed;
      top: 10px;
      left: 10px;
      background: rgba(0, 0, 0, 0.75);
      color: #0f0;
      font-family: monospace;
      font-size: 12px;
      padding: 8px 12px;
      border-radius: 4px;
      z-index: 10000;
      pointer-events: none;
      white-space: pre;
    `;
    document.body.appendChild(div);
    return div;
  }

  update() {
    this.frameCount++;
    const now = performance.now();

    if (now - this.lastTime >= 1000) {
      this.fps = this.frameCount;
      this.frameCount = 0;
      this.lastTime = now;
    }

    const info = this.renderer.info;
    const drawCalls = info.render.calls;
    const triangles = info.render.triangles;
    const geometries = info.memory.geometries;
    const textures = info.memory.textures;

    // Color code based on draw call count
    let color = '#0f0'; // green
    if (drawCalls > 100) color = '#ff0'; // yellow
    if (drawCalls > 200) color = '#f80'; // orange
    if (drawCalls > 500) color = '#f00'; // red

    this.element.style.color = color;
    this.element.textContent = [
      `FPS: ${this.fps}`,
      `Draw Calls: ${drawCalls}`,
      `Triangles: ${(triangles / 1000).toFixed(1)}K`,
      `Geometries: ${geometries}`,
      `Textures: ${textures}`,
      `Programs: ${info.programs?.length || '?'}`
    ].join('\n');
  }

  dispose() {
    document.body.removeChild(this.element);
  }
}

// Usage
const hud = new PerformanceHUD(renderer);

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
  hud.update();
}
```

## Best Practices

1. **Share material instances** - The single most impactful optimization. Never create a new material when an existing one with the same properties can be reused.
2. **Use texture atlases for varied surfaces** - Combining 16 textures into one atlas turns 16 materials into 1, potentially eliminating 15 draw calls.
3. **Merge static geometry by material** - Walls, floors, and other fixed scenery should be merged into as few meshes as possible.
4. **Profile before optimizing** - Use `renderer.info` and Spector.js to identify where draw calls come from before making changes.
5. **Minimize transparent objects** - Transparent objects require sorting and cannot be merged with opaque objects. Use `alphaTest` instead of `transparent` when possible.
6. **Keep shader programs low** - Each unique material type compiles a separate shader program. Fewer program switches means better performance.
7. **Use renderOrder to group similar materials** - Three.js renders objects in scene graph order by default. Assigning `renderOrder` groups same-material objects together, reducing state changes.

## Common Pitfalls

1. **Accidentally creating new materials per mesh** - `new THREE.MeshStandardMaterial()` inside a loop creates a new material instance every iteration. Move material creation outside the loop.
2. **Over-merging geometry** - Merging all geometry into one mesh disables per-object frustum culling. If the merged mesh is partially visible, the GPU renders all of it. Keep spatial locality in mind when merging.
3. **Ignoring multi-material meshes from DCC tools** - Blender and other tools often export meshes with multiple material slots, each generating a separate draw call. Clean up models before export.
4. **Not resetting `renderer.info`** - `renderer.info` accumulates across frames unless you call `renderer.info.reset()`. Without reset, the numbers grow unbounded and become meaningless.
5. **Texture atlas mipmap bleeding** - Without padding between atlas tiles, mipmapping causes color bleeding at tile boundaries. Add 1-2px padding around each tile.
6. **Merging geometries with incompatible attributes** - Trying to merge a geometry with UVs and one without UVs will fail or produce corrupted results.

## Performance Considerations

- **Draw call budgets by platform**: Desktop: 200-500 draw calls, Mobile: 50-150 draw calls, Low-end mobile: 30-80 draw calls.
- **State change cost hierarchy** (most to least expensive): Shader program switch > Texture bind > Uniform upload > Vertex buffer bind > Draw command.
- **Transparent vs opaque sorting**: Opaque objects are sorted front-to-back (for early Z rejection). Transparent objects are sorted back-to-front. Having both types doubles the sorting overhead.
- **Array textures as alternative to atlases**: For projects targeting modern browsers, `THREE.DataArrayTexture` provides atlas-like benefits without UV remapping, and avoids mipmap bleeding.
- **WebGPU improvements**: WebGPU's render bundles can record and replay draw call sequences, significantly reducing CPU overhead for repetitive scenes.

## References

- [Draw Calls: The Silent Killer (Three.js Roadmap)](https://threejsroadmap.com/blog/draw-calls-the-silent-killer)
- [Building Efficient Three.js Scenes (Codrops)](https://tympanus.net/codrops/2025/02/11/building-efficient-three-js-scenes-optimize-performance-while-maintaining-quality/)
- [100 Three.js Tips That Actually Improve Performance (2026)](https://www.utsubo.com/blog/threejs-best-practices-100-tips)
- [TextureMerger (GitHub)](https://github.com/oguzeroglu/TextureMerger)
- [Three.js Fundamentals: Optimize Lots of Objects](https://threejsfundamentals.org/threejs/lessons/threejs-optimize-lots-of-objects.html)
- [60 to 1500 FPS: Optimising a WebGL Visualisation](https://medium.com/@dhiashakiry/60-to-1500-fps-optimising-a-webgl-visualisation-d79705b33af4)

## Related Topics

- [Instancing and Batching](./instancing-and-batching.md)
- [LOD and Culling](./lod-and-culling.md)
- [Profiling and Monitoring](./profiling-and-monitoring.md)
- [DRACO and KTX2 Compression](../12-asset-loading/draco-and-ktx2-compression.md)

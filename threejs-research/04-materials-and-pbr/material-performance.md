# Material Performance
> Category: 04 - Materials and PBR | Difficulty: Advanced | Three.js r170+

## Overview

Material performance in Three.js encompasses shader compilation, GPU memory management, material sharing, and disposal patterns. Every material in a Three.js scene must be compiled into a WebGL/WebGPU shader program before it can be used for rendering. This compilation step is expensive and can cause visible frame drops if not managed carefully.

Understanding how Three.js caches shader programs, how to pre-compile materials, how to share materials between meshes, and how to properly dispose of GPU resources is critical for building performant 3D applications. Poor material management is one of the most common performance bottlenecks in Three.js scenes.

This guide covers the internal mechanics of material compilation, practical strategies for minimizing compile-time jank, and patterns for managing GPU memory throughout the lifecycle of an application.

## Prerequisites

- Understanding of MeshStandardMaterial and MeshPhysicalMaterial
- Familiarity with WebGL rendering pipeline concepts
- Basic knowledge of GPU memory and shader programs
- Experience with Three.js scenes containing multiple materials

## Core Concepts

### Shader Compilation Pipeline

When a material is first used in a visible draw call, Three.js performs several steps:

1. **Program generation**: The material's properties determine which shader chunks to include
2. **Shader assembly**: GLSL vertex and fragment shaders are assembled from chunks
3. **Compilation**: The GPU compiles the assembled GLSL source code
4. **Linking**: Vertex and fragment shaders are linked into a program
5. **Uniform binding**: Material properties are mapped to shader uniforms

Steps 2-4 are the most expensive and occur on the main thread, blocking rendering. On Windows, shader compilation can take 50-500ms per unique material. On mobile, it can be even slower.

```javascript
// Monitor compilation stats
console.log(renderer.info.programs.length); // Number of compiled programs
console.log(renderer.info.render.calls);    // Draw calls per frame
```

### Shader Program Caching

Three.js automatically caches compiled shader programs. When two materials produce the same shader code, they share the same compiled program. The cache key is determined by:

- Material type (Standard, Physical, Toon, etc.)
- Which properties are non-default (maps, clearcoat, transmission, etc.)
- Light setup (number and types of lights)
- Custom modifications via `onBeforeCompile`
- Whether fog is enabled

```javascript
// These two materials share the same compiled program
const matA = new THREE.MeshStandardMaterial({
  color: 0xff0000,
  roughness: 0.5,
  metalness: 0.0
});

const matB = new THREE.MeshStandardMaterial({
  color: 0x0000ff,    // Different color = different uniform, same program
  roughness: 0.8,     // Different value = different uniform, same program
  metalness: 0.0
});

// This material compiles a DIFFERENT program (has normalMap)
const matC = new THREE.MeshStandardMaterial({
  color: 0x00ff00,
  roughness: 0.5,
  metalness: 0.0,
  normalMap: someTexture  // Adds shader code for normal mapping
});
```

### Pre-Compilation with renderer.compile()

To avoid frame drops when materials first appear, pre-compile all materials before the first render:

```javascript
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);

// Setup scene with all materials...
setupScene(scene);

// Pre-compile all materials in the scene
renderer.compile(scene, camera);

// Now the first render will not incur compilation stalls
function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();
```

For progressive loading scenarios where materials are added over time:

```javascript
// Compile individual objects before adding to scene
function addToScene(mesh) {
  const tempScene = new THREE.Scene();
  tempScene.add(mesh);
  renderer.compile(tempScene, camera);
  tempScene.remove(mesh);
  scene.add(mesh);
}
```

### Async Compilation (WebGL 2.0+)

Modern browsers support parallel shader compilation through the `KHR_parallel_shader_compile` extension. Three.js leverages this automatically when available:

```javascript
// Check if async compilation is available
const gl = renderer.getContext();
const ext = gl.getExtension('KHR_parallel_shader_compile');

if (ext) {
  console.log('Parallel shader compilation available');
}

// renderer.compileAsync() returns a Promise
async function precompile(scene, camera) {
  await renderer.compileAsync(scene, camera);
  console.log('All shaders compiled');
}
```

### onBeforeCompile

`onBeforeCompile` allows modifying the generated shader code before compilation. This is useful for injecting custom effects into built-in materials without writing a full ShaderMaterial.

```javascript
const material = new THREE.MeshStandardMaterial({ color: 0x44aa88 });

material.onBeforeCompile = (shader) => {
  // Add a custom uniform
  shader.uniforms.time = { value: 0 };

  // Modify vertex shader - add wave animation
  shader.vertexShader = shader.vertexShader.replace(
    '#include <begin_vertex>',
    `
    #include <begin_vertex>
    float wave = sin(position.x * 4.0 + time) * 0.2;
    transformed.y += wave;
    `
  );

  // Store reference for animation updates
  material.userData.shader = shader;
};

// Update in animation loop
function animate(time) {
  requestAnimationFrame(animate);
  if (material.userData.shader) {
    material.userData.shader.uniforms.time.value = time * 0.001;
  }
  renderer.render(scene, camera);
}
```

**Cache key considerations:** When using `onBeforeCompile`, Three.js uses `onBeforeCompile.toString()` as part of the program cache key. If you want two materials with the same `onBeforeCompile` to share a program, assign the same function reference:

```javascript
function addWaveEffect(shader) {
  shader.vertexShader = shader.vertexShader.replace(
    '#include <begin_vertex>',
    '#include <begin_vertex>\ntransformed.y += sin(position.x) * 0.1;'
  );
}

// Both materials share the same compiled program
matA.onBeforeCompile = addWaveEffect;
matB.onBeforeCompile = addWaveEffect;
```

You can also set a custom cache key explicitly:

```javascript
material.customProgramCacheKey = () => 'my-wave-shader-v1';
```

### Material Sharing

Sharing a single material instance across multiple meshes is one of the simplest performance optimizations. Shared materials use the same compiled shader program and reduce state changes during rendering:

```javascript
// Good: One material shared by many meshes
const sharedMaterial = new THREE.MeshStandardMaterial({
  color: 0x888888,
  roughness: 0.5
});

const meshes = [];
for (let i = 0; i < 100; i++) {
  const mesh = new THREE.Mesh(geometry, sharedMaterial);
  mesh.position.set(Math.random() * 20, 0, Math.random() * 20);
  scene.add(mesh);
  meshes.push(mesh);
}

// Bad: 100 separate material instances (same settings)
for (let i = 0; i < 100; i++) {
  const mat = new THREE.MeshStandardMaterial({  // Wasteful
    color: 0x888888,
    roughness: 0.5
  });
  const mesh = new THREE.Mesh(geometry, mat);
  scene.add(mesh);
}
```

When meshes need different colors but the same shader:

```javascript
// Use vertex colors instead of separate materials
const geometry = new THREE.BoxGeometry();
const colors = new Float32Array([
  1, 0, 0,  1, 0, 0,  1, 0, 0,  1, 0, 0, // red face
  0, 1, 0,  0, 1, 0,  0, 1, 0,  0, 1, 0, // green face
  // ... etc
]);
geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

const material = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.5
});
```

Or use instanced rendering:

```javascript
const instancedMesh = new THREE.InstancedMesh(geometry, material, 100);

const dummy = new THREE.Object3D();
for (let i = 0; i < 100; i++) {
  dummy.position.set(Math.random() * 20, 0, Math.random() * 20);
  dummy.updateMatrix();
  instancedMesh.setMatrixAt(i, dummy.matrix);
  instancedMesh.setColorAt(i, new THREE.Color(Math.random(), Math.random(), Math.random()));
}

scene.add(instancedMesh); // 1 draw call for 100 objects
```

### Disposal Patterns

GPU memory is not garbage collected. Materials, textures, and geometries must be explicitly disposed when no longer needed:

```javascript
// Dispose a single material and its textures
function disposeMaterial(material) {
  // Dispose all texture maps
  const textureProperties = [
    'map', 'normalMap', 'roughnessMap', 'metalnessMap',
    'aoMap', 'emissiveMap', 'alphaMap', 'envMap',
    'displacementMap', 'lightMap', 'bumpMap',
    'clearcoatMap', 'clearcoatRoughnessMap', 'clearcoatNormalMap',
    'sheenColorMap', 'sheenRoughnessMap',
    'transmissionMap', 'thicknessMap',
    'iridescenceMap', 'iridescenceThicknessMap',
    'anisotropyMap', 'specularIntensityMap', 'specularColorMap'
  ];

  for (const prop of textureProperties) {
    if (material[prop]) {
      material[prop].dispose();
    }
  }

  material.dispose();
}

// Dispose an entire mesh
function disposeMesh(mesh) {
  mesh.geometry.dispose();

  if (Array.isArray(mesh.material)) {
    mesh.material.forEach(disposeMaterial);
  } else {
    disposeMaterial(mesh.material);
  }
}

// Dispose everything in a scene
function disposeScene(scene) {
  scene.traverse((object) => {
    if (object.isMesh) {
      disposeMesh(object);
    }
  });
}
```

### Monitoring GPU Memory

Track GPU memory usage through the renderer info object:

```javascript
function logGPUStats() {
  const info = renderer.info;
  console.log('Geometries:', info.memory.geometries);
  console.log('Textures:', info.memory.textures);
  console.log('Programs:', info.programs.length);
  console.log('Draw calls:', info.render.calls);
  console.log('Triangles:', info.render.triangles);
}

// Call after each frame or periodically
setInterval(logGPUStats, 5000);
```

## Complete Code Examples

### Example 1: Material Pool with Lazy Compilation

```javascript
import * as THREE from 'three';

class MaterialPool {
  constructor(renderer, camera) {
    this.renderer = renderer;
    this.camera = camera;
    this.materials = new Map();
    this.compileScene = new THREE.Scene();
    this.compileMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 8));
  }

  /**
   * Get or create a material by key.
   * Materials are pre-compiled when first created.
   */
  get(key, factory) {
    if (this.materials.has(key)) {
      return this.materials.get(key);
    }

    const material = factory();

    // Pre-compile by adding to a temporary scene
    this.compileMesh.material = material;
    this.compileScene.add(this.compileMesh);
    this.renderer.compile(this.compileScene, this.camera);
    this.compileScene.remove(this.compileMesh);

    this.materials.set(key, material);
    return material;
  }

  /**
   * Dispose a specific material
   */
  release(key) {
    const material = this.materials.get(key);
    if (material) {
      material.dispose();
      this.materials.delete(key);
    }
  }

  /**
   * Dispose all materials
   */
  disposeAll() {
    for (const material of this.materials.values()) {
      material.dispose();
    }
    this.materials.clear();
    this.compileMesh.geometry.dispose();
  }
}

// Usage
const pool = new MaterialPool(renderer, camera);

const redMetal = pool.get('red-metal', () =>
  new THREE.MeshStandardMaterial({ color: 0xff0000, metalness: 1.0, roughness: 0.3 })
);

const bluePlastic = pool.get('blue-plastic', () =>
  new THREE.MeshStandardMaterial({ color: 0x0000ff, metalness: 0.0, roughness: 0.7 })
);

// Later: reuse without recompiling
const sameRedMetal = pool.get('red-metal', () => { /* not called */ });
```

### Example 2: LOD Material Strategy

```javascript
import * as THREE from 'three';

/**
 * Creates a LOD group with progressively simpler materials at each level.
 */
function createLODWithMaterials(geometry, options) {
  const lod = new THREE.LOD();

  // Close: Full PBR with all textures
  const highMat = new THREE.MeshStandardMaterial({
    map: options.colorMap,
    normalMap: options.normalMap,
    roughnessMap: options.roughnessMap,
    metalnessMap: options.metalnessMap,
    aoMap: options.aoMap
  });
  const highMesh = new THREE.Mesh(geometry.high, highMat);
  lod.addLevel(highMesh, 0);

  // Medium: Standard material without expensive maps
  const midMat = new THREE.MeshStandardMaterial({
    map: options.colorMap,
    roughness: 0.5,
    metalness: options.metalness || 0.0
  });
  const midMesh = new THREE.Mesh(geometry.mid, midMat);
  lod.addLevel(midMesh, 15);

  // Far: Lambert (per-vertex lighting)
  const lowMat = new THREE.MeshLambertMaterial({
    map: options.colorMap
  });
  const lowMesh = new THREE.Mesh(geometry.low, lowMat);
  lod.addLevel(lowMesh, 40);

  // Very far: Basic (no lighting)
  const basicMat = new THREE.MeshBasicMaterial({
    map: options.colorMap
  });
  const basicMesh = new THREE.Mesh(geometry.lowest, basicMat);
  lod.addLevel(basicMesh, 80);

  return lod;
}
```

### Example 3: Material Swap with Disposal

```javascript
import * as THREE from 'three';

class MaterialManager {
  constructor() {
    this.activeMaterials = new Set();
    this.sharedTextures = new Map();
  }

  /**
   * Load a texture that can be shared across materials.
   * Tracked for proper disposal.
   */
  loadTexture(key, url, options = {}) {
    if (this.sharedTextures.has(key)) {
      return this.sharedTextures.get(key);
    }

    const loader = new THREE.TextureLoader();
    const texture = loader.load(url);

    if (options.colorSpace) texture.colorSpace = options.colorSpace;
    if (options.wrapS) texture.wrapS = options.wrapS;
    if (options.wrapT) texture.wrapT = options.wrapT;
    if (options.repeat) texture.repeat.copy(options.repeat);

    this.sharedTextures.set(key, texture);
    return texture;
  }

  /**
   * Create and track a material
   */
  createMaterial(type, props) {
    const MaterialClass = {
      standard: THREE.MeshStandardMaterial,
      physical: THREE.MeshPhysicalMaterial,
      toon: THREE.MeshToonMaterial,
      basic: THREE.MeshBasicMaterial,
      lambert: THREE.MeshLambertMaterial,
      phong: THREE.MeshPhongMaterial
    }[type] || THREE.MeshStandardMaterial;

    const material = new MaterialClass(props);
    this.activeMaterials.add(material);
    return material;
  }

  /**
   * Swap material on a mesh, disposing the old one if not shared.
   */
  swapMaterial(mesh, newMaterial) {
    const oldMaterial = mesh.material;
    mesh.material = newMaterial;

    // Only dispose if no other mesh uses this material
    if (this.activeMaterials.has(oldMaterial)) {
      // Note: do not dispose textures that might be shared
      oldMaterial.dispose();
      this.activeMaterials.delete(oldMaterial);
    }
  }

  /**
   * Dispose all managed resources
   */
  disposeAll() {
    for (const material of this.activeMaterials) {
      material.dispose();
    }
    this.activeMaterials.clear();

    for (const texture of this.sharedTextures.values()) {
      texture.dispose();
    }
    this.sharedTextures.clear();
  }

  /**
   * Get current stats
   */
  getStats() {
    return {
      activeMaterials: this.activeMaterials.size,
      sharedTextures: this.sharedTextures.size
    };
  }
}

// Usage
const manager = new MaterialManager();

const colorMap = manager.loadTexture('brick-color', 'brick_color.jpg', {
  colorSpace: THREE.SRGBColorSpace,
  wrapS: THREE.RepeatWrapping,
  wrapT: THREE.RepeatWrapping
});

const matA = manager.createMaterial('standard', {
  map: colorMap,
  roughness: 0.6
});

const matB = manager.createMaterial('physical', {
  map: colorMap,
  roughness: 0.3,
  clearcoat: 1.0
});

// Swap material on a mesh
manager.swapMaterial(mesh, matB);

// Cleanup on scene exit
manager.disposeAll();
```

## Best Practices

1. **Pre-compile materials before the first frame.** Use `renderer.compile(scene, camera)` or `renderer.compileAsync(scene, camera)` to avoid compilation stalls during rendering.

2. **Share material instances.** If 50 meshes use the same material settings, use one material instance, not 50. Shared materials reduce memory usage and state changes.

3. **Minimize unique shader variants.** Each unique combination of material properties (maps enabled, features active) compiles a separate shader. Keep variants to a minimum.

4. **Always dispose materials and textures.** Call `material.dispose()` and `texture.dispose()` when removing objects. GPU memory is not garbage collected.

5. **Use InstancedMesh for many similar objects.** Instead of 1000 meshes with the same material, use one InstancedMesh with 1000 instances. This reduces draw calls from 1000 to 1.

6. **Monitor renderer.info.** Check `renderer.info.programs.length`, `renderer.info.memory.textures`, and `renderer.info.render.calls` to track resource usage.

7. **Batch material changes.** Changing materials mid-frame causes state changes on the GPU. Sort render order so meshes with the same material render consecutively.

## Common Pitfalls

1. **Creating materials in animation loops.** Never create `new THREE.MeshStandardMaterial()` inside `requestAnimationFrame`. Create materials once and reuse them.

2. **Setting needsUpdate unnecessarily.** `material.needsUpdate = true` forces shader recompilation. Only set it when you actually change shader-affecting properties (adding/removing texture maps), not when changing uniform values like color or roughness.

3. **Forgetting to dispose textures.** Disposing a material does not dispose its textures. You must explicitly call `texture.dispose()` on each texture assigned to the material.

4. **Disposing shared textures too early.** If multiple materials share a texture and you dispose it when removing one material, the other materials will render black. Track texture references carefully.

5. **Not accounting for lights in program cache.** Adding or removing lights from the scene can trigger recompilation of all materials. Plan your light setup before creating materials.

6. **Assuming onBeforeCompile is called once.** `onBeforeCompile` can be called multiple times if the shader needs recompilation (e.g., light count changes). Do not assume it runs only during initialization.

7. **Using too many MeshPhysicalMaterial features at once.** Each enabled property (clearcoat, sheen, transmission, iridescence, anisotropy) adds shader complexity. Only enable what you visually need.

## Performance Considerations

- **Shader compilation cost:** On Windows (ANGLE), a single MeshStandardMaterial with texture maps can take 100-300ms to compile. MeshPhysicalMaterial with multiple advanced properties can take 300-500ms. Pre-compilation is essential.
- **Draw call overhead:** Each unique material-geometry combination is a separate draw call. With 60 unique materials and 100 meshes each, you have 100 draw calls minimum. Reduce by sharing materials and using instancing.
- **Texture memory:** Each 2048x2048 RGBA texture uses approximately 16MB of GPU memory uncompressed. Use compressed formats (KTX2/Basis) to reduce this by 4-8x.
- **Material sorting:** Three.js sorts opaque objects front-to-back (for early Z rejection) and transparent objects back-to-front. Within the same depth, it groups by material to minimize state changes.
- **Uniform updates:** Changing uniform values (color, roughness, metalness) between frames is cheap. Changing structural properties (adding a map, toggling features) triggers recompilation and is expensive.
- **Program count:** Aim for fewer than 20 unique shader programs in a scene. Each program represents a unique shader variant. Monitor with `renderer.info.programs.length`.
- **Compile budget:** For loading screens, budget 1-2 seconds for material compilation on desktop and 3-5 seconds on mobile. Use async compilation when possible to avoid blocking.

## References

- [Three.js Dispose Guide](https://threejs.org/docs/#manual/en/introduction/How-to-dispose-of-objects)
- [Material onBeforeCompile - GitHub Issue](https://github.com/mrdoob/three.js/issues/11475)
- [Shader Compilation Performance - GitHub Issue](https://github.com/mrdoob/three.js/issues/9887)
- [Tips and Tricks - Discover Three.js](https://discoverthreejs.com/tips-and-tricks/)
- [TSL Shading Language - Three.js Roadmap](https://threejsroadmap.com/blog/tsl-a-better-way-to-write-shaders-in-threejs)
- [Extending Materials with GLSL - Medium](https://medium.com/@pailhead011/extending-three-js-materials-with-glsl-78ea7bbb9270)
- [THREE-CustomShaderMaterial - GitHub](https://github.com/FarazzShaikh/THREE-CustomShaderMaterial)

## Related Topics

- [Standard and Physical Materials](./standard-and-physical-materials.md)
- [Advanced PBR Properties](./advanced-pbr-properties.md)
- [Toon and Specialty Materials](./toon-and-specialty-materials.md)
- [Texture Compression Formats](../07-textures-and-uv-mapping/texture-compression-formats.md)

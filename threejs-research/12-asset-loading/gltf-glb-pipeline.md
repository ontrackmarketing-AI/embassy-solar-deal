# glTF/GLB Loading Pipeline
> Category: 12 - Asset Loading | Difficulty: Intermediate | Three.js r170+

## Overview

glTF (GL Transmission Format) is the standard 3D file format for web applications, often called the "JPEG of 3D." Developed by the Khronos Group, it is designed for efficient transmission and loading of 3D scenes and models, minimizing both file size and runtime processing overhead.

Three.js provides the `GLTFLoader` for importing glTF assets along with companion loaders like `DRACOLoader` for compressed geometry. Understanding the glTF pipeline is essential for any production Three.js application, as nearly all 3D content authored in tools like Blender, Maya, or 3ds Max is exported through the glTF format.

This guide covers the complete pipeline from loading and parsing glTF/GLB files to traversing the scene graph, extracting materials, textures, and animations, handling extensions, and understanding the differences between text-based glTF and binary GLB.

## Prerequisites

- Working knowledge of Three.js scenes, meshes, and materials
- Understanding of JavaScript async/await and Promises
- Familiarity with 3D modeling concepts (geometry, materials, textures)
- Basic knowledge of ES module imports

## Core Concepts

### glTF Format Structure

A glTF asset can be delivered in two forms:

**Text-based glTF (.gltf)**: A JSON file that references external binary data (.bin) and texture image files. This is useful during development because the JSON is human-readable, but it results in multiple HTTP requests.

**Binary GLB (.glb)**: A single binary file that bundles the JSON, binary buffers, and textures into one package. This is preferred for production because it reduces HTTP requests and is more efficient to load.

The JSON structure of a glTF file contains:

```
{
  "asset": { "version": "2.0", "generator": "Blender" },
  "scene": 0,
  "scenes": [{ "nodes": [0, 1, 2] }],
  "nodes": [...],
  "meshes": [...],
  "materials": [...],
  "textures": [...],
  "images": [...],
  "accessors": [...],
  "bufferViews": [...],
  "buffers": [...],
  "animations": [...]
}
```

### GLTFLoader Setup

The `GLTFLoader` is an addon loader that must be imported separately from the Three.js core:

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

loader.load(
  'models/scene.glb',
  (gltf) => {
    // onLoad callback
    scene.add(gltf.scene);
  },
  (progress) => {
    // onProgress callback
    const percent = (progress.loaded / progress.total) * 100;
    console.log(`Loading: ${percent.toFixed(1)}%`);
  },
  (error) => {
    // onError callback
    console.error('Failed to load model:', error);
  }
);
```

### DRACOLoader Integration

DRACO compression can reduce geometry file sizes by 80-90%. To load DRACO-compressed glTF files, you must configure the DRACOLoader and attach it to the GLTFLoader:

```javascript
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();
// Point to the DRACO decoder files (hosted locally or via CDN)
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
dracoLoader.setDecoderConfig({ type: 'js' }); // Use JS decoder (or 'wasm')

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

gltfLoader.load('models/compressed-scene.glb', (gltf) => {
  scene.add(gltf.scene);
});
```

The DRACO decoder runs in a Web Worker to avoid blocking the main thread. The decoder files must be served separately because they cannot be bundled with your application code.

### The GLTF Result Object

When loading completes, the callback receives a `gltf` object with these properties:

```javascript
loader.load('model.glb', (gltf) => {
  gltf.scene;      // THREE.Group - the root scene
  gltf.scenes;     // THREE.Group[] - all scenes in the file
  gltf.cameras;    // THREE.Camera[] - cameras defined in glTF
  gltf.animations; // THREE.AnimationClip[] - animation data
  gltf.asset;      // Object - metadata (version, generator, etc.)
  gltf.parser;     // GLTFParser - internal parser for advanced use
  gltf.userData;   // Object - custom user data from glTF extras
});
```

### Scene Graph Traversal

The `traverse()` method is the most efficient way to walk through all objects in a loaded scene. It recursively visits every child in the hierarchy:

```javascript
gltfLoader.load('model.glb', (gltf) => {
  const root = gltf.scene;

  root.traverse((child) => {
    if (child.isMesh) {
      // Enable shadows on all meshes
      child.castShadow = true;
      child.receiveShadow = true;

      // Access geometry and material
      console.log('Mesh:', child.name);
      console.log('  Vertices:', child.geometry.attributes.position.count);
      console.log('  Material:', child.material.type);
    }

    if (child.isLight) {
      console.log('Light:', child.name, child.type);
    }
  });

  scene.add(root);
});
```

### Material and Texture Extraction

glTF materials map to Three.js `MeshStandardMaterial` (or `MeshPhysicalMaterial` for extensions like clearcoat and transmission). You can traverse the scene to find and modify materials:

```javascript
root.traverse((child) => {
  if (child.isMesh) {
    const material = child.material;

    if (material.isMeshStandardMaterial) {
      // Modify PBR properties
      material.envMap = environmentMap;
      material.envMapIntensity = 1.5;
      material.needsUpdate = true;

      // Access textures
      if (material.map) {
        console.log('Diffuse texture:', material.map.image.src);
        material.map.colorSpace = THREE.SRGBColorSpace;
      }
      if (material.normalMap) {
        console.log('Normal map:', material.normalMap.image.src);
      }
      if (material.roughnessMap) {
        console.log('Roughness map:', material.roughnessMap.image.src);
      }
    }
  }
});
```

### Animation Clips from glTF

glTF files can contain animation data that maps to Three.js `AnimationClip` objects. These are played back using the `AnimationMixer`:

```javascript
let mixer;

gltfLoader.load('animated-character.glb', (gltf) => {
  const model = gltf.scene;
  scene.add(model);

  // Create animation mixer for this model
  mixer = new THREE.AnimationMixer(model);

  // List all available animations
  gltf.animations.forEach((clip, index) => {
    console.log(`Animation ${index}: "${clip.name}" (${clip.duration.toFixed(2)}s)`);
  });

  // Play the first animation
  if (gltf.animations.length > 0) {
    const action = mixer.clipAction(gltf.animations[0]);
    action.play();
  }
});

// In your animation loop
function animate(deltaTime) {
  if (mixer) mixer.update(deltaTime);
  renderer.render(scene, camera);
}
```

### glTF Extensions

glTF supports extensions that add capabilities beyond the core specification. Three.js supports many of these:

```javascript
// KHR_materials_unlit - unlit materials
// Automatically creates MeshBasicMaterial instead of MeshStandardMaterial

// KHR_materials_clearcoat - clearcoat layer
// Maps to MeshPhysicalMaterial.clearcoat

// KHR_materials_transmission - transparent/translucent materials
// Maps to MeshPhysicalMaterial.transmission

// KHR_draco_mesh_compression - DRACO compressed geometry
// Requires DRACOLoader setup as shown above

// KHR_texture_basisu - KTX2/Basis Universal compressed textures
// Requires KTX2Loader setup

// KHR_lights_punctual - scene lights
// Creates PointLight, SpotLight, or DirectionalLight

// EXT_meshopt_compression - Meshopt compressed geometry
// Requires MeshoptDecoder setup
```

To use KTX2 compressed textures within glTF:

```javascript
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const ktx2Loader = new KTX2Loader();
ktx2Loader.setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/basis/');
ktx2Loader.detectSupport(renderer);

gltfLoader.setKTX2Loader(ktx2Loader);
```

## Complete Code Examples

### Example 1: Full Production Loading Pipeline

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

class ModelLoader {
  constructor(renderer) {
    // Configure DRACO decoder
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('/draco/');

    // Configure KTX2 transcoder
    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath('/basis/');
    this.ktx2Loader.detectSupport(renderer);

    // Configure GLTF loader with all decoders
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.gltfLoader.setKTX2Loader(this.ktx2Loader);
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  }

  async load(url, options = {}) {
    const {
      castShadow = true,
      receiveShadow = true,
      envMap = null,
      onProgress = null
    } = options;

    const gltf = await this.gltfLoader.loadAsync(url, onProgress);

    // Post-process the loaded scene
    gltf.scene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = castShadow;
        child.receiveShadow = receiveShadow;

        if (envMap && child.material.isMeshStandardMaterial) {
          child.material.envMap = envMap;
          child.material.needsUpdate = true;
        }

        // Ensure correct color space for textures
        if (child.material.map) {
          child.material.map.colorSpace = THREE.SRGBColorSpace;
        }
      }
    });

    return gltf;
  }

  dispose() {
    this.dracoLoader.dispose();
    this.ktx2Loader.dispose();
  }
}

// Usage
const modelLoader = new ModelLoader(renderer);

const gltf = await modelLoader.load('models/building.glb', {
  envMap: environmentMap,
  onProgress: (event) => {
    console.log(`${(event.loaded / event.total * 100).toFixed(0)}%`);
  }
});

scene.add(gltf.scene);
```

### Example 2: Scene Graph Inspector and Mesh Finder

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function inspectSceneGraph(root, indent = 0) {
  const prefix = '  '.repeat(indent);
  const type = root.type;
  const name = root.name || '(unnamed)';

  let info = `${prefix}${type}: "${name}"`;

  if (root.isMesh) {
    const geo = root.geometry;
    const mat = root.material;
    const verts = geo.attributes.position?.count || 0;
    const faces = geo.index ? geo.index.count / 3 : verts / 3;
    info += ` [${verts} verts, ${Math.floor(faces)} faces, ${mat.type}]`;
  }

  if (root.isLight) {
    info += ` [intensity: ${root.intensity}, color: #${root.color.getHexString()}]`;
  }

  console.log(info);

  for (const child of root.children) {
    inspectSceneGraph(child, indent + 1);
  }
}

function findMeshesByName(root, pattern) {
  const results = [];
  const regex = new RegExp(pattern, 'i');

  root.traverse((child) => {
    if (child.isMesh && regex.test(child.name)) {
      results.push(child);
    }
  });

  return results;
}

function findMeshesByMaterial(root, materialName) {
  const results = [];

  root.traverse((child) => {
    if (child.isMesh) {
      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      for (const mat of materials) {
        if (mat.name === materialName) {
          results.push(child);
          break;
        }
      }
    }
  });

  return results;
}

// Usage
const loader = new GLTFLoader();
const gltf = await loader.loadAsync('models/building.glb');

// Print full scene tree
inspectSceneGraph(gltf.scene);

// Find specific meshes
const windows = findMeshesByName(gltf.scene, 'window');
const glassParts = findMeshesByMaterial(gltf.scene, 'Glass');

// Make glass parts transparent
glassParts.forEach((mesh) => {
  mesh.material.transparent = true;
  mesh.material.opacity = 0.3;
});
```

### Example 3: Animation Controller from glTF

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

class AnimationController {
  constructor() {
    this.mixer = null;
    this.actions = new Map();
    this.currentAction = null;
  }

  setup(model, animations) {
    this.mixer = new THREE.AnimationMixer(model);

    animations.forEach((clip) => {
      const action = this.mixer.clipAction(clip);
      this.actions.set(clip.name, action);
    });
  }

  play(name, { fadeIn = 0.3, loop = THREE.LoopRepeat } = {}) {
    const nextAction = this.actions.get(name);
    if (!nextAction) {
      console.warn(`Animation "${name}" not found`);
      return;
    }

    nextAction.setLoop(loop);

    if (this.currentAction && this.currentAction !== nextAction) {
      this.currentAction.fadeOut(fadeIn);
      nextAction.reset().fadeIn(fadeIn).play();
    } else {
      nextAction.reset().play();
    }

    this.currentAction = nextAction;
  }

  stop(name, { fadeOut = 0.3 } = {}) {
    const action = this.actions.get(name);
    if (action) {
      action.fadeOut(fadeOut);
    }
  }

  update(deltaTime) {
    if (this.mixer) {
      this.mixer.update(deltaTime);
    }
  }

  getAvailableAnimations() {
    return Array.from(this.actions.keys());
  }

  dispose() {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.mixer.getRoot());
    }
  }
}

// Usage
const loader = new GLTFLoader();
const gltf = await loader.loadAsync('models/character.glb');

const controller = new AnimationController();
controller.setup(gltf.scene, gltf.animations);

console.log('Animations:', controller.getAvailableAnimations());

controller.play('Idle');

// Later, smoothly transition to walk
controller.play('Walk', { fadeIn: 0.5 });

// In render loop
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  controller.update(clock.getDelta());
  renderer.render(scene, camera);
}
```

## Best Practices

1. **Use GLB for production** - Binary GLB files reduce HTTP requests and load faster than multi-file glTF assets.
2. **Always configure DRACOLoader** - Even if not all models are compressed, having DRACO ready avoids errors when encountering compressed assets.
3. **Dispose loaders when done** - Call `dracoLoader.dispose()` and `ktx2Loader.dispose()` to free Web Worker resources.
4. **Use `loadAsync`** - Promise-based loading integrates cleanly with async/await and Promise.all for concurrent loading.
5. **Set color spaces explicitly** - Ensure diffuse/emissive textures use `THREE.SRGBColorSpace` and data textures (normal, roughness) use `THREE.LinearSRGBColorSpace`.
6. **Name objects in your DCC tool** - Meaningful names in Blender/Maya make scene graph traversal and mesh finding much easier.
7. **Compress during export** - Apply DRACO compression and KTX2 texture compression during the glTF export step, not at runtime.

## Common Pitfalls

1. **Wrong decoder path** - The DRACOLoader and KTX2Loader decoder files must be accessible at runtime. A wrong path silently fails or throws cryptic errors.
2. **Missing color space assignment** - Without setting `SRGBColorSpace` on diffuse textures, colors appear washed out (too dark or too light).
3. **Forgetting `material.needsUpdate`** - After modifying material properties at runtime, you must set `needsUpdate = true` or the changes won't take effect.
4. **Loading models before renderer exists** - KTX2Loader needs `detectSupport(renderer)` called before loading, which requires a renderer instance.
5. **Ignoring multi-material meshes** - Some meshes have an array of materials. Always check `Array.isArray(child.material)` when processing materials.
6. **Not handling animations from separate files** - Some workflows export animations in separate glTF files. You need to retarget them using `AnimationClip` name matching.
7. **Memory leaks from re-loading** - Loading the same model repeatedly without disposing the previous instance leaks GPU memory. Always call `geometry.dispose()` and `material.dispose()` on removed meshes.

## Performance Considerations

- **DRACO compression** reduces geometry file sizes by 80-90% but adds decode time (50-200ms depending on complexity). The trade-off favors compression for files larger than 100KB.
- **GLB files** eliminate additional HTTP requests for .bin and texture files, which is especially impactful on high-latency connections.
- **Use `traverse()` instead of recursive loops** - The built-in traverse method is optimized and avoids the overhead of custom recursion.
- **Freeze transforms in your DCC tool** - Applied transforms in Blender (Ctrl+A) prevent unnecessary matrix decomposition at runtime.
- **Limit draw calls** - A single glTF file with many separate meshes and materials generates many draw calls. Consider merging meshes in Blender or using texture atlases.
- **Pre-parse with `gltfLoader.parse()`** - For assets loaded from non-standard sources (databases, etc.), the parse method accepts raw ArrayBuffer or JSON data directly.

## References

- [Three.js GLTFLoader Documentation](https://threejs.org/docs/#examples/en/loaders/GLTFLoader)
- [Three.js DRACOLoader Documentation](https://threejs.org/docs/#examples/en/loaders/DRACOLoader)
- [glTF 2.0 Specification (Khronos)](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)
- [DRACO 3D Graphics Compression (Google)](https://google.github.io/draco/)
- [glTF Tools and Viewers](https://github.com/KhronosGroup/glTF#gltf-tools)
- [Three.js GLTF Loader Tutorial (sbcode.net)](https://sbcode.net/threejs/loaders-gltf/)

## Related Topics

- [DRACO and KTX2 Compression](./draco-and-ktx2-compression.md)
- [Async Loading Patterns](./async-loading-patterns.md)
- [Caching Strategies](./caching-strategies.md)
- [Instancing and Batching](../14-performance-optimization/instancing-and-batching.md)
- [Draw Call Optimization](../14-performance-optimization/draw-call-optimization.md)

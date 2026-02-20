# DRACO and KTX2 Compression
> Category: 12 - Asset Loading | Difficulty: Intermediate | Three.js r170+

## Overview

Asset compression is one of the most impactful optimizations for web-based 3D applications. Two complementary compression technologies dominate the Three.js ecosystem: DRACO for geometry compression and KTX2/Basis Universal for texture compression. Together, they can reduce total asset sizes by 70-90%.

DRACO, developed by Google, compresses mesh geometry (vertices, normals, UVs, etc.) using advanced encoding algorithms. KTX2, built on Basis Universal from Binomial, provides GPU-compressed textures that remain compressed in GPU memory, reducing both download size and VRAM usage. Unlike JPEG/PNG textures that must be decompressed on the CPU before uploading to the GPU, KTX2 textures are transcoded directly into the GPU's native compressed format.

Understanding when and how to use each compression technology, along with their configuration options and trade-offs, is critical for building performant 3D web experiences that load quickly on all devices and network conditions.

## Prerequisites

- Familiarity with Three.js loading pipeline (GLTFLoader)
- Understanding of texture formats and GPU memory
- Knowledge of Web Workers and async JavaScript
- Basic understanding of 3D geometry data (vertices, indices, normals)

## Core Concepts

### DRACO Mesh Compression

DRACO compresses vertex attributes (position, normal, UV, color, etc.) and connectivity data using quantization, prediction, and entropy coding. The compression is lossy for positions but typically imperceptible at default settings.

**Compression Ratios:**
- Typical geometry compression: 80-95% reduction
- Small, simple meshes: 50-70% reduction
- High-polygon meshes with smooth surfaces: 90-95% reduction
- Meshes with hard edges/unique normals: 70-85% reduction

### DRACOLoader Configuration

```javascript
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();

// Option 1: Use Google CDN for decoder files
dracoLoader.setDecoderPath(
  'https://www.gstatic.com/draco/versioned/decoders/1.5.7/'
);

// Option 2: Host decoder files locally (copy from node_modules/three/examples/jsm/libs/draco/)
dracoLoader.setDecoderPath('/draco/');

// Choose decoder type
dracoLoader.setDecoderConfig({
  type: 'js'    // 'js' for JavaScript decoder, 'wasm' for WebAssembly
});

// Pre-open the decoder for faster first load
dracoLoader.preload();
```

**JS vs WASM Decoder:**
- **JS decoder**: Larger download (~300KB), slower decoding, universal compatibility
- **WASM decoder**: Smaller download (~100KB), 2-3x faster decoding, requires WebAssembly support (available in all modern browsers)

### Standalone DRACO Loading

DRACO files can be loaded directly without glTF:

```javascript
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/draco/');

dracoLoader.load('models/mesh.drc', (geometry) => {
  // geometry is a BufferGeometry
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({ color: 0x808080 });
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);
});
```

### KTX2 / Basis Universal Texture Compression

KTX2 is a container format wrapping Basis Universal compressed texture data. Basis Universal uses two codecs:

**ETC1S (LDR)**:
- Lower quality, smaller files
- Best for: diffuse maps, environment textures, secondary textures
- Compression ratio: 6-8x smaller than PNG
- Transcodes to: ETC1, BC1, PVRTC1, ASTC, EAC

**UASTC (LDR/HDR)**:
- Higher quality, larger files (but still much smaller than raw)
- Best for: normal maps, hero textures, textures where quality matters
- Compression ratio: 3-5x smaller than PNG
- Transcodes to: BC7, ASTC, ETC2, BC1

### KTX2Loader Configuration

```javascript
import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const ktx2Loader = new KTX2Loader();

// Set path to Basis Universal transcoder files
ktx2Loader.setTranscoderPath(
  'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/basis/'
);

// Detect which GPU formats the current device supports
// Must be called with a renderer BEFORE loading any textures
ktx2Loader.detectSupport(renderer);

// Load a KTX2 texture
ktx2Loader.load('textures/diffuse.ktx2', (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  material.map = texture;
  material.needsUpdate = true;
});
```

### KTX2 with glTF

When glTF files use the `KHR_texture_basisu` extension, textures are stored in KTX2 format inside the GLB. Configure the GLTFLoader to handle them:

```javascript
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const ktx2Loader = new KTX2Loader();
ktx2Loader.setTranscoderPath('/basis/');
ktx2Loader.detectSupport(renderer);

const gltfLoader = new GLTFLoader();
gltfLoader.setKTX2Loader(ktx2Loader);

gltfLoader.load('model-with-ktx2.glb', (gltf) => {
  scene.add(gltf.scene);
});
```

### Meshopt Compression

An alternative to DRACO, meshopt compression is designed specifically for glTF. It is simpler to decode and can be faster at runtime, though compression ratios are slightly lower:

```javascript
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const gltfLoader = new GLTFLoader();
gltfLoader.setMeshoptDecoder(MeshoptDecoder);

gltfLoader.load('model-meshopt.glb', (gltf) => {
  scene.add(gltf.scene);
});
```

### Choosing Between DRACO and Meshopt

| Feature | DRACO | Meshopt |
|---------|-------|---------|
| Compression ratio | Higher (80-95%) | Lower (70-85%) |
| Decode speed | Slower (50-200ms) | Faster (10-50ms) |
| Worker threads | Required | Optional |
| Animation support | No | Yes (morph targets) |
| Streaming | No | Possible |
| Decoder size | ~100-300KB | ~20KB |

## Complete Code Examples

### Example 1: Full Compression Pipeline Setup

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

class CompressedAssetLoader {
  constructor(renderer) {
    this.renderer = renderer;

    // DRACO setup
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('/libs/draco/');
    this.dracoLoader.setDecoderConfig({ type: 'wasm' });
    this.dracoLoader.preload();

    // KTX2 setup
    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath('/libs/basis/');
    this.ktx2Loader.detectSupport(renderer);

    // GLTF loader with all decoders
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.gltfLoader.setKTX2Loader(this.ktx2Loader);
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  }

  async loadModel(url) {
    const startTime = performance.now();

    const gltf = await this.gltfLoader.loadAsync(url);

    const loadTime = performance.now() - startTime;
    console.log(`Model loaded in ${loadTime.toFixed(0)}ms`);

    // Log compression stats
    this.logModelStats(gltf);

    return gltf;
  }

  async loadTexture(url, options = {}) {
    const { colorSpace = THREE.SRGBColorSpace, flipY = false } = options;

    const texture = await this.ktx2Loader.loadAsync(url);
    texture.colorSpace = colorSpace;
    texture.flipY = flipY;

    return texture;
  }

  logModelStats(gltf) {
    let totalVertices = 0;
    let totalTriangles = 0;
    let meshCount = 0;

    gltf.scene.traverse((child) => {
      if (child.isMesh) {
        meshCount++;
        const geo = child.geometry;
        totalVertices += geo.attributes.position.count;
        totalTriangles += geo.index
          ? geo.index.count / 3
          : geo.attributes.position.count / 3;
      }
    });

    console.log(`Model stats: ${meshCount} meshes, ${totalVertices} vertices, ${Math.floor(totalTriangles)} triangles`);
    console.log(`Animations: ${gltf.animations.length}`);
  }

  dispose() {
    this.dracoLoader.dispose();
    this.ktx2Loader.dispose();
  }
}

// Usage
const loader = new CompressedAssetLoader(renderer);

try {
  const gltf = await loader.loadModel('models/scene.glb');
  scene.add(gltf.scene);
} catch (error) {
  console.error('Failed to load model:', error);
}
```

### Example 2: Creating KTX2 Textures with Command-Line Tools

While not Three.js code, understanding the compression toolchain is essential:

```bash
# Install toktx (part of KTX-Software)
# https://github.com/KhronosGroup/KTX-Software

# Compress diffuse texture with ETC1S (small, good enough for diffuse)
toktx --t2 --encode etc1s \
  --clevel 2 --qlevel 128 \
  output_diffuse.ktx2 input_diffuse.png

# Compress normal map with UASTC (higher quality needed)
toktx --t2 --encode uastc \
  --uastc_quality 3 \
  --zcmp 18 \
  --assign_oetf linear \
  --normal_mode \
  output_normal.ktx2 input_normal.png

# Compress with gltf-transform (integrated pipeline)
# npm install -g @gltf-transform/cli

# Apply DRACO compression to geometry
gltf-transform draco input.glb output-draco.glb

# Apply meshopt compression
gltf-transform meshopt input.glb output-meshopt.glb

# Apply KTX2 texture compression
gltf-transform ktx2 input.glb output-ktx2.glb --codec etc1s

# Full optimization pipeline
gltf-transform optimize input.glb output.glb \
  --compress draco \
  --texture-compress ktx2
```

### Example 3: Comparing Compressed vs Uncompressed Loading

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

async function benchmarkLoading() {
  const results = {};

  // Test uncompressed
  const plainLoader = new GLTFLoader();
  const startPlain = performance.now();
  const plainGltf = await plainLoader.loadAsync('models/scene-uncompressed.glb');
  results.uncompressed = {
    time: performance.now() - startPlain,
    vertices: countVertices(plainGltf.scene)
  };

  // Clean up
  disposeScene(plainGltf.scene);

  // Test DRACO compressed
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  const dracoGltfLoader = new GLTFLoader();
  dracoGltfLoader.setDRACOLoader(dracoLoader);

  const startDraco = performance.now();
  const dracoGltf = await dracoGltfLoader.loadAsync('models/scene-draco.glb');
  results.draco = {
    time: performance.now() - startDraco,
    vertices: countVertices(dracoGltf.scene)
  };

  // Log results
  console.table(results);

  dracoLoader.dispose();
  return results;
}

function countVertices(root) {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) {
      count += child.geometry.attributes.position.count;
    }
  });
  return count;
}

function disposeScene(root) {
  root.traverse((child) => {
    if (child.isMesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material.dispose();
      }
    }
  });
}
```

## Best Practices

1. **Use ETC1S for diffuse textures and UASTC for normal maps** - ETC1S has better compression ratios while UASTC preserves the detail needed for normal maps.
2. **Always use the WASM decoder for DRACO** - It is 2-3x faster than the JS decoder and is supported by all modern browsers.
3. **Call `dracoLoader.preload()`** - This starts loading the decoder early, reducing the time when the first model is requested.
4. **Use gltf-transform for pipeline automation** - The CLI tool provides an integrated workflow for optimizing glTF files with compression.
5. **Match KTX2 quality to texture importance** - Hero textures deserve UASTC quality level 3-4, while background textures can use ETC1S.
6. **Always call `detectSupport(renderer)`** - The KTX2Loader needs to know which GPU texture formats the device supports before loading.
7. **Dispose loaders when done** - Both DRACOLoader and KTX2Loader create Web Workers that should be cleaned up.

## Common Pitfalls

1. **Forgetting to host decoder files** - DRACO and Basis Universal decoders are separate files that must be accessible at the path you specify. They cannot be bundled.
2. **KTX2Loader without renderer detection** - Calling `load()` before `detectSupport(renderer)` causes the transcoder to fail because it does not know which GPU format to target.
3. **Over-compressing normal maps with ETC1S** - ETC1S introduces visible block artifacts on normal maps. Always use UASTC for normal maps.
4. **Not accounting for decode time** - DRACO compression saves download time but adds CPU decode time. For small meshes on slow devices, the decode overhead may negate download savings.
5. **Mixing DRACO and meshopt** - A single glTF file cannot use both compression methods. Choose one for each asset.
6. **Wrong color space after KTX2 load** - KTX2 textures do not automatically set their color space. You must set `texture.colorSpace = THREE.SRGBColorSpace` for color textures.
7. **Ignoring power-of-two requirements** - Some GPU formats require textures to be power-of-two dimensions. Check your target formats' requirements.

## Performance Considerations

- **File size vs decode time trade-off**: DRACO with higher compression levels yields smaller files but longer decode times. For assets loaded during user interaction, prefer faster decode (lower compression). For initial load, prefer smaller files (higher compression).
- **KTX2 saves GPU memory**: Unlike PNG/JPEG, KTX2 textures stay compressed in VRAM. A 2048x2048 RGBA texture uses 16MB uncompressed vs ~1.3MB with BC7 compression.
- **Decoder caching**: Browsers cache the DRACO/Basis decoder files. After the first load, subsequent visits skip the decoder download entirely.
- **Parallel decoding**: Multiple DRACO meshes decode in parallel using separate Web Workers. The DRACOLoader manages a worker pool internally.
- **Mobile considerations**: Mobile GPUs often support ASTC natively, which KTX2 can transcode to directly. This avoids the quality loss of falling back to ETC1.
- **Texture resolution budgets**: Compression does not fix oversized textures. A 4096x4096 texture compressed to KTX2 still consumes significant VRAM. Right-size your textures first, then compress.

## References

- [Three.js DRACOLoader Documentation](https://threejs.org/docs/#examples/en/loaders/DRACOLoader)
- [Three.js KTX2Loader Documentation](https://threejs.org/docs/#examples/en/loaders/KTX2Loader)
- [DRACO 3D Compression (Google)](https://google.github.io/draco/)
- [Basis Universal (GitHub)](https://github.com/BinomialLLC/basis_universal)
- [KTX 2.0 Specification (Khronos)](https://github.khronos.org/KTX-Specification/ktxspec.v2.html)
- [gltf-transform CLI](https://gltf-transform.dev/cli)
- [KTX-Software Tools](https://github.com/KhronosGroup/KTX-Software)

## Related Topics

- [glTF/GLB Pipeline](./gltf-glb-pipeline.md)
- [Async Loading Patterns](./async-loading-patterns.md)
- [Caching Strategies](./caching-strategies.md)
- [Draw Call Optimization](../14-performance-optimization/draw-call-optimization.md)
- [Profiling and Monitoring](../14-performance-optimization/profiling-and-monitoring.md)

# Texture Compression Formats
> Category: 07 - Textures and UV Mapping | Difficulty: Advanced | Three.js r170+

## Overview

GPU texture compression is one of the most impactful optimizations for WebGL and WebGPU applications. Standard image formats (JPEG, PNG) are decompressed into uncompressed RGBA pixels when uploaded to the GPU, meaning a 2048x2048 texture consumes approximately 16MB of GPU memory regardless of its file size. GPU-compressed formats remain compressed in VRAM, reducing memory usage by 4-8x and improving texture sampling performance.

The challenge for web applications is that different GPUs and platforms support different compression formats. Desktop GPUs support BCn (S3TC/DXT), mobile GPUs support ETC2 and ASTC, and Apple Silicon supports ASTC. KTX2 with Basis Universal solves this by providing a universal container that can be transcoded to the optimal format for any target GPU at load time.

Three.js provides KTX2Loader and BasisTextureLoader for loading compressed textures, with automatic format detection and transcoding. Adopting compressed textures can reduce GPU memory usage by 75%+ while maintaining visual quality comparable to uncompressed textures.

## Prerequisites

- Understanding of Three.js texture loading (TextureLoader, material map properties)
- Familiarity with PBR texture workflows
- Basic knowledge of GPU memory concepts
- Understanding of build tooling and asset pipelines

## Core Concepts

### Compression Format Overview

| Format | Bits/Pixel | Platforms | Quality | Notes |
|--------|-----------|-----------|---------|-------|
| **BC1 (DXT1)** | 4 | Desktop (Windows, macOS Intel) | Low | RGB only, 1-bit alpha |
| **BC3 (DXT5)** | 8 | Desktop (Windows, macOS Intel) | Medium | RGB + full alpha |
| **BC5** | 8 | Desktop | High | 2-channel (normal maps) |
| **BC7** | 8 | Desktop (modern GPUs) | High | Best quality BCn format |
| **ETC1** | 4 | Android, older mobile | Low | RGB only, no alpha |
| **ETC2** | 4-8 | OpenGL ES 3.0+ mobile | Medium | RGB + alpha support |
| **ASTC 4x4** | 8 | Modern mobile, Apple Silicon | High | Most flexible format |
| **ASTC 6x6** | 3.56 | Modern mobile, Apple Silicon | Medium | Higher compression |
| **ASTC 8x8** | 2 | Modern mobile, Apple Silicon | Low-Med | Maximum compression |
| **Uncompressed RGBA** | 32 | All | Perfect | 16MB for 2048x2048 |

### KTX2 and Basis Universal

KTX2 (Khronos Texture 2.0) is a container format that wraps GPU-compressed texture data with metadata. Basis Universal provides two supercompression modes that can be transcoded to any target GPU format:

**ETC1S Mode:**
- Extremely small file sizes (0.5-1.0 bits/pixel effective)
- Lower quality, best for diffuse/color textures
- Fastest transcoding speed
- Transcodes to: ETC1, ETC2, BC1, BC3, PVRTC1, ASTC

**UASTC Mode:**
- Higher quality (8 bits/pixel before Zstd compression)
- File sizes comparable to PNG/JPEG
- Best for normal maps and detail-critical textures
- Transcodes to: BC7, ASTC 4x4, ETC2, RGBA (fallback)

```javascript
import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const ktx2Loader = new KTX2Loader()
  .setTranscoderPath('libs/basis/')  // Path to basis_transcoder.js and .wasm
  .detectSupport(renderer);          // Auto-detect best format for this GPU

// Load a KTX2 compressed texture
ktx2Loader.load('textures/brick_color.ktx2', (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  material.map = texture;
  material.needsUpdate = true;
});

// Async loading
const texture = await ktx2Loader.loadAsync('textures/brick_color.ktx2');
texture.colorSpace = THREE.SRGBColorSpace;
```

### Setting Up the Transcoder

The Basis Universal transcoder is a WebAssembly module that runs in the browser. You need to serve the transcoder files alongside your application:

```javascript
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

// The transcoder path must point to a directory containing:
// - basis_transcoder.js
// - basis_transcoder.wasm
const ktx2Loader = new KTX2Loader();

// Option 1: Local path (copy from three/examples/jsm/libs/basis/)
ktx2Loader.setTranscoderPath('/libs/basis/');

// Option 2: CDN
ktx2Loader.setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/basis/');

// Detect GPU capabilities and choose optimal format
ktx2Loader.detectSupport(renderer);
```

### Using KTX2 with GLTFLoader

glTF models can embed or reference KTX2 textures via the `KHR_texture_basisu` extension:

```javascript
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const ktx2Loader = new KTX2Loader()
  .setTranscoderPath('/libs/basis/')
  .detectSupport(renderer);

const gltfLoader = new GLTFLoader();
gltfLoader.setKTX2Loader(ktx2Loader);

gltfLoader.load('model.glb', (gltf) => {
  scene.add(gltf.scene);
});
```

### Format Selection by Platform

Three.js automatically selects the best format when using KTX2Loader with `detectSupport()`. The internal priority is:

```
Desktop (Windows/Linux):
  UASTC -> BC7 (preferred), fallback to BC1/BC3
  ETC1S -> BC1 (RGB), BC3 (RGBA)

Desktop (macOS Intel):
  UASTC -> BC7
  ETC1S -> BC1/BC3

Apple Silicon (macOS/iOS):
  UASTC -> ASTC 4x4
  ETC1S -> ASTC (via transcoding)

Android:
  UASTC -> ASTC 4x4 (if supported), fallback ETC2
  ETC1S -> ETC2 (if supported), fallback ETC1

Fallback (all platforms):
  RGBA8 uncompressed (WebAssembly decode)
```

### Creating KTX2 Textures

Use command-line tools to convert standard images to KTX2:

**Using toktx (from KTX-Software):**

```bash
# ETC1S mode (small files, lower quality)
toktx --t2 --encode etc1s --clevel 4 output.ktx2 input.png

# UASTC mode (higher quality, larger files)
toktx --t2 --encode uastc --uastc_quality 3 output.ktx2 input.png

# UASTC with Zstd supercompression (smaller file size)
toktx --t2 --encode uastc --uastc_quality 3 --zcmp 18 output.ktx2 input.png

# Normal maps (use UASTC for better quality)
toktx --t2 --encode uastc --uastc_quality 4 --assign_oetf linear \
  normal.ktx2 normal.png

# Generate mipmaps
toktx --t2 --encode etc1s --genmipmap output_mip.ktx2 input.png
```

**Using basisu (Basis Universal encoder):**

```bash
# ETC1S encoding
basisu input.png -output_file output.ktx2 -ktx2

# UASTC encoding
basisu input.png -output_file output.ktx2 -ktx2 -uastc

# UASTC with RDO (rate-distortion optimization) for smaller files
basisu input.png -output_file output.ktx2 -ktx2 -uastc -uastc_rdo_l 1.0
```

### DDS Textures (Direct Draw Surface)

DDS is a Microsoft format commonly used for BCn compressed textures on desktop platforms. Three.js provides DDSLoader for legacy support, though KTX2 is preferred for cross-platform compatibility.

```javascript
import { DDSLoader } from 'three/addons/loaders/DDSLoader.js';

const ddsLoader = new DDSLoader();
const texture = ddsLoader.load('texture.dds');
material.map = texture;
```

### Compression Ratios Comparison

For a 2048x2048 RGBA texture:

| Format | GPU Memory | File Size (approx) | Compression Ratio |
|--------|-----------|--------------------|--------------------|
| Uncompressed RGBA | 16 MB | 16 MB (raw) | 1:1 |
| JPEG (loaded) | 16 MB | 0.5-2 MB | 1:1 (GPU) |
| PNG (loaded) | 16 MB | 2-8 MB | 1:1 (GPU) |
| BC1/DXT1 | 2 MB | 2 MB | 8:1 |
| BC3/DXT5 | 4 MB | 4 MB | 4:1 |
| BC7 | 4 MB | 4 MB | 4:1 |
| ETC2 RGB | 2 MB | 2 MB | 8:1 |
| ETC2 RGBA | 4 MB | 4 MB | 4:1 |
| ASTC 4x4 | 4 MB | 4 MB | 4:1 |
| ASTC 8x8 | 1 MB | 1 MB | 16:1 |
| KTX2 ETC1S | 2-4 MB | 0.3-1 MB | 4:1-8:1 (GPU) |
| KTX2 UASTC+Zstd | 4 MB | 1-3 MB | 4:1 (GPU) |

**Key insight:** JPEG and PNG have small file sizes but decompress to full RGBA in GPU memory. GPU-compressed formats stay compressed in VRAM, which is the critical difference.

## Complete Code Examples

### Example 1: Full PBR Scene with KTX2 Textures

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1, 3);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Setup KTX2 loader
const ktx2Loader = new KTX2Loader()
  .setTranscoderPath('/libs/basis/')
  .detectSupport(renderer);

// Load environment
const pmrem = new THREE.PMREMGenerator(renderer);
new RGBELoader().load('env.hdr', (tex) => {
  scene.environment = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
});

// Load compressed PBR textures
async function loadPBRMaterial() {
  const [color, normal, roughness, metalness, ao] = await Promise.all([
    ktx2Loader.loadAsync('textures/metal/color.ktx2'),
    ktx2Loader.loadAsync('textures/metal/normal.ktx2'),
    ktx2Loader.loadAsync('textures/metal/roughness.ktx2'),
    ktx2Loader.loadAsync('textures/metal/metalness.ktx2'),
    ktx2Loader.loadAsync('textures/metal/ao.ktx2'),
  ]);

  // Set color space (only color map is sRGB)
  color.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.MeshStandardMaterial({
    map: color,
    normalMap: normal,
    roughnessMap: roughness,
    metalnessMap: metalness,
    aoMap: ao,
    aoMapIntensity: 1.5,
  });

  const geometry = new THREE.SphereGeometry(1, 64, 64);
  geometry.setAttribute('uv2',
    new THREE.BufferAttribute(geometry.attributes.uv.array, 2)
  );

  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  // Log memory savings
  console.log('Textures in GPU:', renderer.info.memory.textures);
}

loadPBRMaterial();

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Format Detection and Fallback

```javascript
import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

/**
 * Load textures with automatic format selection and JPEG/PNG fallback
 */
class TextureManager {
  constructor(renderer) {
    this.renderer = renderer;
    this.ktx2Supported = false;
    this.ktx2Loader = null;
    this.textureLoader = new THREE.TextureLoader();

    this._initKTX2(renderer);
  }

  _initKTX2(renderer) {
    try {
      this.ktx2Loader = new KTX2Loader()
        .setTranscoderPath('/libs/basis/')
        .detectSupport(renderer);
      this.ktx2Supported = true;
    } catch (e) {
      console.warn('KTX2 not available, falling back to standard textures');
      this.ktx2Supported = false;
    }
  }

  /**
   * Load a texture, preferring KTX2 with fallback to standard format
   */
  async load(basePath, options = {}) {
    const { colorSpace = THREE.LinearSRGBColorSpace } = options;

    if (this.ktx2Supported) {
      try {
        const texture = await this.ktx2Loader.loadAsync(`${basePath}.ktx2`);
        texture.colorSpace = colorSpace;
        return texture;
      } catch (e) {
        console.warn(`KTX2 load failed for ${basePath}, trying fallback`);
      }
    }

    // Fallback to JPEG/PNG
    return new Promise((resolve, reject) => {
      this.textureLoader.load(
        `${basePath}.jpg`,
        (texture) => {
          texture.colorSpace = colorSpace;
          resolve(texture);
        },
        undefined,
        () => {
          // Try PNG if JPEG fails
          this.textureLoader.load(
            `${basePath}.png`,
            (texture) => {
              texture.colorSpace = colorSpace;
              resolve(texture);
            },
            undefined,
            reject
          );
        }
      );
    });
  }

  /**
   * Report GPU capabilities
   */
  getCapabilities() {
    const gl = this.renderer.getContext();
    return {
      s3tc: !!gl.getExtension('WEBGL_compressed_texture_s3tc'),
      etc2: !!gl.getExtension('WEBGL_compressed_texture_etc'),
      astc: !!gl.getExtension('WEBGL_compressed_texture_astc'),
      pvrtc: !!gl.getExtension('WEBGL_compressed_texture_pvrtc'),
      s3tc_srgb: !!gl.getExtension('WEBGL_compressed_texture_s3tc_srgb'),
      etc1: !!gl.getExtension('WEBGL_compressed_texture_etc1'),
      bptc: !!gl.getExtension('EXT_texture_compression_bptc')
    };
  }

  dispose() {
    if (this.ktx2Loader) {
      this.ktx2Loader.dispose();
    }
  }
}

// Usage
const texManager = new TextureManager(renderer);
console.log('GPU Compression Support:', texManager.getCapabilities());

const colorMap = await texManager.load('textures/brick/color', {
  colorSpace: THREE.SRGBColorSpace
});
const normalMap = await texManager.load('textures/brick/normal');
```

### Example 3: Batch Compression Pipeline Script

```javascript
// Node.js script for batch-converting textures to KTX2
// Run with: node compress-textures.js

import { execSync } from 'child_process';
import { readdirSync, existsSync, mkdirSync } from 'fs';
import { join, basename, extname } from 'path';

const INPUT_DIR = './textures/source';
const OUTPUT_DIR = './textures/compressed';

const CONFIG = {
  // Color/albedo maps: ETC1S for small size
  color: {
    encode: 'etc1s',
    options: '--clevel 4',
    srgb: true
  },
  // Normal maps: UASTC for quality
  normal: {
    encode: 'uastc',
    options: '--uastc_quality 4 --assign_oetf linear',
    srgb: false
  },
  // Roughness/metalness/AO: ETC1S (single channel data)
  data: {
    encode: 'etc1s',
    options: '--clevel 3 --assign_oetf linear',
    srgb: false
  }
};

function classifyTexture(filename) {
  const lower = filename.toLowerCase();
  if (lower.includes('normal') || lower.includes('nrm')) return 'normal';
  if (lower.includes('color') || lower.includes('albedo') || lower.includes('diffuse') || lower.includes('base')) return 'color';
  return 'data'; // roughness, metalness, ao, displacement, etc.
}

function compressTexture(inputPath, outputPath, config) {
  const cmd = `toktx --t2 --encode ${config.encode} ${config.options} --genmipmap "${outputPath}" "${inputPath}"`;
  console.log(`Compressing: ${basename(inputPath)} -> ${basename(outputPath)}`);
  try {
    execSync(cmd, { stdio: 'pipe' });
  } catch (e) {
    console.error(`Failed: ${basename(inputPath)}: ${e.message}`);
  }
}

// Process all textures
if (!existsSync(OUTPUT_DIR)) mkdirSync(OUTPUT_DIR, { recursive: true });

const files = readdirSync(INPUT_DIR).filter(f =>
  ['.png', '.jpg', '.jpeg', '.tga'].includes(extname(f).toLowerCase())
);

for (const file of files) {
  const inputPath = join(INPUT_DIR, file);
  const outputFile = basename(file, extname(file)) + '.ktx2';
  const outputPath = join(OUTPUT_DIR, outputFile);
  const type = classifyTexture(file);
  compressTexture(inputPath, outputPath, CONFIG[type]);
}

console.log(`Done. Compressed ${files.length} textures.`);
```

## Best Practices

1. **Use KTX2 with Basis Universal for web applications.** It provides universal GPU format support through transcoding, works with both WebGL and WebGPU, and integrates directly with GLTFLoader.

2. **Choose ETC1S for color/diffuse maps and UASTC for normal maps.** ETC1S provides excellent compression ratios for color data. UASTC preserves the directional precision needed by normal maps.

3. **Always generate mipmaps in the KTX2 file.** Pre-generated mipmaps in the compressed file avoid the GPU having to generate them at runtime, which is impossible for many compressed formats.

4. **Bundle the Basis transcoder with your application.** Host `basis_transcoder.js` and `basis_transcoder.wasm` alongside your app rather than loading from a CDN for reliability.

5. **Test on multiple platforms.** The same KTX2 file transcodes to different GPU formats on different devices. Verify visual quality on desktop (BC7), Android (ETC2/ASTC), and iOS (ASTC).

6. **Use ASTC with larger block sizes for distant/less-important textures.** ASTC 8x8 provides 16:1 compression but lower quality. Reserve ASTC 4x4 or UASTC for hero textures.

7. **Compress at build time, not runtime.** Running the Basis encoder in the browser is slow. Convert textures during your build pipeline.

## Common Pitfalls

1. **Forgetting the transcoder path.** KTX2Loader requires `setTranscoderPath()` pointing to the Basis transcoder WebAssembly files. Without this, loading fails silently or throws.

2. **Not calling detectSupport().** Without `ktx2Loader.detectSupport(renderer)`, the loader does not know which GPU formats are available and may choose a suboptimal transcoding target.

3. **Using NPOT (non-power-of-two) dimensions with compression.** Most GPU compression formats require dimensions that are multiples of 4. Some require power-of-two dimensions for mipmaps. Resize textures before compression.

4. **Applying sRGB color space to data textures.** Normal maps, roughness maps, and metalness maps encoded as KTX2 must not have `SRGBColorSpace` applied. Only color and emissive maps should be sRGB.

5. **Expecting identical visual quality.** GPU compression is lossy. ETC1S in particular can show block artifacts on gradients. Always verify quality after compression and adjust encoder quality settings.

6. **Not disposing the KTX2Loader.** The transcoder maintains a Web Worker pool. Call `ktx2Loader.dispose()` when done loading to free these resources.

## Performance Considerations

- GPU memory savings with compression are 4-8x compared to uncompressed RGBA. For a scene with 50 textures at 2048x2048, this means ~200MB vs ~800MB of GPU memory.
- Compressed textures are also faster to sample because they have better cache locality -- the same amount of cache holds 4-8x more texels.
- KTX2 transcoding happens in a Web Worker and takes 10-50ms per texture depending on size and complexity. This does not block the main thread.
- ETC1S files are 10-20x smaller than uncompressed PNG, drastically reducing download times.
- UASTC files with Zstd supercompression are typically 30-50% smaller than equivalent PNG files while maintaining GPU-compressed VRAM usage.
- First-time transcoder initialization (loading WASM) takes 50-200ms. Subsequent texture loads reuse the initialized transcoder.

## References

- [KTX2 Developer Guide - Khronos](https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXDeveloperGuide.md)
- [Basis Universal - GitHub](https://github.com/BinomialLLC/basis_universal)
- [Web Texture Formats Guide - Don McCurdy](https://www.donmccurdy.com/2024/02/11/web-texture-formats/)
- [KTX2Loader - Three.js Examples](https://threejs.org/docs/#examples/en/loaders/KTX2Loader)
- [KTX2 Support - Babylon.js](https://doc.babylonjs.com/features/featuresDeepDive/materials/using/ktx2Compression)
- [KTX Tools Reference](https://github.khronos.org/KTX-Software/ktxtools/ktxsc.html)

## Related Topics

- [Texture Types Complete](./texture-types-complete.md)
- [UV Mapping and Atlasing](./uv-mapping-and-atlasing.md)
- [Material Performance](../04-materials-and-pbr/material-performance.md)
- [Procedural Textures](./procedural-textures.md)

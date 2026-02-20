# CDN and Compression
> Category: 27 - Bundling and Deployment | Difficulty: Intermediate | Three.js r170+

## Overview

Delivering Three.js applications efficiently to end users requires thoughtful CDN configuration and compression strategies. Three.js projects involve two categories of assets: JavaScript code (the library, application logic, shaders) and 3D assets (models, textures, environment maps). Each category benefits from different compression and delivery approaches.

CDNs (Content Delivery Networks) reduce latency by serving files from edge locations near the user. For Three.js specifically, CDN-hosted ES modules via import maps enable zero-build development workflows, while production builds benefit from CDN caching of versioned chunks. Asset compression -- including gzip/brotli for code and DRACO/KTX2/Basis for 3D assets -- can reduce download sizes by 50-90%.

This guide covers CDN options for Three.js, import maps for buildless development, asset compression pipelines, and caching strategies for production deployment.

## Prerequisites

- Understanding of HTTP caching headers (Cache-Control, ETag)
- Basic knowledge of Three.js asset loading (GLTFLoader, TextureLoader)
- Familiarity with bundling (see [Vite Configuration](./vite-configuration.md) or [Webpack Configuration](./webpack-configuration.md))

## Core Concepts

### Import Maps for Buildless Development

Import maps allow browsers to resolve bare module specifiers without a bundler. This enables loading Three.js directly from a CDN:

```html
<!DOCTYPE html>
<html>
<head>
  <script type="importmap">
    {
      "imports": {
        "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
        "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <canvas id="canvas"></canvas>
  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
    camera.position.set(0, 2, 5);

    const renderer = new THREE.WebGLRenderer({
      canvas: document.querySelector('#canvas'),
      antialias: true,
    });
    renderer.setSize(innerWidth, innerHeight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(),
      new THREE.MeshNormalMaterial()
    );
    scene.add(box);

    renderer.setAnimationLoop(() => {
      controls.update();
      renderer.render(scene, camera);
    });
  </script>
</body>
</html>
```

This works in all modern browsers with zero build step, zero npm install.

### CDN Options

| CDN | URL Pattern | Features |
|-----|-------------|----------|
| **jsDelivr** | `cdn.jsdelivr.net/npm/three@0.170.0/` | Largest, auto-minification, npm mirroring |
| **esm.sh** | `esm.sh/three@0.170.0` | ES module transform, TypeScript support |
| **unpkg** | `unpkg.com/three@0.170.0/` | Simple npm CDN, browse files |
| **Skypack** | `cdn.skypack.dev/three@0.170.0` | ESM-first, auto-optimization |

#### jsDelivr (Recommended for Production)

```html
<script type="importmap">
  {
    "imports": {
      "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
    }
  }
</script>
```

Features:
- Global CDN with 750+ PoPs
- Automatic minification (append `.min.js`)
- Permanent immutable caching for versioned URLs
- HTTP/2 push support
- Brotli compression automatic

#### esm.sh

```html
<script type="importmap">
  {
    "imports": {
      "three": "https://esm.sh/three@0.170.0",
      "three/addons/": "https://esm.sh/three@0.170.0/examples/jsm/"
    }
  }
</script>
```

Features:
- Transforms packages to ESM on the fly
- Handles CommonJS to ESM conversion
- TypeScript declarations available
- Supports `?bundle` flag to inline dependencies

#### unpkg

```html
<script type="importmap">
  {
    "imports": {
      "three": "https://unpkg.com/three@0.170.0/build/three.module.js",
      "three/addons/": "https://unpkg.com/three@0.170.0/examples/jsm/"
    }
  }
</script>
```

### HTTP Compression: Gzip vs Brotli

All CDNs and modern web servers compress JavaScript and text files. The two main algorithms are:

| Algorithm | Compression | Browser Support | Speed |
|-----------|------------|-----------------|-------|
| **gzip** | ~70% reduction | Universal | Fast |
| **brotli** | ~75-80% reduction | All modern browsers | Slower to compress, same to decompress |

Three.js bundle sizes:

| File | Original | Gzip | Brotli |
|------|----------|------|--------|
| `three.module.js` | 680KB | 170KB | 145KB |
| `three.module.min.js` | 350KB | 140KB | 120KB |

Configure server-side compression:

```nginx
# Nginx configuration
gzip on;
gzip_types text/plain application/javascript application/json text/css application/wasm;
gzip_min_length 1000;

# Brotli (requires ngx_brotli module)
brotli on;
brotli_types text/plain application/javascript application/json text/css application/wasm;
brotli_comp_level 6;
```

### DRACO Compression for Geometry

DRACO compresses 3D mesh geometry (vertices, normals, UVs, indices) by 50-90%. It is the standard compression for GLTF models.

```bash
# Compress a GLB file with gltf-transform
npm install -g @gltf-transform/cli
gltf-transform draco input.glb output.glb
```

```js
// Loading DRACO-compressed models
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();
// Use CDN-hosted decoder for zero-config setup
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
// Or use self-hosted decoder
// dracoLoader.setDecoderPath('/draco/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

gltfLoader.load('/models/scene.glb', (gltf) => {
  scene.add(gltf.scene);
});
```

**Trade-offs**: DRACO reduces file size significantly but adds CPU decompression time (50-200ms) and requires downloading the DRACO decoder WASM (~100KB). For small models, the decoder overhead may negate the compression benefit.

### KTX2/Basis Universal Texture Compression

KTX2 with Basis Universal provides GPU-ready texture compression that stays compressed in GPU memory (unlike PNG/JPEG which decompress to full RGBA):

| Format | Size vs PNG | GPU Memory | Quality |
|--------|-------------|------------|---------|
| PNG/JPEG | 1x | 4x file size (uncompressed RGBA) | Lossless/high |
| KTX2/ETC1S | 0.1-0.2x | Same as file | Lower |
| KTX2/UASTC | 0.3-0.5x | Same as file | High |

```bash
# Convert textures to KTX2 with gltf-transform
gltf-transform etc1s input.glb output.glb     # Smaller, lower quality
gltf-transform uastc input.glb output.glb     # Larger, higher quality
```

```js
// Loading KTX2 textures
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const ktx2Loader = new KTX2Loader();
ktx2Loader.setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/basis/');
ktx2Loader.detectSupport(renderer);

ktx2Loader.load('/textures/albedo.ktx2', (texture) => {
  material.map = texture;
  material.needsUpdate = true;
});
```

### Caching Strategies

```
# Cache immutable versioned assets forever
/assets/three-abc123.js  →  Cache-Control: public, max-age=31536000, immutable
/models/scene-abc123.glb →  Cache-Control: public, max-age=31536000, immutable

# Cache HTML briefly to pick up new chunk references
/index.html              →  Cache-Control: public, max-age=300

# Cache DRACO/KTX2 decoders long-term (they rarely change)
/draco/*                 →  Cache-Control: public, max-age=2592000
```

For self-hosted deployments:

```nginx
# Nginx caching configuration
location ~* \.(js|css|wasm)$ {
  expires 1y;
  add_header Cache-Control "public, immutable";
  add_header Vary "Accept-Encoding";
}

location ~* \.(glb|gltf|ktx2|basis)$ {
  expires 1y;
  add_header Cache-Control "public, immutable";
}

location ~* \.(hdr|exr)$ {
  expires 30d;
  add_header Cache-Control "public";
}

location / {
  expires 5m;
  add_header Cache-Control "public, must-revalidate";
}
```

## Complete Code Examples

### Example 1: Zero-Build Three.js with CDN and Import Maps

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Three.js CDN Demo</title>

  <script type="importmap">
    {
      "imports": {
        "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
        "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/",
        "gsap": "https://cdn.jsdelivr.net/npm/gsap@3.12.5/index.js"
      }
    }
  </script>

  <style>
    body { margin: 0; overflow: hidden; }
    canvas { display: block; }
  </style>
</head>
<body>
  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
    import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
    import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

    // Scene setup
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100);
    camera.position.set(3, 2, 5);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    document.body.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(0, 1, 0);

    // DRACO loader with Google-hosted decoder
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(
      'https://www.gstatic.com/draco/versioned/decoders/1.5.7/'
    );

    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    // Demo content
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x4488ff })
    );
    box.position.y = 0.5;
    scene.add(box);

    scene.add(new THREE.GridHelper(10, 10));
    scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    scene.add(new THREE.DirectionalLight(0xffffff, 1));

    // Animate
    renderer.setAnimationLoop(() => {
      controls.update();
      renderer.render(scene, camera);
    });

    addEventListener('resize', () => {
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(innerWidth, innerHeight);
    });
  </script>
</body>
</html>
```

### Example 2: Full Asset Optimization Pipeline (gltf-transform)

```bash
#!/bin/bash
# optimize-assets.sh - Run as part of build pipeline

# Install tools
npm install -g @gltf-transform/cli sharp-cli

# Optimize all GLB models in the models/ directory
for file in public/models/*.glb; do
  echo "Optimizing $file..."

  # 1. DRACO compress geometry
  gltf-transform draco "$file" "$file.tmp1" \
    --method edgebreaker \
    --quantize-position 14 \
    --quantize-normal 10 \
    --quantize-texcoord 12

  # 2. Convert textures to KTX2 (UASTC for quality)
  gltf-transform uastc "$file.tmp1" "$file.tmp2" \
    --level 4 \
    --zstd 18 \
    --slots "baseColorTexture,emissiveTexture"

  # 3. Remove unused data
  gltf-transform prune "$file.tmp2" "$file.tmp3"
  gltf-transform dedup "$file.tmp3" "$file"

  # Cleanup temp files
  rm -f "$file.tmp1" "$file.tmp2" "$file.tmp3"

  echo "Done: $(du -h "$file" | cut -f1)"
done

# Optimize standalone textures
for file in public/textures/*.{png,jpg}; do
  [ -f "$file" ] || continue
  echo "Compressing texture: $file"

  # Create WebP version (50-70% smaller than JPEG)
  npx sharp-cli -i "$file" -o "${file%.*}.webp" --quality 85

  # Create AVIF version (even smaller, newer format)
  npx sharp-cli -i "$file" -o "${file%.*}.avif" --quality 60
done

echo "Asset optimization complete!"
```

```js
// Loading optimized assets in Three.js
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

export function createOptimizedLoaders(renderer) {
  // DRACO for geometry
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  dracoLoader.preload(); // Start loading decoder immediately

  // KTX2 for textures
  const ktx2Loader = new KTX2Loader();
  ktx2Loader.setTranscoderPath('/basis/');
  ktx2Loader.detectSupport(renderer);

  // GLTF loader with both decoders
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);
  gltfLoader.setKTX2Loader(ktx2Loader);

  return { gltfLoader, dracoLoader, ktx2Loader };
}
```

### Example 3: Progressive Asset Loading with Bandwidth Detection

```js
// asset-loader.js - Adaptive quality based on connection speed
import * as THREE from 'three';

export class AdaptiveAssetLoader {
  constructor(renderer) {
    this.renderer = renderer;
    this.quality = this.detectQuality();
    this.loadingManager = new THREE.LoadingManager();
    this.setupLoadingManager();
  }

  detectQuality() {
    const conn = navigator.connection;
    if (!conn) return 'high'; // Default to high if API unavailable

    if (conn.effectiveType === '4g' && conn.downlink > 5) {
      return 'high';
    } else if (conn.effectiveType === '3g' || conn.downlink > 1) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  setupLoadingManager() {
    this.loadingManager.onProgress = (url, loaded, total) => {
      const progress = (loaded / total) * 100;
      document.dispatchEvent(
        new CustomEvent('loading-progress', { detail: { progress, url } })
      );
    };

    this.loadingManager.onLoad = () => {
      document.dispatchEvent(new Event('loading-complete'));
    };
  }

  getModelPath(baseName) {
    // Serve different quality versions based on connection
    const suffixes = {
      high: '',           // Full quality DRACO + KTX2
      medium: '-medium',  // Reduced geometry + smaller textures
      low: '-low',        // Minimal geometry, no textures
    };
    return `/models/${baseName}${suffixes[this.quality]}.glb`;
  }

  getTexturePath(baseName) {
    const formats = {
      high: `${baseName}.ktx2`,     // KTX2 UASTC
      medium: `${baseName}.webp`,   // WebP
      low: `${baseName}-thumb.jpg`, // Small JPEG
    };
    return `/textures/${formats[this.quality]}`;
  }

  async loadModel(baseName) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader(this.loadingManager);

    if (this.quality !== 'low') {
      const { DRACOLoader } = await import('three/addons/loaders/DRACOLoader.js');
      const draco = new DRACOLoader();
      draco.setDecoderPath('/draco/');
      loader.setDRACOLoader(draco);
    }

    if (this.quality === 'high') {
      const { KTX2Loader } = await import('three/addons/loaders/KTX2Loader.js');
      const ktx2 = new KTX2Loader();
      ktx2.setTranscoderPath('/basis/');
      ktx2.detectSupport(this.renderer);
      loader.setKTX2Loader(ktx2);
    }

    return new Promise((resolve, reject) => {
      loader.load(
        this.getModelPath(baseName),
        (gltf) => resolve(gltf),
        undefined,
        (error) => reject(error)
      );
    });
  }

  async loadEnvironment(baseName) {
    if (this.quality === 'low') {
      // Use a solid color instead of HDR environment
      return new THREE.Color(0x4488cc);
    }

    const { RGBELoader } = await import('three/addons/loaders/RGBELoader.js');
    const loader = new RGBELoader(this.loadingManager);

    const path = this.quality === 'high'
      ? `/environments/${baseName}.hdr`      // Full HDR
      : `/environments/${baseName}-256.hdr`; // Smaller resolution

    return new Promise((resolve, reject) => {
      loader.load(path, (texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        resolve(texture);
      }, undefined, reject);
    });
  }
}

// Usage
const loader = new AdaptiveAssetLoader(renderer);

const gltf = await loader.loadModel('scene');
scene.add(gltf.scene);

const envMap = await loader.loadEnvironment('studio');
if (envMap instanceof THREE.Color) {
  scene.background = envMap;
} else {
  scene.background = envMap;
  scene.environment = envMap;
}
```

## Best Practices

1. **Pin Three.js versions in import maps** (e.g., `three@0.170.0`, not `three@latest`). Unpinned versions can break your application when a new release introduces breaking changes.

2. **Use jsDelivr for production CDN needs**. It has the largest network, automatic minification, and immutable caching for versioned URLs.

3. **DRACO-compress all GLTF models** over 100KB. The decoder overhead (~100KB WASM) is quickly offset by geometry compression.

4. **Use KTX2/Basis for textures** when GPU memory matters (mobile, large scenes). The textures stay compressed on the GPU, using 4-8x less VRAM than PNG/JPEG.

5. **Set immutable cache headers** for content-hashed assets. Files like `app-abc123.js` never change; they should be cached for a year.

6. **Preload the DRACO decoder** if you know models will be loaded. Call `dracoLoader.preload()` to start downloading the WASM decoder before the model request.

7. **Use Google's hosted DRACO decoder** (`gstatic.com/draco/`) for prototyping. For production, self-host to control versions and caching.

## Common Pitfalls

1. **Import map browser support**: Import maps require Chrome 89+, Edge 89+, Safari 16.4+, Firefox 108+. Older browsers need the `es-module-shims` polyfill:

```html
<script async src="https://ga.jspm.io/npm:es-module-shims@1.8.0/dist/es-module-shims.js"></script>
```

2. **CORS issues with CDN assets**: Loading models/textures from a different origin requires CORS headers. Most CDNs set these automatically, but self-hosted assets need explicit configuration.

3. **DRACO decoder path trailing slash**: `setDecoderPath()` must end with a `/`. Missing the trailing slash causes 404 errors for decoder files.

4. **KTX2 transcoder not detecting GPU support**: You must call `ktx2Loader.detectSupport(renderer)` with an active WebGL renderer. Calling it before the renderer is created fails silently.

5. **CDN rate limiting with DEMO_KEY-style tokens**: Some CDN-hosted APIs (NREL, MapBox) have rate limits. Cache responses aggressively and implement retry logic.

6. **Mixing CDN and bundled Three.js**: If your application bundles Three.js but also loads addons from a CDN, you get two copies of Three.js in memory. Ensure consistency.

## Performance Considerations

- **CDN latency**: Edge locations serve files in 10-50ms. Self-hosted servers may add 100-300ms for geographically distant users.
- **Brotli vs gzip**: Brotli saves 10-15% over gzip for JavaScript. Most CDNs serve brotli automatically when the browser supports it.
- **DRACO decompression time**: Small models (< 1MB) decompress in < 50ms. Large models (> 10MB) can take 200-500ms. Run decompression in a Web Worker (the default behavior).
- **KTX2 transcoding**: Basis Universal transcodes to GPU-native formats (BC7, ETC2, ASTC) based on the device. Transcoding a 2K texture takes 20-100ms.
- **Preconnect hints**: Add `<link rel="preconnect" href="https://cdn.jsdelivr.net">` to reduce DNS lookup and TLS handshake time.

```html
<!-- Preconnect to CDN for faster asset loading -->
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
<link rel="dns-prefetch" href="https://cdn.jsdelivr.net" />
```

- **Asset size budget**: Aim for under 2MB total initial download (JavaScript + critical assets). Defer non-critical models and textures.

## References

- [Three.js Import Map Usage](https://sbcode.net/threejs/importmap/)
- [jsDelivr CDN](https://www.jsdelivr.com/)
- [esm.sh Documentation](https://esm.sh/)
- [DRACO Compression Library](https://google.github.io/draco/)
- [Basis Universal - KTX2](https://github.com/BinomialLLC/basis_universal)
- [gltf-transform CLI](https://gltf-transform.dev/cli)
- [CDN Comparison - BlazingCDN](https://blog.blazingcdn.com/en-us/choose-best-js-cdn-compare-npm-alternatives-skypack-jsdelivr-unpkg)
- [Three.js Installation Guide](https://threejs.org/docs/#manual/en/introduction/Installation)
- [Skypack CDN](https://www.skypack.dev/)

## Related Topics

- [Vite Configuration](./vite-configuration.md)
- [Webpack Configuration](./webpack-configuration.md)
- [Code Splitting Strategies](./code-splitting-strategies.md)

# Vite Configuration for Three.js
> Category: 27 - Bundling and Deployment | Difficulty: Beginner | Three.js r170+

## Overview

Vite is the recommended build tool for modern Three.js projects. Its native ES module dev server provides near-instant startup and hot module replacement (HMR), while its Rollup-based production build generates optimized bundles with tree shaking, code splitting, and minification.

Three.js works naturally with Vite's module system since it ships as ES modules. However, Three.js projects often require additional configuration for GLSL shader imports, static asset handling (3D models, textures, HDR files), worker setup for DRACO/KTX2 decoders, and dependency optimization settings.

This guide covers everything from scaffolding a new Three.js project with Vite to advanced configuration for production deployment.

## Prerequisites

- Node.js 18+ and npm/yarn/pnpm
- Basic familiarity with ES modules and `import` syntax
- Understanding of Three.js project structure

## Core Concepts

### Quick Start

```bash
# Create a new Vite project
npm create vite@latest my-three-project -- --template vanilla
cd my-three-project
npm install three
npm install -D vite-plugin-glsl
npm run dev
```

### Basic vite.config.js

```js
import { defineConfig } from 'vite';

export default defineConfig({
  // Dev server config
  server: {
    port: 3000,
    open: true, // Auto-open browser
  },

  // Build config
  build: {
    target: 'esnext',        // Modern browsers
    outDir: 'dist',
    sourcemap: true,         // Enable for debugging
    minify: 'terser',        // Or 'esbuild' (faster, slightly larger)
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],  // Separate Three.js into its own chunk
        },
      },
    },
  },
});
```

### GLSL Shader Imports with vite-plugin-glsl

The `vite-plugin-glsl` plugin allows importing `.glsl`, `.vert`, `.frag`, `.wgsl`, and other shader files as strings, with support for `#include` directives:

```bash
npm install -D vite-plugin-glsl
```

```js
// vite.config.js
import { defineConfig } from 'vite';
import glsl from 'vite-plugin-glsl';

export default defineConfig({
  plugins: [
    glsl({
      include: [                            // File extensions to process
        '**/*.glsl', '**/*.wgsl',
        '**/*.vert', '**/*.frag',
        '**/*.vs', '**/*.fs',
      ],
      exclude: undefined,                   // Minimatch patterns to exclude
      warnDuplicatedImports: true,          // Warn about duplicate #include
      defaultExtension: 'glsl',             // Default extension for #include
      compress: false,                      // Minify shader in production
      watch: true,                          // Watch included files for HMR
      root: '/',                            // Root directory for #include paths
    }),
  ],
});
```

Usage in source code:

```js
// Import GLSL as strings
import vertexShader from './shaders/vertex.glsl';
import fragmentShader from './shaders/fragment.glsl';

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uTime: { value: 0 },
  },
});
```

Shader files support `#include`:

```glsl
// shaders/includes/noise.glsl
float noise(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

// shaders/fragment.glsl
#include "./includes/noise.glsl"

void main() {
  float n = noise(vUv * 10.0);
  gl_FragColor = vec4(vec3(n), 1.0);
}
```

### Static Asset Handling

Vite handles static assets (3D models, textures, HDR) through its built-in asset pipeline:

```js
// Import as URL (for loaders)
import modelUrl from './models/scene.glb?url';
import textureUrl from './textures/diffuse.jpg?url';

const loader = new GLTFLoader();
loader.load(modelUrl, (gltf) => {
  scene.add(gltf.scene);
});
```

For files in the `public/` directory, reference them by absolute path:

```
project/
  public/
    models/
      scene.glb
    textures/
      diffuse.jpg
    draco/          # DRACO decoder files
      draco_decoder.wasm
      draco_wasm_wrapper.js
  src/
    main.js
```

```js
// Files in public/ are served at root
const loader = new GLTFLoader();
loader.load('/models/scene.glb', (gltf) => {
  scene.add(gltf.scene);
});

// DRACO decoder from public/
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/draco/');
```

### HMR (Hot Module Replacement)

Vite's HMR updates modules without a full page reload. Three.js scenes benefit from HMR during shader development:

```js
// Vite HMR API for custom handling
if (import.meta.hot) {
  import.meta.hot.accept('./shaders/fragment.glsl', (newModule) => {
    material.fragmentShader = newModule.default;
    material.needsUpdate = true;
  });

  // Dispose and recreate on module update
  import.meta.hot.dispose(() => {
    renderer.dispose();
    // Clean up GPU resources
  });
}
```

With `vite-plugin-glsl`, shader HMR works automatically -- changing a `.glsl` file triggers an update.

### optimizeDeps Configuration

Vite pre-bundles dependencies for faster dev server startup. Some Three.js addon packages may need special handling:

```js
export default defineConfig({
  optimizeDeps: {
    // Force pre-bundling of these packages
    include: ['three', 'gsap'],

    // Exclude packages that break pre-bundling
    exclude: ['three-mesh-bvh'],

    // Force re-optimization when these change
    entries: ['src/main.js'],
  },
});
```

### Worker Configuration for DRACO/KTX2

DRACO and KTX2 decoders run in Web Workers. Configure Vite to handle worker builds:

```js
export default defineConfig({
  worker: {
    format: 'es', // Use ES modules in workers
  },

  build: {
    rollupOptions: {
      output: {
        // Keep worker files alongside main bundle
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
      },
    },
  },
});
```

## Complete Code Examples

### Example 1: Full Three.js Vite Configuration

```js
// vite.config.js
import { defineConfig } from 'vite';
import glsl from 'vite-plugin-glsl';

export default defineConfig({
  plugins: [
    glsl({
      compress: true,           // Minify shaders in production
      watch: true,              // HMR for shader files
    }),
  ],

  server: {
    port: 3000,
    open: true,
    // Enable CORS for loading assets from CDN during dev
    cors: true,
    // Proxy API requests if needed
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },

  build: {
    target: 'esnext',
    outDir: 'dist',
    sourcemap: true,
    assetsInlineLimit: 0,       // Never inline assets (important for textures)
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'three';
          }
          if (id.includes('node_modules/gsap')) {
            return 'gsap';
          }
        },
      },
    },
    // Copy DRACO/KTX2 decoders to dist
    copyPublicDir: true,
  },

  optimizeDeps: {
    include: ['three', 'three/addons/controls/OrbitControls.js'],
  },

  // Resolve aliases for cleaner imports
  resolve: {
    alias: {
      '@': '/src',
      '@shaders': '/src/shaders',
      '@models': '/public/models',
    },
  },
});
```

### Example 2: Project Structure and Entry Point

```
my-three-project/
  public/
    models/
      scene.glb
    draco/
      draco_decoder.wasm
      draco_wasm_wrapper.js
    textures/
      environment.hdr
  src/
    shaders/
      includes/
        noise.glsl
        lighting.glsl
      custom.vert
      custom.frag
    scene/
      setup.js
      objects.js
      lights.js
    main.js
    style.css
  index.html
  vite.config.js
  package.json
```

```html
<!-- index.html -->
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Three.js + Vite</title>
</head>
<body>
  <canvas id="webgl"></canvas>
  <script type="module" src="/src/main.js"></script>
</body>
</html>
```

```js
// src/main.js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import vertexShader from './shaders/custom.vert';
import fragmentShader from './shaders/custom.frag';
import './style.css';

// Scene setup
const canvas = document.querySelector('#webgl');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  200
);
camera.position.set(5, 3, 8);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

// Controls
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;

// DRACO loader
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/draco/');

// GLTF loader with DRACO
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

gltfLoader.load('/models/scene.glb', (gltf) => {
  scene.add(gltf.scene);
});

// Custom shader material
const customMaterial = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(0x4488ff) },
  },
});

const mesh = new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 64),
  customMaterial
);
scene.add(mesh);

// Lighting
scene.add(new THREE.AmbientLight(0xffffff, 0.4));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

// Animation
const clock = new THREE.Clock();

function animate() {
  const elapsed = clock.getElapsedTime();
  customMaterial.uniforms.uTime.value = elapsed;
  controls.update();
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);

// Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});
```

### Example 3: Environment-Specific Configuration

```js
// vite.config.js
import { defineConfig } from 'vite';
import glsl from 'vite-plugin-glsl';

export default defineConfig(({ command, mode }) => {
  const isDev = command === 'serve';
  const isProd = command === 'build';

  return {
    plugins: [
      glsl({
        compress: isProd,
        watch: isDev,
      }),
    ],

    define: {
      __DEV__: isDev,
      __VERSION__: JSON.stringify(process.env.npm_package_version),
    },

    build: {
      target: 'esnext',
      sourcemap: mode !== 'production', // No sourcemaps in prod
      minify: isProd ? 'terser' : false,
      terserOptions: isProd ? {
        compress: {
          drop_console: true,     // Remove console.log in production
          drop_debugger: true,
        },
      } : undefined,
      rollupOptions: {
        output: {
          manualChunks: {
            three: ['three'],
          },
        },
      },
    },

    server: {
      port: 3000,
      // HTTPS for WebXR development
      // https: true,
    },
  };
});
```

## Best Practices

1. **Put DRACO/KTX2 decoder files in `public/`**. These are loaded by Web Workers at runtime and cannot be bundled. Copy them from `node_modules/three/examples/jsm/libs/`.

2. **Use `manualChunks` to separate Three.js** from your application code. Three.js is ~600KB minified and changes rarely -- keeping it in its own chunk improves caching.

3. **Set `assetsInlineLimit: 0`** to prevent Vite from inlining textures as base64. Base64 encoding increases file size by ~33% and prevents browser caching.

4. **Enable `compress: true`** in vite-plugin-glsl for production builds. This strips whitespace and comments from GLSL, reducing bundle size.

5. **Use path aliases** (`@shaders`, `@models`) for cleaner imports. Configure them in both `vite.config.js` and `tsconfig.json` (for TypeScript).

6. **Drop console.log in production** using terser options. Debug logging in Three.js applications often prints vectors and matrices that are expensive to serialize.

7. **Use `import.meta.env`** for environment-specific behavior (e.g., enabling stats panel only in development).

## Common Pitfalls

1. **Worker MIME type errors**: If DRACO/KTX2 workers fail with MIME type errors, ensure the decoder files are in `public/` and the path is correct (no `src/` prefix).

2. **Three.js addons not pre-bundled**: Importing from `three/addons/` may cause slow dev starts. Add commonly used addons to `optimizeDeps.include`.

3. **HMR breaking scene state**: Hot updates re-execute modules but do not clean up old Three.js objects. Use `import.meta.hot.dispose()` to clean up renderers, geometries, and materials.

4. **Base path in production**: When deploying to a subdirectory (e.g., `/app/`), set `base: '/app/'` in Vite config. Asset URLs in Three.js loaders need to respect this base path.

5. **Large model files in `src/`**: Do not import `.glb` files from `src/` using standard imports. Large binary files should go in `public/` and be loaded at runtime with `GLTFLoader`.

6. **Missing `type: "module"` in package.json**: Vite requires ES modules. Ensure your `package.json` has `"type": "module"` or use `.mjs` extensions for config files.

## Performance Considerations

- **Dev server startup**: Vite pre-bundles `node_modules` on first run. Three.js pre-bundling takes 2-3 seconds. Subsequent starts use the cache.
- **HMR speed**: Shader file changes propagate in under 100ms. Scene code changes trigger partial module replacement in 50-200ms.
- **Production build size**: Three.js core is ~150KB gzipped. Tree shaking (via named imports like `import { Vector3 } from 'three'`) does not significantly reduce this since Three.js modules are interdependent.
- **Source maps**: Enable in staging, disable in production. Three.js source maps add ~800KB to the build output.
- **Vite's chunk splitting** generates separate files for dynamic imports, enabling parallel downloads and better caching.

## References

- [Vite Official Documentation](https://vite.dev/guide/)
- [vite-plugin-glsl Repository](https://github.com/UstymUkhman/vite-plugin-glsl)
- [vite-plugin-glsl on npm](https://www.npmjs.com/package/vite-plugin-glsl)
- [Vite + Three.js Discussion](https://github.com/vitejs/vite/discussions/15387)
- [Vite Features Guide](https://vite.dev/guide/features)
- [Three.js Installation Guide](https://threejs.org/docs/#manual/en/introduction/Installation)

## Related Topics

- [Webpack Configuration](./webpack-configuration.md)
- [Code Splitting Strategies](./code-splitting-strategies.md)
- [CDN and Compression](./cdn-and-compression.md)

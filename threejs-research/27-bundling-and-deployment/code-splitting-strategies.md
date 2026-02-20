# Code Splitting Strategies for Three.js
> Category: 27 - Bundling and Deployment | Difficulty: Intermediate | Three.js r170+

## Overview

Three.js applications are inherently heavy. The core library alone is ~150KB gzipped, and a complete application with loaders, controls, post-processing, and physics can easily exceed 500KB before any 3D assets are counted. Code splitting is the primary technique for managing this weight by deferring non-critical code until it is actually needed.

Code splitting breaks a single large bundle into smaller chunks that are loaded on demand. This improves initial page load time (First Contentful Paint, Largest Contentful Paint) and ensures users only download the code they actually use. For Three.js, this is particularly valuable because 3D experiences are often not the first thing a user sees on a page.

This guide covers dynamic imports, lazy loading 3D scenes, route-based splitting, preloading strategies, and IntersectionObserver-triggered loading.

## Prerequisites

- ES module dynamic `import()` syntax
- Bundler configuration (Vite or Webpack -- see related guides)
- Understanding of browser loading waterfall and performance metrics
- Basic Three.js scene setup

## Core Concepts

### Dynamic Imports

The `import()` expression returns a Promise that resolves to the module. Bundlers (Vite, Webpack) automatically create a separate chunk for dynamically imported modules:

```js
// Static import (included in main bundle)
import * as THREE from 'three';

// Dynamic import (separate chunk, loaded on demand)
const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { EffectComposer } = await import('three/addons/postprocessing/EffectComposer.js');
```

### Splitting Three.js from Application Code

The most basic split separates the Three.js library from your code:

```js
// Vite: vite.config.js
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
});

// Webpack: webpack.config.js
module.exports = {
  optimization: {
    splitChunks: {
      cacheGroups: {
        three: {
          test: /[\\/]node_modules[\\/]three[\\/]/,
          name: 'three',
          chunks: 'all',
          priority: 10,
        },
      },
    },
  },
};
```

This produces:
- `vendor-three.[hash].js` (~150KB gzipped, changes rarely, cacheable)
- `app.[hash].js` (your code, changes frequently)

### Lazy Loading Entire 3D Scenes

The most impactful split is deferring the entire Three.js import until the 3D content is needed:

```js
// Page loads fast with no Three.js at all
document.querySelector('#start-3d').addEventListener('click', async () => {
  // Show loading indicator
  showSpinner();

  // Load Three.js and your scene on demand
  const { initScene } = await import('./scene/init.js');
  initScene(document.querySelector('#canvas'));

  hideSpinner();
});
```

```js
// scene/init.js -- this entire module tree is deferred
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function initScene(canvas) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, canvas.width / canvas.height, 0.1, 100);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  // ... full scene setup
}
```

### Route-Based Splitting

In single-page applications, different routes load different 3D experiences:

```js
// router.js
const routes = {
  '/': () => import('./pages/home.js'),
  '/product': () => import('./pages/product-viewer.js'),    // Three.js scene
  '/gallery': () => import('./pages/gallery.js'),           // Another 3D scene
  '/about': () => import('./pages/about.js'),               // No 3D
};

async function navigate(path) {
  const container = document.querySelector('#app');
  container.innerHTML = '<div class="loading">Loading...</div>';

  const module = await routes[path]();
  module.render(container);
}

// Only the visited route's Three.js code is downloaded
window.addEventListener('popstate', () => navigate(location.pathname));
```

```js
// pages/product-viewer.js
export async function render(container) {
  const * as THREE = await import('three');
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');

  const canvas = document.createElement('canvas');
  container.innerHTML = '';
  container.appendChild(canvas);

  // Initialize 3D scene...
}
```

### IntersectionObserver Trigger

Load the 3D scene only when its container scrolls into view:

```js
function lazyLoad3D(containerSelector) {
  const container = document.querySelector(containerSelector);
  if (!container) return;

  let loaded = false;

  const observer = new IntersectionObserver(
    async (entries) => {
      const entry = entries[0];

      if (entry.isIntersecting && !loaded) {
        loaded = true;
        observer.disconnect();

        // Show placeholder until loaded
        container.innerHTML = '<div class="loading-3d">Loading 3D viewer...</div>';

        // Dynamic import of the entire 3D module
        const { init3DViewer } = await import('./viewer/index.js');
        init3DViewer(container);
      }
    },
    {
      rootMargin: '200px', // Start loading 200px before it's visible
      threshold: 0,
    }
  );

  observer.observe(container);
}

// Usage
lazyLoad3D('#product-3d-viewer');
lazyLoad3D('#hero-3d-scene');
```

### Preloading Strategies

Dynamic loading introduces latency. Preloading mitigates this by fetching chunks before they are needed:

#### Link Preload

```html
<!-- Preload Three.js chunk in the HTML head -->
<link rel="modulepreload" href="/assets/three-[hash].js" />
```

#### Programmatic Preload

```js
// Preload on hover (anticipate click)
document.querySelector('#start-3d').addEventListener('mouseenter', () => {
  // Vite/Webpack generate a separate chunk for this
  import('./scene/init.js'); // Starts downloading but we don't await
});

// Preload after idle
if ('requestIdleCallback' in window) {
  requestIdleCallback(() => {
    import('./scene/init.js');
  });
} else {
  setTimeout(() => {
    import('./scene/init.js');
  }, 2000);
}
```

#### Preload After Critical Rendering

```js
// Wait for the page to fully load, then preload 3D chunks
window.addEventListener('load', () => {
  // Use requestIdleCallback to avoid blocking user interactions
  requestIdleCallback(() => {
    // Prefetch Three.js chunks
    import('./scene/init.js');
  });
});
```

### Splitting Heavy Addons

Separate large Three.js addons that are not always needed:

```js
// post-processing.js (lazy chunk)
export async function setupPostProcessing(renderer, scene, camera) {
  const { EffectComposer } = await import('three/addons/postprocessing/EffectComposer.js');
  const { RenderPass } = await import('three/addons/postprocessing/RenderPass.js');
  const { UnrealBloomPass } = await import('three/addons/postprocessing/UnrealBloomPass.js');
  const { OutputPass } = await import('three/addons/postprocessing/OutputPass.js');

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    1.5, 0.4, 0.85
  ));
  composer.addPass(new OutputPass());

  return composer;
}

// main scene code
let composer = null;

document.querySelector('#enable-bloom').addEventListener('click', async () => {
  const { setupPostProcessing } = await import('./post-processing.js');
  composer = await setupPostProcessing(renderer, scene, camera);
});
```

## Complete Code Examples

### Example 1: Progressive 3D Loading with Fallback

```js
// main.js - Initial page load is fast (no Three.js)
import './style.css';

class App {
  constructor() {
    this.canvas = document.querySelector('#canvas');
    this.viewer = null;
    this.setupLazyLoading();
  }

  setupLazyLoading() {
    // Show static image as placeholder
    this.canvas.style.background = 'url(/images/preview.jpg) center/cover';

    // IntersectionObserver to detect when canvas is in viewport
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          observer.disconnect();
          this.loadViewer();
        }
      },
      { rootMargin: '100px' }
    );

    observer.observe(this.canvas);

    // Also allow manual trigger via button
    document.querySelector('#load-3d')?.addEventListener('click', () => {
      observer.disconnect();
      this.loadViewer();
    });
  }

  async loadViewer() {
    // Show loading state
    this.canvas.classList.add('loading');

    try {
      // Dynamic import - creates separate chunk
      const { ThreeViewer } = await import('./viewer/ThreeViewer.js');
      this.viewer = new ThreeViewer(this.canvas);
      await this.viewer.init();
      this.canvas.classList.remove('loading');
    } catch (error) {
      console.error('Failed to load 3D viewer:', error);
      this.canvas.classList.remove('loading');
      this.canvas.classList.add('error');
      this.canvas.innerHTML = '<p>3D viewer failed to load. Please refresh.</p>';
    }
  }
}

new App();
```

```js
// viewer/ThreeViewer.js - Only downloaded when needed
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class ThreeViewer {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.camera = null;
    this.renderer = null;
    this.controls = null;
  }

  async init() {
    this.setupRenderer();
    this.setupCamera();
    this.setupControls();
    this.setupLighting();
    await this.loadModel();
    this.animate();
  }

  setupRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
    });
    this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  }

  setupCamera() {
    const aspect = this.canvas.clientWidth / this.canvas.clientHeight;
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.1, 100);
    this.camera.position.set(3, 2, 5);
  }

  setupControls() {
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.target.set(0, 1, 0);
  }

  setupLighting() {
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.4));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(5, 5, 5);
    this.scene.add(dirLight);
  }

  async loadModel() {
    // Dynamic import of the GLTF loader (separate chunk)
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();

    return new Promise((resolve, reject) => {
      loader.load(
        '/models/product.glb',
        (gltf) => {
          this.scene.add(gltf.scene);
          resolve();
        },
        undefined,
        reject
      );
    });
  }

  animate() {
    this.renderer.setAnimationLoop(() => {
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.controls.dispose();
    this.renderer.dispose();
  }
}
```

### Example 2: Feature-Based Splitting (Load Effects on Demand)

```js
// scene.js - Core scene (always loaded)
import * as THREE from 'three';

export class Scene3D {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, canvas.width / canvas.height, 0.1, 100);
    this.camera.position.set(0, 2, 5);

    this.composer = null;
    this.physics = null;

    this.renderer.setAnimationLoop(() => this.render());
  }

  render() {
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  // Load post-processing on demand
  async enablePostProcessing() {
    if (this.composer) return;

    const {
      EffectComposer,
      RenderPass,
      UnrealBloomPass,
      OutputPass,
    } = await import('./chunks/post-processing.js');

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      1.5, 0.4, 0.85
    ));
    this.composer.addPass(new OutputPass());
  }

  // Load physics on demand
  async enablePhysics() {
    if (this.physics) return;

    const { PhysicsWorld } = await import('./chunks/physics.js');
    this.physics = new PhysicsWorld(this.scene);
    await this.physics.init();
  }
}
```

```js
// chunks/post-processing.js (separate chunk)
export { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
export { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
export { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
export { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
```

```js
// chunks/physics.js (separate chunk)
import Rapier from '@dimforge/rapier3d-compat';

export class PhysicsWorld {
  async init() {
    await Rapier.init();
    this.world = new Rapier.World({ x: 0, y: -9.81, z: 0 });
  }
  // ...
}
```

### Example 3: Scroll-Driven Progressive Loading

```html
<!DOCTYPE html>
<html>
<body>
  <section class="hero">
    <h1>Welcome</h1>
  </section>

  <section class="features">
    <div id="feature-3d" data-scene="product-viewer"></div>
  </section>

  <section class="gallery">
    <div id="gallery-3d" data-scene="model-gallery"></div>
  </section>

  <script type="module" src="/src/main.js"></script>
</body>
</html>
```

```js
// main.js
const sceneMap = {
  'product-viewer': () => import('./scenes/product-viewer.js'),
  'model-gallery': () => import('./scenes/model-gallery.js'),
};

// Find all 3D containers and lazy-load them
document.querySelectorAll('[data-scene]').forEach((container) => {
  const sceneName = container.dataset.scene;
  const loader = sceneMap[sceneName];
  if (!loader) return;

  let loaded = false;

  const observer = new IntersectionObserver(
    async ([entry]) => {
      if (entry.isIntersecting && !loaded) {
        loaded = true;
        observer.disconnect();

        // Add loading UI
        const loadingEl = document.createElement('div');
        loadingEl.className = 'scene-loading';
        loadingEl.textContent = 'Loading 3D...';
        container.appendChild(loadingEl);

        try {
          const module = await loader();
          loadingEl.remove();

          const canvas = document.createElement('canvas');
          canvas.width = container.clientWidth;
          canvas.height = container.clientHeight;
          container.appendChild(canvas);

          module.init(canvas);
        } catch (err) {
          loadingEl.textContent = 'Failed to load 3D content';
          console.error(`Failed to load scene "${sceneName}":`, err);
        }
      }
    },
    { rootMargin: '300px' } // Start loading 300px before visible
  );

  observer.observe(container);
});
```

## Best Practices

1. **Defer Three.js entirely** if it is below the fold. The initial page load should not include any Three.js code unless 3D is the hero content.

2. **Use IntersectionObserver with rootMargin** to start loading before the user scrolls to the 3D content. A rootMargin of 200-400px provides a good balance between preloading and deferral.

3. **Show meaningful loading states** during chunk downloads. A placeholder image, skeleton UI, or progress bar is better than an empty space.

4. **Separate Three.js core from addons** in your chunk strategy. The core is always needed for any 3D scene, but loaders, controls, and post-processing can be loaded incrementally.

5. **Preload on user intent** (hover, focus, scroll proximity) rather than on page load. This respects bandwidth on mobile connections.

6. **Handle loading failures gracefully**. Network errors during dynamic import should show a retry button or fallback content, not break the page.

7. **Profile the loading waterfall** using Chrome DevTools Network tab. Ensure chunks load in the right order and do not block each other.

## Common Pitfalls

1. **Over-splitting**: Creating too many small chunks increases HTTP request overhead. Aim for chunks of 20-200KB each. Do not split every Three.js addon into its own chunk.

2. **Waterfall loading**: Dynamically importing a module that itself dynamically imports another creates a loading waterfall. Use `Promise.all()` for parallel loading:

```js
// Bad: sequential loading waterfall
const THREE = await import('three');
const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');

// Good: parallel loading
const [THREE, { OrbitControls }] = await Promise.all([
  import('three'),
  import('three/addons/controls/OrbitControls.js'),
]);
```

3. **Not disposing on unload**: When code-splitting means a 3D scene can be loaded and unloaded (e.g., on route change), you must dispose of GPU resources to prevent memory leaks.

4. **Flash of empty content**: Dynamic imports take time. Without a loading state, the user sees a blank space that suddenly fills with 3D content. Always provide visual feedback.

5. **Caching problems**: If chunk filenames do not include content hashes, browsers may serve stale chunks after deployment. Ensure your bundler uses `[contenthash]` in output filenames.

6. **Module evaluation order**: Dynamic `import()` does not guarantee evaluation order across modules. If module B depends on module A being initialized, await A before importing B.

## Performance Considerations

- **First Contentful Paint (FCP)**: Deferring Three.js saves 150-500KB from the initial bundle, directly improving FCP by 200-800ms on mobile connections.
- **Time to Interactive (TTI)**: Even cached JavaScript must be parsed and evaluated. Deferring Three.js reduces main-thread work during initial load.
- **Chunk size targets**: Aim for 50-150KB gzipped per chunk. Smaller chunks increase HTTP overhead; larger chunks reduce the benefit of splitting.
- **HTTP/2 multiplexing**: Modern servers handle many small chunks efficiently via HTTP/2 multiplexing. The overhead of multiple requests is much lower than in HTTP/1.1.
- **Preloading vs bandwidth**: On slow connections (3G), preloading 3D chunks during idle time is beneficial. On fast connections, the latency of on-demand loading is barely noticeable. Use the Network Information API when available:

```js
const connection = navigator.connection;
if (connection && (connection.effectiveType === '4g' || connection.downlink > 5)) {
  // Fast connection: preload eagerly
  import('./scene/init.js');
} else {
  // Slow connection: wait until needed
  // Load via IntersectionObserver or user action
}
```

## References

- [Webpack Code Splitting Guide](https://webpack.js.org/guides/code-splitting/)
- [Vite Dynamic Import](https://vite.dev/guide/features.html#dynamic-import)
- [Performance Optimization for Three.js - Gatsby](https://www.gatsbyjs.com/blog/performance-optimization-for-three-js-web-animations/)
- [Lazy Loading with IntersectionObserver - MDN](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Lazy_loading)
- [IntersectionObserver API - LogRocket](https://blog.logrocket.com/lazy-loading-using-the-intersection-observer-api/)
- [100 Three.js Tips - utsubo.com](https://www.utsubo.com/blog/threejs-best-practices-100-tips)

## Related Topics

- [Vite Configuration](./vite-configuration.md)
- [Webpack Configuration](./webpack-configuration.md)
- [CDN and Compression](./cdn-and-compression.md)

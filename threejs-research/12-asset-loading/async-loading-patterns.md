# Async Loading Patterns
> Category: 12 - Asset Loading | Difficulty: Intermediate | Three.js r170+

## Overview

Loading 3D assets is inherently asynchronous. Models, textures, and environment maps must be fetched from the network, decoded, and uploaded to the GPU -- all while keeping the main thread responsive. Three.js provides several mechanisms for managing async loading, from the low-level `LoadingManager` to Promise-based `loadAsync()` methods.

A well-designed loading strategy handles progress reporting, error recovery, concurrent downloads, dependency chains, and loading state management. Poor loading patterns lead to race conditions, unhandled errors, blank screens, and frustrated users. This guide covers the patterns and tools for building robust async loading pipelines in Three.js applications.

Understanding these patterns is essential because even a simple Three.js scene often requires loading 5-10 assets (models, textures, HDR environment maps), and production applications may load hundreds of assets across multiple scenes or levels.

## Prerequisites

- Solid understanding of JavaScript Promises, async/await, and error handling
- Familiarity with Three.js loaders (GLTFLoader, TextureLoader, etc.)
- Knowledge of browser networking (HTTP requests, caching headers)
- Understanding of Web Workers (helpful but not required)

## Core Concepts

### LoadingManager

`THREE.LoadingManager` is the central coordinator for all Three.js loaders. It tracks the number of items being loaded, their progress, and completion state:

```javascript
import * as THREE from 'three';

const manager = new THREE.LoadingManager();

// Called when all items finish loading
manager.onLoad = () => {
  console.log('All assets loaded');
  hideLoadingScreen();
  startApplication();
};

// Called for each item's progress
manager.onProgress = (url, itemsLoaded, itemsTotal) => {
  const percent = (itemsLoaded / itemsTotal) * 100;
  console.log(`Progress: ${percent.toFixed(0)}% (${itemsLoaded}/${itemsTotal})`);
  updateProgressBar(percent);
};

// Called when any item fails
manager.onError = (url) => {
  console.error(`Failed to load: ${url}`);
};

// Called when an item starts loading
manager.onStart = (url, itemsLoaded, itemsTotal) => {
  console.log(`Started loading: ${url}`);
};

// Pass the manager to loaders
const textureLoader = new THREE.TextureLoader(manager);
const gltfLoader = new GLTFLoader(manager);
```

### Promise-Based Loading with loadAsync

Every Three.js loader has a `loadAsync()` method that returns a Promise:

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const textureLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader();
const rgbeLoader = new RGBELoader();

// Load a single asset
async function loadModel() {
  try {
    const gltf = await gltfLoader.loadAsync('models/scene.glb');
    scene.add(gltf.scene);
  } catch (error) {
    console.error('Model load failed:', error);
  }
}
```

### Concurrent Loading with Promise.all

When assets are independent of each other, load them in parallel:

```javascript
async function loadScene() {
  try {
    const [model, envMap, floorTexture] = await Promise.all([
      gltfLoader.loadAsync('models/building.glb'),
      rgbeLoader.loadAsync('textures/env.hdr'),
      textureLoader.loadAsync('textures/floor.jpg')
    ]);

    // All three are ready
    scene.add(model.scene);

    envMap.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = envMap;

    floorTexture.colorSpace = THREE.SRGBColorSpace;
    floor.material.map = floorTexture;
  } catch (error) {
    console.error('Failed to load scene assets:', error);
  }
}
```

### Promise.allSettled for Graceful Degradation

When some assets are optional, use `Promise.allSettled` to continue even if some fail:

```javascript
async function loadWithFallbacks() {
  const results = await Promise.allSettled([
    gltfLoader.loadAsync('models/main-scene.glb'),      // Required
    gltfLoader.loadAsync('models/decorations.glb'),      // Optional
    rgbeLoader.loadAsync('textures/environment.hdr'),    // Optional
    textureLoader.loadAsync('textures/lightmap.jpg')     // Optional
  ]);

  // Handle required asset
  if (results[0].status === 'rejected') {
    showErrorMessage('Failed to load main scene');
    return;
  }
  scene.add(results[0].value.scene);

  // Handle optional assets gracefully
  if (results[1].status === 'fulfilled') {
    scene.add(results[1].value.scene);
  }

  if (results[2].status === 'fulfilled') {
    const envMap = results[2].value;
    envMap.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = envMap;
  }

  if (results[3].status === 'fulfilled') {
    applyLightmap(results[3].value);
  }
}
```

### Dependency Chains

Some assets depend on others. For example, a model might need an environment map applied after both are loaded:

```javascript
async function loadWithDependencies() {
  // Phase 1: Load environment map (needed by materials)
  const envTexture = await rgbeLoader.loadAsync('textures/studio.hdr');
  envTexture.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = envTexture;

  // Phase 2: Load models that depend on the environment
  const [building, furniture] = await Promise.all([
    gltfLoader.loadAsync('models/building.glb'),
    gltfLoader.loadAsync('models/furniture.glb')
  ]);

  // Phase 3: Post-process with environment map already set
  [building, furniture].forEach((gltf) => {
    gltf.scene.traverse((child) => {
      if (child.isMesh && child.material.isMeshStandardMaterial) {
        child.material.envMap = envTexture;
        child.material.envMapIntensity = 1.0;
        child.material.needsUpdate = true;
      }
    });
    scene.add(gltf.scene);
  });
}
```

### Progress Tracking with loadAsync

The `loadAsync` method accepts an `onProgress` callback as its second argument:

```javascript
class ProgressTracker {
  constructor() {
    this.items = new Map();
    this.onUpdate = null;
  }

  createProgressCallback(name) {
    return (event) => {
      if (event.lengthComputable) {
        this.items.set(name, {
          loaded: event.loaded,
          total: event.total,
          percent: (event.loaded / event.total) * 100
        });
        this.reportProgress();
      }
    };
  }

  reportProgress() {
    let totalLoaded = 0;
    let totalSize = 0;

    this.items.forEach((item) => {
      totalLoaded += item.loaded;
      totalSize += item.total;
    });

    const overallPercent = totalSize > 0 ? (totalLoaded / totalSize) * 100 : 0;

    if (this.onUpdate) {
      this.onUpdate(overallPercent, Object.fromEntries(this.items));
    }
  }
}

// Usage
const tracker = new ProgressTracker();
tracker.onUpdate = (percent, details) => {
  document.getElementById('progress').style.width = `${percent}%`;
};

const [model, env] = await Promise.all([
  gltfLoader.loadAsync('model.glb', tracker.createProgressCallback('model')),
  rgbeLoader.loadAsync('env.hdr', tracker.createProgressCallback('environment'))
]);
```

### Retry Patterns

Network requests can fail transiently. Implement retry logic for robustness:

```javascript
async function loadWithRetry(loader, url, maxRetries = 3, delayMs = 1000) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await loader.loadAsync(url);
    } catch (error) {
      if (attempt === maxRetries) {
        throw new Error(
          `Failed to load "${url}" after ${maxRetries} attempts: ${error.message}`
        );
      }
      console.warn(
        `Load attempt ${attempt}/${maxRetries} failed for "${url}", retrying in ${delayMs}ms...`
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      delayMs *= 2; // Exponential backoff
    }
  }
}

// Usage
const gltf = await loadWithRetry(gltfLoader, 'models/scene.glb');
scene.add(gltf.scene);
```

### Loading Queue Management

For applications with many assets, a loading queue prevents overwhelming the browser with too many concurrent requests:

```javascript
class LoadingQueue {
  constructor(concurrency = 4) {
    this.concurrency = concurrency;
    this.queue = [];
    this.active = 0;
    this.results = new Map();
  }

  enqueue(id, loadFn) {
    return new Promise((resolve, reject) => {
      this.queue.push({ id, loadFn, resolve, reject });
      this.processNext();
    });
  }

  async processNext() {
    if (this.active >= this.concurrency || this.queue.length === 0) {
      return;
    }

    this.active++;
    const { id, loadFn, resolve, reject } = this.queue.shift();

    try {
      const result = await loadFn();
      this.results.set(id, result);
      resolve(result);
    } catch (error) {
      reject(error);
    } finally {
      this.active--;
      this.processNext();
    }
  }
}

// Usage: load 20 textures with max 4 concurrent downloads
const queue = new LoadingQueue(4);
const textureLoader = new THREE.TextureLoader();

const textureNames = [
  'brick', 'wood', 'metal', 'concrete', 'glass',
  'fabric', 'stone', 'tile', 'plaster', 'marble'
];

const texturePromises = textureNames.map((name) =>
  queue.enqueue(name, () => textureLoader.loadAsync(`textures/${name}.jpg`))
);

const textures = await Promise.all(texturePromises);
```

## Complete Code Examples

### Example 1: Production Loading Screen

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

class SceneLoader {
  constructor(renderer) {
    this.renderer = renderer;
    this.manager = new THREE.LoadingManager();
    this.assets = {};

    // Configure loaders
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');

    this.loaders = {
      gltf: new GLTFLoader(this.manager),
      texture: new THREE.TextureLoader(this.manager),
      rgbe: new RGBELoader(this.manager)
    };

    this.loaders.gltf.setDRACOLoader(dracoLoader);

    // Loading state
    this.loadingEl = document.getElementById('loading-screen');
    this.progressEl = document.getElementById('loading-progress');
    this.statusEl = document.getElementById('loading-status');

    this.setupManagerCallbacks();
  }

  setupManagerCallbacks() {
    this.manager.onStart = (url) => {
      const filename = url.split('/').pop();
      if (this.statusEl) {
        this.statusEl.textContent = `Loading ${filename}...`;
      }
    };

    this.manager.onProgress = (url, loaded, total) => {
      const percent = (loaded / total) * 100;
      if (this.progressEl) {
        this.progressEl.style.width = `${percent}%`;
      }
    };

    this.manager.onError = (url) => {
      console.error(`Asset failed to load: ${url}`);
    };
  }

  async loadScene(manifest) {
    const startTime = performance.now();

    try {
      // Show loading screen
      if (this.loadingEl) {
        this.loadingEl.classList.add('active');
      }

      // Build array of load promises from manifest
      const promises = manifest.map(async (entry) => {
        const { id, type, url, options = {} } = entry;

        let asset;
        switch (type) {
          case 'gltf':
            asset = await this.loaders.gltf.loadAsync(url);
            break;
          case 'texture':
            asset = await this.loaders.texture.loadAsync(url);
            if (options.colorSpace) {
              asset.colorSpace = options.colorSpace;
            }
            break;
          case 'hdr':
            asset = await this.loaders.rgbe.loadAsync(url);
            asset.mapping = THREE.EquirectangularReflectionMapping;
            break;
          default:
            throw new Error(`Unknown asset type: ${type}`);
        }

        this.assets[id] = asset;
        return { id, asset };
      });

      await Promise.all(promises);

      const loadTime = performance.now() - startTime;
      console.log(`Scene loaded in ${loadTime.toFixed(0)}ms`);

      // Hide loading screen with fade
      if (this.loadingEl) {
        this.loadingEl.classList.remove('active');
      }

      return this.assets;
    } catch (error) {
      if (this.statusEl) {
        this.statusEl.textContent = `Error: ${error.message}`;
      }
      throw error;
    }
  }
}

// Usage with manifest
const loader = new SceneLoader(renderer);

const assets = await loader.loadScene([
  { id: 'building', type: 'gltf', url: 'models/building.glb' },
  { id: 'furniture', type: 'gltf', url: 'models/furniture.glb' },
  { id: 'envMap', type: 'hdr', url: 'textures/studio_small.hdr' },
  {
    id: 'floorTex',
    type: 'texture',
    url: 'textures/floor.jpg',
    options: { colorSpace: THREE.SRGBColorSpace }
  }
]);

scene.add(assets.building.scene);
scene.add(assets.furniture.scene);
scene.environment = assets.envMap;
```

### Example 2: Lazy Loading with Intersection Observer

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

class LazyModelLoader {
  constructor(camera, scene) {
    this.camera = camera;
    this.scene = scene;
    this.gltfLoader = new GLTFLoader();
    this.loadedModels = new Set();
    this.pendingModels = new Map();
    this.frustum = new THREE.Frustum();
    this.projScreenMatrix = new THREE.Matrix4();
  }

  register(id, url, position, loadRadius = 50) {
    // Create a placeholder sphere for proximity detection
    const placeholder = new THREE.Mesh(
      new THREE.SphereGeometry(0.5),
      new THREE.MeshBasicMaterial({
        color: 0x444444,
        wireframe: true,
        visible: false
      })
    );
    placeholder.position.copy(position);
    this.scene.add(placeholder);

    this.pendingModels.set(id, {
      url,
      position,
      loadRadius,
      placeholder,
      loading: false
    });
  }

  async checkAndLoad() {
    const cameraPosition = this.camera.position;

    for (const [id, model] of this.pendingModels) {
      if (model.loading || this.loadedModels.has(id)) continue;

      const distance = cameraPosition.distanceTo(model.position);

      if (distance < model.loadRadius) {
        model.loading = true;

        try {
          const gltf = await this.gltfLoader.loadAsync(model.url);
          gltf.scene.position.copy(model.position);

          // Remove placeholder
          this.scene.remove(model.placeholder);
          model.placeholder.geometry.dispose();
          model.placeholder.material.dispose();

          // Add loaded model
          this.scene.add(gltf.scene);
          this.loadedModels.add(id);
          this.pendingModels.delete(id);
        } catch (error) {
          console.error(`Failed to lazy-load "${id}":`, error);
          model.loading = false;
        }
      }
    }
  }
}

// Usage
const lazyLoader = new LazyModelLoader(camera, scene);

lazyLoader.register('tree1', 'models/tree.glb', new THREE.Vector3(10, 0, 20));
lazyLoader.register('bench', 'models/bench.glb', new THREE.Vector3(-5, 0, 15));
lazyLoader.register('fountain', 'models/fountain.glb', new THREE.Vector3(0, 0, 50));

// Check in animation loop
function animate() {
  requestAnimationFrame(animate);
  lazyLoader.checkAndLoad();
  renderer.render(scene, camera);
}
```

### Example 3: Loading Queue with Priority

```javascript
class PriorityLoadingQueue {
  constructor(concurrency = 3) {
    this.concurrency = concurrency;
    this.queues = { high: [], normal: [], low: [] };
    this.active = 0;
  }

  enqueue(loadFn, priority = 'normal') {
    return new Promise((resolve, reject) => {
      const task = { loadFn, resolve, reject };
      this.queues[priority].push(task);
      this.processNext();
    });
  }

  getNextTask() {
    // Process high priority first, then normal, then low
    for (const priority of ['high', 'normal', 'low']) {
      if (this.queues[priority].length > 0) {
        return this.queues[priority].shift();
      }
    }
    return null;
  }

  async processNext() {
    if (this.active >= this.concurrency) return;

    const task = this.getNextTask();
    if (!task) return;

    this.active++;

    try {
      const result = await task.loadFn();
      task.resolve(result);
    } catch (error) {
      task.reject(error);
    } finally {
      this.active--;
      this.processNext();
    }
  }
}

// Usage
const queue = new PriorityLoadingQueue(3);
const gltfLoader = new GLTFLoader();

// Hero model loads first
const heroModel = queue.enqueue(
  () => gltfLoader.loadAsync('models/hero.glb'),
  'high'
);

// Background elements load with normal priority
const bgModels = ['tree', 'rock', 'grass'].map((name) =>
  queue.enqueue(
    () => gltfLoader.loadAsync(`models/${name}.glb`),
    'normal'
  )
);

// Distant scenery loads last
const distantModels = ['mountains', 'clouds'].map((name) =>
  queue.enqueue(
    () => gltfLoader.loadAsync(`models/${name}.glb`),
    'low'
  )
);

// Hero model is available first
const hero = await heroModel;
scene.add(hero.scene);
```

## Best Practices

1. **Use `loadAsync` over callback-based `load`** - Promises compose better with async/await, Promise.all, and error handling patterns.
2. **Load independent assets in parallel** - Use `Promise.all()` for assets that do not depend on each other to minimize total loading time.
3. **Use LoadingManager for progress tracking** - It automatically tracks all loaders registered with it, providing unified progress reporting.
4. **Implement loading screens** - Never show a blank or partially loaded scene. Show progress and meaningful loading states.
5. **Limit concurrent downloads** - Browsers typically limit connections per domain to 6. A loading queue with concurrency matching this limit prevents request queueing.
6. **Use exponential backoff for retries** - Doubling the delay between retries prevents overwhelming a struggling server.
7. **Report individual asset progress** - For large models, the per-item `onProgress` callback provides more granular feedback than the manager's aggregate progress.

## Common Pitfalls

1. **Race conditions with LoadingManager.onLoad** - The `onLoad` callback fires when all currently tracked items are done. If you start new loads after the first batch completes, `onLoad` fires prematurely for the first batch. Solution: track loading phases explicitly.
2. **Missing error handling** - A single failed `loadAsync` in `Promise.all` rejects the entire batch. Use `Promise.allSettled` when some assets are optional.
3. **Progress denominator unknown early** - File sizes may not be known until the server responds with Content-Length. Progress callbacks receive `event.lengthComputable = false` when the size is unknown.
4. **Blocking the main thread during large parse operations** - Some loaders (like GLTFLoader with DRACO) parse asynchronously in workers, but others parse on the main thread. Large non-DRACO models can cause frame drops during parsing.
5. **Memory accumulation without disposal** - Loading the same model multiple times without disposing previous instances leaks GPU memory.
6. **Forgetting to handle the loading state in the UI** - Users see a frozen screen if the loading indicator is never shown or never removed on error.
7. **Ignoring the order of dependency chains** - Loading a model that depends on an environment map before the map is ready results in incorrect material rendering on the first frame.

## Performance Considerations

- **Bundle small textures, separate large models** - Textures under 50KB can be inlined as data URLs. Models should always be separate files for streaming.
- **Preload critical assets** - Use `<link rel="preload">` in HTML for assets needed immediately, such as the hero model and environment map.
- **HTTP/2 multiplexing** - With HTTP/2, multiple small files may load faster than one large bundle due to multiplexing. Test both approaches.
- **Service Worker pre-caching** - Cache essential assets in a Service Worker during install so they are available instantly on subsequent visits.
- **Streaming parsers** - Large glTF files can begin rendering before the entire file is downloaded using streaming-capable parsers (meshopt supports this).
- **Avoid synchronous operations after load** - Post-processing (shadow setup, material modification) should be batched to avoid layout thrashing.

## References

- [Three.js LoadingManager Documentation](https://threejs.org/docs/#api/en/loaders/managers/LoadingManager)
- [Asynchronous JavaScript - Discover Three.js](https://discoverthreejs.com/book/appendix/asynchronous-javascript/)
- [Three.js Promise Loading (GitHub Gist)](https://gist.github.com/zadvorsky/a79787a4703ecc74cab2fdbd05888e9b)
- [Loading Multiple Assets (sbcode.net)](https://sbcode.net/threejs/multiple-assets/)
- [MDN: Promise.allSettled](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled)

## Related Topics

- [glTF/GLB Pipeline](./gltf-glb-pipeline.md)
- [DRACO and KTX2 Compression](./draco-and-ktx2-compression.md)
- [Caching Strategies](./caching-strategies.md)
- [Profiling and Monitoring](../14-performance-optimization/profiling-and-monitoring.md)

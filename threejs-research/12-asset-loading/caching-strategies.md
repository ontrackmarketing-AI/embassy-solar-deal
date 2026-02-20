# Caching Strategies
> Category: 12 - Asset Loading | Difficulty: Advanced | Three.js r170+

## Overview

Caching is a foundational optimization for 3D web applications where assets are large and loading times directly impact user experience. A 3D scene can easily require 10-50MB of models, textures, and environment maps. Without caching, every page visit forces users to re-download everything.

Effective caching operates at multiple layers: browser HTTP caching, Service Worker caching, in-memory caching within Three.js, and client-side storage via IndexedDB. Each layer serves a different purpose and has different characteristics regarding size limits, persistence, and control.

This guide covers all caching layers relevant to Three.js applications, from HTTP cache headers to Service Workers for offline support, Three.js's built-in Cache object, IndexedDB for persistent client-side storage, and preloading versus lazy loading strategies. The goal is to help you build applications that load near-instantly on repeat visits while efficiently managing memory and storage budgets.

## Prerequisites

- Understanding of HTTP caching headers (Cache-Control, ETag)
- Familiarity with Service Workers and the Cache API
- Knowledge of Three.js loading pipeline
- Basic understanding of IndexedDB (helpful but not required)
- Understanding of browser storage limits and quotas

## Core Concepts

### Browser HTTP Caching

The browser's built-in HTTP cache is the first layer of defense. Configure your server to send proper cache headers for 3D assets:

```
# Nginx configuration for 3D asset caching
location ~* \.(glb|gltf|bin|hdr|ktx2|drc)$ {
    # Cache for 1 year - use filename hashing for cache busting
    add_header Cache-Control "public, max-age=31536000, immutable";
}

location ~* \.(jpg|jpeg|png|webp)$ {
    add_header Cache-Control "public, max-age=31536000, immutable";
}
```

**Cache busting with filename hashing** is the gold standard approach. Include a content hash in filenames so the URL changes when the file changes:

```javascript
// Instead of: models/building.glb
// Use: models/building.a1b2c3d4.glb
// The hash changes when the file changes, automatically invalidating the cache

// Build tool integration (Vite example)
// Assets in the public/ directory are served as-is
// Assets imported in JS get automatic hashing
import modelUrl from './models/building.glb?url';
// Produces: /assets/building-a1b2c3d4.glb
```

### Three.js Built-in Cache

Three.js includes a simple global cache (`THREE.Cache`) that stores loaded file data in memory:

```javascript
import * as THREE from 'three';

// Enable the global cache (disabled by default)
THREE.Cache.enabled = true;

// Now loaders will check the cache before fetching
const textureLoader = new THREE.TextureLoader();

// First call: fetches from network
const texture1 = await textureLoader.loadAsync('textures/wood.jpg');

// Second call: returns cached data (no network request)
const texture2 = await textureLoader.loadAsync('textures/wood.jpg');
// texture1 and texture2 share the same underlying image data
```

**Limitations of THREE.Cache:**
- Memory-only: cleared on page reload
- Caches the raw file response, not the parsed Three.js object
- No size limits or eviction policy
- Does not cache across different loader types (a texture loaded by GLTFLoader and TextureLoader are cached separately)

### Service Worker Caching

Service Workers provide the most powerful caching layer, enabling offline support and fine-grained control over caching strategies:

```javascript
// service-worker.js

const CACHE_NAME = 'threejs-assets-v1';
const PRECACHE_ASSETS = [
  '/models/hero-scene.glb',
  '/textures/environment.hdr',
  '/draco/draco_decoder.wasm',
  '/basis/basis_transcoder.wasm'
];

// Pre-cache essential assets during installation
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS);
    })
  );
});

// Clean up old caches during activation
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
});

// Serve from cache, falling back to network
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Only cache 3D assets and decoder files
  const is3DAsset = /\.(glb|gltf|bin|hdr|ktx2|drc|wasm)$/.test(url.pathname);
  const isTexture = /\.(jpg|jpeg|png|webp)$/.test(url.pathname);

  if (is3DAsset || isTexture) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }

        return fetch(event.request).then((networkResponse) => {
          // Cache the new asset for future use
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
          return networkResponse;
        });
      })
    );
  }
});
```

**Register the Service Worker in your application:**

```javascript
// main.js
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/service-worker.js')
    .then((registration) => {
      console.log('Service Worker registered:', registration.scope);
    })
    .catch((error) => {
      console.error('Service Worker registration failed:', error);
    });
}
```

### Caching Strategies

Different assets benefit from different caching strategies:

**Cache First (best for immutable assets with hashed filenames):**
```javascript
// In service worker fetch handler
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  const cache = await caches.open(CACHE_NAME);
  cache.put(request, response.clone());
  return response;
}
```

**Stale While Revalidate (best for assets that update occasionally):**
```javascript
async function staleWhileRevalidate(request) {
  const cached = await caches.match(request);

  const networkPromise = fetch(request).then((response) => {
    const cache = caches.open(CACHE_NAME);
    cache.then((c) => c.put(request, response.clone()));
    return response;
  });

  return cached || networkPromise;
}
```

**Network First (best for frequently changing assets):**
```javascript
async function networkFirst(request) {
  try {
    const response = await fetch(request);
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, response.clone());
    return response;
  } catch {
    return caches.match(request);
  }
}
```

### IndexedDB for Asset Storage

For large assets that need to persist and be quickly accessible, IndexedDB provides structured client-side storage:

```javascript
class AssetStore {
  constructor(dbName = 'threejs-assets', storeName = 'assets') {
    this.dbName = dbName;
    this.storeName = storeName;
    this.db = null;
  }

  async open() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, 1);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName, { keyPath: 'url' });
        }
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        resolve(this.db);
      };

      request.onerror = (event) => {
        reject(event.target.error);
      };
    });
  }

  async get(url) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(this.storeName, 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.get(url);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async put(url, data, metadata = {}) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(this.storeName, 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.put({
        url,
        data,
        timestamp: Date.now(),
        ...metadata
      });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async delete(url) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(this.storeName, 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.delete(url);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async clear() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(this.storeName, 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}
```

### Preloading vs Lazy Loading

**Preloading** downloads assets before they are needed. Best for critical assets:

```html
<!-- Preload critical assets in HTML -->
<link rel="preload" href="/models/hero.glb" as="fetch" crossorigin>
<link rel="preload" href="/textures/environment.hdr" as="fetch" crossorigin>
<link rel="preload" href="/draco/draco_decoder.wasm" as="fetch" crossorigin>
```

```javascript
// Programmatic preloading
function preloadAsset(url) {
  return fetch(url, { mode: 'cors' }).then((response) => {
    // The response is now in the browser's HTTP cache
    // Three.js loaders will use the cached version
    return response;
  });
}

// Preload during idle time
if ('requestIdleCallback' in window) {
  requestIdleCallback(() => {
    preloadAsset('/models/next-scene.glb');
  });
}
```

**Lazy loading** defers downloads until the asset is actually needed:

```javascript
class LazyAssetManager {
  constructor() {
    this.cache = new Map();
    this.loaders = new Map();
  }

  registerLoader(type, loader) {
    this.loaders.set(type, loader);
  }

  async get(url, type = 'gltf') {
    // Check memory cache
    if (this.cache.has(url)) {
      return this.cache.get(url);
    }

    // Load on demand
    const loader = this.loaders.get(type);
    if (!loader) throw new Error(`No loader registered for type: ${type}`);

    const asset = await loader.loadAsync(url);
    this.cache.set(url, asset);
    return asset;
  }

  evict(url) {
    this.cache.delete(url);
  }
}
```

## Complete Code Examples

### Example 1: Multi-Layer Caching System

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

class CachedModelLoader {
  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.memoryCache = new Map();
    this.assetStore = new AssetStore();
    this.initialized = false;
  }

  async init() {
    await this.assetStore.open();
    this.initialized = true;
  }

  async load(url) {
    if (!this.initialized) await this.init();

    // Layer 1: Memory cache (instant)
    if (this.memoryCache.has(url)) {
      console.log(`Memory cache hit: ${url}`);
      return this.cloneGltf(this.memoryCache.get(url));
    }

    // Layer 2: IndexedDB cache (fast, persisted)
    const stored = await this.assetStore.get(url);
    if (stored) {
      console.log(`IndexedDB cache hit: ${url}`);
      const gltf = await this.parseArrayBuffer(stored.data, url);
      this.memoryCache.set(url, gltf);
      return this.cloneGltf(gltf);
    }

    // Layer 3: Network (with HTTP caching by the browser)
    console.log(`Network fetch: ${url}`);
    const response = await fetch(url);
    const arrayBuffer = await response.arrayBuffer();

    // Store in IndexedDB for next visit
    await this.assetStore.put(url, arrayBuffer, {
      size: arrayBuffer.byteLength,
      contentType: response.headers.get('content-type')
    });

    // Parse and cache in memory
    const gltf = await this.parseArrayBuffer(arrayBuffer, url);
    this.memoryCache.set(url, gltf);
    return this.cloneGltf(gltf);
  }

  parseArrayBuffer(buffer, path) {
    return new Promise((resolve, reject) => {
      this.gltfLoader.parse(buffer, '', resolve, reject);
    });
  }

  cloneGltf(gltf) {
    // Return a clone so the cached version is not modified
    return {
      scene: gltf.scene.clone(true),
      animations: gltf.animations,
      cameras: gltf.cameras,
      asset: gltf.asset
    };
  }

  clearMemoryCache() {
    this.memoryCache.clear();
  }

  async clearAllCaches() {
    this.memoryCache.clear();
    await this.assetStore.clear();
  }
}

// Usage
const cachedLoader = new CachedModelLoader();
await cachedLoader.init();

// First load: network fetch + store in IndexedDB
const model1 = await cachedLoader.load('/models/building.glb');
scene.add(model1.scene);

// Second load (same session): memory cache hit
const model2 = await cachedLoader.load('/models/building.glb');

// After page reload: IndexedDB cache hit (no network)
```

### Example 2: Smart Preloader with Cache Awareness

```javascript
class SmartPreloader {
  constructor() {
    this.preloaded = new Set();
  }

  async preloadCritical(urls) {
    const uncached = [];

    for (const url of urls) {
      // Check if already in browser cache via HEAD request
      try {
        const response = await fetch(url, { method: 'HEAD' });
        if (response.ok) {
          // File exists and is likely cached
          this.preloaded.add(url);
        }
      } catch {
        uncached.push(url);
      }
    }

    // Only fetch assets not in cache
    if (uncached.length > 0) {
      console.log(`Preloading ${uncached.length} uncached assets`);
      await Promise.all(
        uncached.map((url) =>
          fetch(url, { mode: 'cors' })
            .then((r) => r.blob()) // Force full download into cache
            .then(() => this.preloaded.add(url))
            .catch((err) => console.warn(`Preload failed for ${url}:`, err))
        )
      );
    }

    console.log(`${this.preloaded.size}/${urls.length} assets ready`);
  }

  isPreloaded(url) {
    return this.preloaded.has(url);
  }
}

// Usage
const preloader = new SmartPreloader();

// Preload assets for the next scene while the user is on the current scene
await preloader.preloadCritical([
  '/models/level-2.glb',
  '/textures/level-2-env.hdr',
  '/textures/level-2-lightmap.jpg'
]);

// When the user navigates, these will load from cache instantly
```

### Example 3: Cache Size Management

```javascript
class CacheManager {
  constructor(maxSizeMB = 100) {
    this.maxSizeBytes = maxSizeMB * 1024 * 1024;
    this.entries = new Map(); // url -> { size, lastAccess }
  }

  async getCacheSize() {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      const estimate = await navigator.storage.estimate();
      return {
        used: estimate.usage,
        quota: estimate.quota,
        percentUsed: ((estimate.usage / estimate.quota) * 100).toFixed(1)
      };
    }
    return null;
  }

  track(url, sizeBytes) {
    this.entries.set(url, {
      size: sizeBytes,
      lastAccess: Date.now()
    });
  }

  touch(url) {
    const entry = this.entries.get(url);
    if (entry) {
      entry.lastAccess = Date.now();
    }
  }

  getTotalSize() {
    let total = 0;
    this.entries.forEach((entry) => {
      total += entry.size;
    });
    return total;
  }

  getEvictionCandidates() {
    // Sort by last access time (oldest first)
    const sorted = Array.from(this.entries.entries())
      .sort((a, b) => a[1].lastAccess - b[1].lastAccess);

    const candidates = [];
    let freedSpace = 0;
    const overBudget = this.getTotalSize() - this.maxSizeBytes;

    if (overBudget <= 0) return [];

    for (const [url, entry] of sorted) {
      candidates.push(url);
      freedSpace += entry.size;
      if (freedSpace >= overBudget) break;
    }

    return candidates;
  }

  async evict(urls, assetStore) {
    for (const url of urls) {
      await assetStore.delete(url);
      this.entries.delete(url);
      console.log(`Evicted from cache: ${url}`);
    }
  }
}

// Usage
const cacheManager = new CacheManager(50); // 50MB budget

// After loading an asset, track it
cacheManager.track('/models/building.glb', 5 * 1024 * 1024); // 5MB
cacheManager.track('/models/furniture.glb', 8 * 1024 * 1024); // 8MB

// When over budget, evict least recently used
const toEvict = cacheManager.getEvictionCandidates();
if (toEvict.length > 0) {
  await cacheManager.evict(toEvict, assetStore);
}

// Check overall storage usage
const storageInfo = await cacheManager.getCacheSize();
console.log(`Storage: ${storageInfo.percentUsed}% used`);
```

## Best Practices

1. **Use content-hashed filenames with immutable cache headers** - This is the most effective caching strategy. When the file changes, the URL changes, automatically invalidating the cache.
2. **Pre-cache decoder files** - DRACO and Basis Universal decoder files rarely change and should be cached aggressively. Include them in your Service Worker precache list.
3. **Separate caching strategies by asset type** - Use Cache First for versioned/hashed assets, Stale While Revalidate for configuration files, and Network First for data that changes frequently.
4. **Implement LRU eviction** - Without eviction, caches grow unbounded. Track access times and evict least recently used assets when over budget.
5. **Use `navigator.storage.estimate()`** - Check available quota before storing large assets to avoid unexpected failures.
6. **Clone cached Three.js objects** - Never share scene graph references between multiple uses. Clone the scene from cache to avoid side effects.
7. **Layer your caches** - Memory cache for instant access, IndexedDB for persistence, HTTP cache for network efficiency, Service Worker for offline support.

## Common Pitfalls

1. **Not versioning cached assets** - Updating a model file without changing its URL means users get the old cached version until the cache expires. Always use content hashing.
2. **IndexedDB storage limits** - Browsers have storage quotas (typically 50-80% of available disk space). Large 3D assets can hit these limits, especially on mobile. Always handle quota exceeded errors.
3. **Caching parsed objects in IndexedDB** - Three.js objects (Mesh, Material, Texture) cannot be serialized to IndexedDB. Cache the raw ArrayBuffer/Blob and re-parse on retrieval.
4. **Memory leaks from in-memory cache** - Caching loaded Three.js scenes in memory without disposal leads to unbounded memory growth. Implement cache size limits.
5. **Service Worker scope issues** - A Service Worker only intercepts requests within its scope. If your assets are served from a CDN on a different origin, the Service Worker cannot cache them.
6. **Ignoring cache invalidation** - Old Service Worker caches can serve stale assets indefinitely. Version your cache names and clean up old caches during activation.
7. **Double-caching** - HTTP cache, Service Worker cache, and Three.js Cache can all cache the same data, tripling memory usage. Choose which layer owns each asset type.

## Performance Considerations

- **Service Worker startup cost**: The first request to a Service Worker-controlled page has a startup delay (~50ms). Subsequent requests are handled instantly.
- **IndexedDB read speed**: Reading from IndexedDB is much faster than network (1-10ms vs 100-1000ms) but slower than memory cache (sub-millisecond).
- **Cache storage vs memory**: IndexedDB stores data on disk and does not consume heap memory. This makes it suitable for large asset libraries that would exhaust RAM if kept in memory.
- **Compression in transit vs at rest**: DRACO and KTX2 compression reduces download size but the compressed data stored in caches is already small. Browsers may additionally apply transparent compression (gzip/brotli) to HTTP responses.
- **Preloading trade-offs**: Preloading too many assets wastes bandwidth and storage. Only preload assets the user is likely to need next. Use analytics to inform preloading decisions.
- **Cache warming**: On the first visit, consider loading critical assets during idle time using `requestIdleCallback` so that navigation to the next page is instant.

## References

- [Three.js Cache Documentation](https://threejs.org/docs/#api/en/loaders/Cache)
- [MDN: Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
- [MDN: Cache API](https://developer.mozilla.org/en-US/docs/Web/API/Cache)
- [MDN: IndexedDB API](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)
- [web.dev: Prefetching, prerendering, and service worker precaching](https://web.dev/learn/performance/prefetching-prerendering-precaching)
- [MDN: Storage Quota Estimate](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate)

## Related Topics

- [glTF/GLB Pipeline](./gltf-glb-pipeline.md)
- [DRACO and KTX2 Compression](./draco-and-ktx2-compression.md)
- [Async Loading Patterns](./async-loading-patterns.md)
- [Profiling and Monitoring](../14-performance-optimization/profiling-and-monitoring.md)

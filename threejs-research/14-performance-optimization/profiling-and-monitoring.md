# Profiling and Monitoring
> Category: 14 - Performance Optimization | Difficulty: Intermediate | Three.js r170+

## Overview

Profiling is the practice of measuring your application's performance to identify bottlenecks before optimizing. The cardinal rule of performance work is "measure first, optimize second" -- without data, optimization efforts are guesswork that may target the wrong bottleneck or even make performance worse.

Three.js applications have performance characteristics at multiple levels: JavaScript execution time, GPU rendering time, memory usage, draw call overhead, and network loading. Different tools target different levels. stats.js provides real-time FPS and frame time monitoring. `renderer.info` exposes Three.js internal render statistics. Chrome DevTools offers CPU profiling and memory analysis. Spector.js captures individual WebGL frames for GPU-level inspection.

This guide covers all the major profiling tools and techniques for Three.js applications, establishing frame time budgets, detecting memory leaks, and building monitoring patterns for production applications.

## Prerequisites

- Working Three.js application to profile
- Chrome or Firefox browser with DevTools
- Understanding of frame rates and frame budgets (16.67ms for 60fps)
- Familiarity with JavaScript performance API

## Core Concepts

### stats.js

stats.js is a lightweight performance monitor created by Three.js's author (mrdoob). It displays real-time FPS, frame time, and memory usage:

```javascript
import Stats from 'three/addons/libs/stats.module.js';

const stats = new Stats();

// Panel 0: FPS (frames per second) - higher is better
// Panel 1: MS (milliseconds per frame) - lower is better
// Panel 2: MB (megabytes of memory) - Chrome only
stats.showPanel(0);

document.body.appendChild(stats.dom);

// Position the panel
stats.dom.style.position = 'fixed';
stats.dom.style.top = '0px';
stats.dom.style.left = '0px';

function animate() {
  stats.begin(); // Start measuring

  // Your render code
  renderer.render(scene, camera);

  stats.end(); // Stop measuring
  requestAnimationFrame(animate);
}
```

**Multiple panels for simultaneous monitoring:**

```javascript
const fpsStats = new Stats();
fpsStats.showPanel(0);
fpsStats.dom.style.cssText = 'position:fixed;top:0;left:0;';
document.body.appendChild(fpsStats.dom);

const msStats = new Stats();
msStats.showPanel(1);
msStats.dom.style.cssText = 'position:fixed;top:0;left:80px;';
document.body.appendChild(msStats.dom);

function animate() {
  fpsStats.begin();
  msStats.begin();

  renderer.render(scene, camera);

  fpsStats.end();
  msStats.end();
  requestAnimationFrame(animate);
}
```

### renderer.info

`renderer.info` provides Three.js-specific rendering statistics after each render call:

```javascript
// Render the scene
renderer.render(scene, camera);

// Access render statistics
const render = renderer.info.render;
console.log({
  drawCalls: render.calls,      // Number of draw calls this frame
  triangles: render.triangles,  // Total triangles rendered
  points: render.points,        // Total points rendered
  lines: render.lines,          // Total lines rendered
  frame: render.frame           // Frame counter
});

// Access memory statistics
const memory = renderer.info.memory;
console.log({
  geometries: memory.geometries,  // Number of geometry objects in GPU memory
  textures: memory.textures       // Number of texture objects in GPU memory
});

// Access program (shader) statistics
console.log({
  programs: renderer.info.programs?.length  // Number of compiled shader programs
});
```

**Tracking renderer.info over time for leak detection:**

```javascript
class RenderInfoTracker {
  constructor(renderer) {
    this.renderer = renderer;
    this.baseline = null;
    this.history = [];
  }

  capture() {
    const info = this.renderer.info;
    const snapshot = {
      timestamp: performance.now(),
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures
    };

    if (!this.baseline) {
      this.baseline = { ...snapshot };
    }

    this.history.push(snapshot);
    if (this.history.length > 600) { // Keep 10 seconds at 60fps
      this.history.shift();
    }

    return snapshot;
  }

  checkForLeaks() {
    if (this.history.length < 60) return null;

    const recent = this.history[this.history.length - 1];
    const earlier = this.history[0];

    const geoGrowth = recent.geometries - earlier.geometries;
    const texGrowth = recent.textures - earlier.textures;

    const warnings = [];
    if (geoGrowth > 10) {
      warnings.push(`Geometry count grew by ${geoGrowth} (${earlier.geometries} -> ${recent.geometries})`);
    }
    if (texGrowth > 5) {
      warnings.push(`Texture count grew by ${texGrowth} (${earlier.textures} -> ${recent.textures})`);
    }

    return warnings.length > 0 ? warnings : null;
  }
}

// Usage
const tracker = new RenderInfoTracker(renderer);

function animate() {
  renderer.render(scene, camera);
  tracker.capture();

  // Check for leaks every 5 seconds
  if (tracker.history.length % 300 === 0) {
    const leaks = tracker.checkForLeaks();
    if (leaks) {
      console.warn('Potential memory leak:', leaks);
    }
  }
}
```

### Chrome DevTools Performance Panel

The Chrome DevTools Performance panel records CPU activity, GPU activity, and memory over time:

**Recording a performance trace:**
1. Open DevTools (F12)
2. Go to the Performance tab
3. Click the record button or press Ctrl+E
4. Interact with your Three.js scene for 5-10 seconds
5. Stop recording

**Key things to look for:**
- **Main thread**: Long tasks (>50ms) cause frame drops. Look for yellow (scripting) blocks that exceed 16ms.
- **GPU**: GPU activity is shown as a separate row. Long GPU blocks indicate fragment shader or fill-rate bottlenecks.
- **Memory**: Enable memory checkbox to see JS heap growth over time. Steadily increasing heap indicates a leak.

**Programmatic performance marking:**

```javascript
// Mark specific operations for the Performance panel
function animate() {
  performance.mark('frame-start');

  performance.mark('physics-start');
  updatePhysics();
  performance.mark('physics-end');
  performance.measure('physics', 'physics-start', 'physics-end');

  performance.mark('render-start');
  renderer.render(scene, camera);
  performance.mark('render-end');
  performance.measure('render', 'render-start', 'render-end');

  performance.mark('frame-end');
  performance.measure('frame', 'frame-start', 'frame-end');
}
```

### Spector.js

Spector.js is a WebGL debugging tool that captures individual frames and shows every WebGL command, state change, and draw call:

```javascript
// Install: npm install spectorjs
// Or use the Chrome extension: "Spector.js"

// Programmatic usage
import { Spector } from 'spectorjs';

const spector = new Spector();
spector.displayUI(); // Show capture button UI

// Or capture programmatically
spector.onCapture.add((capture) => {
  console.log('Frame captured:', capture);
  console.log('Commands:', capture.commands.length);
  console.log('Draw calls:', capture.commands.filter((c) => c.name.includes('draw')).length);
});

// Capture a single frame
spector.captureNextFrame(renderer.domElement);
```

**What Spector.js reveals:**
- Every WebGL API call in order
- State at each draw call (bound textures, active shader, uniforms)
- Visual result of each draw call
- Shader source code for each program
- Vertex and index buffer contents

### GPU Profiling

For GPU-specific bottlenecks, use browser-specific tools:

```javascript
// WebGL timer queries (where supported)
const ext = renderer.getContext().getExtension('EXT_disjoint_timer_query_webgl2');
if (ext) {
  const query = renderer.getContext().createQuery();
  const gl = renderer.getContext();

  gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
  renderer.render(scene, camera);
  gl.endQuery(ext.TIME_ELAPSED_EXT);

  // Check result on next frame (queries are async)
  requestAnimationFrame(() => {
    const available = gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE);
    if (available) {
      const gpuTimeNs = gl.getQueryParameter(query, gl.QUERY_RESULT);
      console.log(`GPU time: ${(gpuTimeNs / 1000000).toFixed(2)}ms`);
    }
  });
}
```

### Memory Leak Detection

Three.js objects that are removed from the scene but not disposed continue to consume GPU memory:

```javascript
// Proper disposal pattern
function disposeObject(object) {
  object.traverse((child) => {
    if (child.isMesh) {
      child.geometry.dispose();

      if (Array.isArray(child.material)) {
        child.material.forEach((material) => disposeMaterial(material));
      } else {
        disposeMaterial(child.material);
      }
    }
  });
}

function disposeMaterial(material) {
  // Dispose all textures
  for (const key of Object.keys(material)) {
    const value = material[key];
    if (value && typeof value.dispose === 'function') {
      value.dispose();
    }
  }
  material.dispose();
}

// Monitor for leaks
function checkMemory() {
  const info = renderer.info;
  console.log(`GPU Memory: ${info.memory.geometries} geometries, ${info.memory.textures} textures`);

  // Chrome-specific heap size
  if (performance.memory) {
    const mb = (performance.memory.usedJSHeapSize / 1048576).toFixed(1);
    console.log(`JS Heap: ${mb}MB`);
  }
}
```

### Frame Time Budgets

At 60fps, each frame has 16.67ms. Budget this time across your application's systems:

```javascript
class FrameBudget {
  constructor(targetFPS = 60) {
    this.budgetMs = 1000 / targetFPS;
    this.timings = new Map();
  }

  time(label, fn) {
    const start = performance.now();
    const result = fn();
    const elapsed = performance.now() - start;

    if (!this.timings.has(label)) {
      this.timings.set(label, { total: 0, count: 0, max: 0 });
    }

    const entry = this.timings.get(label);
    entry.total += elapsed;
    entry.count++;
    entry.max = Math.max(entry.max, elapsed);

    return result;
  }

  report() {
    let totalAvg = 0;
    const lines = [];

    this.timings.forEach((entry, label) => {
      const avg = entry.total / entry.count;
      totalAvg += avg;
      const pct = ((avg / this.budgetMs) * 100).toFixed(1);
      lines.push(`  ${label}: ${avg.toFixed(2)}ms avg, ${entry.max.toFixed(2)}ms max (${pct}% of budget)`);
    });

    const totalPct = ((totalAvg / this.budgetMs) * 100).toFixed(1);
    console.log(`Frame Budget Report (${this.budgetMs.toFixed(1)}ms budget):`);
    lines.forEach((l) => console.log(l));
    console.log(`  TOTAL: ${totalAvg.toFixed(2)}ms (${totalPct}%)`);

    if (totalAvg > this.budgetMs) {
      console.warn(`Over budget by ${(totalAvg - this.budgetMs).toFixed(2)}ms`);
    }
  }

  reset() {
    this.timings.clear();
  }
}

// Usage
const budget = new FrameBudget(60);

function animate() {
  budget.time('physics', () => updatePhysics());
  budget.time('animations', () => mixer.update(delta));
  budget.time('render', () => renderer.render(scene, camera));
  budget.time('postprocess', () => composer.render());

  // Report every 5 seconds
  if (frameCount % 300 === 0) {
    budget.report();
    budget.reset();
  }
}
```

## Complete Code Examples

### Example 1: Comprehensive Performance Monitor

```javascript
import * as THREE from 'three';
import Stats from 'three/addons/libs/stats.module.js';

class PerformanceMonitor {
  constructor(renderer) {
    this.renderer = renderer;
    this.stats = new Stats();
    this.enabled = true;

    // FPS panel
    this.stats.showPanel(0);
    document.body.appendChild(this.stats.dom);

    // Custom panel for draw calls
    this.drawCallPanel = this.createCustomPanel('DC', '#0ff', '#002');
    this.trianglePanel = this.createCustomPanel('TRI', '#f0f', '#201');

    // Overlay element
    this.overlay = this.createOverlay();

    // Data
    this.frameHistory = [];
    this.maxHistory = 300;
  }

  createCustomPanel(name, fg, bg) {
    const panel = this.stats.addPanel(new Stats.Panel(name, fg, bg));
    return panel;
  }

  createOverlay() {
    const div = document.createElement('div');
    div.style.cssText = `
      position: fixed;
      bottom: 10px;
      left: 10px;
      background: rgba(0, 0, 0, 0.8);
      color: #eee;
      font-family: monospace;
      font-size: 11px;
      padding: 8px 12px;
      border-radius: 4px;
      z-index: 10000;
      pointer-events: none;
      white-space: pre;
      line-height: 1.4;
    `;
    document.body.appendChild(div);
    return div;
  }

  begin() {
    if (!this.enabled) return;
    this.stats.begin();
    this.frameStart = performance.now();
  }

  end() {
    if (!this.enabled) return;
    this.stats.end();

    const frameTime = performance.now() - this.frameStart;
    const info = this.renderer.info;

    // Update custom panels
    this.drawCallPanel.update(info.render.calls, 200);
    this.trianglePanel.update(info.render.triangles / 1000, 500);

    // Record frame data
    const frameData = {
      time: frameTime,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      timestamp: performance.now()
    };
    this.frameHistory.push(frameData);
    if (this.frameHistory.length > this.maxHistory) {
      this.frameHistory.shift();
    }

    // Update overlay every 30 frames
    if (this.frameHistory.length % 30 === 0) {
      this.updateOverlay();
    }
  }

  updateOverlay() {
    const recent = this.frameHistory.slice(-60);
    const avg = (arr, key) => arr.reduce((s, f) => s + f[key], 0) / arr.length;
    const max = (arr, key) => Math.max(...arr.map((f) => f[key]));

    const avgFrame = avg(recent, 'time');
    const maxFrame = max(recent, 'time');
    const avgDC = avg(recent, 'drawCalls');
    const avgTri = avg(recent, 'triangles');
    const geos = recent[recent.length - 1].geometries;
    const texs = recent[recent.length - 1].textures;

    this.overlay.textContent = [
      `Frame: ${avgFrame.toFixed(1)}ms avg / ${maxFrame.toFixed(1)}ms max`,
      `Draw Calls: ${avgDC.toFixed(0)}`,
      `Triangles: ${(avgTri / 1000).toFixed(1)}K`,
      `GPU Mem: ${geos} geo / ${texs} tex`,
      `Budget: ${((avgFrame / 16.67) * 100).toFixed(0)}% of 60fps`
    ].join('\n');
  }

  toggle() {
    this.enabled = !this.enabled;
    this.stats.dom.style.display = this.enabled ? 'block' : 'none';
    this.overlay.style.display = this.enabled ? 'block' : 'none';
  }

  dispose() {
    document.body.removeChild(this.stats.dom);
    document.body.removeChild(this.overlay);
  }
}

// Usage
const monitor = new PerformanceMonitor(renderer);

// Toggle with keyboard shortcut
document.addEventListener('keydown', (e) => {
  if (e.key === 'p' && e.ctrlKey) {
    monitor.toggle();
  }
});

function animate() {
  requestAnimationFrame(animate);

  monitor.begin();
  renderer.render(scene, camera);
  monitor.end();
}
```

### Example 2: Memory Leak Detector

```javascript
class MemoryLeakDetector {
  constructor(renderer, checkIntervalMs = 5000) {
    this.renderer = renderer;
    this.snapshots = [];
    this.checkInterval = checkIntervalMs;
    this.lastCheck = performance.now();
    this.warnings = [];
  }

  update() {
    const now = performance.now();
    if (now - this.lastCheck < this.checkInterval) return;

    this.lastCheck = now;
    this.takeSnapshot();
    this.analyzeGrowth();
  }

  takeSnapshot() {
    const info = this.renderer.info;
    this.snapshots.push({
      timestamp: performance.now(),
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs?.length || 0,
      jsHeap: performance.memory?.usedJSHeapSize || 0
    });

    // Keep last 20 snapshots (covering ~100 seconds)
    if (this.snapshots.length > 20) {
      this.snapshots.shift();
    }
  }

  analyzeGrowth() {
    if (this.snapshots.length < 3) return;

    const first = this.snapshots[0];
    const last = this.snapshots[this.snapshots.length - 1];
    const timeDiffSec = (last.timestamp - first.timestamp) / 1000;

    this.warnings = [];

    // Check geometry growth
    const geoGrowth = last.geometries - first.geometries;
    if (geoGrowth > 0) {
      const rate = (geoGrowth / timeDiffSec * 60).toFixed(1);
      this.warnings.push({
        type: 'geometry',
        message: `Geometries growing: ${first.geometries} -> ${last.geometries} (+${geoGrowth}, ~${rate}/min)`,
        severity: geoGrowth > 50 ? 'critical' : 'warning'
      });
    }

    // Check texture growth
    const texGrowth = last.textures - first.textures;
    if (texGrowth > 0) {
      const rate = (texGrowth / timeDiffSec * 60).toFixed(1);
      this.warnings.push({
        type: 'texture',
        message: `Textures growing: ${first.textures} -> ${last.textures} (+${texGrowth}, ~${rate}/min)`,
        severity: texGrowth > 20 ? 'critical' : 'warning'
      });
    }

    // Check JS heap growth (if available)
    if (first.jsHeap > 0 && last.jsHeap > 0) {
      const heapGrowthMB = (last.jsHeap - first.jsHeap) / (1024 * 1024);
      if (heapGrowthMB > 10) {
        this.warnings.push({
          type: 'heap',
          message: `JS heap growing: +${heapGrowthMB.toFixed(1)}MB over ${timeDiffSec.toFixed(0)}s`,
          severity: heapGrowthMB > 50 ? 'critical' : 'warning'
        });
      }
    }

    // Log warnings
    this.warnings.forEach((w) => {
      if (w.severity === 'critical') {
        console.error(`[LEAK] ${w.message}`);
      } else {
        console.warn(`[LEAK?] ${w.message}`);
      }
    });
  }

  getStatus() {
    return {
      snapshots: this.snapshots.length,
      warnings: this.warnings,
      current: this.snapshots[this.snapshots.length - 1] || null
    };
  }
}

// Usage
const leakDetector = new MemoryLeakDetector(renderer, 5000);

function animate() {
  renderer.render(scene, camera);
  leakDetector.update();
}
```

### Example 3: Production Performance Logger

```javascript
class PerformanceLogger {
  constructor(renderer, options = {}) {
    this.renderer = renderer;
    this.sampleRate = options.sampleRate || 60; // Log every N frames
    this.frameCount = 0;
    this.buffer = [];
    this.bufferSize = options.bufferSize || 100;
    this.onFlush = options.onFlush || null;

    this.frameStart = 0;
    this.frameTimes = [];
  }

  beginFrame() {
    this.frameStart = performance.now();
  }

  endFrame() {
    const frameTime = performance.now() - this.frameStart;
    this.frameTimes.push(frameTime);
    this.frameCount++;

    if (this.frameCount % this.sampleRate === 0) {
      this.logSample();
    }
  }

  logSample() {
    const times = this.frameTimes.splice(0);
    if (times.length === 0) return;

    times.sort((a, b) => a - b);
    const info = this.renderer.info;

    const sample = {
      timestamp: Date.now(),
      fps: Math.round(1000 / (times.reduce((a, b) => a + b) / times.length)),
      frameTime: {
        avg: parseFloat((times.reduce((a, b) => a + b) / times.length).toFixed(2)),
        p50: parseFloat(times[Math.floor(times.length * 0.5)].toFixed(2)),
        p95: parseFloat(times[Math.floor(times.length * 0.95)].toFixed(2)),
        p99: parseFloat(times[Math.floor(times.length * 0.99)].toFixed(2)),
        max: parseFloat(Math.max(...times).toFixed(2))
      },
      render: {
        drawCalls: info.render.calls,
        triangles: info.render.triangles
      },
      memory: {
        geometries: info.memory.geometries,
        textures: info.memory.textures,
        jsHeapMB: performance.memory
          ? parseFloat((performance.memory.usedJSHeapSize / 1048576).toFixed(1))
          : null
      }
    };

    this.buffer.push(sample);

    if (this.buffer.length >= this.bufferSize) {
      this.flush();
    }
  }

  flush() {
    if (this.buffer.length === 0) return;

    const data = [...this.buffer];
    this.buffer = [];

    if (this.onFlush) {
      this.onFlush(data);
    }
  }

  getSummary() {
    const allSamples = [...this.buffer];
    if (allSamples.length === 0) return null;

    return {
      sampleCount: allSamples.length,
      avgFPS: Math.round(allSamples.reduce((s, d) => s + d.fps, 0) / allSamples.length),
      avgFrameTime: parseFloat(
        (allSamples.reduce((s, d) => s + d.frameTime.avg, 0) / allSamples.length).toFixed(2)
      ),
      worstP95: Math.max(...allSamples.map((d) => d.frameTime.p95)),
      avgDrawCalls: Math.round(
        allSamples.reduce((s, d) => s + d.render.drawCalls, 0) / allSamples.length
      )
    };
  }
}

// Usage
const logger = new PerformanceLogger(renderer, {
  sampleRate: 60,
  bufferSize: 50,
  onFlush: (data) => {
    // Send to analytics endpoint in production
    console.log(`Flushing ${data.length} performance samples`);
    // fetch('/api/perf', { method: 'POST', body: JSON.stringify(data) });
  }
});

function animate() {
  logger.beginFrame();
  renderer.render(scene, camera);
  logger.endFrame();
}

// Get summary on demand
window.addEventListener('beforeunload', () => {
  const summary = logger.getSummary();
  if (summary) {
    console.log('Session performance summary:', summary);
  }
  logger.flush();
});
```

## Best Practices

1. **Profile before optimizing** - Always measure to identify the actual bottleneck. A scene may be CPU-bound (too many draw calls), GPU-bound (too many triangles or complex shaders), or memory-bound.
2. **Use stats.js during development** - It is lightweight and provides immediate visual feedback about frame rate stability.
3. **Monitor `renderer.info` for leaks** - If geometry or texture counts increase over time without bound, you have a memory leak. Track these values and alert on growth.
4. **Use Chrome DevTools Performance tab for CPU profiling** - It reveals which JavaScript functions are consuming the most time and where long tasks block the main thread.
5. **Use Spector.js for WebGL-level debugging** - When you need to understand what is happening inside each draw call, Spector.js provides the deepest inspection.
6. **Establish frame budgets** - Divide your 16.67ms budget among systems (physics, animation, render) and track each separately.
7. **Test on target hardware** - Desktop performance profiles are meaningless for mobile targets. Always profile on the weakest supported device.

## Common Pitfalls

1. **Profiling in development mode** - Build tools in dev mode add overhead (hot reloading, source maps, unminified code). Always profile production builds.
2. **Ignoring garbage collection pauses** - GC pauses cause frame drops that do not appear as slow JavaScript. Look for periodic spikes in frame time.
3. **Measuring GPU time on the CPU** - `performance.now()` only measures CPU time. GPU work is asynchronous. Use WebGL timer queries or Spector.js for GPU timing.
4. **Not accounting for thermal throttling** - Mobile devices throttle CPU/GPU when hot. A scene that runs at 60fps initially may drop to 30fps after 2 minutes. Profile over extended periods.
5. **Over-relying on FPS** - FPS is a poor metric because it is non-linear. The difference between 60fps and 30fps (16.7ms gap) is much more noticeable than 120fps and 60fps (8.3ms gap). Use frame time (ms) instead.
6. **Forgetting to reset `renderer.info`** - By default, `renderer.info` resets automatically each frame in recent Three.js versions. But older versions may require manual reset.
7. **Profiling with DevTools open** - Having DevTools open (especially with the Performance tab recording) adds overhead. Be aware of the observer effect.

## Performance Considerations

- **stats.js overhead**: Negligible (~0.1ms per frame). Safe to leave in production behind a debug toggle.
- **renderer.info overhead**: Reading the info object is essentially free -- the data is already collected by the renderer.
- **Spector.js overhead**: Capturing a frame adds significant overhead (100ms+). Only use for debugging, never in production.
- **Performance.mark/measure overhead**: Chrome DevTools performance marks add ~0.01ms each. Acceptable for development profiling.
- **Heap snapshots**: Taking a heap snapshot in Chrome DevTools freezes the page for several seconds on large applications. Schedule during quiet moments.
- **Percentile metrics (p95, p99)**: These capture the worst-case experience. A scene with 60fps average but 100ms p99 frame time will feel janky. Track and optimize percentiles, not just averages.

## References

- [stats.js (GitHub)](https://github.com/mrdoob/stats.js/)
- [Spector.js (GitHub)](https://github.com/AurelienMusic/spector.js)
- [Three.js renderer.info](https://threejs.org/docs/#api/en/renderers/WebGLRenderer.info)
- [Chrome DevTools Performance Features](https://developer.chrome.com/docs/devtools/performance/)
- [Building Efficient Three.js Scenes (Codrops)](https://tympanus.net/codrops/2025/02/11/building-efficient-three-js-scenes-optimize-performance-while-maintaining-quality/)
- [Performance Tips (Three.js Journey)](https://threejs-journey.com/lessons/performance-tips)
- [r3f-perf (GitHub)](https://github.com/utsuboco/r3f-perf)

## Related Topics

- [Draw Call Optimization](./draw-call-optimization.md)
- [Instancing and Batching](./instancing-and-batching.md)
- [LOD and Culling](./lod-and-culling.md)
- [Caching Strategies](../12-asset-loading/caching-strategies.md)

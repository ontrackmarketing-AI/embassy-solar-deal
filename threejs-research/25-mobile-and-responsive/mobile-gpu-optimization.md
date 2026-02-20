# Mobile GPU Optimization for Three.js
> Category: 25 - Mobile and Responsive | Difficulty: Advanced | Three.js r170+

## Overview

Mobile GPUs operate under fundamentally different constraints than desktop GPUs. They have lower clock speeds, limited memory bandwidth, shared memory with the CPU, and strict thermal and power budgets. A Three.js scene that runs at 60fps on a desktop can easily drop to 15fps or below on a mid-range smartphone, leading to a poor user experience, excessive battery drain, and device thermal throttling.

Effective mobile optimization requires understanding GPU architecture tiers, managing draw calls and state changes, right-sizing textures, simplifying shaders, and adapting rendering quality based on device capabilities. Unlike desktop optimization which focuses on pushing visual quality higher, mobile optimization is about finding the minimum fidelity that delivers a good experience while staying within hardware limits.

This guide covers practical techniques for profiling and optimizing Three.js scenes on mobile devices, from high-level architectural decisions to specific shader and texture optimizations.

## Prerequisites

- Understanding of Three.js rendering pipeline
- Familiarity with `renderer.info` for performance metrics
- Basic knowledge of GPU rendering concepts (draw calls, fill rate, vertex processing)
- Understanding of texture formats and compression
- Experience running Three.js on mobile devices

## Core Concepts

### Mobile GPU Tiers

Mobile GPUs vary widely in capability. A useful classification:

**Tier 1 (Low-end):** Adreno 505, Mali-G52, PowerVR GE8100
- 1-2 shader cores, ~50 GFLOPS
- Max texture size: 2048x2048
- Practical limits: ~100 draw calls, ~50K triangles
- Target: 30fps

**Tier 2 (Mid-range):** Adreno 619, Mali-G57, Apple A13
- 4-6 shader cores, ~200 GFLOPS
- Max texture size: 4096x4096
- Practical limits: ~300 draw calls, ~200K triangles
- Target: 30-60fps

**Tier 3 (High-end):** Adreno 740, Mali-G715, Apple A17 Pro
- 6+ shader cores, ~1 TFLOPS
- Max texture size: 8192x8192
- Practical limits: ~500 draw calls, ~1M triangles
- Target: 60fps

### Device Capability Detection

Detect GPU tier at runtime to adapt rendering quality:

```javascript
class DeviceCapabilityDetector {
  constructor(renderer) {
    this.gl = renderer.getContext();
    this.capabilities = renderer.capabilities;
    this.info = this._detect();
  }

  _detect() {
    const gl = this.gl;

    // GPU info (may be masked by privacy settings)
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuRenderer = debugInfo
      ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
      : 'unknown';
    const gpuVendor = debugInfo
      ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL)
      : 'unknown';

    // Hardware limits
    const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const maxVertexAttribs = gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
    const maxVaryings = gl.getParameter(gl.MAX_VARYING_VECTORS);
    const maxFragUniforms = gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS);

    // Estimate tier
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const isLowEnd = maxTextureSize <= 4096 && isMobile;
    const memoryGB = navigator.deviceMemory || 4;

    let tier;
    if (!isMobile) tier = 3;
    else if (isLowEnd || memoryGB <= 2) tier = 1;
    else if (memoryGB <= 4) tier = 2;
    else tier = 3;

    return {
      gpuRenderer,
      gpuVendor,
      maxTextureSize,
      maxVertexAttribs,
      maxVaryings,
      maxFragUniforms,
      isMobile,
      memoryGB,
      tier,
      devicePixelRatio: window.devicePixelRatio || 1
    };
  }

  getQualitySettings() {
    switch (this.info.tier) {
      case 1:
        return {
          pixelRatio: 1,
          shadowMapSize: 512,
          maxTextureRes: 512,
          enableShadows: false,
          enablePostProcessing: false,
          antialias: false,
          maxDrawCalls: 100,
          particleCount: 100,
          geometryDetail: 'low'
        };
      case 2:
        return {
          pixelRatio: Math.min(window.devicePixelRatio, 1.5),
          shadowMapSize: 1024,
          maxTextureRes: 1024,
          enableShadows: true,
          enablePostProcessing: false,
          antialias: true,
          maxDrawCalls: 300,
          particleCount: 500,
          geometryDetail: 'medium'
        };
      case 3:
        return {
          pixelRatio: Math.min(window.devicePixelRatio, 2),
          shadowMapSize: 2048,
          maxTextureRes: 2048,
          enableShadows: true,
          enablePostProcessing: true,
          antialias: true,
          maxDrawCalls: 500,
          particleCount: 2000,
          geometryDetail: 'high'
        };
    }
  }
}
```

### devicePixelRatio Management

Modern phones have pixel ratios of 2-3x, meaning a 375px-wide screen renders at 750-1125 physical pixels. Rendering at full resolution multiplies the fragment shader workload by 4-9x:

```javascript
function setOptimalPixelRatio(renderer, tier) {
  const dpr = window.devicePixelRatio;

  // Clamp based on device tier
  const maxDpr = tier === 1 ? 1 : tier === 2 ? 1.5 : 2;
  const effectiveDpr = Math.min(dpr, maxDpr);

  renderer.setPixelRatio(effectiveDpr);
  return effectiveDpr;
}

// Dynamic pixel ratio: lower during interaction, raise when idle
class AdaptivePixelRatio {
  constructor(renderer, tier) {
    this.renderer = renderer;
    this.highDpr = Math.min(window.devicePixelRatio, tier >= 3 ? 2 : 1.5);
    this.lowDpr = Math.min(window.devicePixelRatio, 1);
    this.idleTimer = null;

    renderer.setPixelRatio(this.highDpr);
  }

  onInteractionStart() {
    clearTimeout(this.idleTimer);
    this.renderer.setPixelRatio(this.lowDpr);
  }

  onInteractionEnd() {
    this.idleTimer = setTimeout(() => {
      this.renderer.setPixelRatio(this.highDpr);
      // Re-render at high quality
    }, 200);
  }
}
```

### Draw Call Reduction

Each draw call involves CPU overhead for setting GPU state. Mobile GPUs are especially sensitive:

```javascript
// 1. Merge static geometry
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const geometries = staticMeshes.map(mesh => {
  const geo = mesh.geometry.clone();
  geo.applyMatrix4(mesh.matrixWorld);
  return geo;
});
const mergedGeo = mergeGeometries(geometries, false);
const mergedMesh = new THREE.Mesh(mergedGeo, sharedMaterial);
scene.add(mergedMesh);

// Result: N draw calls -> 1 draw call

// 2. Use InstancedMesh for repeated objects
const panelGeometry = new THREE.BoxGeometry(1.2, 0.05, 0.8);
const panelMaterial = new THREE.MeshStandardMaterial({ color: 0x1a237e });
const panelInstances = new THREE.InstancedMesh(panelGeometry, panelMaterial, 20);

const dummy = new THREE.Object3D();
for (let i = 0; i < 20; i++) {
  dummy.position.set(
    (i % 5) * 1.4 - 2.8,
    0.1,
    Math.floor(i / 5) * 1.0 - 1.5
  );
  dummy.rotation.x = -0.44;
  dummy.updateMatrix();
  panelInstances.setMatrixAt(i, dummy.matrix);
}
scene.add(panelInstances);
// Result: 20 draw calls -> 1 draw call

// 3. Use a texture atlas to share materials
// Instead of 10 materials with 10 textures -> 1 material with 1 atlas
```

### Texture Optimization

Textures consume the most GPU memory on mobile:

```javascript
// 1. Use compressed textures (KTX2 with Basis Universal)
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const ktx2Loader = new KTX2Loader()
  .setTranscoderPath('/libs/basis/')
  .detectSupport(renderer);

ktx2Loader.load('/textures/panel_diffuse.ktx2', (texture) => {
  material.map = texture;
  material.needsUpdate = true;
});

// 2. Resize textures based on device tier
function getTextureSize(baseSize, tier) {
  const scaleFactor = tier === 1 ? 0.25 : tier === 2 ? 0.5 : 1;
  return Math.max(64, baseSize * scaleFactor);
}

// 3. Generate mipmaps only when needed
texture.generateMipmaps = true; // default, uses more memory
// For UI textures or billboards viewed at a fixed distance:
texture.generateMipmaps = false;
texture.minFilter = THREE.LinearFilter;

// 4. Use power-of-two dimensions
// Good: 256, 512, 1024, 2048
// Bad: 300, 600, 1920 (wastes memory due to padding)
```

### Shader Complexity Limits

Mobile GPUs have limited ALU (arithmetic logic unit) throughput:

```glsl
// AVOID on mobile: complex per-pixel calculations
// This shader has too many texture lookups and math operations
vec3 color = vec3(0.0);
for (int i = 0; i < 8; i++) {
  color += texture2D(uTextures[i], vUv * float(i)).rgb; // 8 tex lookups
  color *= pow(dot(normal, lightDirs[i]), 32.0);         // expensive pow
}

// BETTER: simplified version for mobile
vec3 color = texture2D(uAlbedo, vUv).rgb;
float lighting = max(dot(normal, uLightDir), 0.0);
color *= lighting * uLightColor;
```

Specific shader guidelines for mobile:
- Avoid `pow()`, `exp()`, `log()` in fragment shaders where possible
- Minimize texture lookups per fragment (aim for 2-4 max)
- Avoid `discard` in fragment shaders (breaks GPU early-z optimization)
- Use `mediump` precision where full precision is not needed
- Avoid dynamic branching (if/else based on uniform values)

```glsl
// Precision hints for mobile
precision mediump float;   // Sufficient for most color calculations
precision highp float;     // Needed for position calculations and UV coordinates

// Use mediump for color calculations
mediump vec3 color = texture2D(uMap, vUv).rgb;
mediump float intensity = dot(vNormal, uLightDir);
```

### Battery and Thermal Throttling

Mobile devices reduce GPU clock speed when they overheat:

```javascript
class ThermalAwareRenderer {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.frameTimeHistory = [];
    this.maxHistoryLength = 60;
    this.qualityLevel = 1.0;
    this.throttled = false;
  }

  render() {
    const start = performance.now();
    this.renderer.render(this.scene, this.camera);
    const frameTime = performance.now() - start;

    this.frameTimeHistory.push(frameTime);
    if (this.frameTimeHistory.length > this.maxHistoryLength) {
      this.frameTimeHistory.shift();
    }

    // Detect thermal throttling: frame time suddenly increases
    if (this.frameTimeHistory.length >= 30) {
      const recent = this.frameTimeHistory.slice(-10);
      const older = this.frameTimeHistory.slice(-30, -10);
      const recentAvg = recent.reduce((a, b) => a + b) / recent.length;
      const olderAvg = older.reduce((a, b) => a + b) / older.length;

      if (recentAvg > olderAvg * 1.5 && !this.throttled) {
        this.throttled = true;
        this._reduceQuality();
      }
    }
  }

  _reduceQuality() {
    this.qualityLevel = Math.max(0.5, this.qualityLevel - 0.1);

    // Reduce pixel ratio
    const dpr = Math.max(1, window.devicePixelRatio * this.qualityLevel);
    this.renderer.setPixelRatio(dpr);

    // Reduce shadow map size
    this.scene.traverse((obj) => {
      if (obj.isLight && obj.shadow) {
        const size = Math.max(256, obj.shadow.mapSize.x * this.qualityLevel);
        obj.shadow.mapSize.set(size, size);
        if (obj.shadow.map) {
          obj.shadow.map.dispose();
          obj.shadow.map = null;
        }
      }
    });

    console.log(`Quality reduced to ${(this.qualityLevel * 100).toFixed(0)}%`);
  }
}
```

### On-Demand Rendering

Continuous rendering at 60fps drains battery even when nothing changes:

```javascript
class OnDemandRenderer {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.needsRender = true;
    this.animating = false;
    this.rafId = null;

    // Render when controls change
    this.onNeedsRender = () => { this.needsRender = true; };
  }

  // Call when something changes (user interaction, data update)
  invalidate() {
    this.needsRender = true;
    if (!this.animating) {
      this._renderOnce();
    }
  }

  // Start continuous rendering (during animations)
  startAnimation() {
    this.animating = true;
    this._loop();
  }

  // Stop continuous rendering (animation complete)
  stopAnimation() {
    this.animating = false;
    cancelAnimationFrame(this.rafId);
    // Do one final render
    this._renderOnce();
  }

  _renderOnce() {
    if (this.needsRender) {
      this.renderer.render(this.scene, this.camera);
      this.needsRender = false;
    }
  }

  _loop() {
    if (!this.animating) return;
    this.rafId = requestAnimationFrame(() => this._loop());
    this.renderer.render(this.scene, this.camera);
  }
}

// Usage with OrbitControls
const onDemand = new OnDemandRenderer(renderer, scene, camera);
controls.addEventListener('change', () => onDemand.invalidate());
window.addEventListener('resize', () => onDemand.invalidate());
```

## Complete Code Examples

### Example 1: Adaptive Quality Scene

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

class AdaptiveQualityScene {
  constructor(container) {
    // Renderer with mobile-aware settings
    this.renderer = new THREE.WebGLRenderer({
      antialias: false, // Enable later if device supports it
      powerPreference: 'high-performance',
      stencil: false,
      depth: true
    });

    // Detect capabilities and set quality
    this.detector = new DeviceCapabilityDetector(this.renderer);
    this.quality = this.detector.getQualitySettings();

    // Apply quality settings
    this.renderer.setPixelRatio(this.quality.pixelRatio);
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = this.quality.enableShadows;
    if (this.quality.enableShadows) {
      this.renderer.shadowMap.type = THREE.BasicShadowMap; // Fastest
    }
    container.appendChild(this.renderer.domElement);

    // Scene setup
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      60, container.clientWidth / container.clientHeight, 0.1, 100
    );
    this.camera.position.set(0, 5, 10);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.detector.info.isMobile;

    this._createOptimizedScene();
    this._animate();

    console.log(`Device tier: ${this.detector.info.tier}, GPU: ${this.detector.info.gpuRenderer}`);
  }

  _createOptimizedScene() {
    // Lighting: fewer lights on low-end
    this.scene.add(new THREE.AmbientLight(0x666666, 1));

    const sunLight = new THREE.DirectionalLight(0xffffff, 2);
    sunLight.position.set(5, 10, 5);
    if (this.quality.enableShadows) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(this.quality.shadowMapSize, this.quality.shadowMapSize);
      sunLight.shadow.camera.near = 0.5;
      sunLight.shadow.camera.far = 30;
    }
    this.scene.add(sunLight);

    // Solar panels: use instancing for efficiency
    const panelGeo = this._createPanelGeometry();
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x1a237e,
      metalness: 0.3,
      roughness: 0.7
    });

    const panelCount = 20;
    const panels = new THREE.InstancedMesh(panelGeo, panelMat, panelCount);
    panels.castShadow = this.quality.enableShadows;
    panels.receiveShadow = this.quality.enableShadows;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < panelCount; i++) {
      dummy.position.set(
        (i % 5) * 1.4 - 2.8,
        0.1,
        Math.floor(i / 5) * 1.0 - 1.5
      );
      dummy.rotation.x = -0.44;
      dummy.updateMatrix();
      panels.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(panels);

    // Ground: simple plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.MeshStandardMaterial({ color: 0x888888 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = this.quality.enableShadows;
    this.scene.add(ground);
  }

  _createPanelGeometry() {
    const detail = this.quality.geometryDetail;
    // Fewer segments on lower-end devices
    const widthSegs = detail === 'low' ? 1 : detail === 'medium' ? 2 : 4;
    return new THREE.BoxGeometry(1.2, 0.05, 0.8, widthSegs, 1, widthSegs);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
```

### Example 2: FPS Monitor with Auto-Downgrade

```javascript
class FPSMonitor {
  constructor(renderer, targetFPS = 30) {
    this.renderer = renderer;
    this.targetFPS = targetFPS;
    this.targetFrameTime = 1000 / targetFPS;
    this.frameTimes = [];
    this.sampleSize = 60;
    this.lastTime = performance.now();
    this.qualityLevel = 1.0;
    this.callbacks = {};
  }

  on(event, cb) {
    this.callbacks[event] = cb;
  }

  tick() {
    const now = performance.now();
    const frameTime = now - this.lastTime;
    this.lastTime = now;

    this.frameTimes.push(frameTime);
    if (this.frameTimes.length > this.sampleSize) {
      this.frameTimes.shift();
    }

    // Check every second
    if (this.frameTimes.length >= this.sampleSize) {
      const avgFrameTime = this.frameTimes.reduce((a, b) => a + b) / this.frameTimes.length;
      const currentFPS = 1000 / avgFrameTime;

      if (currentFPS < this.targetFPS * 0.85 && this.qualityLevel > 0.3) {
        // Performance is below target, downgrade
        this.qualityLevel = Math.max(0.3, this.qualityLevel - 0.15);
        this.callbacks.downgrade?.(this.qualityLevel);
        this.frameTimes = []; // Reset after quality change
      } else if (currentFPS > this.targetFPS * 1.1 && this.qualityLevel < 1.0) {
        // Performance is above target, try upgrading
        this.qualityLevel = Math.min(1.0, this.qualityLevel + 0.05);
        this.callbacks.upgrade?.(this.qualityLevel);
        this.frameTimes = [];
      }
    }
  }

  getCurrentFPS() {
    if (this.frameTimes.length === 0) return 0;
    const avg = this.frameTimes.reduce((a, b) => a + b) / this.frameTimes.length;
    return Math.round(1000 / avg);
  }
}

// Usage
const fpsMonitor = new FPSMonitor(renderer, 30);

fpsMonitor.on('downgrade', (level) => {
  console.log(`Downgrading quality to ${(level * 100).toFixed(0)}%`);
  renderer.setPixelRatio(Math.max(1, window.devicePixelRatio * level));

  // Reduce particle count
  if (level < 0.5) {
    particleSystem.visible = false;
  }

  // Disable shadows
  if (level < 0.4) {
    renderer.shadowMap.enabled = false;
  }
});

fpsMonitor.on('upgrade', (level) => {
  console.log(`Upgrading quality to ${(level * 100).toFixed(0)}%`);
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio * level));

  if (level >= 0.5) {
    particleSystem.visible = true;
  }
  if (level >= 0.6) {
    renderer.shadowMap.enabled = true;
  }
});

function animate() {
  requestAnimationFrame(animate);
  fpsMonitor.tick();
  renderer.render(scene, camera);
}
```

### Example 3: LOD (Level of Detail) Manager

```javascript
import * as THREE from 'three';

class MobileLODManager {
  constructor(camera) {
    this.camera = camera;
    this.lodGroups = [];
  }

  createLODObject(highGeo, medGeo, lowGeo, material, distances = [5, 15, 30]) {
    const lod = new THREE.LOD();

    lod.addLevel(new THREE.Mesh(highGeo, material), distances[0]);
    lod.addLevel(new THREE.Mesh(medGeo, material), distances[1]);
    lod.addLevel(new THREE.Mesh(lowGeo, material), distances[2]);

    this.lodGroups.push(lod);
    return lod;
  }

  update() {
    this.lodGroups.forEach(lod => lod.update(this.camera));
  }
}

// Usage: Create LOD versions of solar panels
const lodManager = new MobileLODManager(camera);

const highDetailPanel = new THREE.BoxGeometry(1.2, 0.05, 0.8, 4, 1, 4);
const medDetailPanel = new THREE.BoxGeometry(1.2, 0.05, 0.8, 2, 1, 2);
const lowDetailPanel = new THREE.BoxGeometry(1.2, 0.05, 0.8, 1, 1, 1);

const panelMat = new THREE.MeshStandardMaterial({ color: 0x1a237e });

for (let i = 0; i < 20; i++) {
  const lod = lodManager.createLODObject(
    highDetailPanel, medDetailPanel, lowDetailPanel,
    panelMat
  );
  lod.position.set(
    (i % 5) * 1.4 - 2.8,
    0.1,
    Math.floor(i / 5) * 1.0 - 1.5
  );
  scene.add(lod);
}

// In animation loop
function animate() {
  requestAnimationFrame(animate);
  lodManager.update();
  renderer.render(scene, camera);
}
```

## Best Practices

1. **Profile on real devices.** DevTools device emulation does not replicate mobile GPU limitations. Test on actual low-end and mid-range phones.

2. **Set `powerPreference: 'high-performance'`** in the WebGLRenderer constructor to request the discrete GPU on devices with multiple GPUs.

3. **Clamp devicePixelRatio to 2 maximum.** Rendering at 3x DPR costs 2.25x more fragments than 2x, with minimal visual improvement. Use `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`.

4. **Use InstancedMesh for repeated objects.** 20 individual meshes = 20 draw calls. 20 instances in one InstancedMesh = 1 draw call.

5. **Prefer `MeshLambertMaterial` over `MeshStandardMaterial` on low-end devices.** Lambert shading is much cheaper and often indistinguishable on small mobile screens.

6. **Use KTX2 compressed textures.** Basis Universal transcodes to the native GPU format (ETC2, ASTC, BC7), reducing memory and bandwidth by 4-8x compared to PNG/JPEG.

7. **Implement on-demand rendering.** Do not call `requestAnimationFrame` continuously when nothing is animating. Render only when the scene changes.

8. **Dispose resources properly.** Mobile devices have limited memory. Call `geometry.dispose()`, `material.dispose()`, and `texture.dispose()` when objects are no longer needed.

## Common Pitfalls

1. **Ignoring fill rate.** Mobile GPUs have limited fragment throughput. A full-screen post-processing effect on a 3x DPR device processes 9 million fragments per pass. This is often the bottleneck, not vertex count.

2. **Too many lights.** Each additional light multiplies fragment shader cost. On mobile, use 1-2 lights maximum, or bake lighting into textures.

3. **Shadow maps on low-end devices.** Shadow mapping doubles the render passes. Disable shadows on tier-1 devices or use pre-baked shadow textures.

4. **Loading 4K textures on phones.** A 4096x4096 RGBA texture uses 64MB of GPU memory. On a phone with 2GB total memory, this is excessive. Cap textures at 1024x1024 for tier-1-2 devices.

5. **Not using frustum culling.** Three.js performs frustum culling by default, but it checks `object.frustumCulled` which defaults to `true`. Verify you have not disabled it accidentally.

6. **Creating geometry in the render loop.** Geometry creation involves CPU allocation and GPU upload. Create all geometry at startup and reuse it.

7. **Using `THREE.LinearEncoding` with sRGB textures.** This forces per-pixel gamma correction in the fragment shader. Use `renderer.outputColorSpace = THREE.SRGBColorSpace` and properly tagged textures instead.

## Performance Considerations

- **Monitor `renderer.info.render.calls`** for draw call count. Aim for under 100 on tier-1 devices, under 300 on tier-2.

- **Monitor `renderer.info.render.triangles`** for total triangle count. Keep under 50K on tier-1, 200K on tier-2.

- **Batch your `renderer.info` resets.** Call `renderer.info.reset()` at the start of each frame to get per-frame metrics.

- **Use `renderer.info.memory`** to track texture and geometry memory usage. Mobile browsers may silently lose context when memory is exceeded.

- **WebGL context loss is more common on mobile.** Handle the `webglcontextlost` and `webglcontextrestored` events to recover gracefully:
  ```javascript
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    cancelAnimationFrame(rafId);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    initializeScene(); // Recreate resources
    animate();
  });
  ```

## References

- [Building Efficient Three.js Scenes (Codrops)](https://tympanus.net/codrops/2025/02/11/building-efficient-three-js-scenes-optimize-performance-while-maintaining-quality/)
- [Optimizing Three.js for Mobile (MoldStud)](https://moldstud.com/articles/p-optimizing-three-js-for-mobile-platforms-tips-and-tricks)
- [Draw Calls: The Silent Killer (Three.js Roadmap)](https://threejsroadmap.com/blog/draw-calls-the-silent-killer)
- [R3F Scaling Performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance)
- [Three.js Performance on Mobile (CoderLegion)](https://coderlegion.com/4191/performance-of-three-mobile-devices-and-lower-end-hardware-for-games-and-creative-resumes)
- [Texture Optimization Techniques (MoldStud)](https://moldstud.com/articles/p-top-texture-optimization-techniques-for-boosting-threejs-application-performance)
- [WebGL vs WebGPU Performance (Three.js Roadmap)](https://threejsroadmap.com/blog/webgl-vs-webgpu-explained)

## Related Topics

- [Touch Gesture Handling](./touch-gesture-handling.md) - Touch interaction for mobile
- [Responsive 3D Layouts](./responsive-3d-layouts.md) - Adapting layout to screen size
- [Performance Optimization](../14-performance-optimization/) - General optimization techniques
- [Reduced Motion Support](../24-accessibility/reduced-motion-support.md) - Motion reduction also improves performance

# Responsive 3D Layouts for Three.js
> Category: 25 - Mobile and Responsive | Difficulty: Intermediate | Three.js r170+

## Overview

Responsive design for Three.js goes beyond simply resizing the canvas. A truly responsive 3D experience adapts camera field of view, object positions, scene complexity, and interaction patterns based on viewport size, device type, and orientation. A solar installation viewer that shows 20 panels in a wide desktop view might need to zoom into a group of 5 on a phone, swap mouse orbit controls for touch gestures, and reduce post-processing effects to maintain frame rate.

Traditional web responsive design uses CSS media queries and flexible layouts. Three.js scenes exist inside a canvas element that does not respond to CSS layout rules for its internal content. All adaptation must be handled programmatically: listening for resize events, recalculating camera parameters, repositioning objects, and potentially swapping entire scene configurations based on breakpoints.

This guide covers canvas sizing strategies, camera aspect ratio handling, breakpoint-based scene variations, dynamic quality adjustment, and techniques for creating scenes that work across desktop monitors, tablets, and mobile phones.

## Prerequisites

- Understanding of CSS layout and responsive web design
- Familiarity with Three.js camera types (Perspective, Orthographic)
- Knowledge of Three.js renderer sizing (`setSize`, `setPixelRatio`)
- Understanding of viewport units, media queries, and CSS container queries
- Basic knowledge of mobile device capabilities and limitations

## Core Concepts

### Canvas Sizing Strategies

There are several approaches to sizing the Three.js canvas:

**Full-page canvas:**
```css
body { margin: 0; overflow: hidden; }
canvas { display: block; }
```

```javascript
renderer.setSize(window.innerWidth, window.innerHeight);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
```

**Container-bound canvas:**
```css
.viewer-container {
  width: 100%;
  max-width: 1200px;
  aspect-ratio: 16 / 9;
  margin: 0 auto;
}
```

```javascript
const container = document.querySelector('.viewer-container');

function resizeToContainer() {
  const width = container.clientWidth;
  const height = container.clientHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

// ResizeObserver is more reliable than window resize for container-bound canvases
const resizeObserver = new ResizeObserver(resizeToContainer);
resizeObserver.observe(container);
```

**Fixed aspect ratio canvas:**
```javascript
function resizeWithFixedAspect(targetAspect = 16 / 9) {
  const containerWidth = container.clientWidth;
  const containerHeight = container.clientHeight;
  const containerAspect = containerWidth / containerHeight;

  let width, height;
  if (containerAspect > targetAspect) {
    // Container is wider than target: letterbox (bars on sides)
    height = containerHeight;
    width = height * targetAspect;
  } else {
    // Container is taller than target: pillarbox (bars top/bottom)
    width = containerWidth;
    height = width / targetAspect;
  }

  camera.aspect = targetAspect;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}
```

### Camera Adaptation

The camera's field of view and position must adapt to different aspect ratios:

```javascript
class ResponsiveCamera {
  constructor(options = {}) {
    this.baseFOV = options.fov || 60;
    this.baseDistance = options.distance || 10;
    this.target = options.target || new THREE.Vector3();

    this.camera = new THREE.PerspectiveCamera(this.baseFOV, 1, 0.1, 100);
    this.camera.position.copy(options.position || new THREE.Vector3(0, 5, 10));
    this.camera.lookAt(this.target);
  }

  update(width, height) {
    const aspect = width / height;
    this.camera.aspect = aspect;

    if (aspect < 1) {
      // Portrait mode: widen FOV to show more vertically
      // This prevents the scene from being cropped on narrow screens
      this.camera.fov = this.baseFOV / aspect;
      this.camera.fov = Math.min(this.camera.fov, 100); // Cap FOV
    } else {
      this.camera.fov = this.baseFOV;
    }

    this.camera.updateProjectionMatrix();
  }

  // Alternative: keep content visible by moving camera back on narrow screens
  updateWithDistance(width, height) {
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = this.baseFOV;

    if (aspect < 1) {
      // Move camera further back on narrow screens
      const scaleFactor = 1 / aspect;
      const direction = this.camera.position.clone().sub(this.target).normalize();
      this.camera.position.copy(this.target).addScaledVector(
        direction, this.baseDistance * scaleFactor
      );
    } else {
      const direction = this.camera.position.clone().sub(this.target).normalize();
      this.camera.position.copy(this.target).addScaledVector(
        direction, this.baseDistance
      );
    }

    this.camera.updateProjectionMatrix();
  }
}
```

### Breakpoint System for 3D Scenes

Define breakpoints that trigger scene layout changes:

```javascript
class SceneBreakpoints {
  constructor() {
    this.breakpoints = {
      mobile: { maxWidth: 480 },
      tablet: { maxWidth: 1024 },
      desktop: { maxWidth: Infinity }
    };
    this.currentBreakpoint = null;
    this.callbacks = {};
  }

  getBreakpoint(width) {
    if (width <= this.breakpoints.mobile.maxWidth) return 'mobile';
    if (width <= this.breakpoints.tablet.maxWidth) return 'tablet';
    return 'desktop';
  }

  on(breakpoint, callback) {
    if (!this.callbacks[breakpoint]) {
      this.callbacks[breakpoint] = [];
    }
    this.callbacks[breakpoint].push(callback);
  }

  check(width) {
    const newBreakpoint = this.getBreakpoint(width);
    if (newBreakpoint !== this.currentBreakpoint) {
      this.currentBreakpoint = newBreakpoint;
      const cbs = this.callbacks[newBreakpoint] || [];
      cbs.forEach(cb => cb(width));
    }
  }
}

// Usage
const breakpoints = new SceneBreakpoints();

breakpoints.on('mobile', () => {
  // Simplify scene for mobile
  camera.fov = 75;
  camera.updateProjectionMatrix();
  detailObjects.forEach(obj => { obj.visible = false; });
  scene.fog = null; // Remove fog for performance
  renderer.setPixelRatio(1);
});

breakpoints.on('tablet', () => {
  camera.fov = 65;
  camera.updateProjectionMatrix();
  detailObjects.forEach(obj => { obj.visible = true; });
  scene.fog = new THREE.Fog(0x000000, 20, 50);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
});

breakpoints.on('desktop', () => {
  camera.fov = 60;
  camera.updateProjectionMatrix();
  detailObjects.forEach(obj => { obj.visible = true; });
  scene.fog = new THREE.Fog(0x000000, 30, 80);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

window.addEventListener('resize', () => {
  breakpoints.check(window.innerWidth);
});
breakpoints.check(window.innerWidth); // Initial check
```

### Orientation Handling

Device orientation changes require scene adaptation:

```javascript
class OrientationHandler {
  constructor(camera, renderer, scene) {
    this.camera = camera;
    this.renderer = renderer;
    this.scene = scene;
    this.isPortrait = window.innerHeight > window.innerWidth;

    // Use screen orientation API when available
    if (screen.orientation) {
      screen.orientation.addEventListener('change', () => this._onOrientationChange());
    }
    // Fallback to resize
    window.addEventListener('resize', () => {
      const newPortrait = window.innerHeight > window.innerWidth;
      if (newPortrait !== this.isPortrait) {
        this.isPortrait = newPortrait;
        this._onOrientationChange();
      }
    });
  }

  _onOrientationChange() {
    if (this.isPortrait) {
      this._setupPortrait();
    } else {
      this._setupLandscape();
    }
  }

  _setupPortrait() {
    // Stack UI elements vertically
    // Move camera to show scene from a higher angle for better visibility
    this.camera.position.set(0, 8, 6);
    this.camera.fov = 70;
    this.camera.updateProjectionMatrix();
  }

  _setupLandscape() {
    // Use horizontal layout
    // Standard camera position
    this.camera.position.set(0, 5, 10);
    this.camera.fov = 60;
    this.camera.updateProjectionMatrix();
  }
}
```

### Dynamic Quality Settings

Adjust rendering quality based on screen size and device capabilities:

```javascript
class DynamicQualityManager {
  constructor(renderer, detector) {
    this.renderer = renderer;
    this.detector = detector;
  }

  applyForViewport(width, height) {
    const pixelCount = width * height * (window.devicePixelRatio || 1) ** 2;
    const tier = this.detector.info.tier;

    // Adapt shadow map resolution
    if (renderer.shadowMap.enabled) {
      if (pixelCount > 4_000_000) {
        // Large viewport: need higher shadow resolution
        this._setShadowMapSize(tier >= 3 ? 2048 : 1024);
      } else {
        this._setShadowMapSize(tier >= 2 ? 1024 : 512);
      }
    }

    // Adapt post-processing resolution
    if (this.composer) {
      const scale = tier === 1 ? 0.5 : tier === 2 ? 0.75 : 1.0;
      this.composer.setSize(width * scale, height * scale);
    }
  }

  _setShadowMapSize(size) {
    this.renderer.shadowMap.needsUpdate = true;
  }
}
```

### CSS Container Queries for 3D Embeds

When embedding Three.js in a layout, CSS container queries can inform the JavaScript about available space:

```css
.viewer-wrapper {
  container-type: inline-size;
  container-name: viewer;
  width: 100%;
}

/* Show/hide overlay controls based on container width */
@container viewer (max-width: 500px) {
  .viewer-controls-full { display: none; }
  .viewer-controls-compact { display: flex; }
}

@container viewer (min-width: 501px) {
  .viewer-controls-full { display: flex; }
  .viewer-controls-compact { display: none; }
}
```

```javascript
// JavaScript responds to container size, not window size
const container = document.querySelector('.viewer-wrapper');
const resizeObserver = new ResizeObserver(entries => {
  for (const entry of entries) {
    const { width, height } = entry.contentRect;
    updateScene(width, height);
  }
});
resizeObserver.observe(container);
```

## Complete Code Examples

### Example 1: Full Responsive Three.js Application

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

class ResponsiveSolarViewer {
  constructor(container) {
    this.container = container;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    container.appendChild(this.renderer.domElement);

    // Responsive camera
    this.responsiveCamera = new ResponsiveCamera({
      fov: 60,
      distance: 10,
      position: new THREE.Vector3(0, 5, 10)
    });
    this.camera = this.responsiveCamera.camera;

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87CEEB);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;

    // Breakpoints
    this.breakpoints = new SceneBreakpoints();
    this._setupBreakpoints();

    // Build scene
    this._createScene();

    // Resize handling
    this.resizeObserver = new ResizeObserver(() => this._onResize());
    this.resizeObserver.observe(container);
    this._onResize();

    // Orientation
    this.orientationHandler = new OrientationHandler(
      this.camera, this.renderer, this.scene
    );

    this._animate();
  }

  _setupBreakpoints() {
    this.breakpoints.on('mobile', () => {
      // Show fewer panels, larger text, simplified controls
      this._setVisiblePanelCount(8);
      this.controls.enablePan = false;
      this.controls.minDistance = 3;
      this.controls.maxDistance = 15;
      this.renderer.shadowMap.enabled = false;
    });

    this.breakpoints.on('tablet', () => {
      this._setVisiblePanelCount(16);
      this.controls.enablePan = true;
      this.controls.minDistance = 2;
      this.controls.maxDistance = 25;
      this.renderer.shadowMap.enabled = true;
    });

    this.breakpoints.on('desktop', () => {
      this._setVisiblePanelCount(20);
      this.controls.enablePan = true;
      this.controls.minDistance = 2;
      this.controls.maxDistance = 40;
      this.renderer.shadowMap.enabled = true;
    });
  }

  _createScene() {
    // Lighting
    this.scene.add(new THREE.AmbientLight(0x404040, 1));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(10, 15, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    this.scene.add(sun);

    // Roof
    const roof = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 10),
      new THREE.MeshStandardMaterial({ color: 0xcccccc })
    );
    roof.rotation.x = -Math.PI / 2;
    roof.receiveShadow = true;
    this.scene.add(roof);

    // Solar panels
    this.panels = [];
    const panelGeo = new THREE.BoxGeometry(1.2, 0.05, 0.8);
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x1a237e, metalness: 0.3, roughness: 0.7
    });

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        const panel = new THREE.Mesh(panelGeo, panelMat.clone());
        panel.position.set(r * 1.4 - 2.1, 0.15, c * 1.0 - 2.0);
        panel.rotation.x = -0.44;
        panel.castShadow = true;
        panel.receiveShadow = true;
        panel.userData.index = r * 5 + c;
        this.scene.add(panel);
        this.panels.push(panel);
      }
    }
  }

  _setVisiblePanelCount(count) {
    this.panels.forEach((panel, i) => {
      panel.visible = i < count;
    });
  }

  _onResize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    if (width === 0 || height === 0) return;

    this.responsiveCamera.update(width, height);
    this.renderer.setSize(width, height);
    this.breakpoints.check(width);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.resizeObserver.disconnect();
    this.renderer.dispose();
  }
}

// Usage
const container = document.getElementById('viewer');
const viewer = new ResponsiveSolarViewer(container);
```

### Example 2: Mobile vs Desktop Scene Variants

```javascript
class SceneVariantManager {
  constructor(scene) {
    this.scene = scene;
    this.desktopGroup = new THREE.Group();
    this.mobileGroup = new THREE.Group();
    this.sharedGroup = new THREE.Group();

    scene.add(this.sharedGroup);
    scene.add(this.desktopGroup);
    scene.add(this.mobileGroup);

    this.currentVariant = null;
  }

  addDesktopOnly(object) {
    this.desktopGroup.add(object);
  }

  addMobileOnly(object) {
    this.mobileGroup.add(object);
  }

  addShared(object) {
    this.sharedGroup.add(object);
  }

  setVariant(variant) {
    if (variant === this.currentVariant) return;
    this.currentVariant = variant;

    if (variant === 'mobile') {
      this.desktopGroup.visible = false;
      this.mobileGroup.visible = true;
    } else {
      this.desktopGroup.visible = true;
      this.mobileGroup.visible = false;
    }
  }
}

// Usage
const variants = new SceneVariantManager(scene);

// Shared: basic solar panel array (always visible)
const panelArray = createPanelArray(20);
variants.addShared(panelArray);

// Desktop only: detailed environment
const trees = createTreeLine(10);
const detailedRoof = createDetailedRoofModel();
const particleEffects = createSunRayParticles();
variants.addDesktopOnly(trees);
variants.addDesktopOnly(detailedRoof);
variants.addDesktopOnly(particleEffects);

// Mobile only: simplified environment
const simpleRoof = new THREE.Mesh(
  new THREE.PlaneGeometry(15, 12),
  new THREE.MeshBasicMaterial({ color: 0xaaaaaa })
);
simpleRoof.rotation.x = -Math.PI / 2;
variants.addMobileOnly(simpleRoof);

// Mobile: simplified info overlay
const mobileInfoPanel = createMobileInfoPanel();
variants.addMobileOnly(mobileInfoPanel);

// Switch based on viewport
window.addEventListener('resize', () => {
  variants.setVariant(window.innerWidth <= 768 ? 'mobile' : 'desktop');
});
variants.setVariant(window.innerWidth <= 768 ? 'mobile' : 'desktop');
```

### Example 3: Responsive UI Overlays for 3D Scenes

```javascript
class ResponsiveUIOverlay {
  constructor(container, scene, camera) {
    this.container = container;
    this.scene = scene;
    this.camera = camera;

    this.overlay = document.createElement('div');
    this.overlay.className = 'scene-overlay';
    this.overlay.style.cssText = `
      position: absolute; top: 0; left: 0; right: 0; bottom: 0;
      pointer-events: none; overflow: hidden;
    `;
    container.appendChild(this.overlay);

    this.labels = [];
    this._setupResponsiveStyles();
  }

  _setupResponsiveStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .scene-label {
        position: absolute;
        background: rgba(0, 0, 0, 0.75);
        color: white;
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 14px;
        font-family: system-ui;
        white-space: nowrap;
        pointer-events: auto;
        cursor: pointer;
        transition: opacity 0.2s;
      }
      @media (max-width: 480px) {
        .scene-label {
          font-size: 11px;
          padding: 2px 6px;
        }
      }
      @media (max-width: 768px) {
        .scene-label.secondary {
          display: none;
        }
      }
    `;
    document.head.appendChild(style);
  }

  addLabel(threeObject, text, options = {}) {
    const label = document.createElement('div');
    label.className = `scene-label ${options.priority || 'primary'}`;
    label.textContent = text;

    if (options.onClick) {
      label.addEventListener('click', options.onClick);
    }

    this.overlay.appendChild(label);
    this.labels.push({ element: label, object: threeObject, offset: options.offset || new THREE.Vector3() });
    return label;
  }

  update() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.labels.forEach(({ element, object, offset }) => {
      const position = object.position.clone().add(offset);
      position.project(this.camera);

      // Check if behind camera
      if (position.z > 1) {
        element.style.display = 'none';
        return;
      }

      const x = (position.x * 0.5 + 0.5) * width;
      const y = (-position.y * 0.5 + 0.5) * height;

      // Check if within viewport
      if (x < -50 || x > width + 50 || y < -50 || y > height + 50) {
        element.style.display = 'none';
        return;
      }

      element.style.display = 'block';
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
      element.style.transform = 'translate(-50%, -100%)';
    });
  }
}

// Usage
const uiOverlay = new ResponsiveUIOverlay(container, scene, camera);

// Primary labels always visible
uiOverlay.addLabel(panels[0], 'Array A - 5kW', { priority: 'primary' });
uiOverlay.addLabel(inverter, 'Inverter', { priority: 'primary' });

// Secondary labels hidden on mobile
uiOverlay.addLabel(conduit, 'DC Conduit', { priority: 'secondary' });
uiOverlay.addLabel(meter, 'Net Meter', { priority: 'secondary' });

// Update in animation loop
function animate() {
  requestAnimationFrame(animate);
  uiOverlay.update();
  renderer.render(scene, camera);
}
```

## Best Practices

1. **Use `ResizeObserver` instead of the window resize event.** ResizeObserver fires when the container size changes, which handles cases that window resize misses (sidebar toggle, accordion expand, CSS transitions).

2. **Debounce resize handling for heavy operations.** Camera updates are cheap, but rebuilding scene geometry on resize should be debounced to prevent thrashing:
   ```javascript
   let resizeTimeout;
   resizeObserver.observe(container);
   function onResize() {
     // Immediate: camera and renderer size
     updateCameraAndRenderer();
     // Debounced: scene layout changes
     clearTimeout(resizeTimeout);
     resizeTimeout = setTimeout(updateSceneLayout, 200);
   }
   ```

3. **Adjust FOV for portrait mode.** On narrow screens, increasing FOV prevents content from being cropped. A good formula: `fov = baseFOV * Math.max(1, 1 / aspect)`.

4. **Use visibility instead of adding/removing objects.** `object.visible = false` is cheaper than `scene.remove(object)` and does not trigger garbage collection.

5. **Design mobile-first.** Start with the simplest scene that works on mobile, then progressively enhance for larger screens. This ensures the base experience is always performant.

6. **Test with browser DevTools device mode.** Chrome's device toolbar lets you test different viewport sizes and pixel ratios quickly, though it does not simulate GPU limitations.

7. **Account for browser chrome.** On mobile, browser address bars and toolbars resize the viewport. Use CSS `100dvh` (dynamic viewport height) or listen for visual viewport changes.

## Common Pitfalls

1. **Not updating the camera projection matrix.** After changing `camera.aspect` or `camera.fov`, you must call `camera.updateProjectionMatrix()`. Forgetting this causes stretched or squished rendering.

2. **Using `window.innerWidth` for container-bound canvases.** If the canvas is inside a layout, its container size may differ from the window size. Always measure the container with `clientWidth`/`clientHeight`.

3. **Setting renderer size with CSS instead of JavaScript.** CSS `width`/`height` on the canvas changes its display size but not its internal resolution. Always use `renderer.setSize()` which sets both.

4. **Not handling zero-size containers.** When a container is hidden (display:none) or collapsed, its dimensions are 0. Dividing by zero in aspect ratio calculation produces NaN. Guard against this.

5. **Forgetting `renderer.setPixelRatio()` on resize.** If the window moves between displays with different DPRs (common on macOS), the pixel ratio may change.

6. **Not accounting for safe areas on modern phones.** Phones with notches or rounded corners have safe area insets. Use `env(safe-area-inset-*)` CSS variables to avoid placing interactive elements under these obstructions.

## Performance Considerations

- **Resize events can fire rapidly.** During window drag-resizing, the resize event fires hundreds of times. Use `requestAnimationFrame` to throttle renderer updates to once per frame.

- **Container size changes trigger layout reflow.** Reading `clientWidth`/`clientHeight` forces a synchronous layout calculation. Cache these values and avoid reading them multiple times per frame.

- **Breakpoint transitions should be instant.** When switching between mobile and desktop scene variants, avoid heavy operations. Pre-create both variants and toggle visibility.

- **Responsive labels project 3D positions to 2D every frame.** For scenes with many labels, this involves matrix multiplication per label. Batch the `project()` calls and skip labels for off-screen objects.

- **Avoid recreating the renderer on resize.** The `WebGLRenderer` constructor is expensive. Call `renderer.setSize()` to resize the existing renderer, never create a new one.

## References

- [Three.js Responsive Design (Fundamentals)](https://threejsfundamentals.org/threejs/lessons/threejs-responsive.html)
- [Making Scenes Responsive (Discover Three.js)](https://discoverthreejs.com/book/first-steps/responsive-design/)
- [Fullscreen and Resizing (Three.js Journey)](https://threejs-journey.com/lessons/fullscreen-and-resizing)
- [Creating Responsive Three.js Scenes (MoldStud)](https://moldstud.com/articles/p-creating-responsive-threejs-scenes-for-mobile-devices-a-complete-guide)
- [Responsive Design (TutorialsPoint)](https://www.tutorialspoint.com/threejs/threejs_responsive_design.htm)
- [R3F Fixed Aspect Ratio Discussion](https://github.com/pmndrs/react-three-fiber/discussions/711)
- [ResizeObserver API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver)

## Related Topics

- [Touch Gesture Handling](./touch-gesture-handling.md) - Mobile interaction patterns
- [Mobile GPU Optimization](./mobile-gpu-optimization.md) - Performance on mobile devices
- [Camera Systems](../09-camera-systems/) - Camera configuration and control
- [Reduced Motion Support](../24-accessibility/reduced-motion-support.md) - Adapting animation for accessibility

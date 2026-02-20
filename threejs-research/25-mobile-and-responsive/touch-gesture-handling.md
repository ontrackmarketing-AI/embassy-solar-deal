# Touch Gesture Handling for Three.js
> Category: 25 - Mobile and Responsive | Difficulty: Intermediate | Three.js r170+

## Overview

Touch interaction is the primary input method on mobile devices, and Three.js applications must handle touch gestures to provide a natural, app-like experience. While Three.js's built-in `OrbitControls` provides basic touch support (one-finger rotate, two-finger pan and pinch-zoom), custom gesture handling is often needed for more sophisticated interactions like object manipulation, swipe-based navigation, long press menus, and gesture-driven animations.

Touch events differ fundamentally from mouse events. A touch has no hover state, multiple simultaneous touch points are possible, and gestures like pinch and rotate involve interpreting the relative movement of two or more fingers over time. The Pointer Events API is the modern standard that unifies mouse, touch, and pen input, but understanding raw touch events remains important for gesture recognition.

This guide covers implementing custom touch gestures for Three.js scenes, integrating gesture libraries, handling edge cases like preventing default browser behaviors, and optimizing touch event handling for performance.

## Prerequisites

- Understanding of DOM event handling (addEventListener, event objects)
- Familiarity with Three.js raycasting for object picking
- Basic knowledge of touch event types (touchstart, touchmove, touchend)
- Understanding of Pointer Events API
- Knowledge of mobile browser behavior (scroll, zoom, pull-to-refresh)

## Core Concepts

### Touch Event Types

The browser provides several layers of touch input:

**Touch Events** (oldest, most granular):
- `touchstart` - Finger touches the screen
- `touchmove` - Finger moves on screen
- `touchend` - Finger lifts from screen
- `touchcancel` - Touch interrupted by system event

**Pointer Events** (modern, unified):
- `pointerdown` - Any pointer starts (mouse, touch, pen)
- `pointermove` - Any pointer moves
- `pointerup` - Any pointer lifts
- `pointercancel` - Pointer interrupted

Pointer Events include `pointerId` and `pointerType` to distinguish between simultaneous touches and input types.

### Preventing Default Browser Behaviors

Mobile browsers have built-in gestures that conflict with Three.js interaction:

```javascript
const canvas = renderer.domElement;

// Prevent pull-to-refresh and browser pinch-zoom
canvas.style.touchAction = 'none';

// Alternative: CSS approach
// canvas { touch-action: none; }

// Prevent context menu on long press
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// If you need selective control:
// touch-action: pan-y;    // Allow vertical scroll, block horizontal
// touch-action: pinch-zoom; // Allow pinch zoom only
// touch-action: manipulation; // Allow pan + pinch-zoom, block double-tap zoom
```

### Multi-Touch Tracking

Track multiple simultaneous touch points for gesture recognition:

```javascript
class TouchTracker {
  constructor(element) {
    this.touches = new Map(); // pointerId -> touch data
    this.element = element;

    element.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    element.addEventListener('pointermove', (e) => this._onPointerMove(e));
    element.addEventListener('pointerup', (e) => this._onPointerUp(e));
    element.addEventListener('pointercancel', (e) => this._onPointerUp(e));

    // Capture pointer events so we get them even if pointer leaves element
    element.style.touchAction = 'none';
  }

  _onPointerDown(e) {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      this.element.setPointerCapture(e.pointerId);
      this.touches.set(e.pointerId, {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        currentX: e.clientX,
        currentY: e.clientY,
        previousX: e.clientX,
        previousY: e.clientY,
        startTime: performance.now()
      });
    }
  }

  _onPointerMove(e) {
    const touch = this.touches.get(e.pointerId);
    if (touch) {
      touch.previousX = touch.currentX;
      touch.previousY = touch.currentY;
      touch.currentX = e.clientX;
      touch.currentY = e.clientY;
    }
  }

  _onPointerUp(e) {
    this.touches.delete(e.pointerId);
  }

  get count() {
    return this.touches.size;
  }

  get touchArray() {
    return Array.from(this.touches.values());
  }
}
```

### Gesture Recognition

Build gesture recognizers on top of the touch tracker:

```javascript
class GestureRecognizer {
  constructor(touchTracker) {
    this.tracker = touchTracker;
    this.callbacks = {};
    this._lastPinchDistance = 0;
    this._lastPinchAngle = 0;
    this._tapStart = null;
    this._longPressTimer = null;
  }

  on(event, callback) {
    this.callbacks[event] = callback;
  }

  _emit(event, data) {
    if (this.callbacks[event]) {
      this.callbacks[event](data);
    }
  }

  update() {
    const touches = this.tracker.touchArray;

    if (touches.length === 1) {
      this._handleSingleTouch(touches[0]);
    } else if (touches.length === 2) {
      this._handleTwoFingerGesture(touches[0], touches[1]);
    }
  }

  _handleSingleTouch(touch) {
    const dx = touch.currentX - touch.previousX;
    const dy = touch.currentY - touch.previousY;

    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      this._emit('pan', { dx, dy, x: touch.currentX, y: touch.currentY });
    }
  }

  _handleTwoFingerGesture(t1, t2) {
    // Pinch distance
    const currentDistance = Math.hypot(
      t2.currentX - t1.currentX,
      t2.currentY - t1.currentY
    );

    // Rotation angle
    const currentAngle = Math.atan2(
      t2.currentY - t1.currentY,
      t2.currentX - t1.currentX
    );

    // Center point
    const centerX = (t1.currentX + t2.currentX) / 2;
    const centerY = (t1.currentY + t2.currentY) / 2;

    if (this._lastPinchDistance > 0) {
      const scale = currentDistance / this._lastPinchDistance;
      const rotation = currentAngle - this._lastPinchAngle;

      this._emit('pinch', { scale, centerX, centerY, distance: currentDistance });
      this._emit('rotate', { angle: rotation, centerX, centerY });
    }

    this._lastPinchDistance = currentDistance;
    this._lastPinchAngle = currentAngle;
  }

  // Call when touches end
  reset() {
    this._lastPinchDistance = 0;
    this._lastPinchAngle = 0;
  }
}
```

### Tap, Double-Tap, and Long Press

Discrete gesture detection requires timing logic:

```javascript
class TapRecognizer {
  constructor(element, options = {}) {
    this.maxTapDuration = options.maxTapDuration || 300;    // ms
    this.maxTapDistance = options.maxTapDistance || 10;       // px
    this.doubleTapInterval = options.doubleTapInterval || 300; // ms
    this.longPressDuration = options.longPressDuration || 500; // ms

    this.callbacks = {};
    this._tapStart = null;
    this._lastTapTime = 0;
    this._longPressTimer = null;

    element.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;

      this._tapStart = {
        x: e.clientX,
        y: e.clientY,
        time: performance.now()
      };

      // Start long press timer
      this._longPressTimer = setTimeout(() => {
        if (this._tapStart) {
          this._emit('longpress', { x: e.clientX, y: e.clientY });
          this._tapStart = null; // Prevent tap after long press
        }
      }, this.longPressDuration);
    });

    element.addEventListener('pointermove', (e) => {
      if (!this._tapStart) return;
      const dist = Math.hypot(
        e.clientX - this._tapStart.x,
        e.clientY - this._tapStart.y
      );
      if (dist > this.maxTapDistance) {
        // Moved too far, cancel tap and long press
        this._tapStart = null;
        clearTimeout(this._longPressTimer);
      }
    });

    element.addEventListener('pointerup', (e) => {
      clearTimeout(this._longPressTimer);

      if (!this._tapStart) return;

      const duration = performance.now() - this._tapStart.time;
      const dist = Math.hypot(
        e.clientX - this._tapStart.x,
        e.clientY - this._tapStart.y
      );

      if (duration < this.maxTapDuration && dist < this.maxTapDistance) {
        const now = performance.now();
        if (now - this._lastTapTime < this.doubleTapInterval) {
          this._emit('doubletap', { x: e.clientX, y: e.clientY });
          this._lastTapTime = 0;
        } else {
          // Delay single tap to check for double tap
          setTimeout(() => {
            if (this._lastTapTime > 0) {
              this._emit('tap', { x: e.clientX, y: e.clientY });
            }
          }, this.doubleTapInterval);
          this._lastTapTime = now;
        }
      }

      this._tapStart = null;
    });
  }

  on(event, callback) {
    this.callbacks[event] = callback;
  }

  _emit(event, data) {
    if (this.callbacks[event]) this.callbacks[event](data);
  }
}
```

### Swipe Detection

```javascript
class SwipeRecognizer {
  constructor(element, options = {}) {
    this.minDistance = options.minDistance || 50;     // px
    this.maxDuration = options.maxDuration || 300;   // ms
    this.callbacks = {};

    let startX, startY, startTime;

    element.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      startX = e.clientX;
      startY = e.clientY;
      startTime = performance.now();
    });

    element.addEventListener('pointerup', (e) => {
      if (startX === undefined) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const duration = performance.now() - startTime;
      const distance = Math.hypot(dx, dy);

      if (distance >= this.minDistance && duration <= this.maxDuration) {
        const angle = Math.atan2(dy, dx);
        let direction;

        if (angle > -Math.PI / 4 && angle <= Math.PI / 4) direction = 'right';
        else if (angle > Math.PI / 4 && angle <= 3 * Math.PI / 4) direction = 'down';
        else if (angle > -3 * Math.PI / 4 && angle <= -Math.PI / 4) direction = 'up';
        else direction = 'left';

        this._emit('swipe', { direction, distance, dx, dy, velocity: distance / duration });
      }

      startX = startY = startTime = undefined;
    });
  }

  on(event, callback) { this.callbacks[event] = callback; }
  _emit(event, data) { if (this.callbacks[event]) this.callbacks[event](data); }
}
```

## Complete Code Examples

### Example 1: Touch-Controlled Object Manipulator

```javascript
import * as THREE from 'three';

class TouchObjectManipulator {
  constructor(scene, camera, renderer) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.canvas = renderer.domElement;
    this.raycaster = new THREE.Raycaster();
    this.selectedObject = null;

    // Touch tracking
    this.tracker = new TouchTracker(this.canvas);
    this.gestures = new GestureRecognizer(this.tracker);
    this.taps = new TapRecognizer(this.canvas);

    this._setupGestures();
  }

  _setupGestures() {
    // Tap to select
    this.taps.on('tap', ({ x, y }) => {
      const ndc = this._screenToNDC(x, y);
      this.raycaster.setFromCamera(ndc, this.camera);
      const intersects = this.raycaster.intersectObjects(
        this.scene.children, true
      );

      if (intersects.length > 0) {
        this._selectObject(intersects[0].object);
      } else {
        this._deselectObject();
      }
    });

    // Double-tap to reset
    this.taps.on('doubletap', () => {
      if (this.selectedObject) {
        this.selectedObject.position.set(0, 0, 0);
        this.selectedObject.rotation.set(0, 0, 0);
        this.selectedObject.scale.set(1, 1, 1);
      }
    });

    // Long press for context action
    this.taps.on('longpress', ({ x, y }) => {
      const ndc = this._screenToNDC(x, y);
      this.raycaster.setFromCamera(ndc, this.camera);
      const intersects = this.raycaster.intersectObjects(
        this.scene.children, true
      );
      if (intersects.length > 0) {
        this._showContextMenu(intersects[0].object, x, y);
      }
    });

    // Single finger drag to rotate selected object
    this.gestures.on('pan', ({ dx, dy }) => {
      if (this.selectedObject && this.tracker.count === 1) {
        this.selectedObject.rotation.y += dx * 0.01;
        this.selectedObject.rotation.x += dy * 0.01;
      }
    });

    // Pinch to scale selected object
    this.gestures.on('pinch', ({ scale }) => {
      if (this.selectedObject) {
        const s = this.selectedObject.scale.x * scale;
        const clamped = Math.max(0.1, Math.min(5, s));
        this.selectedObject.scale.setScalar(clamped);
      }
    });

    // Two-finger rotate
    this.gestures.on('rotate', ({ angle }) => {
      if (this.selectedObject) {
        this.selectedObject.rotation.z += angle;
      }
    });
  }

  _screenToNDC(x, y) {
    const rect = this.canvas.getBoundingClientRect();
    return new THREE.Vector2(
      ((x - rect.left) / rect.width) * 2 - 1,
      -((y - rect.top) / rect.height) * 2 + 1
    );
  }

  _selectObject(obj) {
    if (this.selectedObject) {
      this.selectedObject.material.emissive?.set(0x000000);
    }
    this.selectedObject = obj;
    obj.material.emissive?.set(0x333333);
  }

  _deselectObject() {
    if (this.selectedObject) {
      this.selectedObject.material.emissive?.set(0x000000);
      this.selectedObject = null;
    }
  }

  _showContextMenu(object, x, y) {
    // Implementation depends on UI framework
    console.log(`Context menu for ${object.name} at (${x}, ${y})`);
  }

  update() {
    this.gestures.update();
  }
}
```

### Example 2: Custom Touch OrbitControls

```javascript
import * as THREE from 'three';

class TouchOrbitControls {
  constructor(camera, element) {
    this.camera = camera;
    this.element = element;
    this.target = new THREE.Vector3();
    this.spherical = new THREE.Spherical();
    this.sphericalDelta = new THREE.Spherical();

    // Extract initial spherical coords from camera position
    const offset = camera.position.clone().sub(this.target);
    this.spherical.setFromVector3(offset);

    this.rotateSpeed = 1.0;
    this.zoomSpeed = 1.0;
    this.panSpeed = 1.0;
    this.minDistance = 1;
    this.maxDistance = 50;
    this.minPolarAngle = 0.1;
    this.maxPolarAngle = Math.PI - 0.1;

    this.tracker = new TouchTracker(element);

    this._prevPinchDist = 0;
    this._prevPanCenter = null;
  }

  update() {
    const touches = this.tracker.touchArray;

    if (touches.length === 1) {
      // Single finger: rotate
      const t = touches[0];
      const dx = t.currentX - t.previousX;
      const dy = t.currentY - t.previousY;

      this.spherical.theta -= dx * this.rotateSpeed * 0.005;
      this.spherical.phi -= dy * this.rotateSpeed * 0.005;
      this.spherical.phi = Math.max(this.minPolarAngle,
        Math.min(this.maxPolarAngle, this.spherical.phi));

    } else if (touches.length === 2) {
      const t1 = touches[0];
      const t2 = touches[1];

      // Pinch: zoom
      const dist = Math.hypot(
        t2.currentX - t1.currentX,
        t2.currentY - t1.currentY
      );

      if (this._prevPinchDist > 0) {
        const scale = this._prevPinchDist / dist;
        this.spherical.radius *= scale;
        this.spherical.radius = Math.max(this.minDistance,
          Math.min(this.maxDistance, this.spherical.radius));
      }
      this._prevPinchDist = dist;

      // Two-finger pan
      const centerX = (t1.currentX + t2.currentX) / 2;
      const centerY = (t1.currentY + t2.currentY) / 2;

      if (this._prevPanCenter) {
        const panDx = (centerX - this._prevPanCenter.x) * this.panSpeed * 0.005;
        const panDy = (centerY - this._prevPanCenter.y) * this.panSpeed * 0.005;

        const right = new THREE.Vector3();
        right.setFromMatrixColumn(this.camera.matrix, 0);
        const up = new THREE.Vector3();
        up.setFromMatrixColumn(this.camera.matrix, 1);

        this.target.addScaledVector(right, -panDx);
        this.target.addScaledVector(up, panDy);
      }
      this._prevPanCenter = { x: centerX, y: centerY };

    } else {
      this._prevPinchDist = 0;
      this._prevPanCenter = null;
    }

    // Apply spherical to camera position
    const offset = new THREE.Vector3().setFromSpherical(this.spherical);
    this.camera.position.copy(this.target).add(offset);
    this.camera.lookAt(this.target);
  }
}

// Usage
const touchControls = new TouchOrbitControls(camera, renderer.domElement);

function animate() {
  requestAnimationFrame(animate);
  touchControls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Swipe-Based Scene Navigation

```javascript
import * as THREE from 'three';

class SwipeSceneNavigator {
  constructor(camera, renderer, views) {
    this.camera = camera;
    this.views = views; // Array of { position, target, label }
    this.currentIndex = 0;
    this.isTransitioning = false;

    const swipe = new SwipeRecognizer(renderer.domElement);
    swipe.on('swipe', ({ direction, velocity }) => {
      if (this.isTransitioning) return;

      if (direction === 'left') {
        this.goToView(this.currentIndex + 1);
      } else if (direction === 'right') {
        this.goToView(this.currentIndex - 1);
      }
    });

    // Navigation dots
    this._createDots(renderer.domElement.parentElement);
  }

  goToView(index) {
    if (index < 0 || index >= this.views.length) return;
    if (this.isTransitioning) return;

    this.isTransitioning = true;
    const view = this.views[index];
    const duration = 800;
    const start = performance.now();
    const startPos = this.camera.position.clone();
    const startTarget = this.camera.getWorldDirection(new THREE.Vector3())
      .multiplyScalar(10).add(this.camera.position);

    const animate = (now) => {
      const elapsed = now - start;
      const t = Math.min(elapsed / duration, 1);
      // Ease in-out cubic
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      this.camera.position.lerpVectors(startPos, view.position, ease);
      const currentTarget = new THREE.Vector3().lerpVectors(startTarget, view.target, ease);
      this.camera.lookAt(currentTarget);

      if (t < 1) {
        requestAnimationFrame(animate);
      } else {
        this.currentIndex = index;
        this.isTransitioning = false;
        this._updateDots();
      }
    };

    requestAnimationFrame(animate);
  }

  _createDots(container) {
    this.dotsContainer = document.createElement('div');
    this.dotsContainer.style.cssText = `
      position: absolute; bottom: 20px; left: 50%;
      transform: translateX(-50%); display: flex; gap: 8px; z-index: 10;
    `;
    this.dotsContainer.setAttribute('role', 'tablist');
    this.dotsContainer.setAttribute('aria-label', 'Scene views');

    this.views.forEach((view, i) => {
      const dot = document.createElement('button');
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-label', view.label);
      dot.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      dot.style.cssText = `
        width: 12px; height: 12px; border-radius: 50%;
        border: 2px solid white; cursor: pointer; padding: 0;
        background: ${i === 0 ? 'white' : 'transparent'};
      `;
      dot.addEventListener('click', () => this.goToView(i));
      this.dotsContainer.appendChild(dot);
    });

    container.style.position = 'relative';
    container.appendChild(this.dotsContainer);
  }

  _updateDots() {
    const dots = this.dotsContainer.querySelectorAll('[role="tab"]');
    dots.forEach((dot, i) => {
      dot.style.background = i === this.currentIndex ? 'white' : 'transparent';
      dot.setAttribute('aria-selected', String(i === this.currentIndex));
    });
  }
}

// Usage
const navigator = new SwipeSceneNavigator(camera, renderer, [
  { position: new THREE.Vector3(0, 5, 10), target: new THREE.Vector3(0, 0, 0), label: 'Overview' },
  { position: new THREE.Vector3(3, 2, 3), target: new THREE.Vector3(0, 1, 0), label: 'Panel closeup' },
  { position: new THREE.Vector3(-5, 3, 0), target: new THREE.Vector3(0, 0, 0), label: 'Side view' },
  { position: new THREE.Vector3(0, 12, 0.1), target: new THREE.Vector3(0, 0, 0), label: 'Top view' }
]);
```

## Best Practices

1. **Set `touch-action: none` on the canvas.** This prevents the browser from handling gestures itself (scrolling, pinch-zoom), giving your JavaScript full control.

2. **Use Pointer Events over Touch Events.** Pointer Events unify mouse, touch, and pen, reducing code duplication. They also provide `setPointerCapture` for reliable tracking.

3. **Use `setPointerCapture()` on pointer down.** This ensures you receive move and up events even if the pointer leaves the canvas bounds.

4. **Debounce tap detection.** A single-tap callback should wait briefly to confirm no second tap is coming (double-tap detection window).

5. **Use passive event listeners where possible.** For events where you do not call `preventDefault`, use `{ passive: true }` to improve scroll performance:
   ```javascript
   element.addEventListener('pointermove', handler, { passive: true });
   ```

6. **Provide visual feedback for touch.** Show a ripple, highlight, or scale animation on touch to confirm the interaction was registered. Mobile users expect immediate visual feedback.

7. **Support both portrait and landscape.** Test gesture sensitivity and threshold values in both orientations. Swipe distances that feel right in portrait may be too small in landscape.

## Common Pitfalls

1. **Not preventing default on touchmove.** Without `e.preventDefault()` on touchmove (with non-passive listener), the browser may scroll the page while the user tries to interact with the 3D scene.

2. **Confusing tap and drag.** A slow, short drag can be mistaken for a tap. Use both distance and duration thresholds to distinguish between tap (short time, small distance) and drag (any significant movement).

3. **Not resetting state on touchcancel.** The `pointercancel` event fires when the system interrupts the gesture (incoming call, notification panel). Always clean up state on cancel.

4. **Using fixed pixel thresholds on all devices.** A 50px swipe threshold works differently on a phone vs. a tablet. Consider using percentages of screen size or CSS pixel ratios.

5. **Ignoring multi-touch during single-finger gestures.** When a second finger touches during a pan operation, the gesture should transition smoothly to a two-finger gesture, not break or jump.

6. **Not accounting for touch target size.** Apple's HIG recommends minimum 44x44pt touch targets. 3D objects that are small on screen become hard to tap on mobile.

## Performance Considerations

- **Pointer Events are more efficient than Touch Events.** The browser only creates one PointerEvent per pointer, versus a TouchEvent that contains all current touches.

- **Avoid creating objects in event handlers.** Allocate `THREE.Vector2`, `THREE.Raycaster`, etc. once and reuse them. Event handlers fire rapidly on touchmove.

- **Use passive listeners for scroll-compatible handlers.** When using `{ passive: true }`, the browser does not wait for your handler to decide about `preventDefault()`, improving smoothness.

- **Throttle raycasting in pointermove.** Raycasting on every pointermove event is expensive. Use `requestAnimationFrame` to batch raycasts to the render loop:
  ```javascript
  let pendingRaycast = false;
  canvas.addEventListener('pointermove', (e) => {
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    pendingRaycast = true;
  }, { passive: true });

  // In animation loop:
  if (pendingRaycast) {
    performRaycast(lastPointerX, lastPointerY);
    pendingRaycast = false;
  }
  ```

- **Touch event latency.** Mobile browsers add ~100ms delay to click events for double-tap detection. Use `pointerdown` for immediate feedback, not `click`.

## References

- [Pointer Events (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)
- [Touch Events (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Touch_events)
- [Pinch Zoom Gestures (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events/Pinch_zoom_gestures)
- [Multi-touch Interaction (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Touch_events/Multi-touch_interaction)
- [Implementing Touch in Three.js (MoldStud)](https://moldstud.com/articles/p-implementing-touch-and-gestures-in-threejs-applications)
- [DOM Gesture Handling (Dan Burzo)](https://danburzo.ro/dom-gestures/)
- [Gesture Recognition Library Design](https://www.akselipalen.com/2022/05/24/design-of-gesture-recognition-libraries-for-web/)

## Related Topics

- [Mobile GPU Optimization](./mobile-gpu-optimization.md) - Performance tuning for mobile devices
- [Responsive 3D Layouts](./responsive-3d-layouts.md) - Adapting scenes to screen size
- [Interaction and Raycasting](../13-interaction-and-raycasting/) - Object picking techniques
- [Keyboard Navigation](../24-accessibility/keyboard-navigation.md) - Non-touch interaction alternative

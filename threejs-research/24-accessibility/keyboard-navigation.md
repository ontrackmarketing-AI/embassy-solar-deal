# Keyboard Navigation for Three.js Scenes
> Category: 24 - Accessibility | Difficulty: Intermediate | Three.js r170+

## Overview

Keyboard navigation is a foundational accessibility requirement for interactive Three.js applications. While mouse and touch input are the default interaction methods for 3D scenes, many users rely on keyboards due to motor disabilities, screen reader usage, or personal preference. The Web Content Accessibility Guidelines (WCAG 2.1) mandate that all interactive functionality be operable through a keyboard interface (Success Criterion 2.1.1).

Three.js renders to a `<canvas>` element, which is inherently keyboard-inaccessible. Unlike HTML form elements that have built-in focus management and keyboard interaction, a canvas is a single opaque element to the browser's accessibility tree. Making a Three.js scene keyboard-navigable requires explicit implementation of focus management, key event handling, and visual focus indicators.

This guide covers patterns for making 3D objects focusable and interactive via keyboard, implementing WASD/arrow-key camera navigation, managing tab order for interactive elements, and providing keyboard shortcuts for common actions.

## Prerequisites

- Understanding of DOM event handling (keydown, keyup, focus, blur)
- Familiarity with Three.js raycasting and object interaction
- Basic knowledge of WCAG accessibility requirements
- Understanding of focus management and tabindex

## Core Concepts

### Making the Canvas Focusable

The canvas element must be focusable to receive keyboard events:

```html
<canvas id="three-canvas" tabindex="0" role="application" aria-label="Interactive 3D solar panel viewer"></canvas>
```

Key attributes:
- **`tabindex="0"`** - Includes the canvas in the natural tab order
- **`role="application"`** - Tells screen readers this is a custom interactive widget, preventing them from intercepting keystrokes
- **`aria-label`** - Provides a description for screen reader users

```javascript
const canvas = document.getElementById('three-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });

// Ensure canvas gets focus on click
canvas.addEventListener('click', () => canvas.focus());

// Visual focus indicator via CSS
// canvas:focus { outline: 3px solid #4A90D9; outline-offset: 2px; }
```

### Key Event Handling Pattern

A clean pattern for handling keyboard input in Three.js uses a key state map:

```javascript
class KeyboardManager {
  constructor(canvas) {
    this.keys = new Map();
    this.canvas = canvas;

    canvas.addEventListener('keydown', (e) => {
      this.keys.set(e.code, true);
      this.onKeyDown(e);
    });

    canvas.addEventListener('keyup', (e) => {
      this.keys.set(e.code, false);
      this.onKeyUp(e);
    });

    canvas.addEventListener('blur', () => {
      // Clear all keys when canvas loses focus
      this.keys.clear();
    });
  }

  isPressed(code) {
    return this.keys.get(code) === true;
  }

  onKeyDown(e) {
    // Override in subclass or set callback
  }

  onKeyUp(e) {
    // Override in subclass or set callback
  }
}
```

### WASD and Arrow Key Camera Navigation

Providing keyboard camera controls ensures users who cannot use a mouse can still explore the 3D scene:

```javascript
class KeyboardCameraControls {
  constructor(camera, canvas) {
    this.camera = camera;
    this.keyboard = new KeyboardManager(canvas);
    this.moveSpeed = 0.1;
    this.rotateSpeed = 0.02;
    this.direction = new THREE.Vector3();
  }

  update() {
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    const right = new THREE.Vector3();
    right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    // WASD movement
    if (this.keyboard.isPressed('KeyW') || this.keyboard.isPressed('ArrowUp')) {
      this.camera.position.addScaledVector(forward, this.moveSpeed);
    }
    if (this.keyboard.isPressed('KeyS') || this.keyboard.isPressed('ArrowDown')) {
      this.camera.position.addScaledVector(forward, -this.moveSpeed);
    }
    if (this.keyboard.isPressed('KeyA') || this.keyboard.isPressed('ArrowLeft')) {
      this.camera.position.addScaledVector(right, -this.moveSpeed);
    }
    if (this.keyboard.isPressed('KeyD') || this.keyboard.isPressed('ArrowRight')) {
      this.camera.position.addScaledVector(right, this.moveSpeed);
    }

    // Q/E for rotation
    if (this.keyboard.isPressed('KeyQ')) {
      this.camera.rotation.y += this.rotateSpeed;
    }
    if (this.keyboard.isPressed('KeyE')) {
      this.camera.rotation.y -= this.rotateSpeed;
    }

    // R/F for vertical movement
    if (this.keyboard.isPressed('KeyR')) {
      this.camera.position.y += this.moveSpeed;
    }
    if (this.keyboard.isPressed('KeyF')) {
      this.camera.position.y -= this.moveSpeed;
    }
  }
}
```

### Focus Management for 3D Objects

To make 3D objects "focusable," maintain a list of interactive objects and track which one has focus:

```javascript
class FocusManager {
  constructor(scene, camera, renderer) {
    this.interactiveObjects = [];
    this.focusIndex = -1;
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;

    // Focus ring visual indicator
    this.focusRing = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.55, 32),
      new THREE.MeshBasicMaterial({
        color: 0x4A90D9,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
        depthTest: false
      })
    );
    this.focusRing.renderOrder = 999;
    this.focusRing.visible = false;
    scene.add(this.focusRing);
  }

  register(object, metadata) {
    this.interactiveObjects.push({
      object,
      label: metadata.label || 'Unnamed object',
      action: metadata.action || (() => {}),
      description: metadata.description || ''
    });
  }

  focusNext() {
    if (this.interactiveObjects.length === 0) return;
    this.focusIndex = (this.focusIndex + 1) % this.interactiveObjects.length;
    this._updateFocusVisual();
    this._announceObject();
  }

  focusPrevious() {
    if (this.interactiveObjects.length === 0) return;
    this.focusIndex = this.focusIndex <= 0
      ? this.interactiveObjects.length - 1
      : this.focusIndex - 1;
    this._updateFocusVisual();
    this._announceObject();
  }

  activateFocused() {
    if (this.focusIndex >= 0) {
      const item = this.interactiveObjects[this.focusIndex];
      item.action(item.object);
    }
  }

  _updateFocusVisual() {
    const item = this.interactiveObjects[this.focusIndex];
    if (!item) return;

    const box = new THREE.Box3().setFromObject(item.object);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);

    this.focusRing.visible = true;
    this.focusRing.position.copy(center);
    this.focusRing.scale.setScalar(maxDim * 1.2);
    this.focusRing.lookAt(this.camera.position);
  }

  _announceObject() {
    const item = this.interactiveObjects[this.focusIndex];
    if (!item) return;

    // Update ARIA live region
    const liveRegion = document.getElementById('a11y-announcer');
    if (liveRegion) {
      liveRegion.textContent = `${item.label}. ${item.description}. Press Enter to activate.`;
    }
  }
}
```

### Keyboard Shortcuts

Provide discoverable keyboard shortcuts for common actions:

```javascript
const shortcuts = {
  'Escape': 'Deselect current object',
  'Tab': 'Focus next interactive object',
  'Shift+Tab': 'Focus previous interactive object',
  'Enter': 'Activate focused object',
  'Space': 'Activate focused object',
  '1-9': 'Jump to numbered view preset',
  'H': 'Toggle help overlay',
  'R': 'Reset camera to default view',
  'WASD': 'Move camera',
  'Q/E': 'Rotate camera'
};
```

## Complete Code Examples

### Example 1: Fully Keyboard-Navigable 3D Object Selector

```javascript
import * as THREE from 'three';

// Scene setup
const canvas = document.getElementById('three-canvas');
canvas.setAttribute('tabindex', '0');
canvas.setAttribute('role', 'application');
canvas.setAttribute('aria-label', 'Solar panel configuration viewer. Use Tab to navigate panels, Enter to select.');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 5);
camera.lookAt(0, 0, 0);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);

// ARIA live region for screen reader announcements
const announcer = document.createElement('div');
announcer.id = 'a11y-announcer';
announcer.setAttribute('role', 'status');
announcer.setAttribute('aria-live', 'polite');
announcer.setAttribute('aria-atomic', 'true');
announcer.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);';
document.body.appendChild(announcer);

// Lighting
scene.add(new THREE.AmbientLight(0x404040, 1));
const dirLight = new THREE.DirectionalLight(0xffffff, 2);
dirLight.position.set(5, 5, 5);
scene.add(dirLight);

// Create interactive objects
const focusManager = new FocusManager(scene, camera, renderer);
const panels = [];

for (let i = 0; i < 5; i++) {
  const geo = new THREE.BoxGeometry(0.8, 0.05, 1.2);
  const mat = new THREE.MeshStandardMaterial({ color: 0x2244aa });
  const panel = new THREE.Mesh(geo, mat);
  panel.position.set(i * 1.2 - 2.4, 0, 0);
  panel.rotation.x = -0.3;
  scene.add(panel);
  panels.push(panel);

  focusManager.register(panel, {
    label: `Solar Panel ${i + 1}`,
    description: `Panel ${i + 1} of 5, 60-cell monocrystalline`,
    action: (obj) => {
      // Toggle selection
      obj.material.color.set(
        obj.material.color.getHex() === 0x00ff88 ? 0x2244aa : 0x00ff88
      );
      announcer.textContent = `Panel ${i + 1} ${
        obj.material.color.getHex() === 0x00ff88 ? 'selected' : 'deselected'
      }`;
    }
  });
}

// Keyboard event handler
canvas.addEventListener('keydown', (e) => {
  switch (e.code) {
    case 'Tab':
      e.preventDefault(); // Prevent leaving canvas
      if (e.shiftKey) {
        focusManager.focusPrevious();
      } else {
        focusManager.focusNext();
      }
      break;
    case 'Enter':
    case 'Space':
      e.preventDefault();
      focusManager.activateFocused();
      break;
    case 'Escape':
      focusManager.focusIndex = -1;
      focusManager.focusRing.visible = false;
      announcer.textContent = 'Selection cleared';
      break;
  }
});

// Animation loop
function animate() {
  requestAnimationFrame(animate);

  // Pulse the focus ring
  if (focusManager.focusRing.visible) {
    const scale = 1 + Math.sin(performance.now() * 0.005) * 0.05;
    focusManager.focusRing.scale.multiplyScalar(scale / focusManager.focusRing.scale.x);
  }

  renderer.render(scene, camera);
}
animate();
canvas.focus();
```

### Example 2: Keyboard-Driven Camera with Preset Views

```javascript
import * as THREE from 'three';

class AccessibleCameraController {
  constructor(camera, canvas, target = new THREE.Vector3()) {
    this.camera = camera;
    this.target = target;
    this.keyboard = new KeyboardManager(canvas);

    this.presets = [
      { name: 'Front view', position: new THREE.Vector3(0, 2, 8), target: new THREE.Vector3(0, 0, 0) },
      { name: 'Top view', position: new THREE.Vector3(0, 10, 0.1), target: new THREE.Vector3(0, 0, 0) },
      { name: 'Side view', position: new THREE.Vector3(8, 2, 0), target: new THREE.Vector3(0, 0, 0) },
      { name: 'Perspective view', position: new THREE.Vector3(5, 4, 5), target: new THREE.Vector3(0, 0, 0) }
    ];

    this.orbitAngle = 0;
    this.orbitRadius = 8;
    this.orbitHeight = 3;
    this.orbitSpeed = 0.03;
    this.zoomSpeed = 0.3;

    this.keyboard.onKeyDown = (e) => this.handleKeyDown(e);
  }

  handleKeyDown(e) {
    // Number keys for preset views
    const presetIndex = parseInt(e.key) - 1;
    if (presetIndex >= 0 && presetIndex < this.presets.length) {
      this.goToPreset(presetIndex);
      return;
    }

    switch (e.code) {
      case 'Equal': // + zoom in
      case 'NumpadAdd':
        this.orbitRadius = Math.max(2, this.orbitRadius - this.zoomSpeed);
        break;
      case 'Minus': // - zoom out
      case 'NumpadSubtract':
        this.orbitRadius = Math.min(20, this.orbitRadius + this.zoomSpeed);
        break;
      case 'Home':
        this.goToPreset(0); // Reset to front view
        break;
    }
  }

  goToPreset(index) {
    const preset = this.presets[index];
    this.camera.position.copy(preset.position);
    this.target.copy(preset.target);
    this.camera.lookAt(this.target);

    // Announce view change
    const announcer = document.getElementById('a11y-announcer');
    if (announcer) {
      announcer.textContent = `Camera moved to ${preset.name}`;
    }
  }

  update() {
    // Arrow keys for orbit
    if (this.keyboard.isPressed('ArrowLeft')) {
      this.orbitAngle += this.orbitSpeed;
    }
    if (this.keyboard.isPressed('ArrowRight')) {
      this.orbitAngle -= this.orbitSpeed;
    }
    if (this.keyboard.isPressed('ArrowUp')) {
      this.orbitHeight = Math.min(15, this.orbitHeight + this.orbitSpeed * 2);
    }
    if (this.keyboard.isPressed('ArrowDown')) {
      this.orbitHeight = Math.max(0.5, this.orbitHeight - this.orbitSpeed * 2);
    }

    // Update camera position on orbit
    if (this.keyboard.isPressed('ArrowLeft') || this.keyboard.isPressed('ArrowRight') ||
        this.keyboard.isPressed('ArrowUp') || this.keyboard.isPressed('ArrowDown')) {
      this.camera.position.x = Math.cos(this.orbitAngle) * this.orbitRadius;
      this.camera.position.z = Math.sin(this.orbitAngle) * this.orbitRadius;
      this.camera.position.y = this.orbitHeight;
      this.camera.lookAt(this.target);
    }
  }
}
```

### Example 3: Help Overlay with Keyboard Shortcuts

```javascript
function createHelpOverlay(shortcuts) {
  const overlay = document.createElement('div');
  overlay.id = 'keyboard-help';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Keyboard shortcuts');
  overlay.style.cssText = `
    display: none; position: fixed; top: 50%; left: 50%;
    transform: translate(-50%, -50%); background: rgba(0,0,0,0.9);
    color: white; padding: 24px; border-radius: 8px;
    font-family: system-ui; z-index: 1000; max-width: 400px;
    border: 1px solid #444;
  `;

  let html = '<h2 style="margin-top:0">Keyboard Shortcuts</h2><table style="width:100%;border-collapse:collapse">';
  for (const [key, description] of Object.entries(shortcuts)) {
    html += `<tr>
      <td style="padding:4px 12px 4px 0"><kbd style="background:#333;padding:2px 8px;border-radius:3px;border:1px solid #555">${key}</kbd></td>
      <td style="padding:4px 0">${description}</td>
    </tr>`;
  }
  html += '</table><p style="margin-bottom:0;color:#888">Press H or Escape to close</p>';
  overlay.innerHTML = html;
  document.body.appendChild(overlay);

  let visible = false;

  document.addEventListener('keydown', (e) => {
    if (e.code === 'KeyH' && !e.ctrlKey && !e.altKey) {
      visible = !visible;
      overlay.style.display = visible ? 'block' : 'none';
      if (visible) {
        overlay.focus();
      }
    }
    if (e.code === 'Escape' && visible) {
      visible = false;
      overlay.style.display = 'none';
      document.getElementById('three-canvas')?.focus();
    }
  });

  return overlay;
}

// Usage
createHelpOverlay({
  'Tab / Shift+Tab': 'Navigate between objects',
  'Enter / Space': 'Select focused object',
  'Arrow Keys': 'Orbit camera',
  '+/-': 'Zoom in/out',
  '1-4': 'Camera preset views',
  'Escape': 'Deselect / Close dialogs',
  'H': 'Toggle this help overlay'
});
```

## Best Practices

1. **Always set `tabindex="0"` on the canvas.** Without this, the canvas cannot receive keyboard focus, and none of your keyboard event listeners will fire.

2. **Provide visible focus indicators.** Use a glowing ring, highlight, or outline around the currently focused 3D object. WCAG requires a visible focus indicator (SC 2.4.7).

3. **Use `role="application"` on the canvas.** This tells screen readers to pass all keyboard events through to your JavaScript, rather than intercepting them for screen reader navigation.

4. **Prevent default on Tab within the canvas.** Call `e.preventDefault()` on Tab key events to keep focus within your 3D navigation system rather than jumping to the next DOM element.

5. **Clear key state on blur.** When the canvas loses focus, clear all pressed key states to prevent "stuck keys" when the user tabs away while holding a key.

6. **Provide a help overlay.** List all keyboard shortcuts in an accessible dialog (triggered by `H` or `?`) so users can discover the available controls.

7. **Support both WASD and Arrow keys.** Different users have different expectations. Supporting both sets covers gaming-oriented and accessibility-oriented users.

8. **Announce state changes via ARIA live regions.** When a keyboard action changes the scene state, update an `aria-live="polite"` element so screen reader users are informed.

## Common Pitfalls

1. **Forgetting to prevent page scrolling.** Arrow keys and Space scroll the page by default. Call `e.preventDefault()` in your keydown handler to prevent this when the canvas is focused.

2. **Using `keypress` instead of `keydown`.** The `keypress` event is deprecated and does not fire for modifier keys, arrows, Escape, or other non-character keys. Always use `keydown` and `keyup`.

3. **Not handling Shift+Tab.** Tab moves focus forward; Shift+Tab must move it backward. Forgetting this traps users in a one-directional focus cycle.

4. **Intercepting all keyboard events globally.** Only handle keyboard events when the canvas has focus. Use `canvas.addEventListener` rather than `document.addEventListener` to avoid capturing keystrokes intended for other page elements.

5. **No way to exit keyboard trap.** WCAG requires that keyboard focus can leave any component. Ensure Escape or a specific key returns focus to the main page.

6. **Relying solely on hover effects for object identification.** Hover effects are invisible to keyboard users. Provide equivalent visual feedback through the focus indicator system.

## Performance Considerations

- **Key state checking in the animation loop is cheap.** Reading a Map entry is O(1) and adds negligible overhead compared to rendering.

- **Focus ring updates should only occur on focus changes.** Do not recalculate focus ring position every frame unless the focused object is moving. Update only when `focusIndex` changes or the camera moves.

- **Debounce discrete key actions.** For actions triggered on keydown (like preset views), ensure they fire once per press rather than continuously while held. Use a `handled` flag or check only in `keydown`, not in the update loop.

- **Limit ARIA live region updates.** Rapid updates to live regions cause screen readers to queue announcements, creating a poor experience. Debounce announcements to at most one per 500ms.

## References

- [WCAG 2.1 Keyboard Accessible (2.1.1)](https://www.w3.org/WAI/WCAG21/Understanding/keyboard.html)
- [WCAG 2.1 Focus Visible (2.4.7)](https://www.w3.org/WAI/WCAG21/Understanding/focus-visible.html)
- [ARIA role=application](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Roles/application_role)
- [Three.js & Accessibility (Medium)](https://medium.com/@piplev/three-js-accessibility-c4f45d83f2c6)
- [react-three-a11y](https://github.com/pmndrs/react-three-a11y)
- [A3: Accessibility for Three.js](https://github.com/HilarieSit/a3)
- [KeyboardEvent.code (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code)

## Related Topics

- [Screen Reader Patterns](./screen-reader-patterns.md) - ARIA announcements for 3D content
- [ARIA for 3D Content](./aria-for-3d-content.md) - Comprehensive ARIA strategy for WebGL
- [Reduced Motion Support](./reduced-motion-support.md) - Accessible animation alternatives
- [Interaction and Raycasting](../13-interaction-and-raycasting/) - Mouse/touch interaction patterns

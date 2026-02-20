# Reduced Motion Support for Three.js
> Category: 24 - Accessibility | Difficulty: Intermediate | Three.js r170+

## Overview

The `prefers-reduced-motion` media query detects whether a user has requested their operating system to minimize non-essential motion. This preference is critical for users with vestibular disorders, who can experience dizziness, nausea, or disorientation from animations. WCAG 2.1 Success Criterion 2.3.3 (Animation from Interactions) requires that motion animation triggered by interaction can be disabled.

In Three.js applications, animations are pervasive: rotating objects, camera transitions, particle effects, post-processing effects, and continuous render loops all produce motion. Respecting reduced motion preferences means detecting the user's setting, providing meaningful static alternatives, and allowing runtime toggling of animation intensity.

This is not about removing all animation. Essential animations that convey information (like a loading spinner or a state transition) should be simplified rather than eliminated. Decorative or ambient animations (rotating logos, floating particles, parallax effects) should be paused or replaced with static states.

## Prerequisites

- Understanding of CSS media queries and `window.matchMedia`
- Familiarity with Three.js animation loop (requestAnimationFrame)
- Knowledge of GSAP or other animation libraries (optional)
- Understanding of WCAG accessibility guidelines

## Core Concepts

### Detecting the User Preference

The `prefers-reduced-motion` media query has two values:
- `no-preference` - The user has not indicated a preference (default)
- `reduce` - The user has requested reduced motion

```javascript
// Check the current preference
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Listen for changes (user can toggle during session)
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
motionQuery.addEventListener('change', (event) => {
  if (event.matches) {
    // User enabled reduced motion
    disableAnimations();
  } else {
    // User disabled reduced motion
    enableAnimations();
  }
});
```

### Motion Management Class

A centralized motion manager controls animation behavior across the entire Three.js application:

```javascript
class MotionManager {
  constructor() {
    this.reducedMotion = false;
    this.manualOverride = null; // null = follow system, true/false = manual
    this.callbacks = [];

    // Detect system preference
    this._mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this._mediaQuery.addEventListener('change', () => this._update());
    this._update();
  }

  _update() {
    const previous = this.reducedMotion;

    if (this.manualOverride !== null) {
      this.reducedMotion = this.manualOverride;
    } else {
      this.reducedMotion = this._mediaQuery.matches;
    }

    if (this.reducedMotion !== previous) {
      this.callbacks.forEach(cb => cb(this.reducedMotion));
    }
  }

  // Subscribe to motion preference changes
  onChange(callback) {
    this.callbacks.push(callback);
    callback(this.reducedMotion); // Call immediately with current state
  }

  // Allow user to override system setting
  setManualPreference(reduce) {
    this.manualOverride = reduce;
    this._update();
  }

  // Reset to system preference
  clearManualPreference() {
    this.manualOverride = null;
    this._update();
  }

  // Utility: returns value based on motion preference
  choose(normalValue, reducedValue) {
    return this.reducedMotion ? reducedValue : normalValue;
  }
}

const motion = new MotionManager();
```

### Animation Categories

Classify your animations by necessity to determine what to do in reduced motion mode:

**Essential animations** (simplify, do not remove):
- Loading progress indicators
- State transitions that convey information (open/close, expand/collapse)
- Navigation transitions (camera moves to a new viewpoint)

**Decorative animations** (pause or remove):
- Background particle systems
- Rotating logos or objects
- Ambient floating effects
- Parallax scrolling effects

**Interactive animations** (reduce intensity):
- Hover effects (use opacity instead of scale/rotation)
- Click feedback (instant state change instead of animation)
- Drag interactions (snap to position instead of smooth interpolation)

### Conditional Animation Loop

Adapt the Three.js render loop based on motion preference:

```javascript
const clock = new THREE.Clock();
let animationFrameId;

function animate() {
  animationFrameId = requestAnimationFrame(animate);
  const delta = clock.getDelta();

  if (!motion.reducedMotion) {
    // Full animations
    particles.update(delta);
    rotatingLogo.rotation.y += delta * 0.5;
    waveEffect.update(delta);
  }

  // Essential updates always run (camera, interaction responses)
  controls.update();
  renderer.render(scene, camera);
}

// In reduced motion mode, consider rendering on demand
function renderOnDemand() {
  renderer.render(scene, camera);
}

motion.onChange((reduced) => {
  if (reduced) {
    // Stop continuous animation, switch to on-demand
    cancelAnimationFrame(animationFrameId);
    renderOnDemand();
    // Re-render only when something changes
    controls.addEventListener('change', renderOnDemand);
  } else {
    controls.removeEventListener('change', renderOnDemand);
    animate();
  }
});
```

### Camera Transitions

Replace animated camera movements with instant transitions:

```javascript
function moveCameraTo(targetPosition, targetLookAt) {
  if (motion.reducedMotion) {
    // Instant transition
    camera.position.copy(targetPosition);
    camera.lookAt(targetLookAt);
    renderer.render(scene, camera);
  } else {
    // Animated transition with GSAP
    gsap.to(camera.position, {
      x: targetPosition.x,
      y: targetPosition.y,
      z: targetPosition.z,
      duration: 1.2,
      ease: 'power2.inOut',
      onUpdate: () => {
        camera.lookAt(targetLookAt);
      }
    });
  }
}
```

### Particle System Alternatives

Replace animated particles with static alternatives:

```javascript
class AccessibleParticleSystem {
  constructor(count, bounds, motion) {
    this.points = null;
    this.motion = motion;
    this._createParticles(count, bounds);
  }

  _createParticles(count, bounds) {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * bounds.x;
      positions[i * 3 + 1] = (Math.random() - 0.5) * bounds.y;
      positions[i * 3 + 2] = (Math.random() - 0.5) * bounds.z;

      velocities[i * 3] = (Math.random() - 0.5) * 0.01;
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.01;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.01;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this._velocities = velocities;

    const material = new THREE.PointsMaterial({
      size: 0.05,
      color: 0xffffff,
      transparent: true,
      opacity: this.motion.reducedMotion ? 0.3 : 0.6 // Dimmer in reduced mode
    });

    this.points = new THREE.Points(geometry, material);
  }

  update(delta) {
    if (this.motion.reducedMotion) return; // Static in reduced mode

    const positions = this.points.geometry.attributes.position.array;
    for (let i = 0; i < positions.length; i++) {
      positions[i] += this._velocities[i] * delta * 60;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}
```

## Complete Code Examples

### Example 1: Full Motion-Aware Three.js Scene

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

class MotionAwareScene {
  constructor(container) {
    this.motion = new MotionManager();
    this.container = container;

    // Scene setup
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a1a);
    this.camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 100);
    this.camera.position.set(0, 3, 8);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;

    // Adapt controls based on motion preference
    this.motion.onChange((reduced) => {
      this.controls.enableDamping = !reduced;
      this.controls.dampingFactor = reduced ? 1.0 : 0.05;
      // Disable auto-rotate in reduced motion mode
      this.controls.autoRotate = !reduced;
    });

    this._createLights();
    this._createContent();
    this._createUI();
    this._animate();
  }

  _createLights() {
    this.scene.add(new THREE.AmbientLight(0x404060, 1));
    const dirLight = new THREE.DirectionalLight(0xffffff, 2);
    dirLight.position.set(5, 8, 5);
    this.scene.add(dirLight);
  }

  _createContent() {
    // Solar panel - always static
    const panelGeo = new THREE.BoxGeometry(3, 0.05, 2);
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x1a237e });
    this.panel = new THREE.Mesh(panelGeo, panelMat);
    this.panel.position.y = 1;
    this.panel.rotation.x = -0.3;
    this.scene.add(this.panel);

    // Decorative floating orbs - animated only in full motion mode
    this.orbs = [];
    for (let i = 0; i < 8; i++) {
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 16, 16),
        new THREE.MeshStandardMaterial({
          color: 0x00aaff,
          emissive: 0x0044ff,
          emissiveIntensity: 0.5
        })
      );
      orb.userData.angle = (i / 8) * Math.PI * 2;
      orb.userData.radius = 2.5;
      orb.userData.speed = 0.3 + Math.random() * 0.2;
      orb.userData.yOffset = Math.random() * 0.5;

      // Set initial position
      orb.position.set(
        Math.cos(orb.userData.angle) * orb.userData.radius,
        1.5 + orb.userData.yOffset,
        Math.sin(orb.userData.angle) * orb.userData.radius
      );

      this.scene.add(orb);
      this.orbs.push(orb);
    }

    // In reduced motion mode, make orbs dimmer and static
    this.motion.onChange((reduced) => {
      this.orbs.forEach(orb => {
        orb.material.emissiveIntensity = reduced ? 0.1 : 0.5;
        orb.material.opacity = reduced ? 0.3 : 1.0;
        orb.material.transparent = reduced;
      });
    });

    // Ground plane
    const groundGeo = new THREE.PlaneGeometry(20, 20);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x1a1a2e });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);
  }

  _createUI() {
    // Motion toggle button (visible to all users)
    const toggleBtn = document.createElement('button');
    toggleBtn.textContent = 'Toggle Animations';
    toggleBtn.setAttribute('aria-label', 'Toggle scene animations on or off');
    toggleBtn.style.cssText = `
      position: absolute; bottom: 16px; right: 16px; padding: 8px 16px;
      background: rgba(0,0,0,0.7); color: white; border: 1px solid #555;
      border-radius: 4px; cursor: pointer; font-size: 14px; z-index: 10;
    `;
    toggleBtn.addEventListener('click', () => {
      const currentlyReduced = this.motion.reducedMotion;
      this.motion.setManualPreference(!currentlyReduced);
      toggleBtn.textContent = this.motion.reducedMotion
        ? 'Enable Animations'
        : 'Reduce Animations';
    });
    this.container.style.position = 'relative';
    this.container.appendChild(toggleBtn);

    // Update button text based on current state
    this.motion.onChange((reduced) => {
      toggleBtn.textContent = reduced ? 'Enable Animations' : 'Reduce Animations';
    });
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const time = performance.now() * 0.001;

    if (!this.motion.reducedMotion) {
      // Animate floating orbs
      this.orbs.forEach(orb => {
        orb.userData.angle += orb.userData.speed * 0.01;
        orb.position.x = Math.cos(orb.userData.angle) * orb.userData.radius;
        orb.position.z = Math.sin(orb.userData.angle) * orb.userData.radius;
        orb.position.y = 1.5 + Math.sin(time * orb.userData.speed) * 0.3 + orb.userData.yOffset;
      });
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

new MotionAwareScene(document.getElementById('app'));
```

### Example 2: Reduced Motion GSAP Integration

```javascript
import gsap from 'gsap';

class MotionAwareAnimator {
  constructor(motionManager) {
    this.motion = motionManager;
  }

  // Animate a Three.js object with reduced motion fallback
  animateTo(object, properties, options = {}) {
    const {
      duration = 1,
      ease = 'power2.inOut',
      onComplete,
      reducedDuration = 0, // 0 means instant
      reducedEase = 'none'
    } = options;

    if (this.motion.reducedMotion) {
      // Instant or minimal animation
      if (reducedDuration === 0) {
        Object.assign(object, properties);
        onComplete?.();
      } else {
        gsap.to(object, {
          ...properties,
          duration: reducedDuration,
          ease: reducedEase,
          onComplete
        });
      }
    } else {
      gsap.to(object, {
        ...properties,
        duration,
        ease,
        onComplete
      });
    }
  }

  // Staggered animation with reduced motion support
  staggerAnimate(objects, properties, options = {}) {
    const {
      duration = 0.8,
      stagger = 0.1,
      ease = 'back.out(1.7)',
      onComplete
    } = options;

    if (this.motion.reducedMotion) {
      // Apply final state immediately to all objects
      objects.forEach(obj => {
        Object.keys(properties).forEach(key => {
          if (key === 'position' || key === 'rotation' || key === 'scale') {
            Object.assign(obj[key], properties[key]);
          }
        });
      });
      onComplete?.();
    } else {
      objects.forEach((obj, i) => {
        gsap.to(obj.position, {
          ...properties.position,
          duration,
          delay: i * stagger,
          ease,
          onComplete: i === objects.length - 1 ? onComplete : undefined
        });
      });
    }
  }

  // Continuous animation (returns a control object)
  continuousAnimation(updateFn) {
    let active = !this.motion.reducedMotion;
    let rafId;

    const loop = () => {
      if (active) {
        updateFn();
        rafId = requestAnimationFrame(loop);
      }
    };

    this.motion.onChange((reduced) => {
      active = !reduced;
      if (active) loop();
      else cancelAnimationFrame(rafId);
    });

    if (active) loop();

    return {
      stop: () => { active = false; cancelAnimationFrame(rafId); }
    };
  }
}

// Usage
const motion = new MotionManager();
const animator = new MotionAwareAnimator(motion);

// Camera fly-in: instant in reduced motion, animated normally
animator.animateTo(camera.position, { x: 0, y: 3, z: 8 }, {
  duration: 2,
  ease: 'power3.inOut',
  reducedDuration: 0
});

// Panel entrance: staggered in normal mode, instant in reduced
animator.staggerAnimate(panels, {
  position: { y: 0 }
}, {
  duration: 0.6,
  stagger: 0.1,
  ease: 'back.out(1.7)'
});
```

### Example 3: CSS Media Query Approach for Overlay UI

```css
/* Default: full animations */
.scene-overlay {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.tooltip-enter {
  animation: tooltipSlideIn 0.3s ease-out;
}

@keyframes tooltipSlideIn {
  from { transform: translateY(10px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

/* Reduced motion: instant transitions */
@media (prefers-reduced-motion: reduce) {
  .scene-overlay {
    transition: none;
  }

  .tooltip-enter {
    animation: none;
  }

  /* Static fallback for loading spinner */
  .loading-spinner {
    animation: none;
    border-color: transparent;
  }
  .loading-spinner::after {
    content: 'Loading...';
    animation: none;
  }

  /* Reduce opacity changes instead of positional animation */
  .panel-hover {
    transition: opacity 0.1s ease;
  }
}
```

## Best Practices

1. **Detect the preference early.** Check `prefers-reduced-motion` before initializing animations so users never see motion they have opted out of.

2. **Listen for changes.** Users can toggle reduced motion during a session. Use `matchMedia.addEventListener('change', ...)` to respond dynamically.

3. **Provide a manual toggle.** Some users want reduced motion on some sites but not others. Add a visible "Reduce Animations" button that overrides the system preference.

4. **Replace motion with opacity transitions.** Instead of slide/scale/rotate transitions, use simple opacity fades. These convey state change without triggering vestibular responses.

5. **Keep essential functionality working.** Reduced motion should not break interactive features. Camera controls, object selection, and data displays must still function.

6. **Use `prefers-reduced-motion: no-preference` as the default.** Structure your CSS so animations are added for the default case, not removed for the reduced case. This follows progressive enhancement.

7. **Document your motion policy.** Include a statement in your app's accessibility page explaining what changes when reduced motion is enabled.

## Common Pitfalls

1. **Disabling all animation.** Reduced motion is not zero motion. Loading indicators, essential state transitions, and user-initiated actions should still have visual feedback, just simplified.

2. **Not stopping the requestAnimationFrame loop.** In reduced motion mode, if nothing is animating, consider rendering on demand (only when the scene changes) to save battery and CPU.

3. **Forgetting about scroll-triggered animations.** Scroll-linked animations (like parallax or scroll-based camera movement) are particularly problematic for vestibular disorders. Provide static alternatives.

4. **Only checking at startup.** The user may change their system preference while your app is running. Always listen for changes with `addEventListener`.

5. **Not considering auto-play video or animated textures.** Animated texture maps, video textures, and auto-playing media within the 3D scene also need to respect reduced motion preferences.

6. **Using JavaScript-only detection without CSS fallback.** If JavaScript fails to load, CSS-based `@media (prefers-reduced-motion: reduce)` still protects users from motion in overlay UI elements.

## Performance Considerations

- **Reduced motion can improve performance.** Disabling particle systems, post-processing effects, and continuous animation reduces GPU load. Frame this as a benefit: "Reduced motion mode uses less battery."

- **On-demand rendering saves power.** When animations are disabled, switch from continuous `requestAnimationFrame` to rendering only when `OrbitControls` reports a change event.

- **Fewer shader computations.** Animated shader effects (wave distortions, noise patterns) can be replaced with static textures in reduced motion mode, freeing up fragment shader capacity.

- **Simpler geometry for static states.** If objects are not rotating, lower LOD versions are less noticeable, allowing geometry reduction.

## References

- [prefers-reduced-motion (MDN)](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)
- [WCAG 2.1 Animation from Interactions (SC 2.3.3)](https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions.html)
- [CSS prefers-reduced-motion (CSS-Tricks)](https://css-tricks.com/almanac/rules/m/media/prefers-reduced-motion/)
- [W3C CSS Technique C39](https://www.w3.org/WAI/WCAG21/Techniques/css/C39)
- [Accessible Animation (web.dev)](https://web.dev/learn/accessibility/motion)
- [Accessible Animation and Movement (Pope Tech)](https://blog.pope.tech/2025/12/08/design-accessible-animation-and-movement/)
- [prefers-reduced-motion.com](http://www.prefers-reduced-motion.com)

## Related Topics

- [Keyboard Navigation](./keyboard-navigation.md) - Keyboard controls unaffected by motion preferences
- [Screen Reader Patterns](./screen-reader-patterns.md) - Announcing animation state changes
- [ARIA for 3D Content](./aria-for-3d-content.md) - ARIA attributes for interactive 3D elements
- [Performance Optimization](../14-performance-optimization/) - Rendering efficiency techniques

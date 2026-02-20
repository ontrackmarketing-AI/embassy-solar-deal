# GSAP Integration with Three.js
> Category: 02 - Ecosystem and Libraries | Difficulty: Intermediate | Three.js r170+

## Overview

GSAP (GreenSock Animation Platform) is the industry-standard JavaScript animation library, widely used for web animations due to its performance, easing system, and plugin ecosystem. When combined with Three.js, GSAP provides a powerful way to animate 3D objects, camera movements, material properties, and complex timelines without writing manual interpolation code.

Unlike Three.js's built-in AnimationMixer (designed for pre-authored clip-based animation from DCC tools), GSAP excels at programmatic, event-driven, and scroll-driven animations. You describe the target state and GSAP handles the interpolation, easing, and timing. This makes it ideal for interactive experiences, page transitions, UI-driven camera movements, and scroll-linked storytelling.

GSAP's plugin system extends its capabilities significantly. ScrollTrigger links animations to scroll progress, MotionPathPlugin moves objects along curves, and Flip handles layout transitions. All of these integrate naturally with Three.js because GSAP can animate any numeric property on any JavaScript object -- including Three.js vectors, quaternions, colors, and material uniforms.

## Prerequisites

- Basic Three.js scene setup (scene, camera, renderer, animation loop)
- Understanding of JavaScript objects and property access
- Familiarity with animation concepts (easing, duration, delay)
- npm/yarn for package installation

## Core Concepts

### Installation

```bash
npm install gsap
```

GSAP is free for standard use. The premium plugins (ScrollSmoother, SplitText, DrawSVG, etc.) require a GSAP Club membership but ScrollTrigger is free.

### Basic Tweens: gsap.to, gsap.from, gsap.fromTo

GSAP can animate any numeric property on any object, including Three.js objects:

```js
import * as THREE from 'three';
import gsap from 'gsap';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const geometry = new THREE.BoxGeometry(1, 1, 1);
const material = new THREE.MeshStandardMaterial({ color: 0x4488ff });
const cube = new THREE.Mesh(geometry, material);
scene.add(cube);

const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 5, 5);
scene.add(light);
scene.add(new THREE.AmbientLight(0xffffff, 0.3));

camera.position.z = 5;

// gsap.to -- animate TO target values
gsap.to(cube.position, {
  x: 2,
  duration: 1.5,
  ease: 'power2.out',
});

// gsap.from -- animate FROM starting values to current values
gsap.from(cube.scale, {
  x: 0, y: 0, z: 0,
  duration: 1,
  ease: 'elastic.out(1, 0.5)',
});

// gsap.fromTo -- explicit start and end
gsap.fromTo(cube.rotation,
  { y: -Math.PI },
  { y: Math.PI, duration: 2, ease: 'power1.inOut' }
);

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();
```

### Easing Functions

GSAP provides a comprehensive easing library:

```js
// Standard eases: power1-4, sine, circ, expo, back, bounce, elastic
gsap.to(cube.position, { y: 3, ease: 'power2.out', duration: 1 });
gsap.to(cube.position, { y: 3, ease: 'bounce.out', duration: 1.5 });
gsap.to(cube.position, { y: 3, ease: 'elastic.out(1, 0.3)', duration: 2 });
gsap.to(cube.position, { y: 3, ease: 'back.out(1.7)', duration: 1 });

// Ease types: .in (accelerate), .out (decelerate), .inOut (both)
gsap.to(cube.position, { x: 3, ease: 'power3.inOut', duration: 1.5 });

// Custom ease (cubic bezier)
gsap.to(cube.position, { x: 3, ease: 'M0,0 C0.5,0 0.5,1 1,1', duration: 1 });

// Steps
gsap.to(cube.rotation, { y: Math.PI * 2, ease: 'steps(8)', duration: 2 });

// "none" for linear
gsap.to(cube.rotation, { z: Math.PI * 2, ease: 'none', duration: 3 });
```

### GSAP Timeline

Timelines sequence and coordinate multiple tweens:

```js
const tl = gsap.timeline({
  defaults: { duration: 0.8, ease: 'power2.inOut' },
});

tl.to(cube.position, { y: 2 })
  .to(cube.rotation, { x: Math.PI }, '-=0.4')  // overlap by 0.4s
  .to(cube.scale, { x: 1.5, y: 1.5, z: 1.5 })
  .to(cube.position, { y: 0, x: -2 }, '+=0.2') // delay by 0.2s
  .to(cube.rotation, { y: Math.PI * 2 }, '<')   // start at same time as previous
  .to(cube.scale, { x: 1, y: 1, z: 1 });
```

Position parameter shortcuts:
- `"+=0.5"` -- 0.5s after the previous tween ends
- `"-=0.3"` -- 0.3s before the previous tween ends (overlap)
- `"<"` -- at the start of the previous tween
- `"<0.2"` -- 0.2s after the start of the previous tween
- `2` -- absolute time of 2 seconds

### Animating Materials and Colors

GSAP can animate material properties directly:

```js
// Animate opacity
gsap.to(material, {
  opacity: 0.3,
  duration: 1,
  onStart: () => { material.transparent = true; },
});

// Animate color using a proxy object
const colorProxy = { r: 1, g: 0.27, b: 0 };
gsap.to(colorProxy, {
  r: 0, g: 0.5, b: 1,
  duration: 2,
  onUpdate: () => {
    material.color.setRGB(colorProxy.r, colorProxy.g, colorProxy.b);
  },
});

// Or animate the color hex directly
gsap.to(material.color, {
  r: 0,
  g: 0.5,
  b: 1.0,
  duration: 2,
});

// Animate emissive intensity
gsap.to(material, {
  emissiveIntensity: 2,
  duration: 0.5,
  yoyo: true,
  repeat: 3,
});
```

### Callbacks and Events

```js
gsap.to(cube.position, {
  x: 3,
  duration: 2,
  onStart: () => console.log('Animation started'),
  onUpdate: () => {
    // Called every frame during the tween
    // Good for updating things that depend on the animated value
    renderer.render(scene, camera);
  },
  onComplete: () => console.log('Animation finished'),
  onRepeat: () => console.log('Repeating'),
});
```

### Repeat, Yoyo, and Stagger

```js
// Repeat forever with yoyo
gsap.to(cube.position, {
  y: 2,
  duration: 1,
  ease: 'sine.inOut',
  repeat: -1,   // -1 = infinite
  yoyo: true,    // reverse on each repeat
});

// Stagger multiple objects
const cubes = [];
for (let i = 0; i < 10; i++) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.5, 0.5),
    new THREE.MeshStandardMaterial({ color: `hsl(${i * 36}, 80%, 60%)` })
  );
  mesh.position.x = i - 4.5;
  scene.add(mesh);
  cubes.push(mesh);
}

// Animate all cubes with stagger
gsap.to(cubes.map(c => c.position), {
  y: 2,
  duration: 0.6,
  ease: 'back.out(1.7)',
  stagger: 0.1,  // 0.1s delay between each
  repeat: -1,
  yoyo: true,
});
```

### GSAP vs Tween.js

| Feature | GSAP | Tween.js |
|---------|------|----------|
| Easing library | 30+ built-in eases | ~30 eases |
| Timeline | Full timeline with nesting | Manual chaining |
| ScrollTrigger | First-party plugin | Requires external solution |
| Performance | Highly optimized, handles 1000s of tweens | Good for moderate use |
| Stagger | Built-in | Manual |
| MotionPath | Plugin available | Not included |
| Bundle size | ~26kb min+gz (core) | ~5kb min+gz |
| License | Free for most use, paid for premium plugins | MIT |

GSAP is the better choice for complex, timeline-based, or scroll-driven Three.js animations. Tween.js is lighter and sufficient for simple property tweens.

## Complete Code Examples

### Example 1: Camera Path Animation

```js
import * as THREE from 'three';
import gsap from 'gsap';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// Build scene
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x444444 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const spheres = [];
for (let i = 0; i < 5; i++) {
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 32, 32),
    new THREE.MeshStandardMaterial({ color: `hsl(${i * 72}, 70%, 60%)` })
  );
  sphere.position.set(Math.cos(i * 1.26) * 3, 0.5, Math.sin(i * 1.26) * 3);
  sphere.castShadow = true;
  scene.add(sphere);
  spheres.push(sphere);
}

scene.add(new THREE.AmbientLight(0xffffff, 0.4));
const dirLight = new THREE.DirectionalLight(0xffffff, 1);
dirLight.position.set(5, 8, 5);
dirLight.castShadow = true;
scene.add(dirLight);

// Camera target for lookAt
const lookTarget = new THREE.Vector3(0, 0, 0);

// Timeline-based camera flythrough
const tl = gsap.timeline({ repeat: -1, repeatDelay: 1 });

tl.set(camera.position, { x: 0, y: 8, z: 8 })
  .to(camera.position, {
    x: 5, y: 3, z: 5,
    duration: 3,
    ease: 'power2.inOut',
  })
  .to(camera.position, {
    x: -3, y: 1, z: 4,
    duration: 2.5,
    ease: 'power1.inOut',
  })
  .to(lookTarget, {
    x: 2, y: 0, z: -1,
    duration: 2,
    ease: 'sine.inOut',
  }, '<')
  .to(camera.position, {
    x: 0, y: 6, z: 0.1,
    duration: 2,
    ease: 'power2.inOut',
  })
  .to(lookTarget, {
    x: 0, y: 0, z: 0,
    duration: 1.5,
    ease: 'sine.inOut',
  }, '<');

function animate() {
  requestAnimationFrame(animate);
  camera.lookAt(lookTarget);
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Interactive Click-to-Animate

```js
import * as THREE from 'three';
import gsap from 'gsap';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1).translateTo(5, 5, 5));

// Create grid of boxes
const boxes = [];
for (let x = -2; x <= 2; x++) {
  for (let z = -2; z <= 2; z++) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.6, 0.6),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(Math.random(), 0.7, 0.6),
      })
    );
    box.position.set(x * 1.2, 0.3, z * 1.2);
    scene.add(box);
    boxes.push(box);
  }
}

// Raycaster for clicks
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

renderer.domElement.addEventListener('click', (event) => {
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);

  const intersects = raycaster.intersectObjects(boxes);
  if (intersects.length > 0) {
    const clicked = intersects[0].object;

    // Kill any active tweens on this object
    gsap.killTweensOf(clicked.position);
    gsap.killTweensOf(clicked.scale);
    gsap.killTweensOf(clicked.rotation);

    // Bounce up animation
    const tl = gsap.timeline();
    tl.to(clicked.position, { y: 2.5, duration: 0.4, ease: 'power2.out' })
      .to(clicked.rotation, { x: Math.PI * 2, duration: 0.6, ease: 'power1.inOut' }, 0)
      .to(clicked.scale, { x: 1.4, y: 1.4, z: 1.4, duration: 0.2 }, 0)
      .to(clicked.scale, { x: 1, y: 1, z: 1, duration: 0.3 }, 0.2)
      .to(clicked.position, { y: 0.3, duration: 0.5, ease: 'bounce.out' });
  }
});

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();
```

### Example 3: ScrollTrigger Basics with Three.js

```js
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Create scrollable page
document.body.style.height = '400vh';
document.body.style.margin = '0';

const canvas = document.createElement('canvas');
canvas.style.position = 'fixed';
canvas.style.top = '0';
canvas.style.left = '0';
canvas.style.width = '100%';
canvas.style.height = '100%';
canvas.style.zIndex = '-1';
document.body.appendChild(canvas);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 5);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);

const torus = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1, 0.3, 128, 32),
  new THREE.MeshStandardMaterial({ color: 0x4488ff, metalness: 0.6, roughness: 0.3 })
);
scene.add(torus);
scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

// Scroll-linked animation
gsap.to(torus.rotation, {
  y: Math.PI * 4,
  x: Math.PI * 2,
  ease: 'none',
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1, // smooth scrubbing (1 second catch-up)
  },
});

gsap.to(torus.position, {
  x: 3,
  z: -2,
  ease: 'power1.inOut',
  scrollTrigger: {
    trigger: document.body,
    start: '25% top',
    end: '75% bottom',
    scrub: 1,
  },
});

gsap.to(torus.material.color, {
  r: 1.0, g: 0.3, b: 0.5,
  scrollTrigger: {
    trigger: document.body,
    start: '50% top',
    end: '100% bottom',
    scrub: 1,
  },
});

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Use `gsap.killTweensOf()` before starting new tweens on the same target.** Overlapping tweens on the same property cause conflicts. Always kill existing tweens first.

2. **Animate in the render loop context.** If your scene only renders when needed, add `renderer.render(scene, camera)` to GSAP's `onUpdate` callback to ensure the scene redraws during animation.

3. **Use timelines for sequenced animations.** Individual `gsap.to()` calls with delays are harder to maintain than a single timeline with position parameters.

4. **Prefer GSAP eases over manual interpolation.** GSAP's easing functions are heavily optimized and produce smoother results than hand-rolled lerp code.

5. **Use `scrub` with ScrollTrigger for scroll-linked 3D animation.** A numeric scrub value (e.g., `scrub: 1`) provides smooth catch-up behavior that prevents jittery camera movements.

6. **Use proxy objects for complex properties.** When animating things like shader uniforms or camera lookAt targets, create a plain object with the properties you want to animate and apply them in `onUpdate`.

## Common Pitfalls

1. **Forgetting to register plugins.** `gsap.registerPlugin(ScrollTrigger)` must be called before using ScrollTrigger. Missing this causes silent failures.

2. **Not rendering during GSAP animations.** If your Three.js scene is not in a continuous render loop, GSAP animations will update values but nothing will appear on screen. Use `onUpdate` to trigger renders.

3. **Animating THREE.Color directly with hex strings.** GSAP cannot tween `material.color` with a hex string. Instead, animate the `.r`, `.g`, `.b` properties individually or use a proxy.

4. **Creating tweens in a render loop.** Calling `gsap.to()` inside `requestAnimationFrame` or `useFrame` creates a new tween every frame, which crashes the page. Create tweens in event handlers, effects, or initialization.

5. **Not cleaning up on unmount.** In React, kill GSAP tweens and ScrollTriggers in `useEffect` cleanup to prevent memory leaks and errors on unmounted components.

6. **Using `immediateRender: true` unintentionally with `gsap.from`.** `gsap.from()` renders the starting state immediately by default, which can cause visual flashes. Set `immediateRender: false` if the tween has a delay or ScrollTrigger.

## Performance Considerations

- GSAP is highly optimized and can handle thousands of concurrent tweens at 60fps. Performance bottlenecks will almost always come from the Three.js renderer, not GSAP.
- Use `overwrite: 'auto'` on tweens to automatically kill conflicting tweens on the same properties, preventing wasted computation.
- For scroll-driven animations, use `scrub: true` (or a small number like `0.5`) rather than playing/reversing timelines on scroll events -- this avoids creating new tween instances on every scroll event.
- When animating many objects, use stagger rather than creating separate tweens for each object -- GSAP optimizes staggered tweens internally.
- If the Three.js scene only needs to render during GSAP animations, switch to on-demand rendering by calling `renderer.render()` in GSAP's `onUpdate` instead of running a continuous RAF loop.

## References

- [GSAP Official Documentation](https://gsap.com/docs/v3/)
- [GSAP ScrollTrigger Docs](https://gsap.com/docs/v3/Plugins/ScrollTrigger/)
- [GSAP GitHub Repository](https://github.com/greensock/GSAP)
- [Cinematic 3D Scroll with GSAP - Codrops](https://tympanus.net/codrops/2025/11/19/how-to-build-cinematic-3d-scroll-experiences-with-gsap/)
- [ScrollTrigger + Three.js - Frontend Horse](https://frontend.horse/episode/using-threejs-with-gsap-scrolltrigger/)
- [GSAP + Three.js Animations - Atomic Object](https://spin.atomicobject.com/animations-threejs-gsap/)
- [Camera Transitions with GSAP - Wael Yasmina](https://waelyasmina.net/articles/animating-camera-transitions-in-three-js-using-gsap/)

## Related Topics

- [React Three Fiber](./react-three-fiber.md)
- [Drei Helpers](./drei-helpers.md)
- [Leva and Theatre.js](./leva-and-theatre.md)
- [GSAP + Three.js Advanced Patterns](../11-animation-systems/gsap-threejs-integration.md)
- [GSAP ScrollTrigger](../21-scroll-based-animations/gsap-scroll-trigger.md)

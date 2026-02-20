# GSAP ScrollTrigger with Three.js
> Category: 21 - Scroll-Based Animations | Difficulty: Advanced | Three.js r170+

## Overview

GSAP ScrollTrigger is a plugin that links GSAP animations to scroll position, enabling scroll-driven 3D experiences. Instead of playing animations on a timer, ScrollTrigger maps the user's scroll progress to timeline progress, so scrolling down the page drives camera movement, object transformations, material changes, and scene transitions in a Three.js scene.

This technique is the foundation of modern scroll-based 3D websites. The Three.js canvas is typically fixed to the viewport while HTML content scrolls over or alongside it. ScrollTrigger calculates how far the user has scrolled through each section and maps that progress (0 to 1) to corresponding GSAP tweens. The `scrub` property creates a direct link between scroll position and animation progress, making the 3D scene respond instantly to scrolling.

ScrollTrigger handles the complexity of scroll normalization, velocity calculation, snap points, pinning, and responsive breakpoints. Combined with Three.js, it enables cinematic scroll experiences where every scroll movement choreographs camera paths, lighting changes, model animations, and shader effects.

## Prerequisites

- GSAP fundamentals (gsap.to, timelines, easing)
- Three.js scene setup with a fixed canvas
- Understanding of CSS position:fixed and z-index stacking
- Basic HTML/CSS layout for scrollable sections
- The GSAP + Three.js proxy pattern (animating objects via onUpdate)

## Core Concepts

### Setup: Fixed Canvas with Scrollable Page

The standard pattern: a fixed Three.js canvas behind scrollable HTML content:

```html
<style>
  body { margin: 0; }
  #canvas-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: -1;
  }
  .scroll-content {
    position: relative;
    z-index: 1;
  }
  .section {
    height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }
  .section h2 {
    color: white;
    font-size: 3rem;
    pointer-events: auto;
  }
</style>

<div id="canvas-container"></div>
<div class="scroll-content">
  <section class="section" id="section-1"><h2>Welcome</h2></section>
  <section class="section" id="section-2"><h2>Features</h2></section>
  <section class="section" id="section-3"><h2>Details</h2></section>
  <section class="section" id="section-4"><h2>Contact</h2></section>
</div>
```

```js
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);
```

### Basic ScrollTrigger + Three.js

Link a Three.js animation to scroll progress:

```js
const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0x4488ff })
);
scene.add(cube);

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

// Scrub-linked rotation
gsap.to(cube.rotation, {
  y: Math.PI * 4,
  ease: 'none',
  scrollTrigger: {
    trigger: '.scroll-content',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1, // 1 second smoothing
  },
});
```

Key ScrollTrigger properties:
- `trigger` -- the HTML element that defines the scroll range
- `start` -- when the animation starts (e.g., "top top" = when trigger top hits viewport top)
- `end` -- when the animation ends (e.g., "bottom bottom" = when trigger bottom hits viewport bottom)
- `scrub` -- links animation to scroll position. `true` for instant, number for smoothing duration
- `pin` -- pins the trigger element in place during the animation
- `markers` -- shows debug markers (development only)

### Scroll-Driven Camera Movement

```js
// Camera path controlled by scroll
const cameraPositions = {
  section1: { x: 0, y: 0, z: 5, lookX: 0, lookY: 0, lookZ: 0 },
  section2: { x: 3, y: 2, z: 4, lookX: 1, lookY: 0, lookZ: -1 },
  section3: { x: -2, y: 1, z: 3, lookX: -1, lookY: 0.5, lookZ: 0 },
  section4: { x: 0, y: 5, z: 8, lookX: 0, lookY: 0, lookZ: 0 },
};

const lookTarget = { x: 0, y: 0, z: 0 };

// Section 1 to 2 transition
gsap.to(camera.position, {
  x: cameraPositions.section2.x,
  y: cameraPositions.section2.y,
  z: cameraPositions.section2.z,
  scrollTrigger: {
    trigger: '#section-2',
    start: 'top bottom',
    end: 'top top',
    scrub: 1,
  },
});

gsap.to(lookTarget, {
  x: cameraPositions.section2.lookX,
  y: cameraPositions.section2.lookY,
  z: cameraPositions.section2.lookZ,
  scrollTrigger: {
    trigger: '#section-2',
    start: 'top bottom',
    end: 'top top',
    scrub: 1,
  },
});

// Repeat for each section transition...

// In render loop, always apply the lookTarget
function animate() {
  requestAnimationFrame(animate);
  camera.lookAt(lookTarget.x, lookTarget.y, lookTarget.z);
  renderer.render(scene, camera);
}
animate();
```

### Progress-Based Animation

Access the raw scroll progress for custom logic:

```js
ScrollTrigger.create({
  trigger: '#section-2',
  start: 'top bottom',
  end: 'bottom top',
  onUpdate: (self) => {
    const progress = self.progress; // 0 to 1

    // Use progress for custom effects
    cube.material.opacity = progress;
    cube.material.transparent = true;

    // Non-linear mapping
    const easedProgress = gsap.parseEase('power2.inOut')(progress);
    cube.position.y = easedProgress * 3;
  },
});
```

### Pinning Scenes

Pin the canvas in place while scroll animations play:

```js
// Pin a section while the 3D animation plays
const pinTl = gsap.timeline({
  scrollTrigger: {
    trigger: '#section-2',
    start: 'top top',
    end: '+=200%', // pin for 2x the viewport height of scroll
    pin: true,
    scrub: 1,
  },
});

pinTl
  .to(cube.rotation, { y: Math.PI * 2, duration: 1 })
  .to(cube.position, { y: 2, duration: 0.5 }, 0.3)
  .to(cube.scale, { x: 2, y: 2, z: 2, duration: 0.5 }, 0.5)
  .to(cube.material.color, { r: 1, g: 0.3, b: 0.5 }, 0.5);
```

### Scrub Smoothing

The `scrub` value controls how smoothly the animation catches up to scroll position:

```js
// Instant -- animation jumps to match scroll position
scrub: true

// 0.5 seconds -- fast catch-up, slightly smooth
scrub: 0.5

// 1 second -- moderate smoothing (recommended)
scrub: 1

// 3 seconds -- very smooth but laggy feel
scrub: 3
```

For camera animations, `scrub: 1` to `scrub: 2` prevents jittery motion from fast scrolling while keeping the scene responsive.

### Snap Points

Snap to specific progress points when the user stops scrolling:

```js
gsap.to(camera.position, {
  motionPath: [
    { x: 0, y: 0, z: 5 },
    { x: 3, y: 2, z: 4 },
    { x: -2, y: 4, z: 3 },
    { x: 0, y: 1, z: 6 },
  ],
  scrollTrigger: {
    trigger: '.scroll-content',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
    snap: {
      snapTo: [0, 0.33, 0.66, 1], // snap to these progress values
      duration: { min: 0.2, max: 0.6 }, // snap animation duration
      ease: 'power2.inOut',
    },
  },
});
```

### Scroll Velocity

Use scroll velocity for physics-based effects:

```js
let scrollVelocity = 0;

ScrollTrigger.create({
  trigger: '.scroll-content',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => {
    scrollVelocity = self.getVelocity() / 1000; // normalize
  },
});

function animate() {
  requestAnimationFrame(animate);

  // Apply velocity-based effects
  cube.rotation.x += scrollVelocity * 0.01;
  scene.fog.density = 0.02 + Math.abs(scrollVelocity) * 0.001;

  // Dampen velocity
  scrollVelocity *= 0.95;

  renderer.render(scene, camera);
}
```

## Complete Code Examples

### Example 1: Full Scroll-Driven 3D Experience

```js
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a1a);
scene.fog = new THREE.FogExp2(0x0a0a1a, 0.05);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.domElement.style.cssText = 'position:fixed;top:0;left:0;z-index:-1';
document.body.appendChild(renderer.domElement);

// Scrollable content
document.body.style.height = '500vh';

// Lights
scene.add(new THREE.AmbientLight(0x222244, 0.5));
const spotlight = new THREE.SpotLight(0xffffff, 2);
spotlight.position.set(5, 10, 5);
spotlight.castShadow = true;
scene.add(spotlight);

// Create scene objects
const torus = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1, 0.3, 128, 32),
  new THREE.MeshStandardMaterial({ color: 0x4488ff, metalness: 0.7, roughness: 0.2 })
);
torus.position.set(0, 1.5, 0);
torus.castShadow = true;
scene.add(torus);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshStandardMaterial({ color: 0x111122 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Floating particles
const particleCount = 200;
const particleGeo = new THREE.BufferGeometry();
const particlePositions = new Float32Array(particleCount * 3);
for (let i = 0; i < particleCount; i++) {
  particlePositions[i * 3] = (Math.random() - 0.5) * 20;
  particlePositions[i * 3 + 1] = Math.random() * 10;
  particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 20;
}
particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
const particles = new THREE.Points(particleGeo, new THREE.PointsMaterial({
  size: 0.05, color: 0x6688cc, transparent: true, opacity: 0.6,
}));
scene.add(particles);

// ScrollTrigger animations
const lookTarget = { x: 0, y: 1, z: 0 };

// Master scroll timeline
const scrollTl = gsap.timeline({
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1.5,
  },
});

scrollTl
  // Phase 1: Orbit around object
  .to(camera.position, { x: 5, y: 3, z: 5, duration: 1, ease: 'none' })
  .to(lookTarget, { x: 0, y: 1.5, z: 0, duration: 1, ease: 'none' }, '<')
  .to(torus.rotation, { y: Math.PI, duration: 1, ease: 'none' }, '<')

  // Phase 2: Rise up
  .to(camera.position, { x: 0, y: 8, z: 4, duration: 1, ease: 'none' })
  .to(lookTarget, { y: 2, duration: 1, ease: 'none' }, '<')
  .to(torus.material.color, { r: 1, g: 0.3, b: 0.5, duration: 1 }, '<')

  // Phase 3: Zoom in
  .to(camera.position, { x: 0, y: 2, z: 2.5, duration: 1, ease: 'none' })
  .to(lookTarget, { y: 1.5, duration: 1, ease: 'none' }, '<')
  .to(torus.material, { metalness: 1, roughness: 0, duration: 1 }, '<')

  // Phase 4: Pull back wide
  .to(camera.position, { x: -3, y: 5, z: 10, duration: 1, ease: 'none' })
  .to(lookTarget, { y: 1, duration: 1, ease: 'none' }, '<')
  .to(torus.rotation, { y: Math.PI * 4, duration: 1, ease: 'none' }, '<')
  .to(torus.material.color, { r: 0.2, g: 1.0, b: 0.5, duration: 1 }, '<');

// Spotlight follows scroll
gsap.to(spotlight.position, {
  x: -5,
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 2,
  },
});

// Particles drift with scroll
gsap.to(particles.rotation, {
  y: Math.PI * 2,
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.5,
  },
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Ambient animation (independent of scroll)
  torus.position.y = 1.5 + Math.sin(t) * 0.1;

  camera.lookAt(lookTarget.x, lookTarget.y, lookTarget.z);
  renderer.render(scene, camera);
}
animate();

// Resize handling
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
```

### Example 2: Section-Based Transitions with Snap

```js
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.style.cssText = 'position:fixed;top:0;left:0;z-index:-1';
document.body.appendChild(renderer.domElement);
document.body.style.height = '400vh';

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

// One object per section
const objects = [
  { geo: new THREE.TorusKnotGeometry(0.8, 0.3, 128, 32), color: 0x4488ff, pos: [0, 0, 0] },
  { geo: new THREE.IcosahedronGeometry(1), color: 0xff4488, pos: [0, 0, 0] },
  { geo: new THREE.OctahedronGeometry(1), color: 0x44ff88, pos: [0, 0, 0] },
  { geo: new THREE.TorusGeometry(0.8, 0.3, 16, 32), color: 0xffaa44, pos: [0, 0, 0] },
];

const meshes = objects.map((obj, i) => {
  const mat = new THREE.MeshStandardMaterial({
    color: obj.color,
    metalness: 0.6,
    roughness: 0.3,
    transparent: true,
    opacity: i === 0 ? 1 : 0,
  });
  const mesh = new THREE.Mesh(obj.geo, mat);
  mesh.position.set(...obj.pos);
  if (i > 0) mesh.scale.set(0.01, 0.01, 0.01);
  scene.add(mesh);
  return mesh;
});

camera.position.set(0, 0, 4);

// Scroll-based section transitions with snap
const sectionCount = 4;

for (let i = 0; i < sectionCount - 1; i++) {
  const progress = i / (sectionCount - 1);
  const nextProgress = (i + 1) / (sectionCount - 1);

  // Fade out current, scale down
  gsap.to(meshes[i].material, {
    opacity: 0,
    scrollTrigger: {
      trigger: document.body,
      start: `${progress * 100}% top`,
      end: `${(progress + 0.1) * 100}% top`,
      scrub: true,
    },
  });

  gsap.to(meshes[i].scale, {
    x: 0.01, y: 0.01, z: 0.01,
    scrollTrigger: {
      trigger: document.body,
      start: `${progress * 100}% top`,
      end: `${(progress + 0.1) * 100}% top`,
      scrub: true,
    },
  });

  // Fade in next, scale up
  gsap.to(meshes[i + 1].material, {
    opacity: 1,
    scrollTrigger: {
      trigger: document.body,
      start: `${(nextProgress - 0.1) * 100}% top`,
      end: `${nextProgress * 100}% top`,
      scrub: true,
    },
  });

  gsap.to(meshes[i + 1].scale, {
    x: 1, y: 1, z: 1,
    ease: 'back.out(1.7)',
    scrollTrigger: {
      trigger: document.body,
      start: `${(nextProgress - 0.1) * 100}% top`,
      end: `${nextProgress * 100}% top`,
      scrub: true,
    },
  });
}

// Snap to sections
ScrollTrigger.create({
  trigger: document.body,
  start: 'top top',
  end: 'bottom bottom',
  snap: {
    snapTo: 1 / (sectionCount - 1),
    duration: { min: 0.3, max: 0.6 },
    ease: 'power2.inOut',
  },
});

function animate() {
  requestAnimationFrame(animate);
  const t = performance.now() * 0.001;
  meshes.forEach((mesh, i) => {
    mesh.rotation.y = t * (0.3 + i * 0.1);
    mesh.rotation.x = Math.sin(t * 0.5 + i) * 0.2;
  });
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Scroll-Linked Shader Effect

```js
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 3);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.style.cssText = 'position:fixed;top:0;left:0;z-index:-1';
document.body.appendChild(renderer.domElement);
document.body.style.height = '400vh';

const shaderMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uScrollProgress: { value: 0 },
    uDistortion: { value: 0 },
    uColorShift: { value: 0 },
  },
  vertexShader: `
    uniform float uTime;
    uniform float uDistortion;
    varying vec2 vUv;
    varying float vDisplacement;

    void main() {
      vUv = uv;
      vec3 pos = position;

      // Scroll-driven distortion
      float wave = sin(pos.x * 5.0 + uTime * 2.0) * cos(pos.y * 5.0 + uTime * 1.5);
      pos += normal * wave * uDistortion * 0.3;
      vDisplacement = wave * uDistortion;

      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uScrollProgress;
    uniform float uColorShift;
    varying vec2 vUv;
    varying float vDisplacement;

    void main() {
      vec3 color1 = vec3(0.2, 0.4, 1.0);
      vec3 color2 = vec3(1.0, 0.2, 0.5);
      vec3 color3 = vec3(0.2, 1.0, 0.5);

      vec3 color = mix(color1, color2, uColorShift);
      color = mix(color, color3, uScrollProgress);
      color += vDisplacement * 0.5;
      color += 0.1 * sin(vUv.x * 20.0 + vUv.y * 20.0);

      gl_FragColor = vec4(color, 1.0);
    }
  `,
});

const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 128, 128),
  shaderMaterial
);
scene.add(sphere);

// Scroll drives shader uniforms
gsap.to(shaderMaterial.uniforms.uScrollProgress, {
  value: 1,
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
  },
});

gsap.to(shaderMaterial.uniforms.uDistortion, {
  value: 1,
  scrollTrigger: {
    trigger: document.body,
    start: '20% top',
    end: '60% top',
    scrub: 1,
  },
});

gsap.to(shaderMaterial.uniforms.uColorShift, {
  value: 1,
  scrollTrigger: {
    trigger: document.body,
    start: '40% top',
    end: '80% top',
    scrub: 1,
  },
});

// Also scroll camera
gsap.to(camera.position, {
  z: 1.5,
  scrollTrigger: {
    trigger: document.body,
    start: '60% top',
    end: 'bottom bottom',
    scrub: 1,
  },
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  shaderMaterial.uniforms.uTime.value = clock.getElapsedTime();
  sphere.rotation.y += 0.003;
  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Use `scrub` values between 0.5 and 2 for camera animations.** Too low causes jittery motion from fast scrolling; too high feels laggy and disconnected.

2. **Always include `markers: true` during development.** The visual markers show exactly where triggers start and end, making debugging much easier. Remove for production.

3. **Use a single master timeline for sequential scroll animations.** Multiple independent ScrollTriggers can conflict. A single timeline with `scrub` keeps everything synchronized.

4. **Normalize scroll height for consistent behavior.** Set the page height explicitly (e.g., `500vh`) rather than relying on content height, which can vary across browsers and devices.

5. **Handle resize events.** Call `ScrollTrigger.refresh()` after window resize to recalculate trigger positions.

6. **Use `ease: 'none'` on scrubbed tweens.** Easing is applied by the scrub smoothing itself. Adding ease on top creates double-easing artifacts.

7. **Keep the render loop running.** Even though GSAP drives the animation, you need a continuous render loop (or gsap.ticker callback) to draw the scene.

## Common Pitfalls

1. **Forgetting `gsap.registerPlugin(ScrollTrigger)`.** Without registration, ScrollTrigger properties are silently ignored.

2. **Using ease on scrubbed animations.** When `scrub` is active, the animation progress is directly mapped to scroll position. Adding easing curves makes the motion feel sluggish and unpredictable. Use `ease: 'none'` on the tween and let scrub smoothing handle the feel.

3. **Not refreshing after DOM changes.** If you dynamically add content or change section heights, call `ScrollTrigger.refresh()` to recalculate all trigger positions.

4. **Z-index conflicts.** The fixed canvas must have a lower z-index than scrollable content, or scroll events may not reach the page.

5. **Jittery camera from integer scroll values.** Some browsers report scroll position as integers, causing micro-jumps. The `scrub` smoothing value mitigates this -- never use `scrub: true` (instant) for camera animations.

6. **Mobile scroll issues.** Mobile browsers have elastic scroll, address bar hiding, and touch-specific behaviors. Test on real devices and consider `ScrollTrigger.normalizeScroll(true)` for consistent behavior.

7. **Memory leaks from uncleared ScrollTriggers.** In SPAs, call `ScrollTrigger.getAll().forEach(t => t.kill())` when navigating away from the page.

## Performance Considerations

- ScrollTrigger is extremely lightweight. The scroll listener uses `requestAnimationFrame` batching, so even dozens of ScrollTriggers add negligible CPU overhead.
- The `scrub` smoothing adds one lerp calculation per frame per ScrollTrigger. This is trivial compared to Three.js rendering cost.
- For very long pages (10000+ vh), consider using `invalidateOnRefresh: true` on ScrollTriggers that depend on dynamic positioning.
- `ScrollTrigger.normalizeScroll(true)` can improve performance on mobile by preventing native scroll jank, but test thoroughly.
- Pin spacers (from `pin: true`) add DOM elements. Large numbers of pinned sections can cause layout thrashing. Keep pinned sections to a minimum.
- Use `fastScrollEnd: true` to detect when fast-fling scrolling ends, allowing snap to engage faster.

## References

- [GSAP ScrollTrigger Docs](https://gsap.com/docs/v3/Plugins/ScrollTrigger/)
- [Cinematic 3D Scroll with GSAP - Codrops](https://tympanus.net/codrops/2025/11/19/how-to-build-cinematic-3d-scroll-experiences-with-gsap/)
- [ScrollTrigger + Three.js Forum](https://gsap.com/community/forums/topic/25016-scrolltrigger-and-threejs/)
- [Using Three.js with ScrollTrigger - Frontend Horse](https://frontend.horse/episode/using-threejs-with-gsap-scrolltrigger/)
- [Scroll-Revealed WebGL Gallery - Codrops](https://tympanus.net/codrops/2026/02/02/building-a-scroll-revealed-webgl-gallery-with-gsap-three-js-astro-and-barba-js/)
- [Scroll-Driven Presentation in Three.js - Medium](https://medium.com/@pablobandinopla/scroll-driven-presentation-in-threejs-with-gsap-a2be523e430a)

## Related Topics

- [GSAP Integration Basics](../02-ecosystem-and-libraries/gsap-integration.md)
- [Advanced GSAP + Three.js](../11-animation-systems/gsap-threejs-integration.md)
- [Parallax 3D Scenes](./parallax-3d-scenes.md)
- [Scroll Storytelling Patterns](./scroll-storytelling-patterns.md)

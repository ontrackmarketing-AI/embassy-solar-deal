# Parallax 3D Scenes
> Category: 21 - Scroll-Based Animations | Difficulty: Intermediate | Three.js r170+

## Overview

Parallax is a depth illusion created by moving layers at different speeds. In a 3D context with Three.js, parallax effects leverage the natural depth of a 3D scene -- objects closer to the camera move faster than distant objects -- to create immersive, responsive experiences driven by scroll position or mouse movement. This effect tricks the brain into perceiving depth and spatial relationships, making flat screens feel three-dimensional.

There are two primary forms of parallax in Three.js: **scroll parallax** (depth layers shift as the user scrolls) and **mouse parallax** (the camera or layers shift subtly based on cursor position). Both can be combined for rich interactive experiences. The key insight is that Three.js already provides real 3D perspective -- you do not need to fake parallax with CSS transforms. Simply moving the camera or shifting objects along the Z-axis creates genuine parallax.

Advanced techniques include using camera perspective for natural parallax, combining Three.js backgrounds with CSS foreground parallax, creating layered particle systems at different depths, and blending mouse-driven camera tilt with scroll-driven position changes.

## Prerequisites

- Three.js scene setup with PerspectiveCamera
- Understanding of perspective projection (near objects appear larger/faster)
- Mouse event handling (mousemove coordinates, normalization)
- Scroll event handling or GSAP ScrollTrigger
- CSS positioning (fixed, relative, absolute) for hybrid approaches

## Core Concepts

### Camera-Based Mouse Parallax

The simplest Three.js parallax: offset the camera slightly based on mouse position:

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Mouse tracking
const mouse = { x: 0, y: 0 };
const targetCameraPos = { x: 0, y: 0 };
const parallaxStrength = 0.5;

window.addEventListener('mousemove', (event) => {
  // Normalize to -1 to 1
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
});

function animate() {
  requestAnimationFrame(animate);

  // Target position based on mouse
  targetCameraPos.x = mouse.x * parallaxStrength;
  targetCameraPos.y = mouse.y * parallaxStrength;

  // Smooth lerp to target
  camera.position.x += (targetCameraPos.x - camera.position.x) * 0.05;
  camera.position.y += (targetCameraPos.y - camera.position.y) * 0.05;

  // Always look at center
  camera.lookAt(0, 0, 0);

  renderer.render(scene, camera);
}
animate();
```

Objects at different Z depths will naturally move at different apparent speeds due to perspective projection.

### Layer-Based Scroll Parallax

Position objects at different depths and move the camera on scroll:

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.style.cssText = 'position:fixed;top:0;left:0;z-index:-1';
document.body.appendChild(renderer.domElement);
document.body.style.height = '400vh';

scene.add(new THREE.AmbientLight(0xffffff, 0.5));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

// Create depth layers
const layers = [
  { z: -15, count: 20, size: 2, color: 0x334466, speed: 0.2 },   // far background
  { z: -8, count: 15, size: 1.5, color: 0x446688, speed: 0.5 },  // mid background
  { z: -3, count: 10, size: 1, color: 0x5588aa, speed: 0.8 },    // mid foreground
  { z: 2, count: 5, size: 0.5, color: 0x66aacc, speed: 1.2 },    // near foreground
];

const allMeshes = [];

layers.forEach((layer) => {
  for (let i = 0; i < layer.count; i++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(layer.size, layer.size, layer.size),
      new THREE.MeshStandardMaterial({
        color: layer.color,
        transparent: true,
        opacity: 0.8,
      })
    );
    mesh.position.set(
      (Math.random() - 0.5) * 20,
      (Math.random() - 0.5) * 15,
      layer.z + (Math.random() - 0.5) * 3
    );
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    mesh.userData.layer = layer;
    mesh.userData.baseY = mesh.position.y;
    scene.add(mesh);
    allMeshes.push(mesh);
  }
});

// Scroll parallax
let scrollY = 0;
let targetScrollY = 0;

window.addEventListener('scroll', () => {
  targetScrollY = window.scrollY / (document.body.scrollHeight - window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);

  // Smooth scroll value
  scrollY += (targetScrollY - scrollY) * 0.1;

  // Move camera vertically based on scroll
  camera.position.y = -scrollY * 10;

  // Each layer moves at a different rate (parallax)
  allMeshes.forEach((mesh) => {
    const layerSpeed = mesh.userData.layer.speed;
    mesh.position.y = mesh.userData.baseY - scrollY * 10 * layerSpeed;
    mesh.rotation.y += 0.002;
  });

  renderer.render(scene, camera);
}
animate();
```

### Perspective Parallax with Camera Tilt

Instead of moving layers, tilt the camera slightly for a perspective-based parallax:

```js
const cameraGroup = new THREE.Group();
scene.add(cameraGroup);
cameraGroup.add(camera);

const mouse = { x: 0, y: 0 };
const smoothMouse = { x: 0, y: 0 };

window.addEventListener('mousemove', (event) => {
  mouse.x = (event.clientX / window.innerWidth - 0.5) * 2;
  mouse.y = (event.clientY / window.innerHeight - 0.5) * 2;
});

function animate() {
  requestAnimationFrame(animate);

  // Smooth mouse tracking
  smoothMouse.x += (mouse.x - smoothMouse.x) * 0.05;
  smoothMouse.y += (mouse.y - smoothMouse.y) * 0.05;

  // Rotate the camera group (not the camera directly)
  // This creates natural perspective parallax
  cameraGroup.rotation.y = smoothMouse.x * 0.1;
  cameraGroup.rotation.x = -smoothMouse.y * 0.08;

  renderer.render(scene, camera);
}
```

Objects at different distances from the camera automatically parallax by different amounts because the rotation happens around the camera group's origin, not the camera itself.

### Scroll Parallax with GSAP ScrollTrigger

Using GSAP for precise scroll-linked parallax:

```js
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);

// Background layer -- slow movement
gsap.to(backgroundGroup.position, {
  y: -5,
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
  },
});

// Midground layer -- medium movement
gsap.to(midgroundGroup.position, {
  y: -10,
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
  },
});

// Foreground layer -- fast movement
gsap.to(foregroundGroup.position, {
  y: -15,
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
  },
});
```

### CSS + Three.js Parallax Hybrid

Combine a Three.js background with CSS parallax foreground elements:

```html
<style>
  .parallax-container {
    position: relative;
    perspective: 1000px;
    height: 100vh;
    overflow-x: hidden;
    overflow-y: auto;
  }

  #three-bg {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    z-index: 0;
  }

  .content-layer {
    position: relative;
    z-index: 1;
    padding: 100vh 0;
  }

  .parallax-card {
    background: rgba(0, 0, 0, 0.8);
    color: white;
    padding: 2rem;
    margin: 2rem auto;
    max-width: 600px;
    border-radius: 12px;
    backdrop-filter: blur(10px);
    transform: translateZ(0); /* create stacking context */
  }
</style>

<canvas id="three-bg"></canvas>
<div class="content-layer">
  <div class="parallax-card">
    <h2>Section 1</h2>
    <p>Content overlaid on the 3D scene</p>
  </div>
  <div class="parallax-card">
    <h2>Section 2</h2>
    <p>The 3D scene scrolls behind these cards</p>
  </div>
</div>
```

```js
const canvas = document.getElementById('three-bg');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });

// Three.js scene responds to scroll
window.addEventListener('scroll', () => {
  const scrollFraction = window.scrollY / (document.body.scrollHeight - window.innerHeight);
  // Move 3D scene elements
  camera.position.y = -scrollFraction * 5;
});
```

### Gyroscope Parallax (Mobile)

On mobile devices, use device orientation for parallax instead of mouse:

```js
let deviceTilt = { x: 0, y: 0 };

if (window.DeviceOrientationEvent) {
  window.addEventListener('deviceorientation', (event) => {
    // beta: tilt front-back (-180 to 180)
    // gamma: tilt left-right (-90 to 90)
    deviceTilt.x = (event.gamma || 0) / 45; // normalize to roughly -1 to 1
    deviceTilt.y = (event.beta || 0) / 45;
  });
}

function animate() {
  requestAnimationFrame(animate);

  // On mobile, use device tilt; on desktop, use mouse
  const inputX = 'ontouchstart' in window ? deviceTilt.x : mouse.x;
  const inputY = 'ontouchstart' in window ? deviceTilt.y : mouse.y;

  camera.position.x += (inputX * 0.5 - camera.position.x) * 0.05;
  camera.position.y += (inputY * 0.3 - camera.position.y) * 0.05;

  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
}
```

## Complete Code Examples

### Example 1: Multi-Layer Particle Parallax

```js
import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a15);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.z = 5;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.style.cssText = 'position:fixed;top:0;left:0';
document.body.appendChild(renderer.domElement);
document.body.style.height = '400vh';
document.body.style.margin = '0';

// Create particle layers at different depths
function createParticleLayer(count, depth, size, color, spread) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spread;
    positions[i * 3 + 1] = (Math.random() - 0.5) * spread * 2; // tall for scrolling
    positions[i * 3 + 2] = depth + (Math.random() - 0.5) * 2;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    size,
    color,
    transparent: true,
    opacity: 0.8,
    sizeAttenuation: true,
  });

  return new THREE.Points(geometry, material);
}

const layers = [
  createParticleLayer(500, -30, 0.3, 0x223355, 40),   // far -- small, dim
  createParticleLayer(300, -15, 0.2, 0x446688, 30),    // mid-far
  createParticleLayer(200, -5, 0.15, 0x6688aa, 20),    // mid
  createParticleLayer(100, 2, 0.1, 0x88bbdd, 15),      // near
  createParticleLayer(50, 5, 0.08, 0xaaddff, 10),      // very near -- tiny, bright
];

layers.forEach((layer) => scene.add(layer));

// Mouse parallax
const mouse = { x: 0, y: 0 };
const smooth = { x: 0, y: 0 };

window.addEventListener('mousemove', (e) => {
  mouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
  mouse.y = -(e.clientY / window.innerHeight - 0.5) * 2;
});

// Scroll tracking
let scrollProgress = 0;

window.addEventListener('scroll', () => {
  scrollProgress = window.scrollY / (document.body.scrollHeight - window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  const t = performance.now() * 0.001;

  // Smooth mouse
  smooth.x += (mouse.x - smooth.x) * 0.03;
  smooth.y += (mouse.y - smooth.y) * 0.03;

  // Camera responds to mouse
  camera.position.x = smooth.x * 0.8;
  camera.position.y = smooth.y * 0.5;

  // Each layer scrolls at different speed (parallax)
  layers.forEach((layer, i) => {
    const speed = 0.1 + i * 0.3; // far layers move slow, near layers fast
    layer.position.y = -scrollProgress * speed * 20;

    // Gentle rotation for life
    layer.rotation.y = t * 0.01 * (i + 1) + smooth.x * 0.05;
  });

  camera.lookAt(0, 0, -10);
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Interactive Scene with Combined Parallax

```js
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111122);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.domElement.style.cssText = 'position:fixed;top:0;left:0;z-index:-1';
document.body.appendChild(renderer.domElement);
document.body.style.height = '500vh';
document.body.style.margin = '0';

scene.add(new THREE.AmbientLight(0x334466, 0.5));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
keyLight.position.set(5, 8, 5);
keyLight.castShadow = true;
scene.add(keyLight);

// Camera group for mouse parallax
const cameraGroup = new THREE.Group();
scene.add(cameraGroup);
cameraGroup.add(camera);

// Background mountains (far layer)
const bgGroup = new THREE.Group();
scene.add(bgGroup);
for (let i = 0; i < 8; i++) {
  const mountain = new THREE.Mesh(
    new THREE.ConeGeometry(3 + Math.random() * 2, 4 + Math.random() * 3, 6),
    new THREE.MeshStandardMaterial({ color: 0x223344, flatShading: true })
  );
  mountain.position.set((i - 4) * 4, -3, -15 + Math.random() * 3);
  bgGroup.add(mountain);
}

// Midground trees (mid layer)
const midGroup = new THREE.Group();
scene.add(midGroup);
for (let i = 0; i < 12; i++) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 1, 6),
    new THREE.MeshStandardMaterial({ color: 0x553322 })
  );
  trunk.position.y = 0.5;
  tree.add(trunk);

  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(0.5, 1.5, 6),
    new THREE.MeshStandardMaterial({ color: 0x225533, flatShading: true })
  );
  crown.position.y = 1.5;
  tree.add(crown);

  tree.position.set((Math.random() - 0.5) * 16, -2, -6 + Math.random() * 3);
  tree.castShadow = true;
  midGroup.add(tree);
}

// Foreground rocks (near layer)
const fgGroup = new THREE.Group();
scene.add(fgGroup);
for (let i = 0; i < 6; i++) {
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.3 + Math.random() * 0.3),
    new THREE.MeshStandardMaterial({ color: 0x445566, flatShading: true })
  );
  rock.position.set((Math.random() - 0.5) * 10, -2.5, 2 + Math.random() * 2);
  rock.castShadow = true;
  fgGroup.add(rock);
}

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x223322 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2.5;
floor.receiveShadow = true;
scene.add(floor);

// Mouse parallax
const mouse = { x: 0, y: 0 };
window.addEventListener('mousemove', (e) => {
  mouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
  mouse.y = -(e.clientY / window.innerHeight - 0.5) * 2;
});

// Scroll parallax with GSAP -- layers move at different rates
gsap.to(bgGroup.position, {
  y: -3,
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
  },
});

gsap.to(midGroup.position, {
  y: -8,
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
  },
});

gsap.to(fgGroup.position, {
  y: -15,
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
  },
});

// Camera rises on scroll
gsap.to(camera.position, {
  y: 5,
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
  },
});

function animate() {
  requestAnimationFrame(animate);

  // Mouse parallax -- rotate camera group
  cameraGroup.rotation.y += (mouse.x * 0.1 - cameraGroup.rotation.y) * 0.05;
  cameraGroup.rotation.x += (-mouse.y * 0.06 - cameraGroup.rotation.x) * 0.05;

  renderer.render(scene, camera);
}
animate();
```

### Example 3: Scroll + Mouse Parallax Product Showcase

```js
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f0f1a);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.domElement.style.cssText = 'position:fixed;top:0;left:0;z-index:-1';
document.body.appendChild(renderer.domElement);
document.body.style.height = '400vh';
document.body.style.margin = '0';

scene.add(new THREE.AmbientLight(0x222244, 0.6));
const rimLight = new THREE.DirectionalLight(0x4488ff, 1);
rimLight.position.set(-3, 2, -2);
scene.add(rimLight);
const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
keyLight.position.set(3, 3, 3);
scene.add(keyLight);

// Product
const product = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1, 0.35, 128, 32),
  new THREE.MeshStandardMaterial({
    color: 0x4488ff,
    metalness: 0.8,
    roughness: 0.15,
  })
);
scene.add(product);

// Background floating shapes at various depths
const bgShapes = [];
for (let i = 0; i < 30; i++) {
  const shape = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.1 + Math.random() * 0.2),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(0.6 + Math.random() * 0.1, 0.5, 0.3),
      transparent: true,
      opacity: 0.4,
    })
  );
  shape.position.set(
    (Math.random() - 0.5) * 15,
    (Math.random() - 0.5) * 10,
    -3 - Math.random() * 10
  );
  shape.userData.depth = shape.position.z;
  shape.userData.baseY = shape.position.y;
  scene.add(shape);
  bgShapes.push(shape);
}

// Mouse parallax
const mouse = { x: 0, y: 0, smooth: { x: 0, y: 0 } };
window.addEventListener('mousemove', (e) => {
  mouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
  mouse.y = -(e.clientY / window.innerHeight - 0.5) * 2;
});

// Scroll animations
const scrollProxy = { progress: 0 };

gsap.to(scrollProxy, {
  progress: 1,
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
    onUpdate: (self) => {
      scrollProxy.progress = self.progress;
    },
  },
});

// Product transforms on scroll
gsap.to(product.rotation, {
  y: Math.PI * 4,
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
  },
});

gsap.to(product.position, {
  y: -1,
  x: 2,
  scrollTrigger: {
    trigger: document.body,
    start: '25% top',
    end: '75% top',
    scrub: 1,
  },
});

gsap.to(product.material.color, {
  r: 1.0, g: 0.3, b: 0.5,
  scrollTrigger: {
    trigger: document.body,
    start: '50% top',
    end: '100% top',
    scrub: 1,
  },
});

function animate() {
  requestAnimationFrame(animate);
  const t = performance.now() * 0.001;

  // Smooth mouse
  mouse.smooth.x += (mouse.x - mouse.smooth.x) * 0.04;
  mouse.smooth.y += (mouse.y - mouse.smooth.y) * 0.04;

  // Mouse parallax on product
  product.rotation.x = mouse.smooth.y * 0.3;
  product.rotation.z = mouse.smooth.x * 0.1;

  // Background shapes -- parallax based on depth
  bgShapes.forEach((shape) => {
    const depthFactor = Math.abs(shape.userData.depth) / 15;

    // Mouse parallax -- deeper objects move less
    shape.position.x += (mouse.smooth.x * depthFactor * 0.3 - (shape.position.x - shape.userData.baseY)) * 0.02;

    // Gentle rotation
    shape.rotation.y = t * (0.2 + depthFactor * 0.3);
    shape.rotation.x = t * 0.15;
  });

  // Camera subtle parallax
  camera.position.x += (mouse.smooth.x * 0.3 - camera.position.x) * 0.05;
  camera.position.y += (mouse.smooth.y * 0.2 - camera.position.y) * 0.05;
  camera.lookAt(product.position);

  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Use smooth interpolation (lerp) for mouse parallax.** Direct mouse tracking is jittery. Always lerp toward the target position with a factor of 0.03-0.08 for natural-feeling motion.

2. **Keep parallax subtle.** Large offsets break the illusion and can cause motion sickness. Camera movements of 0.5-1.0 units and rotations under 0.1 radians are usually sufficient.

3. **Use a camera group for rotation parallax.** Rotating a parent group that contains the camera creates more natural perspective parallax than offsetting the camera position.

4. **Layer objects at distinct depths.** Group objects into 3-5 depth layers with clear separation for a readable parallax effect. Too many layers with similar depths muddy the effect.

5. **Combine scroll and mouse parallax.** Scroll drives the primary narrative progression, while mouse adds a subtle interactive layer. They should complement, not compete.

6. **Test on mobile with gyroscope.** Replace mouse parallax with `deviceorientation` events on mobile for a native-feeling experience.

7. **Match CSS and Three.js parallax speeds.** When overlaying HTML content on a Three.js scene, ensure the scroll speeds feel consistent between the two layers.

## Common Pitfalls

1. **Motion sickness from excessive parallax.** Large movements, especially on mouse parallax, can cause discomfort. Keep camera rotations small and provide a `prefers-reduced-motion` media query fallback.

2. **Parallax fighting scroll position.** If the camera's Y position is driven by both scroll parallax and mouse parallax simultaneously, they can conflict. Use additive offsets: base scroll position + mouse offset.

3. **Performance on mobile.** Running continuous `mousemove` or `deviceorientation` handlers with high-frequency updates can drain battery. Throttle input events and use `requestAnimationFrame` for the actual updates.

4. **Incorrect mouse normalization.** The mouse position must be normalized relative to the viewport, not the page. Use `window.innerWidth/Height` for the denominator, not `document.body.scrollWidth/Height`.

5. **Fixed canvas blocking scroll events.** A `position: fixed` canvas covering the full viewport can intercept scroll events. Set `pointer-events: none` on the canvas or use a lower z-index with the scrollable content on top.

6. **Forgetting to handle resize.** When the window is resized, camera aspect ratio, renderer size, and parallax normalization factors all need updating.

## Performance Considerations

- Mouse parallax uses only two lerp operations per frame -- negligible CPU cost. The bottleneck is always the Three.js renderer.
- For particle-based parallax with thousands of particles, use `THREE.Points` with a single geometry rather than individual meshes. This keeps draw calls to one per layer.
- On mobile, `deviceorientation` events fire at 60Hz. Use `requestAnimationFrame` to batch updates and avoid layout thrashing.
- Scroll parallax with GSAP ScrollTrigger uses passive event listeners and RAF batching, which is more performant than raw `scroll` event handlers.
- Keep particle counts reasonable per layer: 100-500 for far layers, 20-50 for near layers. Near particles are larger and more visually prominent, so fewer are needed.
- Use `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))` to cap resolution on high-DPI displays.

## References

- [Crafting Scroll-Based Animations in Three.js - Codrops](https://tympanus.net/codrops/2022/01/05/crafting-scroll-based-animations-in-three-js/)
- [Three.js Journey - Scroll Based Animation](https://threejs-journey.com/lessons/scroll-based-animation)
- [SuperParallax Library](https://www.cssscript.com/2d-3d-parallax-super/)
- [CSS 3D Parallax - GeeksforGeeks](https://www.geeksforgeeks.org/css/how-to-create-a-3d-parallax-effect-in-css/)
- [GSAP ScrollTrigger Docs](https://gsap.com/docs/v3/Plugins/ScrollTrigger/)

## Related Topics

- [GSAP ScrollTrigger](./gsap-scroll-trigger.md)
- [Scroll Storytelling Patterns](./scroll-storytelling-patterns.md)
- [Camera Systems](../09-camera-systems/)
- [GSAP Integration](../02-ecosystem-and-libraries/gsap-integration.md)

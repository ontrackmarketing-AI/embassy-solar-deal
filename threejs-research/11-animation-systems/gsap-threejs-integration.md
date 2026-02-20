# Advanced GSAP + Three.js Integration Patterns
> Category: 11 - Animation Systems | Difficulty: Advanced | Three.js r170+

## Overview

This reference covers advanced patterns for combining GSAP with Three.js beyond basic property tweening. While the fundamentals of `gsap.to()` and timelines are covered in the ecosystem section, this document focuses on techniques used in production: animating shader uniforms and materials, creating complex camera paths, staggering 3D object animations, integrating GSAP's Flip plugin for layout transitions in 3D, and optimizing performance for demanding scenes.

GSAP's strength in the Three.js context is its ability to act as a high-level orchestration layer. Rather than writing frame-by-frame interpolation code, you describe motion declaratively through timelines and let GSAP handle the easing, timing, and sequencing. This is particularly powerful for scroll-driven experiences, product reveals, data visualization transitions, and cinematic camera sequences.

Advanced GSAP + Three.js work often involves a proxy pattern: GSAP animates a plain JavaScript object, and an `onUpdate` callback applies those values to Three.js objects that GSAP cannot access directly (like shader uniforms, buffer geometry attributes, or computed camera lookAt targets). This pattern unlocks virtually unlimited animation possibilities.

## Prerequisites

- GSAP fundamentals (gsap.to, timelines, easing, ScrollTrigger basics)
- Three.js scene setup, materials, cameras, and render loop
- Shader material basics (uniforms, vertex/fragment shaders)
- Understanding of Three.js coordinate systems and transforms
- npm/yarn installation

## Core Concepts

### The Proxy Object Pattern

GSAP can only animate properties it can access with dot notation. For Three.js properties that are nested, computed, or require method calls, use a proxy object:

```js
import * as THREE from 'three';
import gsap from 'gsap';

// Proxy for camera lookAt (which requires calling a method)
const cameraTarget = { x: 0, y: 0, z: 0 };
const lookAtVector = new THREE.Vector3();

gsap.to(cameraTarget, {
  x: 5, y: 2, z: -3,
  duration: 2,
  ease: 'power2.inOut',
  onUpdate: () => {
    lookAtVector.set(cameraTarget.x, cameraTarget.y, cameraTarget.z);
    camera.lookAt(lookAtVector);
  },
});

// Proxy for shader uniforms
const shaderProxy = { progress: 0, noiseScale: 1.0 };

gsap.to(shaderProxy, {
  progress: 1,
  noiseScale: 3.0,
  duration: 3,
  onUpdate: () => {
    material.uniforms.uProgress.value = shaderProxy.progress;
    material.uniforms.uNoiseScale.value = shaderProxy.noiseScale;
  },
});
```

### Animating Materials

GSAP can animate material properties directly for simple cases, or through proxies for complex ones:

```js
const material = new THREE.MeshStandardMaterial({
  color: new THREE.Color(0x4488ff),
  metalness: 0.5,
  roughness: 0.5,
  transparent: true,
  opacity: 1,
});

// Direct property animation
gsap.to(material, {
  opacity: 0,
  metalness: 1,
  roughness: 0,
  duration: 2,
  ease: 'power2.inOut',
});

// Color animation via the Color object
gsap.to(material.color, {
  r: 1.0,
  g: 0.2,
  b: 0.5,
  duration: 1.5,
});

// Emissive glow pulse
gsap.to(material, {
  emissiveIntensity: 2,
  duration: 0.3,
  ease: 'power2.out',
  yoyo: true,
  repeat: 5,
  onStart: () => {
    material.emissive = new THREE.Color(0xff4400);
  },
  onComplete: () => {
    material.emissiveIntensity = 0;
  },
});

// Multi-material transition
function transitionMaterial(mesh, newColor, newRoughness, newMetalness, duration = 1) {
  const tl = gsap.timeline();
  tl.to(mesh.material.color, {
    r: newColor.r, g: newColor.g, b: newColor.b,
    duration,
    ease: 'sine.inOut',
  })
  .to(mesh.material, {
    roughness: newRoughness,
    metalness: newMetalness,
    duration,
    ease: 'sine.inOut',
  }, 0);
  return tl;
}
```

### Advanced Camera Paths

Complex camera sequences using nested timelines:

```js
function createCameraFlythrough(camera, lookTarget) {
  const master = gsap.timeline({ paused: true });

  // Phase 1: Establish scene
  const phase1 = gsap.timeline();
  phase1
    .to(camera.position, { x: 0, y: 8, z: 12, duration: 3, ease: 'power2.inOut' })
    .to(lookTarget, { x: 0, y: 0, z: 0, duration: 3, ease: 'sine.inOut' }, 0);

  // Phase 2: Orbit
  const phase2 = gsap.timeline();
  const orbitProxy = { angle: 0 };
  phase2.to(orbitProxy, {
    angle: Math.PI * 1.5,
    duration: 4,
    ease: 'none',
    onUpdate: () => {
      const r = 8;
      camera.position.x = Math.cos(orbitProxy.angle) * r;
      camera.position.z = Math.sin(orbitProxy.angle) * r;
      camera.position.y = 3 + Math.sin(orbitProxy.angle * 2) * 2;
    },
  });

  // Phase 3: Zoom to detail
  const phase3 = gsap.timeline();
  phase3
    .to(camera.position, { x: 2, y: 1.5, z: 2, duration: 2.5, ease: 'power3.inOut' })
    .to(lookTarget, { x: 1, y: 1, z: 0, duration: 2.5, ease: 'power2.inOut' }, 0)
    .to(camera, { fov: 40, duration: 2.5, ease: 'power2.inOut',
      onUpdate: () => camera.updateProjectionMatrix()
    }, 0);

  // Phase 4: Pull back to overview
  const phase4 = gsap.timeline();
  phase4
    .to(camera.position, { x: -5, y: 10, z: 15, duration: 3, ease: 'power2.inOut' })
    .to(lookTarget, { x: 0, y: 0, z: 0, duration: 3, ease: 'sine.inOut' }, 0)
    .to(camera, { fov: 60, duration: 3, ease: 'power2.inOut',
      onUpdate: () => camera.updateProjectionMatrix()
    }, 0);

  master
    .add(phase1)
    .add(phase2, '-=0.5')
    .add(phase3, '-=0.5')
    .add(phase4, '-=0.5');

  return master;
}

// Usage
const lookTarget = { x: 0, y: 0, z: 0 };
const flythrough = createCameraFlythrough(camera, lookTarget);

// In render loop
function animate() {
  requestAnimationFrame(animate);
  camera.lookAt(lookTarget.x, lookTarget.y, lookTarget.z);
  renderer.render(scene, camera);
}

// Trigger
document.addEventListener('click', () => flythrough.play());
```

### Staggered 3D Animations

GSAP's stagger system works with arrays of Three.js objects:

```js
// Create a grid of objects
const grid = [];
const gridSize = 10;

for (let x = 0; x < gridSize; x++) {
  for (let z = 0; z < gridSize; z++) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.5),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(
          (x + z) / (gridSize * 2), 0.7, 0.5
        ),
      })
    );
    mesh.position.set(x - gridSize / 2, 0, z - gridSize / 2);
    scene.add(mesh);
    grid.push(mesh);
  }
}

// Stagger from center outward
function waveAnimation() {
  gsap.fromTo(
    grid.map((m) => m.position),
    { y: 0 },
    {
      y: 2,
      duration: 0.6,
      ease: 'back.out(1.7)',
      stagger: {
        each: 0.03,
        from: 'center', // stagger from center outward
        grid: [gridSize, gridSize],
      },
      yoyo: true,
      repeat: 1,
    }
  );
}

// Stagger with custom distance-based ordering
function rippleAnimation(epicenter) {
  // Sort by distance from epicenter
  const sorted = [...grid].sort((a, b) => {
    const distA = a.position.distanceTo(epicenter);
    const distB = b.position.distanceTo(epicenter);
    return distA - distB;
  });

  gsap.fromTo(
    sorted.map((m) => m.scale),
    { x: 1, y: 1, z: 1 },
    {
      x: 1.5, y: 2, z: 1.5,
      duration: 0.4,
      ease: 'back.out(2)',
      stagger: 0.02,
      yoyo: true,
      repeat: 1,
    }
  );
}

// Stagger rotation with color change
function cascadeRotation() {
  grid.forEach((mesh, i) => {
    gsap.to(mesh.rotation, {
      y: Math.PI * 2,
      duration: 0.8,
      delay: i * 0.01,
      ease: 'power2.inOut',
    });

    gsap.to(mesh.material.color, {
      r: Math.random(),
      g: Math.random(),
      b: Math.random(),
      duration: 0.8,
      delay: i * 0.01,
    });
  });
}
```

### Animating Shader Uniforms

GSAP with custom ShaderMaterial:

```js
const shaderMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uDistortion: { value: 0 },
    uColor1: { value: new THREE.Color(0x4488ff) },
    uColor2: { value: new THREE.Color(0xff4488) },
  },
  vertexShader: `
    uniform float uTime;
    uniform float uDistortion;
    varying vec2 vUv;
    varying float vElevation;
    void main() {
      vUv = uv;
      vec3 pos = position;
      float wave = sin(pos.x * 3.0 + uTime) * sin(pos.y * 3.0 + uTime * 0.7);
      pos.z += wave * uDistortion;
      vElevation = wave * uDistortion;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uProgress;
    uniform vec3 uColor1;
    uniform vec3 uColor2;
    varying vec2 vUv;
    varying float vElevation;
    void main() {
      vec3 color = mix(uColor1, uColor2, uProgress);
      color += vElevation * 0.3;
      gl_FragColor = vec4(color, 1.0);
    }
  `,
});

// Animate shader uniforms with a timeline
const shaderTimeline = gsap.timeline({ repeat: -1, yoyo: true });
shaderTimeline
  .to(shaderMaterial.uniforms.uProgress, { value: 1, duration: 2, ease: 'sine.inOut' })
  .to(shaderMaterial.uniforms.uDistortion, { value: 0.5, duration: 3, ease: 'power2.inOut' }, 0);

// Animate shader colors
gsap.to(shaderMaterial.uniforms.uColor1.value, {
  r: 1.0, g: 0.5, b: 0.0,
  duration: 4,
  ease: 'sine.inOut',
  repeat: -1,
  yoyo: true,
});
```

### On-Demand Rendering with GSAP

When the scene only needs to render during animations:

```js
let needsRender = false;

function render() {
  renderer.render(scene, camera);
  needsRender = false;
}

function requestRender() {
  if (!needsRender) {
    needsRender = true;
    requestAnimationFrame(render);
  }
}

// GSAP triggers renders via onUpdate
gsap.to(cube.position, {
  y: 3,
  duration: 2,
  onUpdate: requestRender,
  onComplete: requestRender,
});

// Also render on user interaction
controls.addEventListener('change', requestRender);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  requestRender();
});
```

### GSAP MotionPath for 3D Curves

Use CatmullRomCurve3 with GSAP for smooth 3D paths:

```js
import gsap from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
gsap.registerPlugin(MotionPathPlugin);

// Define a 3D curve
const curve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-5, 0, 5),
  new THREE.Vector3(-2, 3, 2),
  new THREE.Vector3(0, 1, -1),
  new THREE.Vector3(3, 4, -3),
  new THREE.Vector3(5, 0, -5),
]);

// Visualize the path
const curvePoints = curve.getPoints(100);
const curveGeometry = new THREE.BufferGeometry().setFromPoints(curvePoints);
const curveLine = new THREE.Line(curveGeometry, new THREE.LineBasicMaterial({ color: 0xffff00 }));
scene.add(curveLine);

// Animate an object along the curve using a progress proxy
const pathProxy = { progress: 0 };
const tangent = new THREE.Vector3();

gsap.to(pathProxy, {
  progress: 1,
  duration: 5,
  ease: 'power1.inOut',
  repeat: -1,
  onUpdate: () => {
    const point = curve.getPointAt(pathProxy.progress);
    mesh.position.copy(point);

    // Orient mesh along the curve
    curve.getTangentAt(pathProxy.progress, tangent);
    mesh.lookAt(point.clone().add(tangent));
  },
});
```

## Complete Code Examples

### Example 1: Product Reveal with Material Transitions

```js
import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 6);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.AmbientLight(0xffffff, 0.3));
const keyLight = new THREE.DirectionalLight(0xffffff, 2);
keyLight.position.set(5, 5, 3);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0x4488ff, 0.5);
fillLight.position.set(-3, 2, -3);
scene.add(fillLight);

// Product mesh
const productGeo = new THREE.TorusKnotGeometry(1, 0.35, 128, 32);
const productMat = new THREE.MeshStandardMaterial({
  color: 0x222222,
  metalness: 0,
  roughness: 1,
  transparent: true,
  opacity: 0,
});
const product = new THREE.Mesh(productGeo, productMat);
scene.add(product);

// Reveal animation
function revealProduct() {
  const tl = gsap.timeline();

  // Fade in
  tl.to(productMat, {
    opacity: 1,
    duration: 1,
    ease: 'power2.out',
  });

  // Spin reveal
  tl.from(product.rotation, {
    y: -Math.PI * 2,
    duration: 2,
    ease: 'power3.out',
  }, 0);

  // Scale up from small
  tl.from(product.scale, {
    x: 0.01, y: 0.01, z: 0.01,
    duration: 1.5,
    ease: 'elastic.out(1, 0.5)',
  }, 0);

  // Transition to shiny material
  tl.to(productMat, {
    metalness: 0.9,
    roughness: 0.1,
    duration: 1.5,
    ease: 'power2.inOut',
  }, 1);

  // Color shift
  tl.to(productMat.color, {
    r: 0.8, g: 0.6, b: 0.2, // gold
    duration: 1.5,
    ease: 'power2.inOut',
  }, 1);

  // Camera push in
  tl.to(camera.position, {
    z: 4,
    duration: 2,
    ease: 'power2.inOut',
  }, 0.5);

  return tl;
}

setTimeout(revealProduct, 500);

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Cinematic Scene with Multiple Objects

```js
import * as THREE from 'three';
import gsap from 'gsap';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a15);
scene.fog = new THREE.Fog(0x0a0a15, 8, 25);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 5, 15);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0x222244, 0.5));

const spotlight = new THREE.SpotLight(0xffffff, 0);
spotlight.position.set(0, 10, 0);
spotlight.angle = 0.3;
spotlight.penumbra = 0.5;
spotlight.castShadow = true;
scene.add(spotlight);

// Floor
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshStandardMaterial({ color: 0x111122 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Create objects for the scene
const objects = [];
const shapes = [
  new THREE.TorusGeometry(0.5, 0.2, 16, 32),
  new THREE.OctahedronGeometry(0.6),
  new THREE.IcosahedronGeometry(0.5),
  new THREE.TetrahedronGeometry(0.6),
  new THREE.DodecahedronGeometry(0.5),
];

for (let i = 0; i < 5; i++) {
  const mesh = new THREE.Mesh(
    shapes[i],
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(i / 5, 0.8, 0.5),
      metalness: 0.7,
      roughness: 0.2,
      transparent: true,
      opacity: 0,
    })
  );
  mesh.position.set(i * 2.5 - 5, 1, 0);
  mesh.castShadow = true;
  scene.add(mesh);
  objects.push(mesh);
}

// Cinematic sequence
const lookTarget = { x: 0, y: 1, z: 0 };
const master = gsap.timeline({ delay: 0.5 });

// Stage 1: Spotlight fade in
master.to(spotlight, { intensity: 5, duration: 1.5, ease: 'power2.in' });

// Stage 2: Objects appear one by one
objects.forEach((obj, i) => {
  master.to(obj.material, { opacity: 1, duration: 0.4, ease: 'power2.out' }, 1.5 + i * 0.2);
  master.from(obj.position, { y: -2, duration: 0.6, ease: 'back.out(1.7)' }, 1.5 + i * 0.2);
  master.from(obj.rotation, {
    y: Math.PI * 2,
    duration: 0.8,
    ease: 'power2.out',
  }, 1.5 + i * 0.2);
});

// Stage 3: Camera sweeps
master.to(camera.position, { x: -8, y: 3, z: 8, duration: 3, ease: 'power2.inOut' }, 3);
master.to(lookTarget, { x: -2, duration: 3, ease: 'sine.inOut' }, 3);

// Stage 4: Objects float up
master.to(objects.map(o => o.position), {
  y: 3,
  duration: 1.5,
  stagger: 0.15,
  ease: 'power2.inOut',
}, 5.5);

// Stage 5: Spin all objects
master.to(objects.map(o => o.rotation), {
  y: '+=6.28',
  duration: 2,
  stagger: 0.1,
  ease: 'power1.inOut',
}, 6);

// Stage 6: Camera rises for overview
master.to(camera.position, { x: 0, y: 12, z: 12, duration: 3, ease: 'power2.inOut' }, 7);
master.to(lookTarget, { x: 0, y: 2, z: 0, duration: 3, ease: 'sine.inOut' }, 7);

function animate() {
  requestAnimationFrame(animate);
  camera.lookAt(lookTarget.x, lookTarget.y, lookTarget.z);
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Interactive Timeline Scrubber

```js
import * as THREE from 'three';
import gsap from 'gsap';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 5);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.4));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

const mesh = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1, 0.3, 128, 32),
  new THREE.MeshStandardMaterial({ color: 0x4488ff, metalness: 0.5, roughness: 0.3 })
);
scene.add(mesh);

// Create a paused timeline
const tl = gsap.timeline({ paused: true });

tl.to(mesh.position, { y: 2, duration: 1, ease: 'power2.inOut' })
  .to(mesh.rotation, { y: Math.PI * 2, duration: 2, ease: 'none' }, 0)
  .to(mesh.scale, { x: 1.5, y: 1.5, z: 1.5, duration: 0.5, ease: 'back.out' }, 0.5)
  .to(mesh.scale, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'power2.inOut' }, 1.5)
  .to(mesh.material.color, { r: 1, g: 0.3, b: 0.5, duration: 2 }, 0)
  .to(mesh.position, { y: 0, duration: 1, ease: 'bounce.out' }, 1.5);

// Scrubber UI
const scrubber = document.createElement('input');
scrubber.type = 'range';
scrubber.min = '0';
scrubber.max = '1000';
scrubber.value = '0';
scrubber.style.cssText = 'position:fixed;bottom:30px;left:50%;transform:translateX(-50%);width:80%;z-index:10';
document.body.appendChild(scrubber);

const playBtn = document.createElement('button');
playBtn.textContent = 'Play';
playBtn.style.cssText = 'position:fixed;bottom:60px;left:50%;transform:translateX(-50%);z-index:10;padding:8px 24px;cursor:pointer';
document.body.appendChild(playBtn);

scrubber.addEventListener('input', () => {
  const progress = parseInt(scrubber.value) / 1000;
  tl.progress(progress);
  tl.pause();
});

playBtn.addEventListener('click', () => {
  if (tl.isActive()) {
    tl.pause();
    playBtn.textContent = 'Play';
  } else {
    tl.play();
    playBtn.textContent = 'Pause';
  }
});

// Sync scrubber with timeline progress
gsap.ticker.add(() => {
  if (tl.isActive()) {
    scrubber.value = String(tl.progress() * 1000);
  }
});

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Use the proxy pattern for complex properties.** When you cannot target a property directly (uniforms, computed values, method calls like lookAt), create a plain object and apply values in `onUpdate`.

2. **Create master timelines.** Nest sub-timelines into a master timeline for complex sequences. This allows scrubbing, reversing, and time-scaling the entire production.

3. **Use `overwrite: 'auto'` on interactive tweens.** When user actions trigger tweens on the same properties, `overwrite: 'auto'` prevents conflicting tweens from stacking up.

4. **Separate animation definition from triggering.** Create timelines as paused (`paused: true`) and trigger them from event handlers, scroll positions, or UI controls.

5. **Label timeline positions.** Use `tl.addLabel('reveal')` and reference labels in subsequent tweens for readable, maintainable sequences.

6. **Use `gsap.context()` for cleanup.** In frameworks like React, wrap all GSAP calls in a context and call `context.revert()` on unmount to kill all tweens and ScrollTriggers.

7. **Profile with GSAP's DevTools.** `GSDevTools.create()` provides a visual timeline scrubber during development.

## Common Pitfalls

1. **Animating camera.fov without updateProjectionMatrix.** Changing FOV does nothing visually unless you call `camera.updateProjectionMatrix()` in the `onUpdate` callback.

2. **Using gsap.to on the same property from multiple places.** GSAP tweens are additive by default. If two tweens target `mesh.position.x`, they conflict. Use `overwrite: true` or `gsap.killTweensOf()`.

3. **Not rendering during GSAP-only animation.** If your render loop only runs on demand, GSAP animations update values but nothing appears. Hook into `gsap.ticker` or use `onUpdate` to trigger renders.

4. **Creating tweens inside render loops.** `gsap.to()` inside `requestAnimationFrame` creates new tween objects every frame. Always create tweens in event handlers or initialization.

5. **Forgetting to dispose GSAP in React/SPA.** In Single Page Applications, navigating away without killing tweens causes errors and memory leaks. Use `gsap.context()` for automatic cleanup.

6. **Animating THREE.Color with hex strings.** `gsap.to(material.color, { value: '#ff0000' })` does not work. Animate `.r`, `.g`, `.b` individually.

## Performance Considerations

- GSAP's ticker runs at 60fps by default. If your Three.js scene runs at a lower framerate (VR at 72/90fps, mobile at 30fps), call `gsap.ticker.fps(targetFPS)` to match.
- For static scenes that only animate via GSAP, stop the RAF loop when no tweens are active. Use `gsap.ticker.add(render)` and `gsap.ticker.remove(render)` instead of a manual RAF loop.
- GSAP handles thousands of simultaneous tweens efficiently. The performance bottleneck is almost always Three.js rendering, not GSAP computation.
- When animating many objects with stagger, GSAP internally batches the stagger calculations. This is faster than creating individual tweens with manual delays.
- For scroll-linked animations, `scrub: true` performs better than `scrub: 0` because `true` applies the value directly without smoothing computation.

## References

- [GSAP Documentation](https://gsap.com/docs/v3/)
- [GSAP Timeline](https://gsap.com/docs/v3/GSAP/Timeline/)
- [GSAP MotionPathPlugin](https://gsap.com/docs/v3/Plugins/MotionPathPlugin/)
- [Cinematic 3D Scroll with GSAP - Codrops](https://tympanus.net/codrops/2025/11/19/how-to-build-cinematic-3d-scroll-experiences-with-gsap/)
- [Camera Transitions with GSAP - Wael Yasmina](https://waelyasmina.net/articles/animating-camera-transitions-in-three-js-using-gsap/)
- [GSAP + Three.js - Atomic Object](https://spin.atomicobject.com/animations-threejs-gsap/)
- [Scroll-Revealed WebGL Gallery - Codrops](https://tympanus.net/codrops/2026/02/02/building-a-scroll-revealed-webgl-gallery-with-gsap-three-js-astro-and-barba-js/)

## Related Topics

- [GSAP Integration Basics](../02-ecosystem-and-libraries/gsap-integration.md)
- [GSAP ScrollTrigger](../21-scroll-based-animations/gsap-scroll-trigger.md)
- [Keyframe Animation](./keyframe-animation.md)
- [Procedural Animation](./procedural-animation.md)
- [Scroll Storytelling Patterns](../21-scroll-based-animations/scroll-storytelling-patterns.md)

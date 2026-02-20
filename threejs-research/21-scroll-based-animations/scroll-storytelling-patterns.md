# Scroll Storytelling Patterns
> Category: 21 - Scroll-Based Animations | Difficulty: Advanced | Three.js r170+

## Overview

Scroll storytelling (or "scrollytelling") is a design pattern where the user's scroll position drives a narrative experience. In the context of Three.js, this means the 3D scene transforms, reveals, and transitions as the user scrolls through sections of content. Each scroll position corresponds to a specific state of the 3D scene -- camera angle, object visibility, lighting, material properties, and text overlays all change in concert to tell a story.

This technique has become the standard for premium product launches (Apple, Tesla), data visualization narratives, portfolio sites, and interactive documentation. The scroll input replaces traditional play/pause controls, giving users agency over the pacing while the developer controls the narrative arc. The combination of GSAP ScrollTrigger with Three.js provides the technical foundation for these experiences.

Scroll storytelling requires careful orchestration of multiple systems: scene state management, text/HTML overlay timing, camera choreography, and progressive content loading. The best implementations feel like interactive films where scrolling is the playback control, with each section revealing new information through 3D animation, text, and visual design.

## Prerequisites

- GSAP ScrollTrigger fundamentals (scrub, pin, snap, progress)
- Three.js scene management (adding/removing objects, camera control)
- HTML/CSS layout for overlaid text sections
- Understanding of narrative structure (setup, development, conclusion)
- Performance optimization for smooth scroll experiences

## Core Concepts

### Section-Based Scene Architecture

The foundation of scroll storytelling is dividing the experience into distinct sections, each with its own scene state:

```js
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Scene state definitions
const sceneStates = [
  {
    name: 'intro',
    camera: { x: 0, y: 2, z: 8 },
    lookAt: { x: 0, y: 0, z: 0 },
    lighting: { ambient: 0.3, directional: 0.8 },
    fog: { near: 10, far: 50 },
    objects: { hero: { visible: true, scale: 1 } },
  },
  {
    name: 'features',
    camera: { x: 3, y: 1, z: 4 },
    lookAt: { x: 1, y: 0.5, z: 0 },
    lighting: { ambient: 0.5, directional: 1.2 },
    fog: { near: 15, far: 60 },
    objects: { hero: { visible: true, scale: 1.2 } },
  },
  {
    name: 'details',
    camera: { x: 0, y: 0.5, z: 2 },
    lookAt: { x: 0, y: 0.5, z: 0 },
    lighting: { ambient: 0.6, directional: 1.5 },
    fog: { near: 5, far: 20 },
    objects: { hero: { visible: true, scale: 0.8 } },
  },
  {
    name: 'conclusion',
    camera: { x: -2, y: 4, z: 10 },
    lookAt: { x: 0, y: 1, z: 0 },
    lighting: { ambient: 0.4, directional: 1.0 },
    fog: { near: 12, far: 40 },
    objects: { hero: { visible: true, scale: 1 } },
  },
];

// Build scroll-linked transitions between states
function buildScrollTimeline(states, sceneObjects) {
  const master = gsap.timeline({
    scrollTrigger: {
      trigger: '.scroll-container',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1.5,
    },
  });

  const lookTarget = { x: 0, y: 0, z: 0 };
  const sectionDuration = 1 / (states.length - 1);

  for (let i = 0; i < states.length - 1; i++) {
    const from = states[i];
    const to = states[i + 1];
    const start = i * sectionDuration;

    master.to(camera.position, {
      x: to.camera.x, y: to.camera.y, z: to.camera.z,
      duration: sectionDuration,
      ease: 'none',
    }, start);

    master.to(lookTarget, {
      x: to.lookAt.x, y: to.lookAt.y, z: to.lookAt.z,
      duration: sectionDuration,
      ease: 'none',
    }, start);
  }

  return { master, lookTarget };
}
```

### Progressive Reveal Pattern

Show content progressively as the user scrolls into each section:

```js
function setupProgressiveReveal(sectionSelector, objectGroup, revealDirection = 'up') {
  const sections = document.querySelectorAll(sectionSelector);

  sections.forEach((section, i) => {
    // HTML text reveal
    const heading = section.querySelector('h2');
    const paragraph = section.querySelector('p');

    if (heading) {
      gsap.from(heading, {
        y: 50,
        opacity: 0,
        duration: 0.8,
        scrollTrigger: {
          trigger: section,
          start: 'top 80%',
          end: 'top 40%',
          scrub: 1,
        },
      });
    }

    if (paragraph) {
      gsap.from(paragraph, {
        y: 30,
        opacity: 0,
        duration: 0.8,
        scrollTrigger: {
          trigger: section,
          start: 'top 70%',
          end: 'top 30%',
          scrub: 1,
        },
      });
    }

    // 3D object reveal (if linked to this section)
    const linkedObject = objectGroup.children[i];
    if (linkedObject) {
      gsap.from(linkedObject.scale, {
        x: 0, y: 0, z: 0,
        scrollTrigger: {
          trigger: section,
          start: 'top 60%',
          end: 'top 20%',
          scrub: 1,
        },
      });

      gsap.from(linkedObject.position, {
        y: revealDirection === 'up' ? -3 : 3,
        scrollTrigger: {
          trigger: section,
          start: 'top 70%',
          end: 'top 30%',
          scrub: 1,
        },
      });
    }
  });
}
```

### Scroll-Driven Model Animation

Play back a GLTF model's embedded animation clip based on scroll progress:

```js
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

function setupScrollDrivenModelAnimation(modelPath, scene) {
  const loader = new GLTFLoader();

  loader.load(modelPath, (gltf) => {
    const model = gltf.scene;
    scene.add(model);

    const mixer = new THREE.AnimationMixer(model);
    const clip = gltf.animations[0];
    const action = mixer.clipAction(clip);
    action.play();
    action.paused = true; // pause -- scroll controls time

    // Map scroll to animation time
    ScrollTrigger.create({
      trigger: '.scroll-container',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        // Map scroll progress (0-1) to clip duration
        const time = self.progress * clip.duration;
        mixer.setTime(time);
      },
    });
  });
}
```

### Text + 3D Integration

Overlay HTML text that syncs with 3D scene changes:

```html
<style>
  .story-section {
    height: 100vh;
    display: flex;
    align-items: center;
    position: relative;
    z-index: 1;
    pointer-events: none;
  }

  .story-text {
    max-width: 400px;
    padding: 2rem;
    color: white;
    pointer-events: auto;
  }

  .story-text.left { margin-left: 5%; }
  .story-text.right { margin-left: auto; margin-right: 5%; }
  .story-text.center { margin: 0 auto; text-align: center; }

  .story-text h2 {
    font-size: 2.5rem;
    margin-bottom: 1rem;
    opacity: 0;
    transform: translateY(30px);
  }

  .story-text p {
    font-size: 1.1rem;
    line-height: 1.6;
    opacity: 0;
    transform: translateY(20px);
  }
</style>

<div class="story-section">
  <div class="story-text left" data-scene="intro">
    <h2>The Beginning</h2>
    <p>Our story starts here, where innovation meets design.</p>
  </div>
</div>

<div class="story-section">
  <div class="story-text right" data-scene="features">
    <h2>Built Different</h2>
    <p>Every surface is crafted with precision engineering.</p>
  </div>
</div>

<div class="story-section">
  <div class="story-text center" data-scene="details">
    <h2>The Details</h2>
    <p>Zoom in to see what sets us apart.</p>
  </div>
</div>
```

```js
// Animate text elements when their section enters view
document.querySelectorAll('.story-text').forEach((textBlock) => {
  const h2 = textBlock.querySelector('h2');
  const p = textBlock.querySelector('p');

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: textBlock.closest('.story-section'),
      start: 'top 60%',
      end: 'top 20%',
      scrub: 1,
    },
  });

  tl.to(h2, { opacity: 1, y: 0, duration: 0.5 })
    .to(p, { opacity: 1, y: 0, duration: 0.5 }, 0.2);

  // Fade out when leaving
  gsap.to([h2, p], {
    opacity: 0,
    y: -20,
    scrollTrigger: {
      trigger: textBlock.closest('.story-section'),
      start: 'bottom 60%',
      end: 'bottom 30%',
      scrub: 1,
    },
  });
});
```

### Waypoint Triggers

Trigger discrete events at specific scroll positions:

```js
class WaypointManager {
  constructor() {
    this.waypoints = [];
    this.triggered = new Set();
  }

  add(scrollProgress, callback, options = {}) {
    this.waypoints.push({
      progress: scrollProgress,
      callback,
      once: options.once !== false,
      direction: options.direction || 'both',
    });
  }

  check(currentProgress, direction) {
    this.waypoints.forEach((wp, i) => {
      const key = `wp_${i}`;
      const shouldFire = direction === 'down'
        ? currentProgress >= wp.progress
        : currentProgress <= wp.progress;

      if (shouldFire && !this.triggered.has(key)) {
        if (wp.direction === 'both' || wp.direction === direction) {
          wp.callback(currentProgress, direction);
          if (wp.once) this.triggered.add(key);
        }
      } else if (!shouldFire && this.triggered.has(key) && !wp.once) {
        this.triggered.delete(key);
      }
    });
  }
}

const waypoints = new WaypointManager();

// Add waypoints
waypoints.add(0.25, () => {
  // Trigger explosion particle effect
  particleSystem.emit(100);
}, { once: true });

waypoints.add(0.5, () => {
  // Change scene lighting
  gsap.to(scene.background, { r: 0.1, g: 0.05, b: 0.2, duration: 1 });
});

waypoints.add(0.75, (progress, dir) => {
  // Show/hide 3D label
  if (dir === 'down') labelGroup.visible = true;
  else labelGroup.visible = false;
}, { once: false, direction: 'both' });

// Connect to ScrollTrigger
ScrollTrigger.create({
  trigger: '.scroll-container',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => {
    const direction = self.direction === 1 ? 'down' : 'up';
    waypoints.check(self.progress, direction);
  },
});
```

### Scene Transition Manager

Manage smooth transitions between distinct scene configurations:

```js
class SceneTransitionManager {
  constructor(scene, camera, renderer) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.currentScene = null;
    this.transitions = {};
  }

  registerTransition(fromScene, toScene, config) {
    const key = `${fromScene}->${toScene}`;
    this.transitions[key] = config;
  }

  transitionTo(sceneName, progress) {
    if (this.currentScene === sceneName) return;

    const key = `${this.currentScene}->${sceneName}`;
    const config = this.transitions[key];

    if (config) {
      // Apply scene configuration at the given progress
      if (config.background) {
        this.scene.background.lerp(
          new THREE.Color(config.background), progress
        );
      }

      if (config.fog) {
        this.scene.fog.near = THREE.MathUtils.lerp(
          this.scene.fog.near, config.fog.near, progress
        );
        this.scene.fog.far = THREE.MathUtils.lerp(
          this.scene.fog.far, config.fog.far, progress
        );
      }

      if (config.objects) {
        config.objects.forEach(({ ref, visible, opacity }) => {
          if (visible !== undefined) ref.visible = visible;
          if (opacity !== undefined && ref.material) {
            ref.material.opacity = THREE.MathUtils.lerp(
              ref.material.opacity, opacity, progress
            );
          }
        });
      }
    }

    if (progress >= 1) {
      this.currentScene = sceneName;
    }
  }
}
```

## Complete Code Examples

### Example 1: Product Story Experience

```js
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// HTML structure
document.body.innerHTML = `
  <canvas id="bg"></canvas>
  <div class="scroll-story">
    <section class="story-panel" id="panel-intro">
      <div class="panel-text left">
        <h2>Introducing Nova</h2>
        <p>A revolution in form and function.</p>
      </div>
    </section>
    <section class="story-panel" id="panel-design">
      <div class="panel-text right">
        <h2>Designed for You</h2>
        <p>Every curve calculated. Every surface polished.</p>
      </div>
    </section>
    <section class="story-panel" id="panel-tech">
      <div class="panel-text left">
        <h2>Advanced Technology</h2>
        <p>Powered by next-generation engineering.</p>
      </div>
    </section>
    <section class="story-panel" id="panel-finale">
      <div class="panel-text center">
        <h2>Available Now</h2>
        <p>Experience the future today.</p>
      </div>
    </section>
  </div>
`;

// Styles
const style = document.createElement('style');
style.textContent = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  #bg { position: fixed; top: 0; left: 0; z-index: 0; }
  .scroll-story { position: relative; z-index: 1; }
  .story-panel { height: 100vh; display: flex; align-items: center; pointer-events: none; }
  .panel-text { max-width: 450px; padding: 2rem; color: white; font-family: system-ui; pointer-events: auto; }
  .panel-text.left { margin-left: 5%; }
  .panel-text.right { margin-left: auto; margin-right: 5%; }
  .panel-text.center { margin: 0 auto; text-align: center; }
  .panel-text h2 { font-size: 2.8rem; margin-bottom: 0.5rem; }
  .panel-text p { font-size: 1.2rem; opacity: 0.8; line-height: 1.6; }
`;
document.head.appendChild(style);

// Three.js setup
const canvas = document.getElementById('bg');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a15);
scene.fog = new THREE.FogExp2(0x0a0a15, 0.03);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1, 6);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;

scene.add(new THREE.AmbientLight(0x223344, 0.5));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
keyLight.position.set(5, 5, 3);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x4488ff, 0.8);
rimLight.position.set(-3, 2, -2);
scene.add(rimLight);

// Product (hero object)
const hero = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1, 0.35, 128, 32),
  new THREE.MeshStandardMaterial({
    color: 0x4488ff,
    metalness: 0.85,
    roughness: 0.15,
  })
);
hero.position.set(0, 0.5, 0);
scene.add(hero);

// Accent rings
const rings = [];
for (let i = 0; i < 3; i++) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2 + i * 0.8, 0.02, 16, 64),
    new THREE.MeshBasicMaterial({
      color: 0x4488ff,
      transparent: true,
      opacity: 0.3 - i * 0.08,
    })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.5;
  scene.add(ring);
  rings.push(ring);
}

// Look target proxy
const lookTarget = { x: 0, y: 0.5, z: 0 };

// Master scroll timeline
const masterTl = gsap.timeline({
  scrollTrigger: {
    trigger: '.scroll-story',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1.5,
  },
});

// Intro -> Design: orbit right, zoom in
masterTl
  .to(camera.position, { x: 3, y: 0.5, z: 4, duration: 1, ease: 'none' }, 0)
  .to(lookTarget, { x: 0.5, y: 0.5, z: 0, duration: 1, ease: 'none' }, 0)
  .to(hero.rotation, { y: Math.PI, duration: 1, ease: 'none' }, 0)
  .to(rings[0].rotation, { z: Math.PI * 0.5, duration: 1, ease: 'none' }, 0)

  // Design -> Tech: swing to left, change material
  .to(camera.position, { x: -2, y: 1.5, z: 3, duration: 1, ease: 'none' }, 1)
  .to(lookTarget, { x: -0.5, y: 0.8, z: 0, duration: 1, ease: 'none' }, 1)
  .to(hero.material.color, { r: 1, g: 0.3, b: 0.5, duration: 1 }, 1)
  .to(hero.rotation, { y: Math.PI * 2, duration: 1, ease: 'none' }, 1)
  .to(rimLight, { intensity: 2, duration: 1 }, 1)

  // Tech -> Finale: pull back wide, return color
  .to(camera.position, { x: 0, y: 3, z: 8, duration: 1, ease: 'none' }, 2)
  .to(lookTarget, { x: 0, y: 0.5, z: 0, duration: 1, ease: 'none' }, 2)
  .to(hero.material.color, { r: 0.27, g: 0.53, b: 1.0, duration: 1 }, 2)
  .to(hero.rotation, { y: Math.PI * 3, duration: 1, ease: 'none' }, 2)
  .to(rings.map(r => r.scale), { x: 1.5, y: 1.5, z: 1.5, duration: 1, stagger: 0.1 }, 2);

// Text animations for each panel
document.querySelectorAll('.story-panel').forEach((panel) => {
  const h2 = panel.querySelector('h2');
  const p = panel.querySelector('p');

  if (h2) {
    gsap.fromTo(h2,
      { opacity: 0, y: 40 },
      {
        opacity: 1, y: 0,
        scrollTrigger: {
          trigger: panel,
          start: 'top 70%',
          end: 'top 30%',
          scrub: 1,
        },
      }
    );
    gsap.to(h2, {
      opacity: 0, y: -30,
      scrollTrigger: {
        trigger: panel,
        start: 'bottom 70%',
        end: 'bottom 40%',
        scrub: 1,
      },
    });
  }

  if (p) {
    gsap.fromTo(p,
      { opacity: 0, y: 30 },
      {
        opacity: 0.8, y: 0,
        scrollTrigger: {
          trigger: panel,
          start: 'top 60%',
          end: 'top 25%',
          scrub: 1,
        },
      }
    );
    gsap.to(p, {
      opacity: 0, y: -20,
      scrollTrigger: {
        trigger: panel,
        start: 'bottom 65%',
        end: 'bottom 35%',
        scrub: 1,
      },
    });
  }
});

// Render loop
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Ambient movement (independent of scroll)
  hero.position.y = 0.5 + Math.sin(t * 0.8) * 0.05;
  rings.forEach((ring, i) => {
    ring.rotation.z += 0.001 * (i + 1);
  });

  camera.lookAt(lookTarget.x, lookTarget.y, lookTarget.z);
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
```

### Example 2: Data Visualization Story

```js
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1117);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 5, 12);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.style.cssText = 'position:fixed;top:0;left:0;z-index:-1';
document.body.appendChild(renderer.domElement);
document.body.style.cssText = 'height:600vh;margin:0';

scene.add(new THREE.AmbientLight(0x334466, 0.6));
scene.add(new THREE.DirectionalLight(0xffffff, 1));

// Data bars
const data = [3, 7, 5, 9, 4, 8, 6, 10, 2, 7];
const bars = [];
const barWidth = 0.6;
const spacing = 1.0;

data.forEach((value, i) => {
  const height = value * 0.5;
  const geometry = new THREE.BoxGeometry(barWidth, height, barWidth);
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color().setHSL(i / data.length * 0.3 + 0.5, 0.7, 0.5),
    metalness: 0.3,
    roughness: 0.6,
    transparent: true,
    opacity: 0,
  });
  const bar = new THREE.Mesh(geometry, material);
  bar.position.set(
    (i - data.length / 2) * spacing + spacing / 2,
    0, // start at ground level
    0
  );
  bar.userData.targetHeight = height;
  bar.userData.targetY = height / 2;
  scene.add(bar);
  bars.push(bar);
});

// Phase 1: Bars appear (staggered)
bars.forEach((bar, i) => {
  gsap.to(bar.material, {
    opacity: 1,
    scrollTrigger: {
      trigger: document.body,
      start: `${5 + i * 2}% top`,
      end: `${10 + i * 2}% top`,
      scrub: 1,
    },
  });

  gsap.to(bar.position, {
    y: bar.userData.targetY,
    scrollTrigger: {
      trigger: document.body,
      start: `${8 + i * 2}% top`,
      end: `${18 + i * 2}% top`,
      scrub: 1,
    },
  });

  gsap.to(bar.scale, {
    y: 1,
    scrollTrigger: {
      trigger: document.body,
      start: `${8 + i * 2}% top`,
      end: `${18 + i * 2}% top`,
      scrub: 1,
    },
  });
  bar.scale.y = 0.01;
});

// Phase 2: Camera orbits to show 3D perspective
gsap.to(camera.position, {
  x: 8, y: 6, z: 8,
  scrollTrigger: {
    trigger: document.body,
    start: '30% top',
    end: '50% top',
    scrub: 1,
  },
});

// Phase 3: Highlight the tallest bar
const maxIdx = data.indexOf(Math.max(...data));
gsap.to(bars[maxIdx].material, {
  emissiveIntensity: 1.5,
  scrollTrigger: {
    trigger: document.body,
    start: '55% top',
    end: '65% top',
    scrub: 1,
    onEnter: () => {
      bars[maxIdx].material.emissive = new THREE.Color(0xffaa00);
    },
  },
});

gsap.to(bars[maxIdx].scale, {
  x: 1.3, z: 1.3,
  scrollTrigger: {
    trigger: document.body,
    start: '55% top',
    end: '65% top',
    scrub: 1,
  },
});

// Phase 4: Transform bars into a radial layout
gsap.to(camera.position, {
  x: 0, y: 8, z: 0.1,
  scrollTrigger: {
    trigger: document.body,
    start: '70% top',
    end: '90% top',
    scrub: 1,
  },
});

bars.forEach((bar, i) => {
  const angle = (i / data.length) * Math.PI * 2;
  const radius = 3;

  gsap.to(bar.position, {
    x: Math.cos(angle) * radius,
    z: Math.sin(angle) * radius,
    scrollTrigger: {
      trigger: document.body,
      start: '72% top',
      end: '88% top',
      scrub: 1,
    },
  });

  gsap.to(bar.rotation, {
    y: -angle,
    scrollTrigger: {
      trigger: document.body,
      start: '72% top',
      end: '88% top',
      scrub: 1,
    },
  });
});

const lookAt = { x: 0, y: 0, z: 0 };
function animate() {
  requestAnimationFrame(animate);
  camera.lookAt(lookAt.x, lookAt.y, lookAt.z);
  renderer.render(scene, camera);
}
animate();
```

### Example 3: Progressive Model Reveal

```js
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111118);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.style.cssText = 'position:fixed;top:0;left:0;z-index:-1';
document.body.appendChild(renderer.domElement);
document.body.style.cssText = 'height:500vh;margin:0';

scene.add(new THREE.AmbientLight(0x333355, 0.5));
const light = new THREE.DirectionalLight(0xffffff, 1.5);
light.position.set(3, 5, 3);
scene.add(light);

// Reveal plane (clipping effect via shader)
const revealMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uReveal: { value: 0 },
    uColor: { value: new THREE.Color(0x4488ff) },
    uTime: { value: 0 },
  },
  vertexShader: `
    varying vec3 vPosition;
    varying vec3 vNormal;
    void main() {
      vPosition = position;
      vNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uReveal;
    uniform vec3 uColor;
    uniform float uTime;
    varying vec3 vPosition;
    varying vec3 vNormal;

    void main() {
      // Reveal from bottom to top
      float revealLine = mix(-2.0, 2.0, uReveal);
      if (vPosition.y > revealLine) discard;

      // Edge glow at reveal line
      float edgeDist = abs(vPosition.y - revealLine);
      float glow = smoothstep(0.3, 0.0, edgeDist);

      // Basic lighting
      vec3 lightDir = normalize(vec3(1.0, 1.0, 1.0));
      float diff = max(dot(vNormal, lightDir), 0.0);

      vec3 color = uColor * (0.3 + diff * 0.7);
      color += vec3(0.5, 0.8, 1.0) * glow * 2.0; // glow at reveal edge
      color += vec3(0.2, 0.5, 1.0) * glow * sin(uTime * 3.0) * 0.3; // pulsing glow

      gl_FragColor = vec4(color, 1.0);
    }
  `,
});

const hero = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1, 0.35, 128, 32),
  revealMaterial
);
scene.add(hero);

// Scroll drives the reveal
gsap.to(revealMaterial.uniforms.uReveal, {
  value: 1,
  scrollTrigger: {
    trigger: document.body,
    start: '10% top',
    end: '50% top',
    scrub: 1,
  },
});

// After reveal, orbit camera
gsap.to(camera.position, {
  x: 3, y: 2, z: 4,
  scrollTrigger: {
    trigger: document.body,
    start: '50% top',
    end: '70% top',
    scrub: 1,
  },
});

// Color shift
gsap.to(revealMaterial.uniforms.uColor.value, {
  r: 1.0, g: 0.3, b: 0.5,
  scrollTrigger: {
    trigger: document.body,
    start: '60% top',
    end: '80% top',
    scrub: 1,
  },
});

// Final pull-back
gsap.to(camera.position, {
  x: 0, y: 4, z: 8,
  scrollTrigger: {
    trigger: document.body,
    start: '80% top',
    end: '100% top',
    scrub: 1,
  },
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  revealMaterial.uniforms.uTime.value = t;
  hero.rotation.y = t * 0.2;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Design the scroll budget carefully.** Plan how many viewport heights (vh) each section needs. A typical storytelling page is 400-600vh. Too short feels rushed; too long feels like scrolling through nothing.

2. **Always provide visual feedback for scroll progress.** Users should always see something changing. Dead zones (scrolling with no visible change) make users think the page is broken.

3. **Use text to anchor the narrative.** 3D animation alone is not a story. Pair each camera move with descriptive text that appears on screen to give context and meaning.

4. **Fade text in and out separately.** Text should appear as its section enters view and fade before the next section's text appears. Overlapping text is unreadable.

5. **Test on slow scroll and fast scroll.** The experience should be coherent whether the user scrolls slowly (reading every word) or fast (skimming).

6. **Add ambient animation independent of scroll.** Small floating motions, particle effects, or gentle rotations prevent the scene from feeling frozen between scroll events.

7. **Use scroll snap for discrete sections.** When sections have distinct states, `snap` in ScrollTrigger prevents users from landing between sections in an awkward in-between state.

8. **Support keyboard and touch navigation.** Not all users scroll with a mouse wheel. Test with trackpad, touch swipe, Page Down key, and arrow keys.

## Common Pitfalls

1. **No fallback for reduced motion.** Some users have `prefers-reduced-motion` enabled. Provide a simplified experience or static alternative.

2. **Content only accessible via scroll.** Screen readers and keyboard-only users may not be able to trigger scroll-based reveals. Ensure all critical content is in the HTML, not just the 3D scene.

3. **Page feels empty before scrolling.** The initial view (before any scroll) must be visually complete. Do not rely on scrolling to "fix" the initial state.

4. **Text over busy 3D backgrounds.** White text on a bright or high-contrast 3D scene is unreadable. Use semi-transparent dark backgrounds behind text, or position text where the 3D scene is dark/empty.

5. **Mobile performance degradation.** Complex 3D scenes with many ScrollTriggers can drop below 30fps on mobile. Reduce polygon count, disable shadows, and simplify effects for mobile.

6. **Breaking back-button behavior.** Heavy scroll-based navigation can confuse browser history. Ensure the back button and URL hash navigation still work correctly.

7. **Accessibility issues with pinned sections.** Pinned sections can confuse assistive technologies. Use `aria-hidden` on purely decorative pinned elements.

## Performance Considerations

- Minimize the number of ScrollTrigger instances. Where possible, use a single master timeline linked to one ScrollTrigger rather than many individual triggers.
- Use `invalidateOnRefresh: false` on stable triggers to prevent unnecessary recalculation on resize.
- Lazy-load heavy 3D assets (models, textures) as the user approaches the relevant section rather than loading everything upfront.
- For very long pages, consider removing scene objects that are no longer visible to reduce draw calls.
- Use `requestAnimationFrame` for rendering, not `scroll` events. The RAF loop handles frame timing; ScrollTrigger just updates proxy values that the RAF loop reads.
- Profile with Chrome DevTools Performance tab. Look for long frames caused by layout thrashing (DOM reads + writes interleaved with 3D rendering).
- Consider using Web Workers for heavy computation (physics, pathfinding) that might block the main thread during scroll-driven animations.

## References

- [Complete Scrollytelling Guide 2025 - UI Deploy](https://ui-deploy.com/blog/complete-scrollytelling-guide-how-to-create-interactive-web-narratives-2025)
- [Crafting Scroll-Based Animations in Three.js - Codrops](https://tympanus.net/codrops/2022/01/05/crafting-scroll-based-animations-in-three-js/)
- [Scroll-Driven Presentation in Three.js + GSAP - Medium](https://medium.com/@pablobandinopla/scroll-driven-presentation-in-threejs-with-gsap-a2be523e430a)
- [How to Implement Scrollytelling - Pudding.cool](https://pudding.cool/process/how-to-implement-scrollytelling/)
- [Scrollytelling with Scrollama.js - Metadrop](https://metadrop.net/en/articles/scrollytelling-using-scrollamajs-css-and-best-practices)
- [GSAP ScrollTrigger Docs](https://gsap.com/docs/v3/Plugins/ScrollTrigger/)
- [Cinematic 3D Scroll with GSAP - Codrops](https://tympanus.net/codrops/2025/11/19/how-to-build-cinematic-3d-scroll-experiences-with-gsap/)

## Related Topics

- [GSAP ScrollTrigger](./gsap-scroll-trigger.md)
- [Parallax 3D Scenes](./parallax-3d-scenes.md)
- [GSAP Integration](../02-ecosystem-and-libraries/gsap-integration.md)
- [Advanced GSAP + Three.js](../11-animation-systems/gsap-threejs-integration.md)
- [Camera Systems](../09-camera-systems/)

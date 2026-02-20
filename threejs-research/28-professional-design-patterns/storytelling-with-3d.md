# Storytelling with 3D
> Category: 28 - Professional Design Patterns | Difficulty: Advanced | Three.js r170+

## Overview

Storytelling with 3D combines narrative design, cinematic camera work, and interactive media to create experiences that go beyond traditional web pages. Rather than displaying static information, these experiences use scroll position, user input, and time to unfold stories through 3D environments, animated sequences, and data visualizations that engage users on an emotional and intellectual level.

The New York Times, National Geographic, and leading creative agencies have pioneered this format, creating "scrollytelling" experiences where Three.js scenes respond to scroll progress, revealing content, animating camera paths, and transitioning between narrative chapters. The technique has expanded to include interactive data visualization, documentary-style 3D, environmental storytelling, and immersive journalism.

This guide covers the patterns and techniques for building narrative-driven 3D web experiences, from scroll-synchronized camera animation to chapter-based scene management to data-driven 3D visualizations.

## Prerequisites

- Proficiency with Three.js camera systems and animation
- Experience with GSAP and ScrollTrigger
- Understanding of narrative design and visual storytelling principles
- Knowledge of responsive web design
- Familiarity with data visualization concepts

## Core Concepts

### Scroll-Synchronized Camera Animation

The foundation of scrollytelling is mapping scroll position to camera movement along a predefined path:

```javascript
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

class ScrollCamera {
  constructor(camera, pathPoints) {
    this.camera = camera;
    this.pathPoints = pathPoints;

    // Create a smooth camera path using CatmullRomCurve3
    const positions = pathPoints.map((p) => new THREE.Vector3(...p.position));
    this.positionCurve = new THREE.CatmullRomCurve3(positions);

    const targets = pathPoints.map((p) => new THREE.Vector3(...p.lookAt));
    this.targetCurve = new THREE.CatmullRomCurve3(targets);

    this.progress = { value: 0 };
  }

  setupScrollTrigger(scrollContainer, pinnedElement) {
    gsap.to(this.progress, {
      value: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: scrollContainer,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 2, // Smooth scrubbing with 2s lag
        pin: pinnedElement,
        onUpdate: (self) => {
          this.updateCamera(self.progress);
        }
      }
    });
  }

  updateCamera(progress) {
    const position = this.positionCurve.getPoint(progress);
    const target = this.targetCurve.getPoint(progress);

    this.camera.position.copy(position);
    this.camera.lookAt(target);
  }
}

// Usage
const scrollCamera = new ScrollCamera(camera, [
  { position: [0, 10, 30], lookAt: [0, 0, 0] },     // Opening wide shot
  { position: [5, 5, 15], lookAt: [5, 2, 0] },       // Pan to feature
  { position: [0, 2, 5], lookAt: [0, 1, 0] },        // Close up
  { position: [-5, 8, 20], lookAt: [0, 0, 0] },      // Pull back reveal
  { position: [0, 3, 8], lookAt: [0, 1.5, 0] }       // Final position
]);

scrollCamera.setupScrollTrigger('#scroll-content', '#webgl-canvas');
```

### Chapter-Based Scene Management

Divide the narrative into chapters, each with its own visual theme and content:

```javascript
class StoryChapter {
  constructor(config) {
    this.id = config.id;
    this.title = config.title;
    this.group = new THREE.Group();
    this.group.name = config.id;
    this.animations = [];
    this.isActive = false;
    this.enterCallbacks = [];
    this.exitCallbacks = [];
  }

  onEnter(callback) {
    this.enterCallbacks.push(callback);
  }

  onExit(callback) {
    this.exitCallbacks.push(callback);
  }

  activate() {
    if (this.isActive) return;
    this.isActive = true;
    this.group.visible = true;
    this.enterCallbacks.forEach((cb) => cb());
  }

  deactivate() {
    if (!this.isActive) return;
    this.isActive = false;
    this.exitCallbacks.forEach((cb) => cb());
    // Fade out rather than hiding immediately
    gsap.to(this.group, {
      visible: false,
      delay: 0.5
    });
  }
}

class StoryManager {
  constructor(scene) {
    this.scene = scene;
    this.chapters = new Map();
    this.activeChapter = null;
  }

  addChapter(chapter) {
    this.chapters.set(chapter.id, chapter);
    this.scene.add(chapter.group);
    chapter.group.visible = false;
  }

  setActiveChapter(chapterId) {
    const newChapter = this.chapters.get(chapterId);
    if (!newChapter || newChapter === this.activeChapter) return;

    // Deactivate current chapter
    if (this.activeChapter) {
      this.activeChapter.deactivate();
    }

    // Activate new chapter
    newChapter.activate();
    this.activeChapter = newChapter;
  }

  setupScrollChapters(containerSelector) {
    const sections = document.querySelectorAll(`${containerSelector} [data-chapter]`);

    sections.forEach((section) => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top center',
        end: 'bottom center',
        onEnter: () => {
          this.setActiveChapter(section.dataset.chapter);
        },
        onEnterBack: () => {
          this.setActiveChapter(section.dataset.chapter);
        }
      });
    });
  }
}

// Usage
const storyManager = new StoryManager(scene);

// Chapter 1: The Beginning
const chapter1 = new StoryChapter({
  id: 'origin',
  title: 'The Origin'
});

const earthGeo = new THREE.SphereGeometry(2, 64, 64);
const earthMat = new THREE.MeshStandardMaterial({ color: 0x2255aa });
const earth = new THREE.Mesh(earthGeo, earthMat);
chapter1.group.add(earth);

chapter1.onEnter(() => {
  gsap.from(earth.scale, { x: 0, y: 0, z: 0, duration: 1.5, ease: 'elastic.out' });
  gsap.to(earth.rotation, { y: Math.PI * 2, duration: 20, repeat: -1, ease: 'none' });
});

storyManager.addChapter(chapter1);

// Chapter 2: The Journey
const chapter2 = new StoryChapter({
  id: 'journey',
  title: 'The Journey'
});

// ... add objects to chapter2.group ...

storyManager.addChapter(chapter2);

// Activate chapters based on scroll
storyManager.setupScrollChapters('#story-content');
```

### Interactive Data Visualization in 3D

Transform data into explorable 3D environments:

```javascript
import * as THREE from 'three';

class DataVisualization3D {
  constructor(scene) {
    this.scene = scene;
    this.dataGroup = new THREE.Group();
    this.scene.add(this.dataGroup);
  }

  createBarChart(data, options = {}) {
    const {
      spacing = 1.2,
      maxHeight = 10,
      barWidth = 0.8,
      colorScale = (value, max) => {
        const t = value / max;
        return new THREE.Color().setHSL(0.6 - t * 0.6, 0.7, 0.5);
      }
    } = options;

    const maxValue = Math.max(...data.map((d) => d.value));

    data.forEach((item, index) => {
      const height = (item.value / maxValue) * maxHeight;

      const geometry = new THREE.BoxGeometry(barWidth, height, barWidth);
      geometry.translate(0, height / 2, 0); // Pivot from bottom

      const material = new THREE.MeshStandardMaterial({
        color: colorScale(item.value, maxValue),
        roughness: 0.4,
        metalness: 0.2
      });

      const bar = new THREE.Mesh(geometry, material);
      bar.position.x = (index - data.length / 2) * spacing;
      bar.userData = { label: item.label, value: item.value };

      // Entrance animation
      bar.scale.y = 0;
      gsap.to(bar.scale, {
        y: 1,
        duration: 0.8,
        delay: index * 0.05,
        ease: 'back.out(1.7)'
      });

      this.dataGroup.add(bar);
    });
  }

  createScatterPlot(data, options = {}) {
    const {
      pointSize = 0.1,
      xScale = 10,
      yScale = 10,
      zScale = 10,
      colorField = null
    } = options;

    const geometry = new THREE.SphereGeometry(pointSize, 8, 8);

    data.forEach((point) => {
      const color = colorField
        ? new THREE.Color().setHSL(point[colorField] / 100, 0.7, 0.5)
        : new THREE.Color(0x4488ff);

      const material = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.3,
        metalness: 0.5
      });

      const sphere = new THREE.Mesh(geometry.clone(), material);
      sphere.position.set(
        point.x * xScale,
        point.y * yScale,
        point.z * zScale
      );
      sphere.userData = point;

      this.dataGroup.add(sphere);
    });
  }

  createTimeline(events, options = {}) {
    const { spacing = 3, lineColor = 0x444444, eventColor = 0xff6644 } = options;

    // Create timeline line
    const linePoints = [
      new THREE.Vector3(-events.length * spacing / 2, 0, 0),
      new THREE.Vector3(events.length * spacing / 2, 0, 0)
    ];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
    const lineMat = new THREE.LineBasicMaterial({ color: lineColor });
    const line = new THREE.Line(lineGeo, lineMat);
    this.dataGroup.add(line);

    // Create event markers
    events.forEach((event, index) => {
      const x = (index - events.length / 2) * spacing;

      // Vertical line
      const vertGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x, 0, 0),
        new THREE.Vector3(x, 1.5, 0)
      ]);
      const vertLine = new THREE.Line(vertGeo, lineMat);
      this.dataGroup.add(vertLine);

      // Event sphere
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 16, 16),
        new THREE.MeshStandardMaterial({ color: eventColor, emissive: eventColor, emissiveIntensity: 0.3 })
      );
      sphere.position.set(x, 1.5, 0);
      sphere.userData = event;
      this.dataGroup.add(sphere);

      // Animate in
      gsap.from(sphere.scale, {
        x: 0, y: 0, z: 0,
        duration: 0.6,
        delay: index * 0.1,
        ease: 'back.out(2)'
      });
    });
  }

  clear() {
    while (this.dataGroup.children.length > 0) {
      const child = this.dataGroup.children[0];
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
      this.dataGroup.remove(child);
    }
  }
}

// Usage
const viz = new DataVisualization3D(scene);

viz.createBarChart([
  { label: '2020', value: 45 },
  { label: '2021', value: 62 },
  { label: '2022', value: 78 },
  { label: '2023', value: 95 },
  { label: '2024', value: 120 },
  { label: '2025', value: 155 }
]);
```

### Environmental Storytelling

Using 3D environments to convey narrative without explicit text:

```javascript
class EnvironmentalStory {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.waypoints = [];
    this.currentWaypoint = 0;
  }

  addWaypoint(config) {
    this.waypoints.push({
      position: new THREE.Vector3(...config.position),
      lookAt: new THREE.Vector3(...config.lookAt),
      fov: config.fov || 60,
      ambientSound: config.ambientSound || null,
      lighting: config.lighting || null,
      onArrive: config.onArrive || null,
      onLeave: config.onLeave || null,
      holdDuration: config.holdDuration || 2
    });
  }

  async playSequence() {
    for (let i = 0; i < this.waypoints.length; i++) {
      const wp = this.waypoints[i];
      const prevWp = i > 0 ? this.waypoints[i - 1] : null;

      // Transition to this waypoint
      await this.transitionTo(wp, prevWp);

      // Execute arrival callback
      if (wp.onArrive) {
        await wp.onArrive();
      }

      // Hold at this position
      await this.hold(wp.holdDuration);

      // Execute leave callback
      if (wp.onLeave) {
        await wp.onLeave();
      }
    }
  }

  transitionTo(waypoint, previous) {
    return new Promise((resolve) => {
      const duration = previous ? 2.5 : 0;

      if (duration === 0) {
        this.camera.position.copy(waypoint.position);
        this.camera.lookAt(waypoint.lookAt);
        this.camera.fov = waypoint.fov;
        this.camera.updateProjectionMatrix();
        resolve();
        return;
      }

      const timeline = gsap.timeline({ onComplete: resolve });

      timeline.to(this.camera.position, {
        x: waypoint.position.x,
        y: waypoint.position.y,
        z: waypoint.position.z,
        duration,
        ease: 'power2.inOut'
      }, 0);

      // Smooth look-at interpolation using quaternion slerp
      const startQuat = this.camera.quaternion.clone();
      const tempCamera = this.camera.clone();
      tempCamera.position.copy(waypoint.position);
      tempCamera.lookAt(waypoint.lookAt);
      const endQuat = tempCamera.quaternion.clone();

      const slerpObj = { t: 0 };
      timeline.to(slerpObj, {
        t: 1,
        duration,
        ease: 'power2.inOut',
        onUpdate: () => {
          this.camera.quaternion.slerpQuaternions(startQuat, endQuat, slerpObj.t);
        }
      }, 0);

      // FOV transition
      if (waypoint.fov !== this.camera.fov) {
        timeline.to(this.camera, {
          fov: waypoint.fov,
          duration,
          ease: 'power2.inOut',
          onUpdate: () => this.camera.updateProjectionMatrix()
        }, 0);
      }
    });
  }

  hold(seconds) {
    return new Promise((resolve) => {
      setTimeout(resolve, seconds * 1000);
    });
  }
}

// Usage
const story = new EnvironmentalStory(scene, camera);

story.addWaypoint({
  position: [0, 50, 100],
  lookAt: [0, 0, 0],
  fov: 40,
  holdDuration: 3,
  onArrive: async () => {
    // Fade in title text
    gsap.to('#title', { opacity: 1, duration: 1 });
  }
});

story.addWaypoint({
  position: [20, 10, 30],
  lookAt: [15, 5, 0],
  fov: 50,
  holdDuration: 4,
  onArrive: async () => {
    gsap.to('#title', { opacity: 0, duration: 0.5 });
    gsap.to('#subtitle', { opacity: 1, duration: 1 });
  }
});

story.addWaypoint({
  position: [5, 3, 8],
  lookAt: [0, 2, 0],
  fov: 60,
  holdDuration: 5,
  onArrive: async () => {
    // Trigger environmental animation
    gsap.to(particleSystem.material, { opacity: 1, duration: 2 });
  }
});

// Start the story
story.playSequence();
```

## Complete Code Examples

### Example 1: NYT-Style Three Story Controls

```javascript
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// HTML structure:
// <div id="scroll-wrapper">
//   <div id="canvas-container"><canvas id="story-canvas"></canvas></div>
//   <div id="scroll-sections">
//     <section data-chapter="intro" class="story-section">...</section>
//     <section data-chapter="rising" class="story-section">...</section>
//     <section data-chapter="climax" class="story-section">...</section>
//     <section data-chapter="resolution" class="story-section">...</section>
//   </div>
// </div>

class ScrollStory {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a12);
    this.scene.fog = new THREE.FogExp2(0x0a0a12, 0.015);

    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
    this.camera.position.set(0, 5, 20);

    this.clock = new THREE.Clock();
    this.setupLighting();
    this.setupScrollAnimations();
    this.animate();
  }

  setupLighting() {
    this.ambientLight = new THREE.AmbientLight(0x111133, 0.5);
    this.scene.add(this.ambientLight);

    this.mainLight = new THREE.DirectionalLight(0xffeedd, 2);
    this.mainLight.position.set(5, 10, 5);
    this.scene.add(this.mainLight);
  }

  setupScrollAnimations() {
    const sections = document.querySelectorAll('.story-section');
    const totalSections = sections.length;

    // Master timeline pinned to the canvas
    const masterTimeline = gsap.timeline({
      scrollTrigger: {
        trigger: '#scroll-sections',
        start: 'top top',
        end: `+=${totalSections * 100}%`,
        scrub: 1.5,
        pin: '#canvas-container'
      }
    });

    // Chapter transitions
    masterTimeline
      // Intro -> Rising Action (camera pushes in)
      .to(this.camera.position, { z: 10, y: 3, duration: 1, ease: 'none' }, 0)
      .to(this.scene.fog, { density: 0.025, duration: 1, ease: 'none' }, 0)

      // Rising Action -> Climax (dramatic angle change)
      .to(this.camera.position, { x: 8, y: 8, z: 8, duration: 1, ease: 'none' }, 1)
      .to(this.mainLight, { intensity: 4, duration: 1, ease: 'none' }, 1)

      // Climax -> Resolution (pull back, warm lighting)
      .to(this.camera.position, { x: 0, y: 5, z: 15, duration: 1, ease: 'none' }, 2)
      .to(this.mainLight.color, { r: 1, g: 0.8, b: 0.6, duration: 1, ease: 'none' }, 2)
      .to(this.ambientLight, { intensity: 1.0, duration: 1, ease: 'none' }, 2);

    // Text reveal triggers per section
    sections.forEach((section) => {
      const textElements = section.querySelectorAll('.reveal-text');

      ScrollTrigger.create({
        trigger: section,
        start: 'top 60%',
        end: 'bottom 40%',
        onEnter: () => {
          gsap.to(textElements, {
            opacity: 1,
            y: 0,
            duration: 0.8,
            stagger: 0.1,
            ease: 'power2.out'
          });
        },
        onLeave: () => {
          gsap.to(textElements, {
            opacity: 0,
            y: -20,
            duration: 0.4
          });
        },
        onEnterBack: () => {
          gsap.to(textElements, {
            opacity: 1,
            y: 0,
            duration: 0.8,
            stagger: 0.1
          });
        },
        onLeaveBack: () => {
          gsap.to(textElements, {
            opacity: 0,
            y: 20,
            duration: 0.4
          });
        }
      });
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const elapsed = this.clock.getElapsedTime();

    // Subtle camera breathing
    this.camera.position.y += Math.sin(elapsed * 0.5) * 0.002;

    this.camera.lookAt(0, 0, 0);
    this.renderer.render(this.scene, this.camera);
  }
}

const story = new ScrollStory(document.getElementById('story-canvas'));
```

## Best Practices

1. **Use scrub for smooth scroll animation** - GSAP's `scrub` parameter creates fluid scroll-camera coupling. Values of 1-3 provide natural-feeling lag.
2. **Design for multiple scroll speeds** - Users scroll at different speeds. Your animations should work whether scrolled slowly or quickly.
3. **Keep text readable** - 3D scenes should complement text, not compete with it. Use high-contrast text with background blur or darkened overlays.
4. **Provide chapter navigation** - Long scrollytelling pages need a way to jump between sections. Show progress and allow direct navigation.
5. **Test scroll performance** - ScrollTrigger calculations happen on every scroll event. Keep callbacks lightweight and avoid DOM reads during scroll.
6. **Plan the camera path carefully** - Map out the entire camera journey before coding. Use a storyboard or animatic to plan transitions between chapters.
7. **Degrade gracefully** - Provide a non-3D fallback with static images and traditional layout for users with `prefers-reduced-motion` or unsupported browsers.

## Common Pitfalls

1. **Too-long scroll distances** - Users lose patience with scroll experiences that take more than 3-4 full viewport scrolls. Keep it concise.
2. **Camera-induced nausea** - Rapid camera rotation or roll during scroll can cause motion sickness. Keep camera movements primarily translational with slow, smooth rotations.
3. **Scroll hijacking frustration** - Pinning the canvas and controlling scroll can feel like "scroll hijacking" if not implemented smoothly. Use `scrub` to maintain the connection between scroll input and visual output.
4. **Content hidden below the fold** - Important content that only appears after significant scrolling may never be seen. Show indicators that encourage scrolling.
5. **No accessibility considerations** - Screen readers cannot interpret 3D scenes. Provide equivalent text content in the HTML for accessibility.

## Performance Considerations

- **Render only when visible** - Use IntersectionObserver to pause rendering when the canvas is not in the viewport.
- **Reduce scene complexity during fast scroll** - When scroll velocity is high, switch to lower LOD or skip expensive post-processing.
- **Throttle scroll-triggered scene changes** - Do not update the 3D scene on every scroll event. Use `requestAnimationFrame` to batch updates.
- **Preload upcoming chapter assets** - When the user is near the end of a chapter, start loading the next chapter's assets in the background.
- **Mobile scroll performance** - Mobile devices struggle with simultaneous scroll handling and WebGL rendering. Simplify scenes and reduce scrub lag on mobile.

## References

- [NYT Three Story Controls (GitHub)](https://github.com/nytimes/three-story-controls)
- [Complete Scrollytelling Guide 2025 (UI Deploy)](https://ui-deploy.com/blog/complete-scrollytelling-guide-how-to-create-interactive-web-narratives-2025)
- [Scroll-Driven Presentation in Three.js with GSAP](https://medium.com/@pablobandinopla/scroll-driven-presentation-in-threejs-with-gsap-a2be523e430a)
- [Arts, Data, and Immersive Storytelling with Three.js](https://artsincubator.ca/digitalsalvage/ai/arts-data-and-immersive-storytelling-with-three-js/)
- [3D Data Visualization Using Three.js](https://prototechsolutions.com/blog/3d-visualization-using-threejs/)
- [GSAP ScrollTrigger Documentation](https://greensock.com/docs/v3/Plugins/ScrollTrigger)

## Related Topics

- [Award-Winning Techniques](./award-winning-techniques.md)
- [Portfolio Showcase Patterns](./portfolio-showcase-patterns.md)
- [Product Configurators](./product-configurators.md)
- [LOD and Culling](../14-performance-optimization/lod-and-culling.md)

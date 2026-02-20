# Portfolio Showcase Patterns
> Category: 28 - Professional Design Patterns | Difficulty: Advanced | Three.js r170+

## Overview

Creative developer portfolios represent some of the most innovative uses of Three.js on the web. These sites serve as both technical demonstrations and personal brands, showcasing the developer's mastery of WebGL, shader programming, animation, and interactive design. The best portfolios transform the traditional web portfolio into immersive 3D experiences where projects are displayed within explorable environments, page transitions happen through 3D space, and every interaction feels intentional.

In 2025, creative developer portfolios have evolved from simple 3D backgrounds to fully integrated experiences where the 3D layer is inseparable from the content. Gallery layouts exist in 3D space. Cursor effects use custom shaders. Page transitions dissolve through displacement maps. Loading screens become miniature art pieces. The line between the portfolio and the work it showcases has blurred entirely.

This guide covers the most effective patterns for building creative portfolios with Three.js, from interactive 3D backgrounds to WebGL image galleries, cursor-driven effects, 3D page transitions, and loading experiences.

## Prerequisites

- Advanced Three.js skills (custom shaders, post-processing, animation)
- Proficiency with GSAP for complex animation sequences
- Understanding of fragment shaders and UV manipulation
- Experience with SPA routing or page transition libraries (Barba.js)
- Knowledge of responsive design and mobile optimization

## Core Concepts

### Interactive 3D Backgrounds

The most common portfolio pattern uses Three.js as an ambient background that responds to user interaction:

```javascript
import * as THREE from 'three';

class InteractiveBackground {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      60, window.innerWidth / window.innerHeight, 0.1, 100
    );
    this.camera.position.z = 5;

    this.mouse = new THREE.Vector2();
    this.targetMouse = new THREE.Vector2();
    this.clock = new THREE.Clock();

    this.createParticleField();
    this.bindEvents();
  }

  createParticleField() {
    const count = 2000;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
      sizes[i] = Math.random() * 3 + 1;
      speeds[i] = Math.random() * 0.5 + 0.2;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2() },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uColor: { value: new THREE.Color(0x6644ff) }
      },
      vertexShader: `
        attribute float aSize;
        attribute float aSpeed;
        uniform float uTime;
        uniform vec2 uMouse;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          vec3 pos = position;

          // Gentle floating motion
          pos.y += sin(uTime * aSpeed + position.x) * 0.3;
          pos.x += cos(uTime * aSpeed * 0.7 + position.z) * 0.2;

          // Mouse repulsion
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          vec2 screenPos = mvPosition.xy / mvPosition.w;
          float dist = distance(screenPos, uMouse);
          float repulsion = smoothstep(0.5, 0.0, dist) * 0.5;
          pos.z += repulsion;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = aSize * uPixelRatio * (3.0 / -mvPosition.z);

          vAlpha = smoothstep(10.0, 2.0, -mvPosition.z);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vAlpha;

        void main() {
          float d = distance(gl_PointCoord, vec2(0.5));
          float alpha = smoothstep(0.5, 0.2, d) * vAlpha * 0.6;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.particles = new THREE.Points(geometry, material);
    this.scene.add(this.particles);
  }

  bindEvents() {
    window.addEventListener('mousemove', (e) => {
      this.targetMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.targetMouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const elapsed = this.clock.getElapsedTime();

    // Smooth mouse follow
    this.mouse.lerp(this.targetMouse, 0.05);

    this.particles.material.uniforms.uTime.value = elapsed;
    this.particles.material.uniforms.uMouse.value.copy(this.mouse);

    // Subtle camera sway
    this.camera.position.x = Math.sin(elapsed * 0.2) * 0.3;
    this.camera.position.y = Math.cos(elapsed * 0.15) * 0.2;

    this.renderer.render(this.scene, this.camera);
  }
}

const bg = new InteractiveBackground(document.getElementById('bg-canvas'));
bg.animate();
```

### WebGL Image Gallery

Display project screenshots or images within a 3D gallery space:

```javascript
import * as THREE from 'three';
import gsap from 'gsap';

class WebGLGallery {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.items = [];
    this.activeIndex = -1;
    this.group = new THREE.Group();
    this.scene.add(this.group);
  }

  async addItem(config) {
    const { imageUrl, title, link, index } = config;

    // Load texture
    const texture = await new THREE.TextureLoader().loadAsync(imageUrl);
    texture.colorSpace = THREE.SRGBColorSpace;

    // Calculate aspect ratio
    const aspect = texture.image.width / texture.image.height;
    const width = 3;
    const height = width / aspect;

    // Create mesh with custom shader for hover effects
    const geometry = new THREE.PlaneGeometry(width, height, 20, 20);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTexture: { value: texture },
        uHover: { value: 0 },
        uTime: { value: 0 }
      },
      vertexShader: `
        uniform float uHover;
        uniform float uTime;
        varying vec2 vUv;

        void main() {
          vUv = uv;
          vec3 pos = position;

          // Hover wave effect
          float wave = sin(pos.x * 3.0 + uTime * 2.0) * 0.05 * uHover;
          pos.z += wave;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTexture;
        uniform float uHover;
        varying vec2 vUv;

        void main() {
          vec4 color = texture2D(uTexture, vUv);

          // Desaturate when not hovered
          float gray = dot(color.rgb, vec3(0.299, 0.587, 0.114));
          vec3 grayscale = vec3(gray);
          color.rgb = mix(grayscale, color.rgb, 0.3 + uHover * 0.7);

          // Brightness boost on hover
          color.rgb *= 0.8 + uHover * 0.2;

          gl_FragColor = color;
        }
      `
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData = { title, link, index };

    this.group.add(mesh);
    this.items.push({ mesh, material, texture, config });

    return mesh;
  }

  layoutGrid(columns = 3, gap = 0.5) {
    const itemWidth = 3;
    const itemHeight = 2; // approximate

    this.items.forEach((item, i) => {
      const col = i % columns;
      const row = Math.floor(i / columns);

      const x = (col - (columns - 1) / 2) * (itemWidth + gap);
      const y = -(row * (itemHeight + gap));

      item.mesh.position.set(x, y, 0);

      // Staggered entrance
      gsap.from(item.mesh.position, {
        z: -5,
        duration: 1,
        delay: i * 0.1,
        ease: 'power3.out'
      });

      gsap.from(item.mesh.material.uniforms.uHover, {
        value: -1,
        duration: 1,
        delay: i * 0.1
      });
    });
  }

  layoutCarousel(radius = 8) {
    const angleStep = (Math.PI * 2) / this.items.length;

    this.items.forEach((item, i) => {
      const angle = i * angleStep;
      item.mesh.position.x = Math.sin(angle) * radius;
      item.mesh.position.z = Math.cos(angle) * radius - radius;
      item.mesh.rotation.y = angle;

      // Staggered entrance
      gsap.from(item.mesh.scale, {
        x: 0, y: 0, z: 0,
        duration: 0.8,
        delay: i * 0.08,
        ease: 'back.out(1.7)'
      });
    });
  }

  onHover(mesh) {
    const item = this.items.find((i) => i.mesh === mesh);
    if (!item) return;

    gsap.to(item.material.uniforms.uHover, {
      value: 1,
      duration: 0.4,
      ease: 'power2.out'
    });

    gsap.to(mesh.scale, {
      x: 1.05, y: 1.05,
      duration: 0.4,
      ease: 'power2.out'
    });
  }

  onUnhover(mesh) {
    const item = this.items.find((i) => i.mesh === mesh);
    if (!item) return;

    gsap.to(item.material.uniforms.uHover, {
      value: 0,
      duration: 0.6,
      ease: 'power2.out'
    });

    gsap.to(mesh.scale, {
      x: 1, y: 1,
      duration: 0.4,
      ease: 'power2.out'
    });
  }

  update(time) {
    this.items.forEach((item) => {
      item.material.uniforms.uTime.value = time;
    });
  }
}
```

### Cursor Effects with Custom Shaders

Custom cursor effects that enhance the browsing experience:

```javascript
import * as THREE from 'three';

class ShaderCursorEffect {
  constructor(renderer) {
    this.renderer = renderer;
    this.mouse = new THREE.Vector2(-10, -10);
    this.prevMouse = new THREE.Vector2(-10, -10);
    this.velocity = new THREE.Vector2();

    // Full-screen quad for cursor effect
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();

    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uMouse: { value: this.mouse },
        uVelocity: { value: this.velocity },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(
          window.innerWidth,
          window.innerHeight
        )}
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec2 uMouse;
        uniform vec2 uVelocity;
        uniform float uTime;
        uniform vec2 uResolution;
        varying vec2 vUv;

        void main() {
          vec2 aspect = vec2(uResolution.x / uResolution.y, 1.0);
          vec2 uv = vUv * aspect;
          vec2 mouse = uMouse * aspect;

          float dist = distance(uv, mouse);

          // Glow ring
          float ring = smoothstep(0.12, 0.1, dist) - smoothstep(0.1, 0.08, dist);
          ring *= 0.3;

          // Velocity-based trail
          float speed = length(uVelocity);
          float trail = smoothstep(0.15 + speed * 0.5, 0.0, dist);
          trail *= speed * 2.0;

          // Subtle radial glow
          float glow = exp(-dist * 10.0) * 0.15;

          float alpha = ring + trail * 0.5 + glow;
          vec3 color = vec3(0.4, 0.2, 1.0); // Purple accent

          gl_FragColor = vec4(color, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false
    });

    this.quad = new THREE.Mesh(geometry, material);
    this.scene.add(this.quad);

    // Track mouse
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX / window.innerWidth;
      this.mouse.y = 1.0 - e.clientY / window.innerHeight;
    });
  }

  update(time) {
    // Calculate velocity
    this.velocity.subVectors(this.mouse, this.prevMouse);
    this.prevMouse.copy(this.mouse);

    this.quad.material.uniforms.uTime.value = time;
    this.quad.material.uniforms.uMouse.value.copy(this.mouse);
    this.quad.material.uniforms.uVelocity.value.copy(this.velocity);
  }

  render() {
    // Render as overlay (after main scene render)
    const autoClear = this.renderer.autoClear;
    this.renderer.autoClear = false;
    this.renderer.render(this.scene, this.camera);
    this.renderer.autoClear = autoClear;
  }
}
```

### Page Transitions with WebGL

Dissolve between pages using shader-based transitions:

```javascript
import * as THREE from 'three';
import gsap from 'gsap';

class WebGLPageTransition {
  constructor(renderer) {
    this.renderer = renderer;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();

    // Render targets for capturing current and next page
    const size = renderer.getSize(new THREE.Vector2());
    this.rtCurrent = new THREE.WebGLRenderTarget(size.x, size.y);
    this.rtNext = new THREE.WebGLRenderTarget(size.x, size.y);

    this.transitionMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTextureCurrent: { value: null },
        uTextureNext: { value: null },
        uProgress: { value: 0 },
        uDirection: { value: new THREE.Vector2(1, 0) }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTextureCurrent;
        uniform sampler2D uTextureNext;
        uniform float uProgress;
        uniform vec2 uDirection;
        varying vec2 vUv;

        // Noise function for organic dissolve
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec2 uv = vUv;

          // Noise-based dissolve
          float n = noise(uv * 10.0);
          float dissolve = smoothstep(uProgress - 0.1, uProgress + 0.1, n);

          // Distortion at the transition edge
          float edge = smoothstep(0.0, 0.1, abs(dissolve - 0.5));
          vec2 distortedUv = uv + uDirection * (1.0 - edge) * 0.02;

          vec4 current = texture2D(uTextureCurrent, distortedUv);
          vec4 next = texture2D(uTextureNext, distortedUv);

          gl_FragColor = mix(current, next, dissolve);
        }
      `
    });

    this.quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      this.transitionMaterial
    );
    this.scene.add(this.quad);

    this.isTransitioning = false;
  }

  captureCurrentScene(mainScene, mainCamera) {
    this.renderer.setRenderTarget(this.rtCurrent);
    this.renderer.render(mainScene, mainCamera);
    this.renderer.setRenderTarget(null);
    this.transitionMaterial.uniforms.uTextureCurrent.value = this.rtCurrent.texture;
  }

  captureNextScene(mainScene, mainCamera) {
    this.renderer.setRenderTarget(this.rtNext);
    this.renderer.render(mainScene, mainCamera);
    this.renderer.setRenderTarget(null);
    this.transitionMaterial.uniforms.uTextureNext.value = this.rtNext.texture;
  }

  async transition(duration = 1.5) {
    this.isTransitioning = true;
    this.transitionMaterial.uniforms.uProgress.value = 0;

    return new Promise((resolve) => {
      gsap.to(this.transitionMaterial.uniforms.uProgress, {
        value: 1,
        duration,
        ease: 'power2.inOut',
        onComplete: () => {
          this.isTransitioning = false;
          resolve();
        }
      });
    });
  }

  render() {
    if (this.isTransitioning) {
      this.renderer.render(this.scene, this.camera);
    }
  }
}

// Usage with SPA navigation
const pageTransition = new WebGLPageTransition(renderer);

async function navigateTo(url, mainScene, mainCamera, setupNextScene) {
  // Capture current state
  pageTransition.captureCurrentScene(mainScene, mainCamera);

  // Setup next scene (load models, configure lights, etc.)
  await setupNextScene();

  // Capture next state
  pageTransition.captureNextScene(mainScene, mainCamera);

  // Play transition
  await pageTransition.transition(1.5);
}
```

### Loading Experiences as Art

Transform the loading screen into a memorable micro-interaction:

```javascript
import * as THREE from 'three';

class CreativeLoader {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 50);
    this.camera.position.z = 5;

    this.progress = 0;
    this.createLoadingAnimation();
  }

  createLoadingAnimation() {
    // Morphing geometry based on loading progress
    const geometry = new THREE.IcosahedronGeometry(1, 4);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uTime: { value: 0 }
      },
      vertexShader: `
        uniform float uProgress;
        uniform float uTime;
        varying vec3 vNormal;
        varying float vDisplacement;

        // Simplex noise
        vec3 mod289(vec3 x) { return x - floor(x * (1.0/289.0)) * 289.0; }
        vec4 mod289(vec4 x) { return x - floor(x * (1.0/289.0)) * 289.0; }
        vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }

        float snoise(vec3 v) {
          const vec2 C = vec2(1.0/6.0, 1.0/3.0);
          const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
          vec3 i = floor(v + dot(v, C.yyy));
          vec3 x0 = v - i + dot(i, C.xxx);
          vec3 g = step(x0.yzx, x0.xyz);
          vec3 l = 1.0 - g;
          vec3 i1 = min(g.xyz, l.zxy);
          vec3 i2 = max(g.xyz, l.zxy);
          vec3 x1 = x0 - i1 + C.xxx;
          vec3 x2 = x0 - i2 + C.yyy;
          vec3 x3 = x0 - D.yyy;
          i = mod289(i);
          vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
          float n_ = 0.142857142857;
          vec3 ns = n_ * D.wyz - D.xzx;
          vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
          vec4 x_ = floor(j * ns.z);
          vec4 y_ = floor(j - 7.0 * x_);
          vec4 x = x_ * ns.x + ns.yyyy;
          vec4 y = y_ * ns.x + ns.yyyy;
          vec4 h = 1.0 - abs(x) - abs(y);
          vec4 b0 = vec4(x.xy, y.xy);
          vec4 b1 = vec4(x.zw, y.zw);
          vec4 s0 = floor(b0) * 2.0 + 1.0;
          vec4 s1 = floor(b1) * 2.0 + 1.0;
          vec4 sh = -step(h, vec4(0.0));
          vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
          vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
          vec3 p0 = vec3(a0.xy, h.x);
          vec3 p1 = vec3(a0.zw, h.y);
          vec3 p2 = vec3(a1.xy, h.z);
          vec3 p3 = vec3(a1.zw, h.w);
          vec4 norm = 1.79284291400159 - 0.85373472095314 *
            vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3));
          p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
          vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
          m = m * m;
          return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
        }

        void main() {
          vNormal = normal;

          // Morph geometry based on progress
          float displacement = snoise(position * 2.0 + uTime * 0.5) * uProgress * 0.5;
          vDisplacement = displacement;

          vec3 newPosition = position + normal * displacement;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying float vDisplacement;

        void main() {
          vec3 color = mix(
            vec3(0.1, 0.1, 0.3),
            vec3(0.6, 0.2, 1.0),
            vDisplacement * 2.0 + 0.5
          );

          // Simple lighting
          float light = dot(vNormal, normalize(vec3(1.0, 1.0, 1.0))) * 0.5 + 0.5;
          color *= light;

          gl_FragColor = vec4(color, 1.0);
        }
      `,
      wireframe: false
    });

    this.loadingMesh = new THREE.Mesh(geometry, material);
    this.scene.add(this.loadingMesh);
  }

  setProgress(value) {
    this.progress = Math.min(Math.max(value, 0), 1);
  }

  update() {
    const time = performance.now() * 0.001;

    this.loadingMesh.material.uniforms.uProgress.value = this.progress;
    this.loadingMesh.material.uniforms.uTime.value = time;

    this.loadingMesh.rotation.y = time * 0.3;
    this.loadingMesh.rotation.x = Math.sin(time * 0.5) * 0.2;

    this.renderer.render(this.scene, this.camera);
  }

  async completeAndDissolve() {
    return new Promise((resolve) => {
      gsap.to(this.loadingMesh.material.uniforms.uProgress, {
        value: 2,
        duration: 1,
        ease: 'power2.in'
      });

      gsap.to(this.loadingMesh.scale, {
        x: 3, y: 3, z: 3,
        duration: 1,
        ease: 'power2.in'
      });

      gsap.to(this.canvas, {
        opacity: 0,
        duration: 0.8,
        delay: 0.5,
        onComplete: resolve
      });
    });
  }
}
```

## Complete Code Examples

### Example 1: Complete Portfolio Shell

```javascript
import * as THREE from 'three';
import gsap from 'gsap';

class PortfolioApp {
  constructor() {
    this.initRenderer();
    this.initBackground();
    this.initGallery();
    this.initCursorEffect();
    this.setupInteraction();
    this.animate();
  }

  initRenderer() {
    this.canvas = document.getElementById('portfolio-canvas');
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      50, window.innerWidth / window.innerHeight, 0.1, 100
    );
    this.camera.position.set(0, 0, 10);

    this.clock = new THREE.Clock();
    this.mouse = new THREE.Vector2();
    this.raycaster = new THREE.Raycaster();

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  initBackground() {
    // Dark gradient background
    this.scene.background = new THREE.Color(0x08080f);

    // Ambient particles
    const particleCount = 500;
    const positions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 30;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 10 - 5;
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const particleMat = new THREE.PointsMaterial({
      color: 0x444477,
      size: 0.02,
      transparent: true,
      opacity: 0.5
    });

    this.backgroundParticles = new THREE.Points(particleGeo, particleMat);
    this.scene.add(this.backgroundParticles);
  }

  initGallery() {
    this.galleryItems = [];
    this.hoveredItem = null;

    // Create project cards as textured planes
    const projects = [
      { title: 'Project Alpha', image: 'projects/alpha.jpg' },
      { title: 'Project Beta', image: 'projects/beta.jpg' },
      { title: 'Project Gamma', image: 'projects/gamma.jpg' },
      { title: 'Project Delta', image: 'projects/delta.jpg' }
    ];

    const textureLoader = new THREE.TextureLoader();

    projects.forEach((project, i) => {
      const width = 3;
      const height = 2;
      const col = i % 2;
      const row = Math.floor(i / 2);

      const geometry = new THREE.PlaneGeometry(width, height);
      const material = new THREE.MeshBasicMaterial({
        color: 0x333344,
        transparent: true,
        opacity: 0.9
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.x = (col - 0.5) * (width + 0.5);
      mesh.position.y = -(row - 0.5) * (height + 0.5);
      mesh.userData = { project, index: i };

      this.scene.add(mesh);
      this.galleryItems.push(mesh);

      // Load texture asynchronously
      textureLoader.load(project.image, (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        material.map = texture;
        material.color.set(0xffffff);
        material.needsUpdate = true;
      });
    });
  }

  initCursorEffect() {
    // Simple glow following cursor in 3D space
    const glowGeo = new THREE.SphereGeometry(0.3, 16, 16);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x6644ff,
      transparent: true,
      opacity: 0.15
    });
    this.cursorGlow = new THREE.Mesh(glowGeo, glowMat);
    this.cursorGlow.scale.set(1, 1, 0.1);
    this.scene.add(this.cursorGlow);
  }

  setupInteraction() {
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    window.addEventListener('click', () => {
      if (this.hoveredItem) {
        const project = this.hoveredItem.userData.project;
        console.log('Navigate to:', project.title);
        // Trigger page transition here
      }
    });
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const elapsed = this.clock.getElapsedTime();

    // Update cursor position in 3D
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const intersection = new THREE.Vector3();
    this.raycaster.ray.intersectPlane(plane, intersection);
    if (intersection) {
      this.cursorGlow.position.lerp(intersection, 0.1);
    }

    // Check hover on gallery items
    const intersects = this.raycaster.intersectObjects(this.galleryItems);
    if (intersects.length > 0) {
      const hit = intersects[0].object;
      if (hit !== this.hoveredItem) {
        if (this.hoveredItem) {
          gsap.to(this.hoveredItem.scale, { x: 1, y: 1, duration: 0.3 });
        }
        this.hoveredItem = hit;
        gsap.to(hit.scale, { x: 1.05, y: 1.05, duration: 0.3 });
        document.body.style.cursor = 'pointer';
      }
    } else {
      if (this.hoveredItem) {
        gsap.to(this.hoveredItem.scale, { x: 1, y: 1, duration: 0.3 });
        this.hoveredItem = null;
        document.body.style.cursor = 'default';
      }
    }

    // Subtle parallax
    this.camera.position.x += (this.mouse.x * 0.3 - this.camera.position.x) * 0.02;
    this.camera.position.y += (this.mouse.y * 0.2 - this.camera.position.y) * 0.02;
    this.camera.lookAt(0, 0, 0);

    // Animate background particles
    this.backgroundParticles.rotation.y = elapsed * 0.02;

    this.renderer.render(this.scene, this.camera);
  }
}

// Initialize
new PortfolioApp();
```

## Best Practices

1. **Performance first** - Portfolio visitors judge your technical skills by the smoothness of your site. A janky portfolio is worse than no 3D at all. Target 60fps on all devices.
2. **Content over effects** - The 3D should serve the portfolio content (projects, skills, contact). It should make projects easier to discover, not harder.
3. **Fast first paint** - Show something within 1 second. Use a CSS-based loading animation while Three.js initializes in the background.
4. **Mobile-ready** - Many recruiters and clients browse on phones. Have a graceful degradation path that simplifies or removes 3D on mobile if needed.
5. **Accessible navigation** - Ensure all content is reachable via keyboard and screen readers. The 3D layer should enhance, not gatekeep, the content.
6. **Respect prefers-reduced-motion** - Disable animations and use static layouts when the user has motion sensitivity settings enabled.
7. **Quick to the projects** - Do not make visitors scroll through 30 seconds of animation before seeing your work. Show projects within the first scroll.

## Common Pitfalls

1. **All style, no substance** - A stunning 3D portfolio with no projects or weak work is counterproductive. Focus on showcasing strong work first.
2. **Overloaded GPU on load** - Starting with the most complex scene visible causes frame drops during the critical first impression. Start simple and reveal complexity.
3. **Broken scroll on mobile** - Custom scroll handling often conflicts with mobile browser behavior (address bar show/hide, overscroll bounce). Test extensively.
4. **No fallback for WebGL failure** - If WebGL is not available, the portfolio should still function as a standard HTML page with static images.
5. **Cursor effects on touch devices** - Cursor trail effects and hover states do not translate to touch. Detect touch devices and provide alternative interactions.
6. **Too many dependencies** - Loading GSAP, Three.js, Barba.js, and custom shaders can push the initial bundle past 500KB. Code-split and lazy load where possible.

## Performance Considerations

- **Canvas resolution**: On high-DPI displays, cap `pixelRatio` at 2 to avoid rendering 4x the pixels on 4K screens.
- **Post-processing cost**: If using post-processing for cursor effects or transitions, render the effect pass at half resolution and upscale.
- **Shader compilation**: Custom shaders compile on first use, causing a visible hitch. Pre-compile by rendering a hidden frame before the user sees the canvas.
- **Texture memory**: Portfolio images displayed as textures should be 1024x768 or 2048x1024 maximum. Higher resolutions waste VRAM without visible quality improvement at typical viewing distances.
- **Particle budgets**: Keep background particle counts under 2000 for smooth performance on mobile. Use point sprites (THREE.Points) instead of individual mesh instances.
- **Animation frame coordination**: Use a single `requestAnimationFrame` loop for the entire application. Multiple independent loops can cause frame timing issues.

## References

- [Letting the Creative Process Shape a WebGL Portfolio (Codrops)](https://tympanus.net/codrops/2025/11/27/letting-the-creative-process-shape-a-webgl-portfolio/)
- [Building a Scroll-Revealed WebGL Gallery (Codrops)](https://tympanus.net/codrops/2026/02/02/building-a-scroll-revealed-webgl-gallery-with-gsap-three-js-astro-and-barba-js/)
- [Best Three.js Portfolio Examples 2025](https://www.creativedevjobs.com/blog/best-threejs-portfolio-examples-2025)
- [The Journey of Creating a 3D Portfolio (Codrops)](https://tympanus.net/codrops/2025/01/21/the-journey-of-creating-a-3d-portfolio/)
- [Bruno Simon's Portfolio](https://bruno-simon.com/)
- [144 Three.js Examples (FreeFrontEnd)](https://freefrontend.com/three-js/)

## Related Topics

- [Award-Winning Techniques](./award-winning-techniques.md)
- [Storytelling with 3D](./storytelling-with-3d.md)
- [Product Configurators](./product-configurators.md)
- [Draw Call Optimization](../14-performance-optimization/draw-call-optimization.md)

# Product Configurators
> Category: 28 - Professional Design Patterns | Difficulty: Advanced | Three.js r170+

## Overview

3D product configurators have become the standard for e-commerce and product visualization on the web. They allow customers to rotate, zoom, customize colors and materials, view exploded diagrams, and interact with annotation hotspots -- all in real time within the browser. In 2025, more than 80% of online shoppers expect to interact with products in 3D before purchasing.

Building a professional product configurator in Three.js requires mastery of model loading and optimization, material switching systems, camera control and preset management, UI hotspot annotation, animation for exploded views, and performance optimization for mobile devices. The goal is a seamless, app-like experience that loads quickly and renders beautifully across all devices.

This guide covers the complete pattern for building production-quality product configurators, from model preparation to material switching to interactive annotations and camera management.

## Prerequisites

- Proficiency with Three.js materials (PBR, MeshPhysicalMaterial)
- Experience with GLTF loading and scene graph traversal
- Understanding of camera controls (OrbitControls)
- Familiarity with UI integration (HTML overlays on WebGL canvas)
- Knowledge of responsive design and touch interaction

## Core Concepts

### Model Preparation

Product configurator models require specific preparation in 3D tools:

```javascript
// Expected model structure from Blender/Maya:
// Scene
//   Product_Root
//     Body_Main (mesh, material: "body")
//     Lid_Top (mesh, material: "lid")
//     Strap_Left (mesh, material: "strap")
//     Strap_Right (mesh, material: "strap")
//     Button_Power (mesh, material: "button")
//     Logo_Front (mesh, material: "logo_decal")

// Naming conventions matter for programmatic access
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

async function loadProductModel(url) {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  const model = gltf.scene;

  // Build a part registry from the model
  const parts = new Map();

  model.traverse((child) => {
    if (child.isMesh) {
      parts.set(child.name, child);

      // Enable shadows
      child.castShadow = true;
      child.receiveShadow = true;

      // Ensure correct color space on textures
      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      materials.forEach((mat) => {
        if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
      });
    }
  });

  return { model, parts, animations: gltf.animations };
}
```

### Material/Color Switching System

The core of a configurator is the ability to swap materials on product parts:

```javascript
import * as THREE from 'three';

class MaterialSwitcher {
  constructor() {
    this.materialLibrary = new Map();
    this.originalMaterials = new Map();
  }

  // Register material variants
  registerVariant(partName, variantName, material) {
    const key = `${partName}:${variantName}`;
    this.materialLibrary.set(key, material);
  }

  // Create common material presets
  createColorVariants(partName, colors) {
    colors.forEach(({ name, color, roughness = 0.5, metalness = 0.0 }) => {
      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        roughness,
        metalness,
        envMapIntensity: 1.0
      });
      this.registerVariant(partName, name, material);
    });
  }

  // Store original materials for reset
  captureOriginal(mesh) {
    this.originalMaterials.set(mesh.name, mesh.material.clone());
  }

  // Apply a variant to a mesh
  applyVariant(mesh, variantName, animate = true) {
    const key = `${mesh.name}:${variantName}`;
    const newMaterial = this.materialLibrary.get(key);

    if (!newMaterial) {
      console.warn(`Variant not found: ${key}`);
      return;
    }

    if (animate) {
      // Smooth transition via opacity crossfade
      const oldMaterial = mesh.material;
      const clonedNew = newMaterial.clone();
      clonedNew.transparent = true;
      clonedNew.opacity = 0;
      mesh.material = clonedNew;

      // Animate opacity
      const startTime = performance.now();
      const duration = 300;

      const animateTransition = () => {
        const progress = Math.min((performance.now() - startTime) / duration, 1);
        clonedNew.opacity = progress;

        if (progress < 1) {
          requestAnimationFrame(animateTransition);
        } else {
          // Apply final material (non-transparent)
          mesh.material = newMaterial;
          clonedNew.dispose();
        }
      };

      animateTransition();
    } else {
      mesh.material = newMaterial;
    }
  }

  // Reset to original
  reset(mesh) {
    const original = this.originalMaterials.get(mesh.name);
    if (original) {
      mesh.material = original.clone();
    }
  }

  dispose() {
    this.materialLibrary.forEach((mat) => mat.dispose());
    this.originalMaterials.forEach((mat) => mat.dispose());
  }
}

// Usage
const switcher = new MaterialSwitcher();

switcher.createColorVariants('Body_Main', [
  { name: 'midnight', color: 0x1a1a2e, roughness: 0.3, metalness: 0.8 },
  { name: 'silver', color: 0xcccccc, roughness: 0.2, metalness: 0.9 },
  { name: 'rose-gold', color: 0xb76e79, roughness: 0.25, metalness: 0.85 },
  { name: 'arctic-white', color: 0xf5f5f0, roughness: 0.4, metalness: 0.1 }
]);

// Apply variant
const bodyMesh = parts.get('Body_Main');
switcher.applyVariant(bodyMesh, 'rose-gold');
```

### Camera Presets and Transitions

Professional configurators offer predefined camera angles with smooth transitions:

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';

class CameraPresetManager {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
    this.presets = new Map();
    this.isTransitioning = false;
  }

  addPreset(name, config) {
    this.presets.set(name, {
      position: new THREE.Vector3(...config.position),
      target: new THREE.Vector3(...config.target),
      fov: config.fov || this.camera.fov
    });
  }

  goToPreset(name, duration = 1.2) {
    const preset = this.presets.get(name);
    if (!preset || this.isTransitioning) return;

    this.isTransitioning = true;
    this.controls.enabled = false;

    const timeline = gsap.timeline({
      onComplete: () => {
        this.isTransitioning = false;
        this.controls.enabled = true;
      }
    });

    // Animate camera position
    timeline.to(this.camera.position, {
      x: preset.position.x,
      y: preset.position.y,
      z: preset.position.z,
      duration,
      ease: 'power3.inOut'
    }, 0);

    // Animate orbit target
    timeline.to(this.controls.target, {
      x: preset.target.x,
      y: preset.target.y,
      z: preset.target.z,
      duration,
      ease: 'power3.inOut',
      onUpdate: () => this.controls.update()
    }, 0);

    // Animate FOV if different
    if (preset.fov !== this.camera.fov) {
      timeline.to(this.camera, {
        fov: preset.fov,
        duration,
        ease: 'power3.inOut',
        onUpdate: () => this.camera.updateProjectionMatrix()
      }, 0);
    }
  }
}

// Usage
const cameraManager = new CameraPresetManager(camera, controls);

cameraManager.addPreset('front', {
  position: [0, 0.5, 3],
  target: [0, 0.3, 0]
});

cameraManager.addPreset('top', {
  position: [0, 4, 0.5],
  target: [0, 0, 0]
});

cameraManager.addPreset('detail-button', {
  position: [0.5, 0.4, 1],
  target: [0.3, 0.35, 0],
  fov: 30  // Narrow for close-up
});

cameraManager.addPreset('three-quarter', {
  position: [2, 1.5, 2],
  target: [0, 0.3, 0]
});

// Navigate to preset
cameraManager.goToPreset('detail-button');
```

### Exploded Views

Exploded views separate product parts to show internal structure:

```javascript
import * as THREE from 'three';
import gsap from 'gsap';

class ExplodedView {
  constructor() {
    this.parts = [];
    this.isExploded = false;
    this.explosionFactor = 0;
  }

  registerPart(mesh, explodedOffset) {
    this.parts.push({
      mesh,
      originalPosition: mesh.position.clone(),
      explodedPosition: mesh.position.clone().add(
        new THREE.Vector3(...explodedOffset)
      )
    });
  }

  toggle(duration = 1.0) {
    const target = this.isExploded ? 0 : 1;

    gsap.to(this, {
      explosionFactor: target,
      duration,
      ease: 'power2.inOut',
      onUpdate: () => this.updatePositions()
    });

    this.isExploded = !this.isExploded;
  }

  setExplodeFactor(factor) {
    this.explosionFactor = Math.max(0, Math.min(1, factor));
    this.updatePositions();
  }

  updatePositions() {
    this.parts.forEach(({ mesh, originalPosition, explodedPosition }) => {
      mesh.position.lerpVectors(
        originalPosition,
        explodedPosition,
        this.explosionFactor
      );
    });
  }
}

// Usage
const explodedView = new ExplodedView();

explodedView.registerPart(parts.get('Lid_Top'), [0, 1.5, 0]);
explodedView.registerPart(parts.get('Button_Power'), [0.8, 0.5, 0]);
explodedView.registerPart(parts.get('Strap_Left'), [-1.2, 0, 0]);
explodedView.registerPart(parts.get('Strap_Right'), [1.2, 0, 0]);
explodedView.registerPart(parts.get('Body_Main'), [0, 0, 0]); // stays

// Toggle
document.getElementById('btn-explode').addEventListener('click', () => {
  explodedView.toggle();
});

// Or control with a slider
const slider = document.getElementById('explode-slider');
slider.addEventListener('input', (e) => {
  explodedView.setExplodeFactor(parseFloat(e.target.value));
});
```

### Annotation Hotspots

Interactive annotations that point to specific parts of the product:

```javascript
import * as THREE from 'three';

class HotspotManager {
  constructor(camera, renderer) {
    this.camera = camera;
    this.renderer = renderer;
    this.hotspots = [];
    this.container = document.createElement('div');
    this.container.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;';
    renderer.domElement.parentElement.appendChild(this.container);
  }

  addHotspot(config) {
    const { position, title, description, partName } = config;

    // 3D position marker (optional small sphere)
    const markerGeo = new THREE.SphereGeometry(0.02, 8, 8);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.8
    });
    const marker = new THREE.Mesh(markerGeo, markerMat);
    marker.position.copy(new THREE.Vector3(...position));

    // HTML annotation
    const element = document.createElement('div');
    element.style.cssText = `
      position: absolute;
      pointer-events: auto;
      cursor: pointer;
      transform: translate(-50%, -50%);
    `;

    // Hotspot dot
    const dot = document.createElement('div');
    dot.style.cssText = `
      width: 12px; height: 12px;
      background: white;
      border-radius: 50%;
      box-shadow: 0 0 10px rgba(255,255,255,0.5);
      transition: transform 0.3s;
    `;

    // Tooltip
    const tooltip = document.createElement('div');
    tooltip.style.cssText = `
      position: absolute;
      left: 20px; top: -10px;
      background: rgba(0,0,0,0.9);
      color: white;
      padding: 8px 14px;
      border-radius: 6px;
      font-size: 13px;
      white-space: nowrap;
      opacity: 0;
      transform: translateX(-10px);
      transition: opacity 0.3s, transform 0.3s;
      pointer-events: none;
    `;
    tooltip.innerHTML = `<strong>${title}</strong><br><span style="opacity:0.7">${description}</span>`;

    element.appendChild(dot);
    element.appendChild(tooltip);

    element.addEventListener('mouseenter', () => {
      dot.style.transform = 'scale(1.5)';
      tooltip.style.opacity = '1';
      tooltip.style.transform = 'translateX(0)';
    });

    element.addEventListener('mouseleave', () => {
      dot.style.transform = 'scale(1)';
      tooltip.style.opacity = '0';
      tooltip.style.transform = 'translateX(-10px)';
    });

    this.container.appendChild(element);

    this.hotspots.push({
      marker,
      element,
      position: new THREE.Vector3(...position),
      partName
    });

    return marker;
  }

  update() {
    this.hotspots.forEach((hotspot) => {
      // Project 3D position to screen coordinates
      const projected = hotspot.position.clone();
      projected.project(this.camera);

      // Check if behind camera
      if (projected.z > 1) {
        hotspot.element.style.display = 'none';
        return;
      }

      const x = (projected.x * 0.5 + 0.5) * this.renderer.domElement.clientWidth;
      const y = (-projected.y * 0.5 + 0.5) * this.renderer.domElement.clientHeight;

      hotspot.element.style.display = 'block';
      hotspot.element.style.left = `${x}px`;
      hotspot.element.style.top = `${y}px`;
    });
  }

  setVisibility(visible) {
    this.container.style.display = visible ? 'block' : 'none';
  }
}

// Usage
const hotspots = new HotspotManager(camera, renderer);

hotspots.addHotspot({
  position: [0.3, 0.35, 0.5],
  title: 'Power Button',
  description: 'Press to turn on/off',
  partName: 'Button_Power'
});

hotspots.addHotspot({
  position: [0, 0.6, 0],
  title: 'Premium Lid',
  description: 'Aircraft-grade aluminum',
  partName: 'Lid_Top'
});

// Update in render loop
function animate() {
  hotspots.update();
  renderer.render(scene, camera);
}
```

## Complete Code Examples

### Example 1: Complete Product Configurator

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import gsap from 'gsap';

class ProductConfigurator {
  constructor(container) {
    this.container = container;
    this.parts = new Map();

    this.initRenderer();
    this.initScene();
    this.initLighting();
    this.initControls();
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf5f5f5);

    this.camera = new THREE.PerspectiveCamera(
      40,
      this.container.clientWidth / this.container.clientHeight,
      0.1,
      100
    );
    this.camera.position.set(2, 1.5, 2);
  }

  initLighting() {
    // Studio lighting setup
    const keyLight = new THREE.DirectionalLight(0xffffff, 2);
    keyLight.position.set(3, 5, 3);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xeeeeff, 0.8);
    fillLight.position.set(-3, 3, -1);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffeedd, 1);
    rimLight.position.set(0, 2, -4);
    this.scene.add(rimLight);

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.4));

    // Ground plane for shadows
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 10),
      new THREE.ShadowMaterial({ opacity: 0.15 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2;
    this.controls.minDistance = 1;
    this.controls.maxDistance = 6;
    this.controls.target.set(0, 0.3, 0);
  }

  async loadProduct(modelUrl, envUrl) {
    // Load environment map for reflections
    if (envUrl) {
      const rgbeLoader = new RGBELoader();
      const envMap = await rgbeLoader.loadAsync(envUrl);
      envMap.mapping = THREE.EquirectangularReflectionMapping;
      this.scene.environment = envMap;
    }

    // Load product model
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(modelUrl);

    gltf.scene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        this.parts.set(child.name, child);
      }
    });

    // Center and scale model
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 2 / maxDim;

    gltf.scene.scale.setScalar(scale);
    gltf.scene.position.sub(center.multiplyScalar(scale));

    this.scene.add(gltf.scene);
    this.model = gltf.scene;

    // Entrance animation
    gsap.from(gltf.scene.rotation, {
      y: Math.PI,
      duration: 1.5,
      ease: 'power3.out'
    });
  }

  setPartColor(partName, color) {
    const mesh = this.parts.get(partName);
    if (!mesh) return;

    gsap.to(mesh.material.color, {
      r: ((color >> 16) & 0xff) / 255,
      g: ((color >> 8) & 0xff) / 255,
      b: (color & 0xff) / 255,
      duration: 0.5,
      ease: 'power2.out'
    });
  }

  setPartMaterial(partName, materialConfig) {
    const mesh = this.parts.get(partName);
    if (!mesh) return;

    const newMaterial = new THREE.MeshStandardMaterial({
      ...materialConfig,
      envMap: this.scene.environment
    });

    mesh.material.dispose();
    mesh.material = newMaterial;
  }

  start() {
    const animate = () => {
      requestAnimationFrame(animate);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    animate();

    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    resizeObserver.observe(this.container);
  }
}

// Usage
const configurator = new ProductConfigurator(document.getElementById('viewer'));
await configurator.loadProduct('models/headphones.glb', 'textures/studio.hdr');
configurator.start();

// UI controls
document.querySelectorAll('[data-color]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const color = parseInt(btn.dataset.color, 16);
    configurator.setPartColor('Body_Main', color);
  });
});
```

## Best Practices

1. **Optimize models for web** - Product models should be under 5MB (compressed GLB). Reduce polygon counts, use DRACO compression, and optimize textures.
2. **Use studio lighting** - Three-point lighting (key, fill, rim) creates the professional look expected in product photography.
3. **Limit OrbitControls range** - Prevent users from seeing the bottom of the product or rotating below the ground plane with `maxPolarAngle`.
4. **Animate material transitions** - Instant material swaps feel jarring. Smooth color transitions take 300-500ms and feel natural.
5. **Provide camera presets for key features** - Do not rely on users finding the best angle. Offer "Front", "Detail", "Top" buttons.
6. **Use environment maps for reflections** - HDRI environment maps are essential for realistic metal and glass materials.
7. **Test on mobile early** - Product configurators must work on phones. Reduce model complexity and texture resolution for mobile.

## Common Pitfalls

1. **Over-detailed models** - A product model with 500K triangles and 4K textures is excessive for the web. Aim for 20-50K triangles and 1-2K textures.
2. **Missing anti-aliasing** - Product edges look jagged without anti-aliasing. Use `antialias: true` on the renderer or SMAA post-processing.
3. **Incorrect tone mapping** - Without tone mapping, PBR materials with environment maps look washed out or too bright. Use `ACESFilmicToneMapping`.
4. **No shadow catcher** - Products floating without ground shadows look unrealistic. Use `ShadowMaterial` on a ground plane for transparent shadows.
5. **Ignoring color space** - Diffuse textures must use `SRGBColorSpace`. Without this, colors appear incorrect.
6. **No loading indicator** - Product models take 1-5 seconds to load. Show a spinner or skeleton during loading.

## Performance Considerations

- **Target 60fps on mid-range mobile** - Product configurators must run on 2-year-old phones. Budget 50K triangles and 2MB textures for mobile.
- **Use environment map prefiltering** - Pre-filtered environment maps (PMREM) avoid expensive per-frame convolution. Three.js handles this automatically with `scene.environment`.
- **Texture resolution by importance** - Use 2K for the main product texture, 1K for secondary parts, and 512px for small details.
- **Lazy load variants** - Do not preload all material variant textures. Load them on demand when the user selects a variant.
- **Disable shadows on mobile** - Shadow maps are expensive. Consider baked ambient occlusion instead of real-time shadows on mobile.

## References

- [How to Use Three.js to Create a 3D Product Configurator (Wawa Sensei)](https://wawasensei.dev/tuto/how-to-use-three-js-to-create-a-3D-product-configurator)
- [Three.js Product Configurator Template (ConfigureKit)](https://configurekit.com/three-js-product-configurator)
- [Build a 3D Product Configurator for E-commerce in 2025](https://theintellify.com/build-3d-product-configurator-for-e-commerce/)
- [Integrating Three.js into WooCommerce](https://colorwhistle.com/integrating-three-js-into-woocommerce-store/)
- [3DConfigurator.io](https://www.3dconfigurator.io/)

## Related Topics

- [Award-Winning Techniques](./award-winning-techniques.md)
- [Storytelling with 3D](./storytelling-with-3d.md)
- [glTF/GLB Pipeline](../12-asset-loading/gltf-glb-pipeline.md)
- [Draw Call Optimization](../14-performance-optimization/draw-call-optimization.md)

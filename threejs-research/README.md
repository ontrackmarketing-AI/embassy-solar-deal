# Three.js Comprehensive Research Knowledge Base

> A complete reference library covering everything needed to build professional, designer-level 3D web graphics with Three.js r170+

**Total Files:** 108 topic files across 28 categories

---

## Table of Contents

### 01 - Core Foundations (4 files)
- [Scene & Renderer Setup](01-core-foundations/scene-renderer-setup.md) - Scene, WebGLRenderer, tone mapping, render loop
- [Cameras & Projections](01-core-foundations/cameras-and-projections.md) - Perspective vs Orthographic, frustum, projection matrices
- [Transforms & Math](01-core-foundations/transforms-and-math.md) - Vector3, Matrix4, Quaternion, Euler, MathUtils
- [Coordinate Systems](01-core-foundations/coordinate-systems.md) - World/local/screen/NDC spaces, conversions

### 02 - Ecosystem & Libraries (4 files)
- [React Three Fiber](02-ecosystem-and-libraries/react-three-fiber.md) - R3F, Canvas, useFrame, declarative 3D in React
- [Drei Helpers](02-ecosystem-and-libraries/drei-helpers.md) - @react-three/drei utilities and components
- [Leva & Theatre.js](02-ecosystem-and-libraries/leva-and-theatre.md) - GUI controls and animation studio
- [GSAP Integration](02-ecosystem-and-libraries/gsap-integration.md) - GSAP with Three.js, timelines, easing

### 03 - Geometry & Meshes (4 files)
- [Built-in Geometries](03-geometry-and-meshes/built-in-geometries.md) - All built-in geometry types and parameters
- [BufferGeometry Deep Dive](03-geometry-and-meshes/buffer-geometry-deep-dive.md) - BufferAttribute, Float32Array, custom attributes
- [Custom Geometry & Morph Targets](03-geometry-and-meshes/custom-geometry-and-morph-targets.md) - Procedural meshes, morph targets, blend shapes
- [InstancedMesh](03-geometry-and-meshes/instanced-mesh.md) - Instanced rendering, per-instance attributes

### 04 - Materials & PBR (4 files)
- [Standard & Physical Materials](04-materials-and-pbr/standard-and-physical-materials.md) - PBR workflow, metalness, roughness
- [Advanced PBR Properties](04-materials-and-pbr/advanced-pbr-properties.md) - Clearcoat, sheen, transmission, iridescence
- [Toon & Specialty Materials](04-materials-and-pbr/toon-and-specialty-materials.md) - Toon, Normal, Matcap, Lambert, Phong
- [Material Performance](04-materials-and-pbr/material-performance.md) - Shader caching, disposal, GPU memory

### 05 - Lighting & Shadows (4 files)
- [Light Types Reference](05-lighting-and-shadows/light-types-reference.md) - All light types with properties and use cases
- [Shadow Mapping Techniques](05-lighting-and-shadows/shadow-mapping-techniques.md) - Shadow types, bias, resolution, cascaded shadows
- [Image-Based Lighting](05-lighting-and-shadows/image-based-lighting.md) - IBL, HDR environment maps, PMREMGenerator
- [Light Probes & Baking](05-lighting-and-shadows/light-probes-and-baking.md) - LightProbe, spherical harmonics, pre-computed lighting

### 06 - Custom Shaders & GLSL (5 files)
- [GLSL Language Reference](06-custom-shaders-and-glsl/glsl-language-reference.md) - Data types, built-in functions, precision
- [Vertex & Fragment Shaders](06-custom-shaders-and-glsl/vertex-and-fragment-shaders.md) - ShaderMaterial, shader pipeline
- [Uniforms, Varyings & Attributes](06-custom-shaders-and-glsl/uniforms-varyings-attributes.md) - Data passing between CPU and GPU
- [Noise Functions & SDF](06-custom-shaders-and-glsl/noise-functions-and-sdf.md) - Perlin, Simplex, Worley, FBM, signed distance functions
- [Ray Marching](06-custom-shaders-and-glsl/ray-marching.md) - Sphere tracing, SDF primitives, volumetric rendering

### 07 - Textures & UV Mapping (4 files)
- [Texture Types Complete](07-textures-and-uv-mapping/texture-types-complete.md) - Color, normal, roughness, AO, displacement, emissive maps
- [UV Mapping & Atlasing](07-textures-and-uv-mapping/uv-mapping-and-atlasing.md) - UV coordinates, repeat, offset, texture atlasing
- [Texture Compression Formats](07-textures-and-uv-mapping/texture-compression-formats.md) - KTX2, Basis, DDS, ASTC, ETC2, BCn
- [Procedural Textures](07-textures-and-uv-mapping/procedural-textures.md) - Canvas, DataTexture, VideoTexture, dynamic updates

### 08 - Environment & Atmosphere (3 files)
- [Skyboxes & HDRI](08-environment-and-atmosphere/skyboxes-and-hdri.md) - CubeTexture, HDR, RGBELoader, PMREMGenerator
- [Fog & Volumetrics](08-environment-and-atmosphere/fog-and-volumetrics.md) - Fog, FogExp2, custom fog shaders
- [Volumetric Lighting](08-environment-and-atmosphere/volumetric-lighting.md) - God rays, light scattering, atmospheric effects

### 09 - Camera Systems (3 files)
- [Camera Types & Controls](09-camera-systems/camera-types-and-controls.md) - OrbitControls, FlyControls, PointerLock, custom rigs
- [Cinematic Camera Paths](09-camera-systems/cinematic-camera-paths.md) - Dolly, crane, path following, GSAP camera animation
- [Depth of Field & Motion Blur](09-camera-systems/depth-of-field-and-motion-blur.md) - BokehPass, DOF shader, motion blur

### 10 - Post-Processing (4 files)
- [EffectComposer Architecture](10-post-processing/effect-composer-architecture.md) - Setup, RenderPass, ShaderPass, pass ordering
- [Bloom, SSAO & DOF](10-post-processing/bloom-ssao-dof.md) - UnrealBloomPass, SSAOPass, BokehPass, selective bloom
- [Color Grading & LUTs](10-post-processing/color-grading-and-luts.md) - LUTs, tone mapping, exposure, film grain
- [Custom Render Passes](10-post-processing/custom-render-passes.md) - Custom ShaderPass, multi-pass rendering

### 11 - Animation Systems (5 files)
- [Keyframe Animation](11-animation-systems/keyframe-animation.md) - AnimationClip, AnimationMixer, AnimationAction
- [Skeletal Animation](11-animation-systems/skeletal-animation.md) - Skeleton, Bone, SkinnedMesh, IK
- [Morph Target Animation](11-animation-systems/morph-target-animation.md) - Morph targets, blend shapes, facial animation
- [Procedural Animation](11-animation-systems/procedural-animation.md) - Math-driven motion, springs, flocking, noise
- [GSAP + Three.js Integration](11-animation-systems/gsap-threejs-integration.md) - Advanced GSAP patterns with Three.js

### 12 - Asset Loading (4 files)
- [glTF/GLB Pipeline](12-asset-loading/gltf-glb-pipeline.md) - GLTFLoader, DRACOLoader, scene traversal
- [DRACO & KTX2 Compression](12-asset-loading/draco-and-ktx2-compression.md) - Mesh and texture compression
- [Async Loading Patterns](12-asset-loading/async-loading-patterns.md) - LoadingManager, Promises, error handling
- [Caching Strategies](12-asset-loading/caching-strategies.md) - Browser cache, Service Workers, IndexedDB

### 13 - Interaction & Raycasting (4 files)
- [Raycasting Fundamentals](13-interaction-and-raycasting/raycasting-fundamentals.md) - Raycaster, intersections, layers
- [Object Selection & Drag](13-interaction-and-raycasting/object-selection-and-drag.md) - Click selection, DragControls, snapping
- [Orbit/Fly/Pointer Controls](13-interaction-and-raycasting/orbit-fly-pointer-controls.md) - Control types deep dive
- [Touch & Mobile Input](13-interaction-and-raycasting/touch-and-mobile-input.md) - Touch events, gestures, Hammer.js

### 14 - Performance Optimization (4 files)
- [Instancing & Batching](14-performance-optimization/instancing-and-batching.md) - InstancedMesh, BatchedMesh, geometry merging
- [LOD & Culling](14-performance-optimization/lod-and-culling.md) - THREE.LOD, frustum culling, occlusion culling
- [Draw Call Optimization](14-performance-optimization/draw-call-optimization.md) - State changes, atlasing, material consolidation
- [Profiling & Monitoring](14-performance-optimization/profiling-and-monitoring.md) - stats.js, renderer.info, Spector.js, Chrome DevTools

### 15 - GPGPU & Compute (4 files)
- [FBO Ping-Pong Technique](15-gpgpu-and-compute/fbo-ping-pong-technique.md) - Render-to-texture, GPUComputationRenderer
- [Compute Shaders (WebGPU)](15-gpgpu-and-compute/compute-shaders-webgpu.md) - WebGPU compute pipelines
- [GPU Physics Simulation](15-gpgpu-and-compute/gpu-physics-simulation.md) - Cloth, fluid, N-body on GPU
- [GPU Particle Systems](15-gpgpu-and-compute/gpu-particle-systems.md) - Million-particle systems, curl noise

### 16 - Particle Systems & VFX (4 files)
- [three.quarks Library](16-particle-systems-and-vfx/three-quarks-library.md) - ParticleSystem, emitters, behaviors
- [Custom Particle Systems](16-particle-systems-and-vfx/custom-particle-systems.md) - Points-based, shader particles, pooling
- [Trails & Ribbons](16-particle-systems-and-vfx/trails-and-ribbons.md) - Trail renderers, MeshLine, ribbon geometry
- [Wawa VFX](16-particle-systems-and-vfx/wawa-vfx.md) - @three.ez/wawa-vfx node-based VFX

### 17 - Natural Phenomena (4 files)
- [Water & Ocean Shaders](17-natural-phenomena/water-and-ocean-shaders.md) - Water2, Gerstner waves, caustics, reflections
- [Fire, Smoke & Volumetrics](17-natural-phenomena/fire-smoke-volumetrics.md) - Fire shaders, volumetric smoke, ray-marched volumes
- [Weather Effects](17-natural-phenomena/weather-effects.md) - Rain, snow, wind, lightning, fog layers
- [Clouds & Sky](17-natural-phenomena/clouds-and-sky.md) - Sky shader, volumetric clouds, day/night cycle

### 18 - Physics Engines (4 files)
- [cannon-es Integration](18-physics-engines/cannon-es-integration.md) - Setup, World, Body types, shapes, debug renderer
- [Rapier Physics](18-physics-engines/rapier-physics.md) - WASM physics, RigidBody, Colliders, determinism
- [Rigid Bodies & Constraints](18-physics-engines/rigid-bodies-and-constraints.md) - Forces, constraints, ragdolls, vehicles
- [Soft Body & Cloth](18-physics-engines/soft-body-and-cloth.md) - Cloth simulation, Verlet integration, spring-mass

### 19 - Audio & Reactive Visuals (3 files)
- [Web Audio API Basics](19-audio-and-reactive-visuals/web-audio-api-basics.md) - AudioContext, THREE.Audio, PositionalAudio
- [Frequency Analysis](19-audio-and-reactive-visuals/frequency-analysis.md) - FFT, beat detection, spectral analysis
- [Audio-Driven Animation](19-audio-and-reactive-visuals/audio-driven-animation.md) - Frequency-to-geometry mapping, music visualizers

### 20 - Text & Typography (4 files)
- [Troika Text](20-text-and-typography/troika-text.md) - troika-three-text, SDF rendering, performance
- [SDF Text Rendering](20-text-and-typography/sdf-text-rendering.md) - MSDF fonts, sharp text at any scale
- [Text Geometry & Extrusion](20-text-and-typography/text-geometry-and-extrusion.md) - TextGeometry, FontLoader, 3D text
- [Kinetic Typography](20-text-and-typography/kinetic-typography.md) - Animated text, morphing, shader distortion

### 21 - Scroll-Based Animations (3 files)
- [GSAP ScrollTrigger](21-scroll-based-animations/gsap-scroll-trigger.md) - Scroll-driven camera, scrub, snap, pin
- [Parallax 3D Scenes](21-scroll-based-animations/parallax-3d-scenes.md) - Mouse/scroll parallax, layer depth
- [Scroll Storytelling Patterns](21-scroll-based-animations/scroll-storytelling-patterns.md) - Narrative scroll, progressive reveal, waypoints

### 22 - Procedural Generation (4 files)
- [Terrain Generation](22-procedural-generation/terrain-generation.md) - Heightmaps, noise terrain, LOD chunks, splatmaps
- [L-Systems & Trees](22-procedural-generation/l-systems-and-trees.md) - L-system grammar, tree generation, wind animation
- [Procedural Cities](22-procedural-generation/procedural-cities.md) - Building generation, roads, facades
- [Noise Algorithms Reference](22-procedural-generation/noise-algorithms-reference.md) - All noise types, FBM, domain warping

### 23 - WebGPU & Future (4 files)
- [WebGPU Renderer](23-webgpu-and-future/webgpu-renderer.md) - WebGPURenderer setup, browser support, features
- [TSL Shaders](23-webgpu-and-future/tsl-shaders.md) - Three.js Shading Language, NodeMaterial
- [Migration Guide: WebGL to WebGPU](23-webgpu-and-future/migration-guide-webgl-to-webgpu.md) - API differences, migration strategy
- [Performance Benchmarks](23-webgpu-and-future/performance-benchmarks.md) - WebGPU vs WebGL comparisons

### 24 - Accessibility (4 files)
- [Keyboard Navigation](24-accessibility/keyboard-navigation.md) - Keyboard controls, focus management, tab order
- [Screen Reader Patterns](24-accessibility/screen-reader-patterns.md) - ARIA roles, live regions, descriptions
- [Reduced Motion Support](24-accessibility/reduced-motion-support.md) - prefers-reduced-motion, static fallbacks
- [ARIA for 3D Content](24-accessibility/aria-for-3d-content.md) - ARIA best practices for WebGL applications

### 25 - Mobile & Responsive (3 files)
- [Touch Gesture Handling](25-mobile-and-responsive/touch-gesture-handling.md) - Touch events, pinch, swipe, long press
- [Mobile GPU Optimization](25-mobile-and-responsive/mobile-gpu-optimization.md) - GPU tiers, battery, thermal throttling
- [Responsive 3D Layouts](25-mobile-and-responsive/responsive-3d-layouts.md) - Responsive canvas, breakpoints, adaptive quality

### 26 - TypeScript Integration (3 files)
- [Type Definitions & Strict Mode](26-typescript-integration/type-definitions-and-strict-mode.md) - @types/three, strict config, common issues
- [TypeScript Patterns for Three.js](26-typescript-integration/typescript-patterns-for-threejs.md) - Type-safe scene management, typed factories
- [Generic Helpers & Utilities](26-typescript-integration/generic-helpers-and-utilities.md) - Typed helpers, utility types, reusable patterns

### 27 - Bundling & Deployment (4 files)
- [Vite Configuration](27-bundling-and-deployment/vite-configuration.md) - Vite setup, GLSL imports, HMR, build config
- [Webpack Configuration](27-bundling-and-deployment/webpack-configuration.md) - Webpack 5, raw-loader, tree shaking
- [Code Splitting Strategies](27-bundling-and-deployment/code-splitting-strategies.md) - Dynamic imports, lazy loading 3D scenes
- [CDN & Compression](27-bundling-and-deployment/cdn-and-compression.md) - CDN delivery, importmaps, gzip/brotli

### 28 - Professional Design Patterns (4 files)
- [Award-Winning Techniques](28-professional-design-patterns/award-winning-techniques.md) - Awwwards/FWA analysis, design trends 2024-2025
- [Product Configurators](28-professional-design-patterns/product-configurators.md) - 3D product viewers, material switching, AR
- [Storytelling with 3D](28-professional-design-patterns/storytelling-with-3d.md) - Narrative experiences, data visualization
- [Portfolio Showcase Patterns](28-professional-design-patterns/portfolio-showcase-patterns.md) - Creative portfolios, gallery layouts, transitions

---

## How to Use This Knowledge Base

1. **Beginners**: Start with Category 01 (Core Foundations), then explore Categories 03-05
2. **Intermediate**: Dive into Categories 06 (Shaders), 10 (Post-Processing), 11 (Animation)
3. **Advanced**: Explore Categories 15 (GPGPU), 22 (Procedural), 23 (WebGPU)
4. **Designers**: Focus on Categories 28 (Design Patterns), 21 (Scroll), 08 (Environment)

## Glossary

See [GLOSSARY.md](GLOSSARY.md) for shared terminology used throughout this knowledge base.

---

*Generated February 2026 | Covers Three.js r170+*

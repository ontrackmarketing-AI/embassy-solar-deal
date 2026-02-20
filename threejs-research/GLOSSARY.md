# Three.js Glossary

> Shared terminology used throughout this knowledge base

---

## A

- **ACES** - Academy Color Encoding System; a tone mapping algorithm that produces cinematic color grading. Used via `THREE.ACESFilmicToneMapping`.
- **Alpha Map** - A grayscale texture controlling transparency per-pixel on a material.
- **Ambient Light** - A light that illuminates all objects equally regardless of position or orientation (`THREE.AmbientLight`).
- **Ambient Occlusion (AO)** - A shading technique that darkens creases and corners where light is occluded. Applied via AO maps or SSAO post-processing.
- **AnimationAction** - Three.js class that controls playback of an `AnimationClip` (play, pause, crossfade, loop).
- **AnimationClip** - A reusable set of keyframe tracks representing an animation sequence.
- **AnimationMixer** - The player/scheduler for `AnimationClip` instances; call `mixer.update(delta)` each frame.
- **Antialiasing (MSAA)** - Multi-Sample Anti-Aliasing; smooths jagged edges. Enabled via `{ antialias: true }` in WebGLRenderer.
- **ARIA** - Accessible Rich Internet Applications; W3C spec for making dynamic web content accessible to screen readers.

## B

- **BatchedMesh** - Three.js class (r155+) for rendering many different geometries/materials in a single draw call.
- **BokehPass** - Post-processing pass that simulates depth-of-field blur (bokeh effect).
- **Bone** - A node in a skeletal hierarchy used to deform `SkinnedMesh` vertices.
- **Bounding Box / Sphere** - Geometric bounds used for frustum culling and raycasting optimization.
- **BRDF** - Bidirectional Reflectance Distribution Function; the math behind PBR material shading.
- **BufferAttribute** - Typed array wrapper storing per-vertex data (position, normal, UV, color) in `BufferGeometry`.
- **BufferGeometry** - The standard geometry class in Three.js; stores vertex data in GPU-friendly typed arrays.

## C

- **Camera Frustum** - The truncated pyramid (or box) defining the visible region of a camera.
- **Clearcoat** - A `MeshPhysicalMaterial` property simulating a transparent reflective layer (car paint, lacquer).
- **Compute Shader** - A GPU program for general-purpose computation (available in WebGPU, not WebGL).
- **CubeTexture** - Six-sided texture used for skyboxes and environment reflections.
- **Curl Noise** - A divergence-free noise field used to advect particles in fluid-like motion.

## D

- **Depth Buffer** - GPU buffer storing per-pixel depth values for z-ordering and effects like SSAO.
- **Directional Light** - A light with parallel rays (like sunlight); defined by direction, not position (`THREE.DirectionalLight`).
- **Displacement Map** - A texture that physically moves vertices along their normals, creating real geometry detail.
- **DRACO** - Google's mesh compression library; reduces geometry file sizes by 80-90%.
- **Draw Call** - A single GPU command to render a batch of geometry; fewer draw calls = better performance.

## E

- **EffectComposer** - Three.js class for chaining post-processing passes (bloom, DOF, color grading).
- **Environment Map (envMap)** - A texture representing the surrounding environment, used for reflections and IBL.
- **Equirectangular** - A 2D panoramic image format (360x180) used for environment maps and skyboxes.
- **Euler** - Rotation representation using three angles (x, y, z) in a specific order. Susceptible to gimbal lock.
- **EXR** - OpenEXR; a high dynamic range image format supporting 16/32-bit float channels.

## F

- **FBO (Framebuffer Object)** - An off-screen render target; essential for post-processing and GPGPU techniques.
- **FBM (Fractal Brownian Motion)** - Layering noise at increasing frequencies and decreasing amplitudes for natural-looking detail.
- **Float32Array** - JavaScript typed array used for vertex data in BufferGeometry attributes.
- **Fog** - Depth-based atmospheric effect that blends objects toward a color at distance. `THREE.Fog` (linear) or `THREE.FogExp2` (exponential).
- **Fragment Shader** - GPU program that runs per-pixel to determine final color, transparency, and depth.
- **Frustum Culling** - Automatic removal of objects outside the camera's view frustum before rendering.

## G

- **GLSL** - OpenGL Shading Language; the C-like language used to write vertex and fragment shaders.
- **glTF** - GL Transmission Format; the standard 3D file format for web (JSON-based .gltf or binary .glb).
- **GPGPU** - General-Purpose computing on GPU; using render-to-texture for simulation (particles, physics, fluid).
- **GPU Instancing** - Rendering many copies of the same geometry with a single draw call using per-instance transforms.

## H

- **HDRI / HDR** - High Dynamic Range Image; typically .hdr or .exr files used for environment lighting (IBL).
- **HemisphereLight** - A light with separate sky and ground colors, simulating ambient outdoor lighting.
- **Heightmap** - A grayscale image where pixel brightness represents terrain elevation.

## I

- **IBL (Image-Based Lighting)** - Using an HDR environment map as the primary light source for realistic PBR rendering.
- **IK (Inverse Kinematics)** - Computing joint angles to reach a target position; used for character limbs.
- **ImportMap** - Browser-native module resolution (`<script type="importmap">`) for mapping bare specifiers like `'three'`.
- **InstancedMesh** - Three.js class for GPU-instanced rendering of many copies with per-instance transforms and colors.
- **Iridescence** - A `MeshPhysicalMaterial` property simulating thin-film interference (soap bubbles, beetle shells).

## K

- **Keyframe Track** - A single animated property track (position, rotation, scale) within an AnimationClip.
- **KTX2** - Khronos Texture format; a GPU-compressed texture container supporting Basis Universal transcoding.

## L

- **Lambert** - A diffuse-only shading model (`MeshLambertMaterial`); fast but no specular highlights.
- **Light Probe** - Captures lighting at a specific point using spherical harmonics for efficient indirect illumination.
- **LOD (Level of Detail)** - Switching between mesh resolutions based on camera distance to optimize rendering.
- **L-System** - Lindenmayer System; a grammar-based approach for generating fractal/plant geometry.

## M

- **Matcap** - Material Capture; a pre-lit sphere texture applied based on view-space normals for fast stylized rendering.
- **Matrix4** - 4x4 transformation matrix combining translation, rotation, and scale.
- **Metalness** - PBR property (0-1) indicating how metallic a surface is; affects reflection behavior.
- **Morph Target** - Pre-defined vertex positions for shape interpolation (blend shapes/shape keys).
- **MSDF** - Multi-channel Signed Distance Field; a technique for rendering sharp text at any scale.

## N

- **NDC (Normalized Device Coordinates)** - The -1 to +1 coordinate space after projection; used for screen-space effects.
- **Node Material** - Three.js shader system using composable nodes instead of raw GLSL (used with WebGPU/TSL).
- **Normal Map** - A texture encoding surface detail as RGB vectors to fake geometry without adding vertices.
- **Noise** - Pseudo-random continuous functions (Perlin, Simplex, Worley) for procedural content generation.

## O

- **Object3D** - Base class for all Three.js scene objects (meshes, lights, cameras, groups).
- **Occlusion Culling** - Skipping rendering of objects hidden behind other objects (not built into Three.js).
- **OrbitControls** - Camera control that orbits around a target point with mouse drag, scroll zoom, and damping.
- **Orthographic Camera** - Parallel projection camera where objects don't get smaller with distance.

## P

- **PBR (Physically Based Rendering)** - Rendering approach using real-world material properties (metalness, roughness) for realistic results.
- **Perspective Camera** - Standard 3D camera with perspective foreshortening (objects get smaller with distance).
- **Phong** - A shading model with ambient, diffuse, and specular components (`MeshPhongMaterial`).
- **Ping-Pong** - Alternating between two render targets for iterative GPU computation (used in GPGPU simulations).
- **PMREMGenerator** - Pre-filtered Mipmapped Radiance Environment Map generator; processes HDR images for PBR reflections.
- **PointLight** - An omnidirectional light that radiates from a single point (`THREE.PointLight`).
- **Post-Processing** - Screen-space effects applied after the main render (bloom, DOF, color grading, SSAO).

## Q

- **Quaternion** - A 4-component rotation representation that avoids gimbal lock; preferred for smooth interpolation (slerp).

## R

- **Rapier** - A Rust-based, WASM-compiled physics engine; deterministic and performant for web use.
- **Raycaster** - Three.js utility for casting rays into the scene to detect object intersections (click/hover detection).
- **RectAreaLight** - A rectangular area light source; only works with `MeshStandardMaterial` and `MeshPhysicalMaterial`.
- **Render Target** - An off-screen texture that the renderer can draw to (used for post-processing, reflections, GPGPU).
- **Roughness** - PBR property (0-1) controlling how smooth/rough a surface appears; affects specular spread.

## S

- **SDF (Signed Distance Function)** - A function returning the distance from a point to the nearest surface (negative = inside).
- **Sheen** - A `MeshPhysicalMaterial` property simulating soft microfiber reflection (velvet, fabric).
- **Skeleton** - A hierarchy of Bone objects used to deform a SkinnedMesh.
- **SkinnedMesh** - A mesh that can be deformed by a skeleton for character animation.
- **Spherical Harmonics** - A compact representation of low-frequency lighting captured by light probes.
- **SpotLight** - A cone-shaped light source with configurable angle, penumbra, and distance (`THREE.SpotLight`).
- **SSAO** - Screen-Space Ambient Occlusion; a post-processing approximation of ambient occlusion.

## T

- **Tone Mapping** - Converting HDR lighting values to displayable LDR range (ACES, Reinhard, Cineon).
- **Transmission** - A `MeshPhysicalMaterial` property for transparent/translucent materials (glass, water, gems).
- **Troika** - Library (`troika-three-text`) for high-quality SDF text rendering in Three.js.
- **TSL** - Three.js Shading Language; the node-based shader system for WebGPU (replacement for raw GLSL).

## U

- **Uniform** - A shader variable set from JavaScript, constant across all vertices/fragments in a draw call.
- **UV Coordinates** - 2D texture coordinates (0-1) mapping a texture image onto 3D geometry.

## V

- **Varying** - A shader variable interpolated from vertex shader to fragment shader across a triangle.
- **Vector3** - Three.js 3D vector class for positions, directions, scales, and math operations.
- **Vertex Shader** - GPU program that runs per-vertex to transform positions and pass data to the fragment shader.
- **Volumetric** - Rendering technique for semi-transparent volumes (fog, smoke, clouds) rather than surfaces.
- **VSM (Variance Shadow Map)** - A soft shadow technique that allows filtering for smooth shadow edges.

## W

- **WebGL** - Web Graphics Library; the JavaScript API for GPU-accelerated 2D/3D rendering in browsers.
- **WebGPU** - Next-generation web graphics API (successor to WebGL) with compute shaders and better performance.
- **WebGPURenderer** - Three.js renderer targeting the WebGPU API (experimental, actively developed).
- **Workgroup** - A group of GPU threads in a WebGPU compute shader that can share local memory.

## Z

- **Z-Buffer** - See Depth Buffer.
- **Z-Fighting** - Visual flickering when two surfaces are nearly coplanar; solved with logarithmic depth buffer or polygon offset.

---

*See [README.md](README.md) for the full table of contents.*

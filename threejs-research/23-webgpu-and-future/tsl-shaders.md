# TSL Shaders (Three.js Shading Language)
> Category: 23 - WebGPU and Future | Difficulty: Intermediate | Three.js r170+

## Overview

TSL (Three.js Shading Language) is a node-based shader abstraction written in JavaScript that replaces raw GLSL/WGSL string shaders in Three.js. Instead of writing shader code as text strings in a separate language, TSL lets you build shader logic using JavaScript function calls and expressions. The TSL compiler then translates your node graph into optimized GLSL (for WebGL) or WGSL (for WebGPU) automatically, giving you cross-platform shader compatibility from a single source.

TSL operates through **nodes** -- JavaScript objects that represent shader operations. When you write `sin(time)`, you are not executing a sine function on the CPU. You are creating a node that says "compute the sine of the time uniform on the GPU." The actual computation happens when the node graph is compiled into shader code and executed on the GPU. This deferred evaluation model enables powerful optimizations: the compiler can eliminate dead code, share computations, and generate backend-specific optimizations.

TSL was introduced in Three.js r166 and has been rapidly evolving. It is tightly integrated with the `WebGPURenderer` and its node material system (`MeshStandardNodeMaterial`, `MeshPhysicalNodeMaterial`, etc.), making it the recommended way to create custom shader effects in modern Three.js applications.

## Prerequisites

- Familiarity with Three.js materials and the rendering pipeline
- Basic shader concepts (vertex/fragment stages, uniforms, varyings)
- Understanding of GLSL fundamentals (vectors, matrices, math functions)
- Knowledge of `WebGPURenderer` setup (async initialization)

## Core Concepts

### Node System Architecture

Everything in TSL is a node. Nodes represent:
- Values: `float(1.0)`, `vec3(1, 0, 0)`, `color('#ff0000')`
- Operations: `a.add(b)`, `a.mul(b)`, `sin(a)`
- Built-in inputs: `positionLocal`, `normalLocal`, `uv()`, `time`
- Functions: `Fn(() => { ... })()`

Nodes are lazy -- they build a graph, not a result:

```javascript
import { float, sin, time } from 'three/tsl';

// This does NOT compute sine. It creates a node graph.
const oscillation = sin(time.mul(2.0));
// oscillation is a Node object, not a number.

// The node compiles to GLSL/WGSL when assigned to a material:
material.colorNode = vec3(oscillation, 0.0, 0.0);
// Compiles to: vec3(sin(time * 2.0), 0.0, 0.0)
```

### Importing TSL Functions

TSL functions are imported from `three/tsl`:

```javascript
import {
  // Value constructors
  float, int, uint, bool,
  vec2, vec3, vec4,
  color, // THREE.Color-compatible

  // Math functions
  sin, cos, tan, asin, acos, atan,
  abs, sign, floor, ceil, fract, mod,
  min, max, clamp, mix, step, smoothstep,
  pow, exp, log, sqrt, inverseSqrt,
  length, distance, dot, cross, normalize, reflect,

  // Built-in inputs
  positionLocal,    // object-space position
  positionWorld,    // world-space position
  positionView,     // view-space position
  normalLocal,      // object-space normal
  normalWorld,      // world-space normal
  normalView,       // view-space normal
  uv,               // UV coordinates (function call: uv())
  time,             // elapsed time
  cameraPosition,   // camera world position
  instanceIndex,    // instanced mesh index

  // Textures
  texture,          // sample a texture

  // Uniforms
  uniform,          // create a uniform node

  // Functions
  Fn,               // define a TSL function

  // Matrix
  modelWorldMatrix,
  modelViewMatrix,
  projectionMatrix,

  // Storage (compute)
  storage,
} from 'three/tsl';
```

### Value Construction

```javascript
// Scalars
const f = float(1.5);
const i = int(42);

// Vectors
const v2 = vec2(0.5, 0.5);
const v3 = vec3(1.0, 0.0, 0.0);
const v4 = vec4(v3, 1.0); // combine vec3 + float

// Color (accepts Three.js Color, hex string, or rgb)
const c = color('#ff6600');
const c2 = color(new THREE.Color(1, 0, 0));

// From uniform (reactive to JavaScript changes)
const speed = uniform(float(1.0));
const baseColor = uniform(color('#4488ff'));
```

### Arithmetic Operations

TSL supports both method chaining and function-style operations:

```javascript
// Method chaining
const result = a.add(b);        // a + b
const product = a.mul(b);       // a * b
const diff = a.sub(b);          // a - b
const quotient = a.div(b);      // a / b
const neg = a.negate();         // -a

// Function style (mirrors GLSL)
const s = sin(time);
const mixed = mix(colorA, colorB, float(0.5));
const clamped = clamp(value, float(0.0), float(1.0));
const stepped = smoothstep(float(0.3), float(0.7), value);

// Compound assignment (for mutable variables)
const pos = positionLocal.toVar(); // create mutable variable
pos.y.addAssign(sin(pos.x.mul(5.0).add(time)).mul(0.2));
```

### Swizzling

```javascript
const v = vec4(1.0, 2.0, 3.0, 4.0);
const xy = v.xy;     // vec2
const rgb = v.xyz;   // vec3
const r = v.x;       // float
const ba = v.ba;     // vec2 (blue, alpha)
```

### Mutable Variables with `.toVar()`

Nodes are immutable by default. Use `.toVar()` to create a mutable local variable:

```javascript
const computeColor = Fn(() => {
  // Immutable: cannot modify
  const basePos = positionLocal;

  // Mutable: can modify with assign/addAssign/etc.
  const pos = positionLocal.toVar();
  pos.y.addAssign(float(1.0));  // OK
  pos.x.mulAssign(float(2.0));  // OK

  const col = vec3(0.5).toVar();
  col.r.assign(sin(time).mul(0.5).add(0.5));

  return col;
})();
```

### Conditionals

TSL uses functional conditionals rather than `if/else`:

```javascript
// Ternary-style conditional
const result = condition.select(valueIfTrue, valueIfFalse);

// Example: color based on height
const heightColor = positionLocal.y.greaterThan(0.0).select(
  vec3(0.2, 0.8, 0.2), // green above ground
  vec3(0.5, 0.3, 0.1)  // brown below
);

// Comparison operators
const gt = a.greaterThan(b);      // a > b
const lt = a.lessThan(b);         // a < b
const eq = a.equal(b);            // a == b
const gte = a.greaterThanEqual(b);
const lte = a.lessThanEqual(b);
```

### Custom Functions with `Fn`

`Fn` creates reusable shader functions:

```javascript
// Define a function
const fresnel = Fn(({ normal, viewDir, power }) => {
  const NdotV = dot(normal, viewDir).max(0.0);
  return float(1.0).sub(NdotV).pow(power);
});

// Use the function (call it)
material.colorNode = Fn(() => {
  const viewDir = normalize(cameraPosition.sub(positionWorld));
  const rim = fresnel({
    normal: normalWorld,
    viewDir: viewDir,
    power: float(3.0),
  });
  return mix(vec3(0.1, 0.1, 0.2), vec3(0.3, 0.6, 1.0), rim);
})();
```

### Uniforms (Reactive Values)

Uniforms bridge JavaScript values to shader parameters:

```javascript
import { uniform, float, vec3, color } from 'three/tsl';

// Create uniform nodes
const uSpeed = uniform(float(1.0));
const uColor = uniform(color('#ff0000'));
const uScale = uniform(vec3(1.0, 1.0, 1.0));

// Use in material
material.colorNode = uColor;
material.positionNode = positionLocal.mul(uScale);

// Update from JavaScript (no material recompilation needed)
function animate() {
  uSpeed.value = Math.sin(performance.now() * 0.001) + 1.0;
  uColor.value.setHSL(performance.now() * 0.0001, 1.0, 0.5);
}
```

### Texture Sampling

```javascript
import { texture, uv } from 'three/tsl';

const diffuseMap = new THREE.TextureLoader().load('diffuse.jpg');
const normalMap = new THREE.TextureLoader().load('normal.jpg');

// Sample texture at UV coordinates
material.colorNode = texture(diffuseMap, uv());

// Sample with modified UVs
const scrolledUv = uv().add(vec2(time.mul(0.1), 0.0));
material.colorNode = texture(diffuseMap, scrolledUv);

// Combine textures
const base = texture(diffuseMap, uv());
const detail = texture(normalMap, uv().mul(4.0));
material.colorNode = base.mul(detail);
```

### Material Node Hooks

Node materials expose hooks for customizing different parts of the shader pipeline:

```javascript
const material = new THREE.MeshPhysicalNodeMaterial();

// Color output (replaces diffuse color)
material.colorNode = vec3(1.0, 0.5, 0.0);

// Vertex position (displacement)
material.positionNode = Fn(() => {
  const pos = positionLocal.toVar();
  pos.y.addAssign(sin(pos.x.mul(10.0).add(time)).mul(0.1));
  return pos;
})();

// Normal modification
material.normalNode = normalLocal; // or custom normal computation

// Opacity
material.opacityNode = float(0.8);

// Emissive
material.emissiveNode = vec3(0.0, 0.1, 0.3);

// Metalness and roughness
material.metalnessNode = float(0.9);
material.roughnessNode = sin(positionLocal.x.mul(5.0)).mul(0.5).add(0.5);

// Output (final fragment color override)
material.outputNode = vec4(1.0, 0.0, 0.0, 1.0);
```

## Complete Code Examples

### Example 1: Procedural Material with TSL

```javascript
import * as THREE from 'three/webgpu';
import {
  Fn, float, vec3, vec4, sin, cos, time,
  positionLocal, normalWorld, uv, mix, smoothstep,
  fract, floor, dot, length, normalize, uniform, color
} from 'three/tsl';

async function init() {
  const renderer = new THREE.WebGPURenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);
  await renderer.init();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 2, 4);
  camera.lookAt(0, 0, 0);

  // Lighting
  scene.add(new THREE.AmbientLight(0x404040, 0.5));
  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(5, 10, 5);
  scene.add(light);

  // Reactive uniforms
  const uScale = uniform(float(5.0));
  const uColor1 = uniform(color('#ff4400'));
  const uColor2 = uniform(color('#0044ff'));

  // Procedural checker + noise material
  const material = new THREE.MeshPhysicalNodeMaterial();

  material.colorNode = Fn(() => {
    const uvCoords = uv().mul(uScale);

    // Checker pattern
    const checker = fract(uvCoords.x).greaterThan(0.5)
      .equal(fract(uvCoords.y).greaterThan(0.5));

    // Animated blend
    const t = sin(time.mul(0.5)).mul(0.5).add(0.5);
    const baseColor = checker.select(uColor1, uColor2);

    // Add position-based variation
    const variation = sin(positionLocal.x.mul(10.0).add(time))
      .mul(sin(positionLocal.z.mul(10.0).add(time.mul(1.3))))
      .mul(0.2).add(0.8);

    return baseColor.mul(variation);
  })();

  material.roughnessNode = Fn(() => {
    return sin(uv().x.mul(uScale).mul(3.14159)).abs().mul(0.5).add(0.2);
  })();

  material.metalnessNode = float(0.3);

  // Vertex displacement
  material.positionNode = Fn(() => {
    const pos = positionLocal.toVar();
    const disp = sin(pos.x.mul(3.0).add(time.mul(2.0)))
      .mul(cos(pos.z.mul(3.0).add(time.mul(1.5))))
      .mul(0.05);
    pos.y.addAssign(disp);
    return pos;
  })();

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.5, 64, 64), material);
  scene.add(sphere);

  function animate() {
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();
}

init();
```

### Example 2: Converting GLSL to TSL

```javascript
// ORIGINAL GLSL:
// uniform float uTime;
// uniform vec3 uColor;
// varying vec2 vUv;
//
// void main() {
//   float dist = length(vUv - 0.5);
//   float circle = smoothstep(0.3, 0.28, dist);
//   float pulse = sin(uTime * 3.0) * 0.5 + 0.5;
//   vec3 color = mix(vec3(0.0), uColor, circle * pulse);
//   gl_FragColor = vec4(color, 1.0);
// }

// TSL EQUIVALENT:
import * as THREE from 'three/webgpu';
import {
  Fn, float, vec3, sin, mix, smoothstep, length,
  uv, time, uniform, color
} from 'three/tsl';

const uColor = uniform(color('#ff6600'));

const material = new THREE.MeshBasicNodeMaterial();

material.colorNode = Fn(() => {
  const uvCoords = uv();
  const dist = length(uvCoords.sub(0.5));
  const circle = smoothstep(float(0.3), float(0.28), dist);
  const pulse = sin(time.mul(3.0)).mul(0.5).add(0.5);
  return mix(vec3(0.0), uColor, circle.mul(pulse));
})();

// Usage:
const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

// Update uniform from JS:
uColor.value.set(1.0, 0.0, 0.5);
```

### Example 3: Advanced TSL with Multiple Functions

```javascript
import * as THREE from 'three/webgpu';
import {
  Fn, float, vec2, vec3, vec4,
  sin, cos, abs, fract, dot, mix, smoothstep, clamp,
  positionLocal, normalWorld, uv, time, normalize,
  cameraPosition, modelWorldMatrix, uniform, color, pow, max
} from 'three/tsl';

async function init() {
  const renderer = new THREE.WebGPURenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);
  await renderer.init();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x111111);
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 0, 3);

  // TSL hash function
  const hash = Fn(({ p }) => {
    return fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));
  });

  // TSL value noise
  const valueNoise = Fn(({ p }) => {
    const i = vec2(p.x.floor(), p.y.floor());
    const f = vec2(fract(p.x), fract(p.y));
    const u = f.mul(f).mul(float(3.0).sub(f.mul(2.0)));

    const a = hash({ p: i });
    const b = hash({ p: i.add(vec2(1.0, 0.0)) });
    const c = hash({ p: i.add(vec2(0.0, 1.0)) });
    const d = hash({ p: i.add(vec2(1.0, 1.0)) });

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  });

  // Fresnel helper
  const computeFresnel = Fn(({ worldNormal, power }) => {
    const worldPos = modelWorldMatrix.mul(positionLocal.toVec4()).xyz;
    const viewDir = normalize(cameraPosition.sub(worldPos));
    const NdotV = dot(viewDir, worldNormal).max(0.0);
    return float(1.0).sub(NdotV).pow(power);
  });

  // Material
  const material = new THREE.MeshPhysicalNodeMaterial();
  material.roughness = 0.2;
  material.metalness = 0.9;

  material.colorNode = Fn(() => {
    const uvCoords = uv().mul(8.0);
    const n = valueNoise({ p: uvCoords.add(vec2(time.mul(0.3), time.mul(0.2))) });

    const color1 = vec3(0.1, 0.3, 0.8);
    const color2 = vec3(0.8, 0.2, 0.1);
    const baseColor = mix(color1, color2, n);

    // Add fresnel rim
    const rim = computeFresnel({
      worldNormal: normalWorld,
      power: float(4.0),
    });

    return mix(baseColor, vec3(1.0, 0.8, 0.3), rim.mul(0.5));
  })();

  material.emissiveNode = Fn(() => {
    const rim = computeFresnel({
      worldNormal: normalWorld,
      power: float(3.0),
    });
    return vec3(0.0, 0.2, 0.5).mul(rim);
  })();

  const mesh = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.8, 0.3, 128, 32),
    material
  );
  scene.add(mesh);

  scene.add(new THREE.AmbientLight(0x404040));
  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(5, 5, 5);
  scene.add(light);

  function animate() {
    mesh.rotation.y += 0.005;
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();
}

init();
```

## Best Practices

1. **Use `Fn(() => { ... })()`** to encapsulate complex shader logic. The `()` at the end invokes the function node, creating the callable node graph.
2. **Use `uniform()` for dynamic values** that change at runtime. Uniform updates do not trigger shader recompilation, making them efficient for animation.
3. **Use `.toVar()` when you need to modify a value**. Without it, nodes are immutable and assignment operations will fail.
4. **Keep TSL functions pure**: Avoid side effects. TSL functions should return values, not modify external state (except via `.assign()` on `.toVar()` variables).
5. **Use descriptive uniform names**: `uniform(float(1.0))` is anonymous. Store in well-named variables like `const uFrequency = uniform(float(5.0))`.
6. **Compose small functions**: Break complex shaders into small `Fn` definitions (noise, fresnel, lighting) and compose them. This mirrors good GLSL practices.
7. **Test on both backends**: TSL compiles to GLSL and WGSL. Test with `forceWebGL: true` to catch any backend-specific issues.

## Common Pitfalls

1. **Calling GLSL functions directly**: TSL has its own function names. Use `sin(node)` not `Math.sin(node)`. `Math.sin` executes on CPU; `sin` from TSL creates a GPU node.
2. **Forgetting `.toVar()`**: Trying to use `.addAssign()` on a non-variable node silently fails or throws. Always call `.toVar()` before mutation.
3. **Using JavaScript numbers where nodes are expected**: `material.colorNode = 1.0` will not work. Use `material.colorNode = float(1.0)` or `vec3(1.0, 0.0, 0.0)`.
4. **Circular node references**: Creating a node that references itself (directly or indirectly) causes infinite recursion during compilation. Use `.toVar()` and explicit assignments for iterative computations.
5. **Mixing old and new material systems**: Using `material.map = texture` (old) and `material.colorNode = ...` (new) simultaneously causes conflicts. Choose one system per material.
6. **TSL API instability**: The TSL API is still evolving between Three.js releases. Pin your Three.js version and check migration guides when upgrading.

## Performance Considerations

- **TSL compiles once, runs many**: The node graph is compiled to shader code once per material configuration. Changing uniform values does not recompile.
- **Node graph optimization**: TSL automatically performs constant folding, dead code elimination, and common subexpression elimination. You do not need to manually optimize.
- **Uniform vs node**: Use `uniform()` for values that change per frame. Use literal `float()` for constants -- the compiler will inline them.
- **Texture lookups**: Each `texture()` call is a GPU texture fetch with latency. Cache results in `.toVar()` variables if sampled multiple times.
- **Avoid redundant calculations**: TSL detects and shares identical subexpressions, but explicit `.toVar()` caching of expensive computations (noise, trigonometry) is still good practice.
- **Compute vs fragment**: For expensive per-pixel operations, consider using compute shaders to precompute results into textures, then sample in TSL materials.

## References

- [Three.js Shading Language Wiki](https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language)
- [TSL: A Better Way to Write Shaders (Three.js Roadmap)](https://threejsroadmap.com/blog/tsl-a-better-way-to-write-shaders-in-threejs)
- [Field Guide to TSL and WebGPU (Maxime Heckel)](https://blog.maximeheckel.com/posts/field-guide-to-tsl-and-webgpu/)
- [TSL Tutorials (sbcode)](https://sbcode.net/tsl/what-do-we-have/)
- [Introduction to TSL (Arie Prasetyo, 2026)](https://arie-m-prasetyo.medium.com/introduction-to-tsl-0e1fda1beffe)
- [Learn with Me: Demystifying Shaders and TSL (Romain Herault)](https://www.rherault.dev/articles/learn-with-me-shaders)
- [Three.js Shading Language - A New Era (Gianluca Lomarco)](https://medium.com/@gianluca.lomarco/three-js-shading-language-a-new-era-for-shaders-cd48de8b22b0)

## Related Topics

- [WebGPU Renderer](./webgpu-renderer.md)
- [Migration Guide: WebGL to WebGPU](./migration-guide-webgl-to-webgpu.md)
- [GLSL Language Reference](../06-custom-shaders-and-glsl/glsl-language-reference.md)
- [Vertex and Fragment Shaders](../06-custom-shaders-and-glsl/vertex-and-fragment-shaders.md)
- [Compute Shaders WebGPU](../15-gpgpu-and-compute/compute-shaders-webgpu.md)

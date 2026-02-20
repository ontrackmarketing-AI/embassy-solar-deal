# GLSL Language Reference
> Category: 06 - Custom Shaders and GLSL | Difficulty: Intermediate | Three.js r170+

## Overview

GLSL (OpenGL Shading Language) is the C-like programming language used to write shaders for WebGL and, by extension, Three.js. Understanding GLSL is essential for creating custom visual effects, procedural materials, post-processing passes, and GPU-accelerated computations that go beyond what built-in Three.js materials can offer.

GLSL runs directly on the GPU, executing in parallel across thousands of cores simultaneously. Every vertex or fragment processes its own copy of the shader independently, which is what makes GPU rendering so fast. This parallel execution model means there is no shared mutable state between shader invocations -- each runs in isolation with its own inputs and outputs.

Three.js abstracts much of the WebGL boilerplate, but when you use `ShaderMaterial` or `RawShaderMaterial`, you write raw GLSL. Mastering the language fundamentals -- data types, built-in functions, swizzling, precision qualifiers, and preprocessor directives -- is the foundation for all advanced shader work.

## Prerequisites

- Basic understanding of linear algebra (vectors, matrices)
- Familiarity with C-style syntax (variables, functions, control flow)
- Knowledge of how Three.js renders a scene (geometry, materials, renderer)
- Understanding of the graphics pipeline (vertex stage, rasterization, fragment stage)

## Core Concepts

### Scalar Types

GLSL provides four scalar types:

```glsl
float f = 1.0;       // 32-bit floating point (most common)
int i = 42;           // 32-bit signed integer
uint u = 7u;          // 32-bit unsigned integer (WebGL 2 / GLSL ES 3.0)
bool b = true;        // boolean
```

**Important**: Float literals must include a decimal point. `1` is an int, `1.0` is a float. Mixing types without explicit conversion causes compile errors.

### Vector Types

Vectors are first-class citizens in GLSL and come in 2, 3, and 4 component variants:

```glsl
// Float vectors (most common)
vec2 uv = vec2(0.5, 0.5);
vec3 color = vec3(1.0, 0.0, 0.0);    // red
vec4 rgba = vec4(1.0, 0.0, 0.0, 1.0); // red, full alpha

// Integer vectors
ivec2 pixel = ivec2(512, 512);
ivec3 coords = ivec3(1, 2, 3);
ivec4 data = ivec4(0, 1, 2, 3);

// Unsigned integer vectors (WebGL 2)
uvec2 size = uvec2(1024u, 768u);

// Boolean vectors
bvec2 mask = bvec2(true, false);
bvec3 test = bvec3(true, true, false);

// Construction from scalar (broadcasts to all components)
vec3 gray = vec3(0.5); // vec3(0.5, 0.5, 0.5)

// Construction from smaller vectors
vec4 pos = vec4(color, 1.0);          // vec3 + float -> vec4
vec4 full = vec4(uv, 0.0, 1.0);      // vec2 + float + float -> vec4
```

### Swizzling

Swizzling is one of GLSL's most powerful features, allowing you to access and rearrange vector components freely:

```glsl
vec4 v = vec4(1.0, 2.0, 3.0, 4.0);

// Access individual components (three naming conventions)
// Position: x, y, z, w
// Color:    r, g, b, a
// Texture:  s, t, p, q
float x = v.x;    // 1.0
float r = v.r;    // 1.0 (same as .x)
float s = v.s;    // 1.0 (same as .x)

// Rearrange components
vec3 bgr = v.bgr;           // vec3(3.0, 2.0, 1.0)
vec2 yx = v.yx;              // vec2(2.0, 1.0)
vec4 rrrr = v.xxxx;          // vec4(1.0, 1.0, 1.0, 1.0)

// Use swizzle as l-value (write target)
v.xy = vec2(10.0, 20.0);    // v is now (10, 20, 3, 4)
v.zw = v.xy;                 // v is now (10, 20, 10, 20)
```

**Rule**: Do not mix naming conventions in a single swizzle (`v.xg` is invalid).

### Matrix Types

Matrices are column-major and support 2x2, 3x3, and 4x4 sizes:

```glsl
mat2 m2 = mat2(1.0);  // 2x2 identity matrix
mat3 m3 = mat3(1.0);  // 3x3 identity matrix
mat4 m4 = mat4(1.0);  // 4x4 identity matrix

// Explicit construction (column-major order)
mat2 rotation = mat2(
    cos(angle), sin(angle),    // first column
   -sin(angle), cos(angle)     // second column
);

// Access columns as vectors
vec4 col0 = m4[0];  // first column
float element = m4[1][2]; // column 1, row 2

// Matrix-vector multiplication
vec4 transformed = m4 * vec4(position, 1.0);
```

### Sampler Types

Samplers are opaque types used to read textures:

```glsl
uniform sampler2D diffuseMap;      // 2D texture
uniform samplerCube envMap;        // Cube map texture
uniform sampler3D volumeData;      // 3D texture (WebGL 2)
uniform sampler2DShadow shadowMap; // Shadow map (WebGL 2)

// Texture sampling
vec4 texel = texture2D(diffuseMap, vUv);       // WebGL 1
vec4 texel = texture(diffuseMap, vUv);         // WebGL 2
vec4 cube = textureCube(envMap, reflectDir);    // WebGL 1
```

### Precision Qualifiers

Precision qualifiers control the minimum range and precision of variables:

```glsl
precision highp float;    // 32-bit float (desktop default)
precision mediump float;  // 16-bit float (mobile-friendly)
precision lowp float;     // 8-bit float (rarely used directly)

// Per-variable precision
highp vec3 position;
mediump vec2 uv;
lowp vec4 color;
```

**Best practice**: Use `precision highp float;` at the top of fragment shaders for consistency. Three.js `ShaderMaterial` adds this automatically; `RawShaderMaterial` does not.

### Storage Qualifiers

```glsl
// Constants (compile-time)
const float PI = 3.14159265359;
const vec3 UP = vec3(0.0, 1.0, 0.0);

// Uniforms: same value for all vertices/fragments in a draw call
uniform float uTime;
uniform vec3 uColor;
uniform mat4 modelViewMatrix;

// Attributes: per-vertex data (vertex shader only)
attribute vec3 position;    // WebGL 1
in vec3 position;           // WebGL 2

// Varyings: interpolated from vertex to fragment shader
varying vec2 vUv;           // WebGL 1
out vec2 vUv;               // WebGL 2 (vertex shader)
in vec2 vUv;                // WebGL 2 (fragment shader)
```

### Preprocessor Directives

```glsl
#define PI 3.14159265359
#define LIGHT_COUNT 4
#define saturate(x) clamp(x, 0.0, 1.0)

#ifdef USE_FOG
    // fog calculations
#endif

#ifndef FLAT_SHADING
    // smooth shading code
#endif

#if LIGHT_COUNT > 2
    // handle many lights
#elif LIGHT_COUNT > 0
    // handle few lights
#else
    // no lights
#endif

// Three.js injects many defines automatically:
// USE_MAP, USE_NORMALMAP, USE_FOG, DOUBLE_SIDED, etc.
```

### Built-in Functions: Math

```glsl
// Trigonometric
float s = sin(angle);
float c = cos(angle);
float t = tan(angle);
float a = asin(x);       // arc sine
float a = atan(y, x);    // atan2 equivalent

// Exponential
float p = pow(base, exp);
float e = exp(x);
float e2 = exp2(x);       // 2^x
float l = log(x);
float l2 = log2(x);
float sq = sqrt(x);
float isq = inversesqrt(x); // 1/sqrt(x), faster than dividing

// Common
float a = abs(x);
float s = sign(x);        // -1, 0, or 1
float f = floor(x);
float c = ceil(x);
float fr = fract(x);      // x - floor(x)
float m = mod(x, y);      // x - y * floor(x/y)
float mn = min(a, b);
float mx = max(a, b);
float cl = clamp(x, 0.0, 1.0);
```

### Built-in Functions: Interpolation and Threshold

```glsl
// mix: linear interpolation (lerp)
float result = mix(a, b, t);     // a * (1-t) + b * t
vec3 color = mix(red, blue, 0.5); // purple

// step: hard threshold
float s = step(edge, x);   // 0.0 if x < edge, 1.0 otherwise

// smoothstep: smooth threshold (hermite interpolation)
float s = smoothstep(edge0, edge1, x);
// Returns 0 when x <= edge0, 1 when x >= edge1
// Smooth S-curve transition between edges

// Practical example: soft circle
float circle = 1.0 - smoothstep(0.4, 0.5, length(uv - 0.5));
```

### Built-in Functions: Geometric

```glsl
float len = length(v);              // vector magnitude
float d = distance(a, b);           // length(a - b)
float dp = dot(a, b);               // dot product
vec3 cp = cross(a, b);              // cross product (vec3 only)
vec3 n = normalize(v);              // unit vector
vec3 r = reflect(incident, normal); // reflection
vec3 t = refract(incident, normal, eta); // refraction
vec3 fn = faceforward(n, i, nRef);  // flip normal if facing away
```

### Built-in Functions: Vector Relational

```glsl
bvec3 lt = lessThan(a, b);
bvec3 gt = greaterThan(a, b);
bvec3 eq = equal(a, b);
bool all_true = all(bv);     // true if all components true
bool any_true = any(bv);     // true if any component true
bvec3 neg = not(bv);         // component-wise logical NOT
```

### Built-in Functions: Texture

```glsl
// WebGL 1
vec4 color = texture2D(sampler, uv);
vec4 cube = textureCube(sampler, direction);

// WebGL 2 (unified function name)
vec4 color = texture(sampler, uv);
vec4 lod = textureLod(sampler, uv, mipLevel);
ivec2 size = textureSize(sampler, 0);
vec4 fetch = texelFetch(sampler, ivec2(x, y), 0); // exact pixel
```

## Complete Code Examples

### Example 1: Gradient Shader with ShaderMaterial

```javascript
import * as THREE from 'three';

const vertexShader = /* glsl */`
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */`
  precision highp float;

  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    // Animate gradient direction
    float t = sin(uTime * 0.5) * 0.5 + 0.5;
    float gradient = mix(vUv.x, vUv.y, t);

    // Smooth color blend
    vec3 color = mix(uColorA, uColorB, smoothstep(0.0, 1.0, gradient));

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uTime: { value: 0.0 },
    uColorA: { value: new THREE.Color('#ff6600') },
    uColorB: { value: new THREE.Color('#0066ff') },
  },
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

function animate(time) {
  material.uniforms.uTime.value = time * 0.001;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
```

### Example 2: Procedural Pattern with Math Functions

```javascript
const fragmentShader = /* glsl */`
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;
  varying vec2 vUv;

  #define PI 3.14159265359

  // Rotate 2D coordinates
  mat2 rotate2D(float angle) {
    float s = sin(angle);
    float c = cos(angle);
    return mat2(c, s, -s, c);
  }

  void main() {
    vec2 uv = vUv * 10.0; // tile the pattern

    // Animated rotation
    uv = rotate2D(uTime * 0.2) * (uv - 5.0) + 5.0;

    // Grid pattern using fract and step
    vec2 grid = fract(uv);
    float lines = step(0.95, grid.x) + step(0.95, grid.y);

    // Circle at each grid intersection
    vec2 center = fract(uv) - 0.5;
    float circle = 1.0 - smoothstep(0.1, 0.12, length(center));

    // Combine patterns
    float pattern = max(lines, circle);

    // Color based on grid cell
    vec2 cellId = floor(uv);
    vec3 cellColor = vec3(
      fract(sin(dot(cellId, vec2(12.9898, 78.233))) * 43758.5453),
      fract(sin(dot(cellId, vec2(39.346, 11.135))) * 43758.5453),
      fract(sin(dot(cellId, vec2(73.156, 52.235))) * 43758.5453)
    );

    vec3 color = mix(vec3(0.05), cellColor, pattern);
    gl_FragColor = vec4(color, 1.0);
  }
`;
```

### Example 3: RawShaderMaterial (No Built-in Variables)

```javascript
const vertexShader = /* glsl */`
  precision highp float;

  // Must declare everything manually with RawShaderMaterial
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;

  attribute vec3 position;
  attribute vec2 uv;
  attribute vec3 normal;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vPosition;

  void main() {
    vUv = uv;
    vNormal = normal;
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */`
  precision highp float;

  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vPosition;

  void main() {
    // Simple rim lighting effect
    vec3 viewDir = normalize(-vPosition);
    float rim = 1.0 - max(0.0, dot(viewDir, vNormal));
    rim = pow(rim, 3.0);

    vec3 baseColor = vec3(0.1, 0.2, 0.4);
    vec3 rimColor = vec3(0.3, 0.6, 1.0);

    vec3 color = mix(baseColor, rimColor, rim);
    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.RawShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uTime: { value: 0.0 },
  },
});
```

## Best Practices

1. **Always specify precision** in fragment shaders. Use `precision highp float;` unless targeting low-end mobile where `mediump` is acceptable.
2. **Use `const` for constants** like PI, TAU, and color values to enable compile-time optimization.
3. **Prefer `inversesqrt(x)` over `1.0 / sqrt(x)`** as the former maps to a single GPU instruction on most hardware.
4. **Use `mix()` instead of if/else** for blending values -- branching on GPUs is expensive and `mix` is branchless.
5. **Leverage swizzling** to avoid creating temporary vectors. Write `v.xyz` instead of `vec3(v.x, v.y, v.z)`.
6. **Use `smoothstep` for soft transitions** rather than computing your own hermite interpolation.
7. **Group uniform updates** by frequency -- separate uniforms that change every frame from those set once at initialization.

## Common Pitfalls

1. **Integer/float mismatch**: `float x = 1;` may cause errors on some platforms. Always write `1.0` for floats.
2. **Missing precision qualifier**: Fragment shaders in WebGL 1 have no default float precision. Omitting `precision highp float;` in a `RawShaderMaterial` causes compilation failure.
3. **Swizzle convention mixing**: `v.xg` is invalid. Never mix `xyzw`, `rgba`, and `stpq` in one swizzle.
4. **Column-major matrices**: GLSL matrices are column-major, but many math libraries use row-major. This can cause transposed transforms if not handled properly.
5. **`mod()` vs `fract()` for wrapping**: `mod(x, 1.0)` and `fract(x)` differ for negative numbers. `fract(-0.3)` returns `0.7`, while `mod(-0.3, 1.0)` behavior varies by platform.
6. **Texture coordinate origin**: WebGL texture origin is bottom-left, but many image formats assume top-left. Use `1.0 - vUv.y` if textures appear flipped.
7. **Undefined behavior with uninitialized variables**: GLSL does not guarantee zero-initialization. Always assign values before reading.

## Performance Considerations

- **Minimize branching**: GPUs execute shader threads in lockstep warps/wavefronts. If threads diverge at a branch, both paths execute and results are masked. Use `step()`, `mix()`, and `smoothstep()` for branchless alternatives.
- **Avoid `pow()` with non-constant exponents** when possible -- it compiles to `exp(y * log(x))` which is slower than a multiply chain for small integer powers.
- **Use `textureLod()` in fragment shaders** when you know the desired mip level to avoid automatic mip selection overhead.
- **`discard` is expensive**: It prevents early depth testing. Consider alpha blending or alpha-to-coverage as alternatives.
- **Precompute values in the vertex shader** and pass them as varyings to the fragment shader. The vertex shader runs per-vertex (hundreds to thousands), the fragment shader runs per-pixel (millions).
- **Constant folding**: The compiler optimizes expressions involving only constants and uniforms. Extracting these out of per-pixel loops still helps readability.

## References

- [GLSL Data Types and Variables (LearnWebGL)](http://learnwebgl.brown37.net/12_shader_language/glsl_data_types.html)
- [GLSL Built-in Functions (LearnWebGL)](http://learnwebgl.brown37.net/12_shader_language/glsl_builtin_functions.html)
- [GLSL and Shaders Tutorial for Beginners](https://waelyasmina.net/articles/glsl-and-shaders-tutorial-for-beginners-webgl-threejs/)
- [The Book of Shaders](https://thebookofshaders.com/)
- [Three.js ShaderMaterial Documentation](https://threejs.org/docs/#api/en/materials/ShaderMaterial)
- [GLSL Shaders - MDN Web Docs](https://developer.mozilla.org/en-US/docs/Games/Techniques/3D_on_the_web/GLSL_Shaders)
- [OpenGL ES Shading Language 3.0 Specification](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf)

## Related Topics

- [Vertex and Fragment Shaders](./vertex-and-fragment-shaders.md)
- [Uniforms, Varyings, and Attributes](./uniforms-varyings-attributes.md)
- [Noise Functions and SDF](./noise-functions-and-sdf.md)
- [Ray Marching](./ray-marching.md)
- [TSL Shaders](../23-webgpu-and-future/tsl-shaders.md)

# Ray Marching
> Category: 06 - Custom Shaders and GLSL | Difficulty: Advanced | Three.js r170+

## Overview

Ray marching is a rendering technique where rays are cast from the camera through each pixel, and instead of analytically computing ray-surface intersections (as in ray tracing), the algorithm steps along each ray in increments, evaluating a distance function at each step to determine proximity to surfaces. When combined with Signed Distance Functions (SDFs), this technique is called "sphere tracing" -- at each step, the distance to the nearest surface tells you the maximum safe distance you can advance without overshooting.

Ray marching in Three.js is typically implemented as a fullscreen fragment shader, where the entire scene is described mathematically through SDFs rather than polygon meshes. This enables rendering of smooth, infinitely detailed surfaces, complex boolean operations, soft shadows, ambient occlusion, and volumetric effects -- all computed analytically without traditional geometry.

The technique is widely used for demoscene productions, abstract art installations, volumetric rendering (clouds, fog, fire), and any scenario where implicit surfaces or procedural geometry is more natural than polygon modeling.

## Prerequisites

- Strong understanding of GLSL fragment shaders
- Knowledge of Signed Distance Functions (see Noise Functions and SDF)
- 3D vector math: ray construction, dot products, cross products
- Basic understanding of lighting models (diffuse, specular, ambient)

## Core Concepts

### The Ray Marching Algorithm

The core loop is simple: start at the camera, step along the ray, check if we hit anything:

```glsl
float rayMarch(vec3 ro, vec3 rd) {
  float t = 0.0; // distance traveled along ray

  for (int i = 0; i < MAX_STEPS; i++) {
    vec3 p = ro + rd * t;      // current position
    float d = sceneSDF(p);      // distance to nearest surface

    if (d < SURFACE_DIST) break; // hit something
    if (t > MAX_DIST) break;     // too far away

    t += d; // safe to advance by this much (sphere tracing)
  }

  return t;
}
```

### Sphere Tracing

Sphere tracing is the key optimization. At each point along the ray, the SDF tells us the distance to the nearest surface in any direction. This means we can safely advance by that distance without missing any surface -- the "sphere" of safe travel. Near surfaces, steps become tiny and precise. Far from surfaces, steps are large and efficient.

```
Camera                                              Surface
  *-------->|                                     |
  |  d=5.0  |-------->|                           |
             |  d=3.2  |---->|                    |
                        | d=1.8|-->|              |
                               |d=0.5|>|         |
                                      |d=0.02|   |
                                              |HIT|
```

### Setting Up a Fullscreen Quad in Three.js

```javascript
import * as THREE from 'three';

// Fullscreen quad using PlaneGeometry with orthographic camera
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const geometry = new THREE.PlaneGeometry(2, 2);
const material = new THREE.ShaderMaterial({
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: rayMarchingShader,
  uniforms: {
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2() },
    uCameraPos: { value: new THREE.Vector3(0, 2, 5) },
    uCameraTarget: { value: new THREE.Vector3(0, 0, 0) },
  },
});

const quad = new THREE.Mesh(geometry, material);
scene.add(quad);
```

### Constructing Camera Rays

```glsl
// Build a camera ray from UV coordinates
vec3 getRayDirection(vec2 uv, vec3 ro, vec3 target, float fov) {
  vec3 forward = normalize(target - ro);
  vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, forward);

  float fovFactor = tan(fov * 0.5 * 3.14159 / 180.0);
  vec3 rd = normalize(
    forward + right * uv.x * fovFactor + up * uv.y * fovFactor
  );
  return rd;
}

void main() {
  // Map UV from [0,1] to [-1,1] with aspect correction
  vec2 uv = (vUv * 2.0 - 1.0);
  uv.x *= uResolution.x / uResolution.y;

  vec3 ro = uCameraPos;
  vec3 rd = getRayDirection(uv, ro, uCameraTarget, 60.0);

  float t = rayMarch(ro, rd);
  // ... shading
}
```

### SDF Scene Definition

Compose a scene from SDF primitives and operations:

```glsl
float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
float sdPlane(vec3 p) { return p.y; }
float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}
float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float opSmoothUnion(float d1, float d2, float k) {
  float h = clamp(0.5 + 0.5 * (d2 - d1) / k, 0.0, 1.0);
  return mix(d2, d1, h) - k * h * (1.0 - h);
}

// Material ID for coloring different objects
vec2 sceneSDF(vec3 p) {
  // Returns vec2(distance, materialID)
  float ground = sdPlane(p);
  float sphere = sdSphere(p - vec3(0.0, 1.0, 0.0), 1.0);
  float box = sdBox(p - vec3(3.0, 0.75, 0.0), vec3(0.75));
  float torus = sdTorus(p - vec3(-3.0, 0.5, 0.0), vec2(0.8, 0.25));

  vec2 result = vec2(ground, 0.0); // ground, material 0
  if (sphere < result.x) result = vec2(sphere, 1.0);
  if (box < result.x) result = vec2(box, 2.0);
  if (torus < result.x) result = vec2(torus, 3.0);

  return result;
}
```

### Computing Normals

SDF normals are computed via the gradient (central differences):

```glsl
vec3 getNormal(vec3 p) {
  float eps = 0.001;
  float d = sceneSDF(p).x;
  vec3 n = d - vec3(
    sceneSDF(p - vec3(eps, 0.0, 0.0)).x,
    sceneSDF(p - vec3(0.0, eps, 0.0)).x,
    sceneSDF(p - vec3(0.0, 0.0, eps)).x
  );
  return normalize(n);
}

// Optimized tetrahedral normal (4 evaluations instead of 6)
vec3 getNormalTet(vec3 p) {
  float eps = 0.001;
  vec2 h = vec2(eps, -eps);
  return normalize(
    h.xyy * sceneSDF(p + h.xyy).x +
    h.yyx * sceneSDF(p + h.yyx).x +
    h.yxy * sceneSDF(p + h.yxy).x +
    h.xxx * sceneSDF(p + h.xxx).x
  );
}
```

### Soft Shadows

Ray march from the surface point toward the light, tracking how close the ray gets to other surfaces:

```glsl
float softShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
  float result = 1.0;
  float t = mint;

  for (int i = 0; i < 64; i++) {
    float d = sceneSDF(ro + rd * t).x;
    if (d < 0.001) return 0.0; // fully in shadow
    result = min(result, k * d / t);
    t += d;
    if (t > maxt) break;
  }

  return clamp(result, 0.0, 1.0);
}
```

### Ambient Occlusion

Approximate AO by sampling the SDF at increasing distances along the normal:

```glsl
float ambientOcclusion(vec3 p, vec3 n) {
  float occ = 0.0;
  float decay = 1.0;

  for (int i = 0; i < 5; i++) {
    float h = 0.01 + 0.12 * float(i);
    float d = sceneSDF(p + n * h).x;
    occ += (h - d) * decay;
    decay *= 0.95;
  }

  return clamp(1.0 - 3.0 * occ, 0.0, 1.0);
}
```

### Volumetric Rendering

For rendering participating media like fog, smoke, or clouds:

```glsl
vec4 volumetricMarch(vec3 ro, vec3 rd) {
  float stepSize = 0.1;
  vec4 accumulated = vec4(0.0);

  for (int i = 0; i < 100; i++) {
    float t = float(i) * stepSize;
    vec3 p = ro + rd * t;

    // Density function (e.g., noise-based cloud)
    float density = max(0.0, fbmNoise(p * 0.5 + vec3(0.0, 0.0, uTime * 0.1)) - 0.3);

    if (density > 0.01) {
      // Light absorption (Beer's law)
      float transmittance = exp(-density * stepSize);

      // Simple lighting
      vec3 lightDir = normalize(vec3(1.0, 2.0, 1.0));
      float lightDensity = max(0.0, fbmNoise((p + lightDir * 0.3) * 0.5) - 0.3);
      float lightAtten = exp(-lightDensity * 2.0);

      vec3 color = vec3(1.0, 0.9, 0.8) * lightAtten;

      // Front-to-back compositing
      accumulated.rgb += (1.0 - accumulated.a) * color * density * stepSize;
      accumulated.a += (1.0 - accumulated.a) * density * stepSize;

      if (accumulated.a > 0.99) break;
    }
  }

  return accumulated;
}
```

## Complete Code Examples

### Example 1: Complete Ray Marcher with Lighting

```javascript
import * as THREE from 'three';

const fragmentShader = /* glsl */`
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;

  #define MAX_STEPS 100
  #define MAX_DIST 50.0
  #define SURF_DIST 0.001

  // SDF Primitives
  float sdSphere(vec3 p, float r) { return length(p) - r; }
  float sdBox(vec3 p, vec3 b) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
  }
  float sdPlane(vec3 p) { return p.y; }

  float opSmoothUnion(float d1, float d2, float k) {
    float h = clamp(0.5 + 0.5*(d2-d1)/k, 0.0, 1.0);
    return mix(d2, d1, h) - k*h*(1.0-h);
  }

  // Scene
  vec2 map(vec3 p) {
    float ground = sdPlane(p);

    // Animated blob
    vec3 sp = p - vec3(0.0, 1.0 + sin(uTime) * 0.3, 0.0);
    float sphere1 = sdSphere(sp, 0.8);
    float sphere2 = sdSphere(sp - vec3(sin(uTime)*1.0, cos(uTime*0.7)*0.5, 0.0), 0.5);
    float sphere3 = sdSphere(sp - vec3(cos(uTime*1.3)*0.8, sin(uTime*0.9)*0.6, sin(uTime)*0.5), 0.4);
    float blob = opSmoothUnion(sphere1, opSmoothUnion(sphere2, sphere3, 0.5), 0.4);

    // Determine closest surface and its material
    vec2 result = vec2(ground, 0.0);
    if (blob < result.x) result = vec2(blob, 1.0);
    return result;
  }

  float march(vec3 ro, vec3 rd) {
    float t = 0.0;
    for (int i = 0; i < MAX_STEPS; i++) {
      vec3 p = ro + rd * t;
      float d = map(p).x;
      if (d < SURF_DIST || t > MAX_DIST) break;
      t += d;
    }
    return t;
  }

  vec3 getNormal(vec3 p) {
    vec2 e = vec2(0.001, 0.0);
    return normalize(vec3(
      map(p + e.xyy).x - map(p - e.xyy).x,
      map(p + e.yxy).x - map(p - e.yxy).x,
      map(p + e.yyx).x - map(p - e.yyx).x
    ));
  }

  float softShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
    float result = 1.0;
    float t = mint;
    for (int i = 0; i < 32; i++) {
      float d = map(ro + rd * t).x;
      if (d < 0.001) return 0.0;
      result = min(result, k * d / t);
      t += d;
      if (t > maxt) break;
    }
    return clamp(result, 0.0, 1.0);
  }

  float ao(vec3 p, vec3 n) {
    float occ = 0.0;
    float decay = 1.0;
    for (int i = 0; i < 5; i++) {
      float h = 0.01 + 0.12 * float(i);
      float d = map(p + n * h).x;
      occ += (h - d) * decay;
      decay *= 0.95;
    }
    return clamp(1.0 - 3.0 * occ, 0.0, 1.0);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;

    // Camera setup
    vec3 ro = vec3(4.0 * sin(uTime * 0.3), 3.0, 4.0 * cos(uTime * 0.3));
    vec3 target = vec3(0.0, 0.8, 0.0);
    vec3 forward = normalize(target - ro);
    vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, forward);
    vec3 rd = normalize(forward * 1.5 + right * uv.x + up * uv.y);

    // March
    float t = march(ro, rd);

    // Background gradient
    vec3 color = mix(vec3(0.5, 0.7, 0.9), vec3(0.1, 0.2, 0.4), uv.y * 0.5 + 0.5);

    if (t < MAX_DIST) {
      vec3 p = ro + rd * t;
      vec3 n = getNormal(p);
      float mat = map(p).y;

      // Material colors
      vec3 albedo = mat < 0.5
        ? vec3(0.5 + 0.5 * mod(floor(p.x) + floor(p.z), 2.0)) // checkerboard
        : vec3(0.2, 0.5, 0.9); // blob color

      // Lighting
      vec3 lightDir = normalize(vec3(2.0, 4.0, 1.0));
      float diff = max(dot(n, lightDir), 0.0);
      float spec = pow(max(dot(reflect(-lightDir, n), -rd), 0.0), 16.0);
      float shadow = softShadow(p + n * 0.01, lightDir, 0.02, 10.0, 16.0);
      float occ = ao(p, n);

      color = albedo * (0.15 + diff * shadow * 0.85) * occ;
      color += vec3(1.0) * spec * shadow * 0.3;

      // Fog
      float fog = 1.0 - exp(-t * 0.05);
      color = mix(color, vec3(0.5, 0.7, 0.9), fog);
    }

    // Gamma correction
    color = pow(color, vec3(1.0 / 2.2));
    gl_FragColor = vec4(color, 1.0);
  }
`;

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  vertexShader: /* glsl */`
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader,
  uniforms: {
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  },
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

function animate(time) {
  material.uniforms.uTime.value = time * 0.001;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});
```

### Example 2: Infinite Repetition with Ray Marching

```javascript
const fragmentShader = /* glsl */`
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;

  #define MAX_STEPS 80
  #define MAX_DIST 40.0
  #define SURF_DIST 0.002

  float sdBox(vec3 p, vec3 b) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
  }

  float sdSphere(vec3 p, float r) { return length(p) - r; }

  // Infinite repetition with period c
  vec3 opRep(vec3 p, vec3 c) {
    return mod(p + 0.5 * c, c) - 0.5 * c;
  }

  // Limited repetition
  vec3 opRepLimited(vec3 p, vec3 c, vec3 limit) {
    return p - c * clamp(floor(p / c + 0.5), -limit, limit);
  }

  float map(vec3 p) {
    // Infinite grid of twisted columns
    vec3 rep = opRep(p, vec3(4.0, 0.0, 4.0));

    // Twist along Y
    float twist = p.y * 0.3 + uTime * 0.5;
    float c = cos(twist);
    float s = sin(twist);
    vec2 twisted = mat2(c, s, -s, c) * rep.xz;

    float column = sdBox(vec3(twisted, rep.y), vec3(0.3, 100.0, 0.3));

    // Floating spheres
    vec3 sphereRep = opRep(p - vec3(2.0, sin(uTime + p.x * 0.5) * 1.5, 2.0), vec3(4.0, 0.0, 4.0));
    float spheres = sdSphere(sphereRep, 0.4);

    // Ground plane
    float ground = p.y + 2.0;

    return min(min(column, spheres), ground);
  }

  vec3 getNormal(vec3 p) {
    vec2 e = vec2(0.001, 0.0);
    return normalize(vec3(
      map(p + e.xyy) - map(p - e.xyy),
      map(p + e.yxy) - map(p - e.yxy),
      map(p + e.yyx) - map(p - e.yyx)
    ));
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;

    // First-person camera
    vec3 ro = vec3(uTime * 0.5, 1.0, uTime * 0.3);
    vec3 forward = normalize(vec3(sin(uTime * 0.2), -0.1, cos(uTime * 0.2)));
    vec3 right = normalize(cross(forward, vec3(0, 1, 0)));
    vec3 up = cross(right, forward);
    vec3 rd = normalize(forward + right * uv.x + up * uv.y);

    float t = 0.0;
    for (int i = 0; i < MAX_STEPS; i++) {
      float d = map(ro + rd * t);
      if (d < SURF_DIST || t > MAX_DIST) break;
      t += d;
    }

    vec3 color = vec3(0.0);
    if (t < MAX_DIST) {
      vec3 p = ro + rd * t;
      vec3 n = getNormal(p);
      vec3 light = normalize(vec3(1, 3, 2));
      float diff = max(dot(n, light), 0.0);

      // Color from position
      vec3 objColor = 0.5 + 0.5 * cos(p * 0.5 + vec3(0, 2, 4));
      color = objColor * (0.2 + 0.8 * diff);

      // Distance fog
      color = mix(color, vec3(0.0), 1.0 - exp(-t * 0.08));
    }

    color = pow(color, vec3(0.4545));
    gl_FragColor = vec4(color, 1.0);
  }
`;
```

### Example 3: Volumetric Clouds

```javascript
const fragmentShader = /* glsl */`
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;

  // Simple 3D noise
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                   mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                   mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }

  float fbm(vec3 p) {
    float value = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 5; i++) {
      value += amp * noise(p);
      p *= 2.0;
      amp *= 0.5;
    }
    return value;
  }

  float cloudDensity(vec3 p) {
    // Cloud layer between y=2 and y=6
    float heightFade = smoothstep(2.0, 3.5, p.y) * smoothstep(6.0, 4.5, p.y);
    if (heightFade <= 0.0) return 0.0;

    float n = fbm(p * 0.3 + vec3(uTime * 0.05, 0.0, uTime * 0.02));
    float density = (n - 0.4) * heightFade;
    return max(density, 0.0);
  }

  vec4 marchClouds(vec3 ro, vec3 rd) {
    // Find entry/exit of cloud layer
    float tMin = (2.0 - ro.y) / rd.y;
    float tMax = (6.0 - ro.y) / rd.y;
    if (tMin > tMax) { float tmp = tMin; tMin = tMax; tMax = tmp; }
    tMin = max(tMin, 0.0);
    tMax = min(tMax, 50.0);

    if (tMin > tMax) return vec4(0.0);

    vec3 sunDir = normalize(vec3(0.5, 0.3, -0.8));
    vec3 sunColor = vec3(1.0, 0.9, 0.7);

    vec4 result = vec4(0.0);
    float stepSize = (tMax - tMin) / 64.0;

    for (int i = 0; i < 64; i++) {
      float t = tMin + (float(i) + 0.5) * stepSize;
      vec3 p = ro + rd * t;

      float density = cloudDensity(p);
      if (density > 0.01) {
        // Light march (simple, 4 steps toward sun)
        float lightDensity = 0.0;
        for (int j = 0; j < 4; j++) {
          lightDensity += cloudDensity(p + sunDir * float(j) * 0.5) * 0.5;
        }
        float lightTransmittance = exp(-lightDensity * 2.0);

        vec3 color = mix(vec3(0.4, 0.45, 0.55), sunColor, lightTransmittance);

        // Accumulate with Beer-Lambert
        float alpha = density * stepSize;
        result.rgb += (1.0 - result.a) * color * alpha;
        result.a += (1.0 - result.a) * alpha;

        if (result.a > 0.98) break;
      }
    }

    return result;
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;

    vec3 ro = vec3(0.0, 1.0, 0.0);
    vec3 rd = normalize(vec3(uv.x, uv.y + 0.3, -1.0));

    // Sky gradient
    float skyGradient = max(rd.y, 0.0);
    vec3 sky = mix(vec3(0.6, 0.7, 0.85), vec3(0.2, 0.4, 0.8), skyGradient);

    // Sun
    vec3 sunDir = normalize(vec3(0.5, 0.3, -0.8));
    float sun = pow(max(dot(rd, sunDir), 0.0), 128.0);
    sky += vec3(1.0, 0.8, 0.4) * sun;

    // March clouds
    vec4 clouds = marchClouds(ro, rd);

    // Composite
    vec3 color = mix(sky, clouds.rgb, clouds.a);

    // Ground
    if (rd.y < 0.0) {
      float t = -ro.y / rd.y;
      vec3 groundPos = ro + rd * t;
      float checker = mod(floor(groundPos.x) + floor(groundPos.z), 2.0);
      vec3 groundColor = vec3(0.3 + checker * 0.2);
      float fog = exp(-t * 0.02);
      groundColor = mix(vec3(0.6, 0.7, 0.85), groundColor, fog);
      color = groundColor;
    }

    color = pow(color, vec3(0.4545));
    gl_FragColor = vec4(color, 1.0);
  }
`;
```

## Best Practices

1. **Use the tetrahedral normal estimation** (4 SDF evaluations) instead of central differences (6 evaluations) for a 33% speed improvement.
2. **Set reasonable `MAX_STEPS` and `MAX_DIST`** limits. 64-128 steps and 20-100 max distance is typical. More steps waste GPU cycles; fewer miss thin geometry.
3. **Add a small offset when computing shadows**: Start the shadow ray at `p + n * 0.01` to prevent self-shadowing artifacts.
4. **Use distance-based fog** to hide the finite draw distance and create depth. `mix(color, fogColor, 1.0 - exp(-t * 0.05))` works well.
5. **Apply gamma correction** at the end: `pow(color, vec3(1.0/2.2))`. Ray marching operates in linear space.
6. **Separate the scene into near and far parts** with different step sizes for efficiency. Use larger steps for distant objects.
7. **Always clamp and saturate** final color values. SDF lighting can produce values > 1.0 which cause banding when unclamped.

## Common Pitfalls

1. **Missing surfaces due to large steps**: If the SDF is not Lipschitz-continuous (gradient > 1), sphere tracing can step through thin surfaces. Scale down the step size near smooth blends.
2. **Infinite loops from bad SDFs**: If the SDF returns 0 at a point that is not actually on a surface, the ray gets stuck. Add a minimum step size: `t += max(d, 0.0001)`.
3. **Normal flickering**: Using too small an epsilon in `getNormal()` causes numerical noise. Too large causes smoothed normals. 0.0005 to 0.002 is typical.
4. **Performance cliff with complex scenes**: Every step evaluates the entire scene. A scene with 50 SDF primitives at 100 steps = 5000 evaluations per pixel. Simplify or use bounding volumes.
5. **Shadow acne**: Starting shadow rays exactly at the surface causes self-intersection. Always offset by `SURF_DIST * 2` or `normal * 0.01`.
6. **Screen-space artifacts**: Ray marching operates in world space, so aliasing depends on world-space distances, not screen resolution. Anti-alias by supersampling or smoothing the SDF.

## Performance Considerations

- **SDF evaluation is the bottleneck**: Every optimization should focus on reducing the number of SDF evaluations per pixel (fewer steps, simpler scene).
- **Bounding volumes**: Before evaluating complex SDF combinations, test against a bounding sphere. If the ray is far from the bounding sphere, skip the detailed SDF.
- **LOD for SDFs**: Use simpler SDFs for distant objects. A detailed noise-displaced sphere can become a plain sphere beyond a certain distance.
- **Reduce shadow ray steps**: Shadow rays need fewer steps (16-32) and shorter maximum distance than primary rays.
- **Skip AO in shadow**: If a point is in shadow, ambient occlusion has less visual impact. Skip or reduce AO quality in shadowed regions.
- **Resolution scaling**: Ray marching is purely fragment-shader-bound. Rendering at half resolution with upscaling can double frame rate with minimal visual quality loss.
- **Early termination**: Break out of volumetric marching when accumulated alpha exceeds 0.98.

## References

- [Ray Marching Explained: Sphere Tracing & SDF (VolumeshaderBM)](https://volumeshader-bm.com/ray-marching-explained)
- [Ray Marching (Michael Walczyk)](https://michaelwalczyk.com/blog-ray-marching.html)
- [Ray Marching in Three.js (Medium)](https://medium.com/@nabilnymansour/ray-marching-in-three-js-66b03e3a6af2)
- [Ray Marching with THREE.js (barradeau)](https://barradeau.com/blog/?p=575)
- [Inigo Quilez - Distance Functions](https://iquilezles.org/articles/distfunctions/)
- [Painting with Math: A Gentle Study of Raymarching (Maxime Heckel)](https://blog.maximeheckel.com/posts/painting-with-math-a-gentle-study-of-raymarching/)
- [Implementing Ray Marching in GLSL (Sangil Lee, 2025)](https://sangillee.com/2025-04-29-ray-marching/)
- [THREE.js PathTracing Renderer](https://github.com/erichlof/THREE.js-PathTracing-Renderer)

## Related Topics

- [Noise Functions and SDF](./noise-functions-and-sdf.md)
- [GLSL Language Reference](./glsl-language-reference.md)
- [Vertex and Fragment Shaders](./vertex-and-fragment-shaders.md)
- [FBO Ping-Pong Technique](../15-gpgpu-and-compute/fbo-ping-pong-technique.md)
- [Performance Benchmarks](../23-webgpu-and-future/performance-benchmarks.md)

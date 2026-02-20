# React Three Fiber (R3F)
> Category: 02 - Ecosystem and Libraries | Difficulty: Intermediate | Three.js r170+

## Overview

React Three Fiber (R3F) is a React renderer for Three.js that lets you build 3D scenes declaratively using JSX. Rather than writing imperative Three.js code, you describe your scene as a component tree, and R3F translates that into Three.js objects under the hood. Every Three.js class is available as a camelCase JSX element (`<mesh>`, `<boxGeometry>`, `<meshStandardMaterial>`), and props map directly to the constructor arguments and properties of the underlying Three.js objects.

R3F is maintained by the Poimandres (pmndrs) collective and has become the dominant way to use Three.js in React applications. It provides a thin abstraction layer that does not limit access to the underlying Three.js API -- you can always reach the raw Three.js objects when needed. The renderer handles the animation loop, resize handling, scene setup, and disposal automatically, letting you focus on building your scene.

Because R3F uses React's reconciler architecture, your 3D scene benefits from React features like component composition, state management, Suspense for async loading, context, and hooks. Components can manage their own state and side effects, making complex scenes far more maintainable than equivalent imperative code.

## Prerequisites

- Solid understanding of React (hooks, refs, context, Suspense)
- Basic knowledge of Three.js concepts (scene, camera, renderer, meshes, materials, lights)
- Familiarity with npm/yarn and modern JavaScript tooling (Vite, Next.js, or CRA)
- ES module syntax (`import`/`export`)

## Core Concepts

### Installation and Setup

Install the core packages:

```bash
npm install three @react-three/fiber
```

The `<Canvas>` component is the entry point. It creates a WebGL renderer, scene, and camera automatically:

```jsx
import { Canvas } from '@react-three/fiber';

function App() {
  return (
    <Canvas>
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 5, 5]} />
      <mesh>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="orange" />
      </mesh>
    </Canvas>
  );
}
```

The `args` prop maps to constructor arguments. `<boxGeometry args={[1, 1, 1]} />` is equivalent to `new THREE.BoxGeometry(1, 1, 1)`.

### Canvas Configuration

The `<Canvas>` component accepts configuration props:

```jsx
<Canvas
  camera={{ position: [0, 2, 5], fov: 75 }}
  shadows
  dpr={[1, 2]}
  gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
  style={{ background: '#000' }}
>
  {/* scene content */}
</Canvas>
```

Key props:
- `camera` -- default camera configuration (position, fov, near, far)
- `shadows` -- enable shadow maps
- `dpr` -- device pixel ratio (array for min/max clamping)
- `gl` -- WebGLRenderer constructor parameters
- `frameloop` -- `"always"` (default), `"demand"`, or `"never"` for manual control

### The useFrame Hook

`useFrame` subscribes a component to the render loop. The callback runs every frame before rendering, receiving the R3F state and a clock delta:

```jsx
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

function RotatingBox() {
  const meshRef = useRef();

  useFrame((state, delta) => {
    meshRef.current.rotation.x += delta;
    meshRef.current.rotation.y += delta * 0.5;
  });

  return (
    <mesh ref={meshRef}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="royalblue" />
    </mesh>
  );
}
```

The `state` object contains the renderer, scene, camera, clock, mouse position, viewport size, and more. The `delta` is the time in seconds since the last frame, which you should use for frame-rate independent animation.

You can set render priority with a second argument:

```jsx
// Runs before default render (priority 0)
useFrame((state, delta) => {
  // custom render logic
}, -1);
```

### The useThree Hook

`useThree` provides access to the entire R3F state model outside the render loop:

```jsx
import { useThree } from '@react-three/fiber';

function CameraLogger() {
  const { camera, gl, scene, viewport, size } = useThree();

  console.log('Viewport:', viewport.width, viewport.height);
  console.log('Canvas size:', size.width, size.height);

  return null;
}
```

Key properties available:
- `gl` -- the WebGLRenderer instance
- `scene` -- the root Scene
- `camera` -- the active camera
- `viewport` -- viewport dimensions in Three.js units
- `size` -- canvas pixel dimensions
- `mouse` -- normalized mouse position (-1 to 1)
- `clock` -- the Three.js Clock
- `set` / `get` -- state setters/getters

### Event Handling

R3F supports pointer events on meshes through raycasting, using the same event names as React DOM:

```jsx
function InteractiveBox() {
  const [hovered, setHovered] = useState(false);
  const [clicked, setClicked] = useState(false);

  return (
    <mesh
      scale={clicked ? 1.5 : 1}
      onClick={() => setClicked(!clicked)}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={hovered ? 'hotpink' : 'orange'} />
    </mesh>
  );
}
```

Supported events: `onClick`, `onContextMenu`, `onDoubleClick`, `onPointerUp`, `onPointerDown`, `onPointerOver`, `onPointerOut`, `onPointerEnter`, `onPointerLeave`, `onPointerMove`, `onPointerMissed`, `onWheel`.

Event objects include Three.js intersection data: `point`, `distance`, `face`, `faceIndex`, `uv`, `object`, plus standard DOM event properties.

### Suspense for Loading

R3F integrates with React Suspense for async asset loading:

```jsx
import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

function Model() {
  const gltf = useLoader(GLTFLoader, '/model.glb');
  return <primitive object={gltf.scene} />;
}

function App() {
  return (
    <Canvas>
      <Suspense fallback={<FallbackBox />}>
        <Model />
      </Suspense>
      <ambientLight />
    </Canvas>
  );
}

function FallbackBox() {
  return (
    <mesh>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial wireframe color="gray" />
    </mesh>
  );
}
```

### Attaching Objects

The `attach` prop lets you assign objects to parent properties that are not children:

```jsx
<mesh>
  <boxGeometry args={[1, 1, 1]} />
  {/* Equivalent to: mesh.material = new MeshStandardMaterial(...) */}
  <meshStandardMaterial attach="material" color="red" />
</mesh>

{/* Multiple materials */}
<mesh>
  <boxGeometry args={[1, 1, 1]} />
  <meshStandardMaterial attach="material-0" color="red" />
  <meshStandardMaterial attach="material-1" color="blue" />
</mesh>
```

Geometry and material auto-attach by default. For other properties, use `attach` explicitly.

## Complete Code Examples

### Example 1: Animated Scene with Multiple Objects

```jsx
import { Canvas, useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import * as THREE from 'three';

function FloatingShape({ position, color, shape = 'box' }) {
  const ref = useRef();
  const [hovered, setHovered] = useState(false);
  const initialY = position[1];

  useFrame((state) => {
    ref.current.position.y = initialY + Math.sin(state.clock.elapsedTime + position[0]) * 0.3;
    ref.current.rotation.x += 0.01;
    ref.current.rotation.z += 0.005;
  });

  const geometry = shape === 'box'
    ? <boxGeometry args={[0.8, 0.8, 0.8]} />
    : <sphereGeometry args={[0.5, 32, 32]} />;

  return (
    <mesh
      ref={ref}
      position={position}
      scale={hovered ? 1.2 : 1}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      {geometry}
      <meshStandardMaterial
        color={hovered ? 'hotpink' : color}
        roughness={0.4}
        metalness={0.6}
      />
    </mesh>
  );
}

function Scene() {
  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight position={[5, 5, 5]} intensity={1} castShadow />
      <pointLight position={[-3, 2, -3]} intensity={0.5} color="#ff6600" />

      <FloatingShape position={[-2, 0, 0]} color="#4488ff" shape="box" />
      <FloatingShape position={[0, 0, 0]} color="#44ff88" shape="sphere" />
      <FloatingShape position={[2, 0, 0]} color="#ff4488" shape="box" />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.5, 0]} receiveShadow>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial color="#333" />
      </mesh>
    </>
  );
}

export default function App() {
  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <Canvas
        camera={{ position: [0, 2, 6], fov: 60 }}
        shadows
      >
        <Scene />
      </Canvas>
    </div>
  );
}
```

### Example 2: On-Demand Rendering with useThree

```jsx
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { useRef, useCallback } from 'react';
import * as THREE from 'three';

function DraggableSphere() {
  const ref = useRef();
  const { invalidate, camera, gl } = useThree();
  const isDragging = useRef(false);
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const intersection = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();

  const onPointerDown = useCallback((e) => {
    e.stopPropagation();
    isDragging.current = true;
    gl.domElement.style.cursor = 'grabbing';
  }, [gl]);

  const onPointerUp = useCallback(() => {
    isDragging.current = false;
    gl.domElement.style.cursor = 'auto';
  }, [gl]);

  const onPointerMove = useCallback((e) => {
    if (!isDragging.current) return;
    const rect = gl.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(mouse, camera);
    raycaster.ray.intersectPlane(plane, intersection);
    ref.current.position.copy(intersection);
    invalidate(); // request a new frame
  }, [camera, gl, invalidate]);

  return (
    <mesh
      ref={ref}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerMove={onPointerMove}
    >
      <sphereGeometry args={[0.5, 32, 32]} />
      <meshStandardMaterial color="coral" />
    </mesh>
  );
}

export default function App() {
  return (
    <Canvas frameloop="demand" camera={{ position: [0, 0, 5] }}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 3, 3]} />
      <DraggableSphere />
    </Canvas>
  );
}
```

### Example 3: Custom Shader Material in R3F

```jsx
import { Canvas, useFrame, extend } from '@react-three/fiber';
import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { shaderMaterial } from '@react-three/drei';

const WaveShaderMaterial = shaderMaterial(
  { uTime: 0, uColor: new THREE.Color(0.2, 0.4, 1.0) },
  // vertex shader
  `
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec3 pos = position;
      pos.z += sin(pos.x * 4.0 + uTime) * 0.2;
      pos.z += sin(pos.y * 3.0 + uTime * 0.8) * 0.15;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  // fragment shader
  `
    uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
      gl_FragColor = vec4(uColor * (0.5 + vUv.y * 0.5), 1.0);
    }
  `
);

extend({ WaveShaderMaterial });

function WavePlane() {
  const ref = useRef();

  useFrame((state) => {
    ref.current.uTime = state.clock.elapsedTime;
  });

  return (
    <mesh rotation={[-Math.PI / 4, 0, 0]}>
      <planeGeometry args={[5, 5, 64, 64]} />
      <waveShaderMaterial ref={ref} side={THREE.DoubleSide} />
    </mesh>
  );
}

export default function App() {
  return (
    <Canvas camera={{ position: [0, 2, 4] }}>
      <WavePlane />
    </Canvas>
  );
}
```

## Best Practices

1. **Use refs for frequent updates.** Never set state inside `useFrame` -- it causes re-renders every frame. Use `useRef` to store mutable values and modify Three.js objects directly.

2. **Leverage `delta` for frame-rate independence.** Always multiply animation speeds by `delta` so motion is consistent across different refresh rates.

3. **Keep components small and focused.** Each mesh or group should be its own component with its own logic, making scenes composable and testable.

4. **Use `<Suspense>` boundaries.** Wrap async-loading components in Suspense with meaningful fallbacks to avoid blank screens during asset loading.

5. **Dispose of resources.** R3F auto-disposes geometries and materials when components unmount, but manually created resources (render targets, textures loaded outside R3F) need manual cleanup via `useEffect` return functions.

6. **Use `frameloop="demand"` for static scenes.** If the scene only updates on user interaction, switch to on-demand rendering to save battery and GPU resources.

7. **Prefer declarative props over imperative updates.** Set `position={[x, y, z]}` on the JSX element instead of reaching into refs to set position -- unless you are updating every frame.

## Common Pitfalls

1. **Setting state in useFrame.** Calling `setState` inside `useFrame` triggers a React re-render 60 times per second, destroying performance. Use refs instead.

2. **Forgetting `args` for constructors.** Writing `<boxGeometry width={1} />` does not work. Constructor arguments go in the `args` array: `<boxGeometry args={[1, 1, 1]} />`.

3. **Not using `attach` for non-child properties.** Materials and geometries auto-attach, but other properties (like a render target on an effect) need explicit `attach`.

4. **Mixing imperative and declarative styles.** Avoid creating Three.js objects outside R3F and injecting them unless necessary. Let R3F manage lifecycle and disposal.

5. **Over-rendering with invalidate.** In `frameloop="demand"` mode, calling `invalidate()` too frequently (e.g., on mousemove without throttling) negates the performance benefits.

6. **Ignoring the `key` prop.** When dynamically adding/removing 3D objects, React needs stable keys to avoid unnecessary unmount/remount of Three.js objects.

7. **Not wrapping Canvas in a sized container.** The Canvas fills its parent container. If the parent has no explicit size, the canvas will be 0x0 pixels.

## Performance Considerations

- **Instancing.** For hundreds of identical meshes (trees, particles), use `<instancedMesh>` with `<instancedBufferAttribute>` to draw them in a single draw call.
- **Level of Detail.** Use Three.js LOD objects or conditional rendering based on camera distance to reduce polygon count for distant objects.
- **Memoize expensive computations.** Use `useMemo` for geometries, materials, or data that should not be recreated on every render.
- **Avoid re-renders.** Isolate state changes to the smallest component possible. A parent re-render causes all children to re-render unless memoized with `React.memo`.
- **Use `<Bvh>` from drei.** It adds a bounding volume hierarchy for faster raycasting in scenes with many objects.
- **Profile with `<Perf>` from r3f-perf.** Monitor FPS, draw calls, triangles, and GPU memory in development.

## References

- [React Three Fiber Documentation](https://r3f.docs.pmnd.rs/getting-started/introduction)
- [R3F GitHub Repository](https://github.com/pmndrs/react-three-fiber)
- [Three.js Documentation](https://threejs.org/docs/)
- [Poimandres Documentation Hub](https://docs.pmnd.rs/)
- [R3F on npm](https://www.npmjs.com/package/@react-three/fiber)
- [React Three Fiber Hooks - Wawa Sensei](https://wawasensei.dev/courses/react-three-fiber/lessons/react-three-fiber-hooks)
- [useFrame Hook Tutorial - sbcode](https://sbcode.net/react-three-fiber/use-frame/)

## Related Topics

- [Drei Helpers](./drei-helpers.md)
- [Leva and Theatre.js](./leva-and-theatre.md)
- [GSAP Integration](./gsap-integration.md)
- [Post-Processing](../10-post-processing/)
- [Performance Optimization](../14-performance-optimization/)

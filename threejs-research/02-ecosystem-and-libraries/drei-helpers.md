# Drei Helpers
> Category: 02 - Ecosystem and Libraries | Difficulty: Intermediate | Three.js r170+

## Overview

`@react-three/drei` is a companion library to React Three Fiber that provides a growing collection of ready-made abstractions, helpers, and components for common 3D tasks. Instead of writing boilerplate code for camera controls, environment maps, text rendering, or model loading, you import a single component from drei and drop it into your scene.

The library is maintained by the Poimandres collective and covers a wide range of functionality: controls (OrbitControls, FlyControls), staging (Environment, ContactShadows, Sky, Stars), abstractions (Float, Billboard, Html), loaders (useGLTF, useTexture, useFBX), shaders (MeshTransmissionMaterial, MeshReflectorMaterial), and many more. Each component is designed to integrate seamlessly with R3F's declarative model.

Drei acts as the "standard library" of the R3F ecosystem. Rather than reinventing common patterns, it provides battle-tested implementations that handle edge cases, disposal, and performance optimizations automatically. The library is tree-shakeable, so you only bundle the components you actually use.

## Prerequisites

- Working knowledge of React Three Fiber (Canvas, useFrame, useThree)
- Basic Three.js concepts (geometry, materials, lights, cameras)
- React fundamentals (hooks, refs, Suspense)
- npm/yarn package management

## Core Concepts

### Installation

```bash
npm install @react-three/drei
```

Drei is designed to work alongside `@react-three/fiber` and `three`:

```bash
npm install three @react-three/fiber @react-three/drei
```

### Controls

**OrbitControls** -- the most common camera control for 3D viewers:

```jsx
import { OrbitControls } from '@react-three/drei';

function Scene() {
  return (
    <>
      <OrbitControls
        enableDamping
        dampingFactor={0.05}
        minDistance={2}
        maxDistance={20}
        maxPolarAngle={Math.PI / 2}
      />
      <mesh>
        <boxGeometry />
        <meshStandardMaterial color="orange" />
      </mesh>
    </>
  );
}
```

Other controls: `MapControls`, `TrackballControls`, `FlyControls`, `PointerLockControls`, `TransformControls`, `ScrollControls`.

### Environment Mapping

**Environment** provides image-based lighting (IBL) using HDR environment maps:

```jsx
import { Environment } from '@react-three/drei';

function Scene() {
  return (
    <>
      {/* Preset environments: apartment, city, dawn, forest, lobby, night, park, studio, sunset, warehouse */}
      <Environment preset="sunset" background blur={0.5} />
      <mesh>
        <sphereGeometry args={[1, 64, 64]} />
        <meshStandardMaterial metalness={1} roughness={0} />
      </mesh>
    </>
  );
}
```

You can also load custom HDR files:

```jsx
<Environment files="/hdr/industrial_sunset.hdr" background />
```

### ContactShadows

Soft contact shadows projected onto a plane, computed via render-to-texture:

```jsx
import { ContactShadows } from '@react-three/drei';

function Scene() {
  return (
    <>
      <mesh position={[0, 0.5, 0]}>
        <sphereGeometry args={[0.5, 32, 32]} />
        <meshStandardMaterial color="hotpink" />
      </mesh>
      <ContactShadows
        position={[0, 0, 0]}
        opacity={0.5}
        scale={10}
        blur={2}
        far={4}
        resolution={256}
        color="#000000"
      />
    </>
  );
}
```

### Float

Adds a gentle floating animation to child objects:

```jsx
import { Float } from '@react-three/drei';

function FloatingCube() {
  return (
    <Float
      speed={2}
      rotationIntensity={1}
      floatIntensity={2}
      floatingRange={[-0.1, 0.1]}
    >
      <mesh>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="mediumpurple" />
      </mesh>
    </Float>
  );
}
```

### Text and Text3D

**Text** renders high-quality SDF text using troika-three-text:

```jsx
import { Text } from '@react-three/drei';

function Title() {
  return (
    <Text
      position={[0, 2, 0]}
      fontSize={0.5}
      color="white"
      anchorX="center"
      anchorY="middle"
      font="/fonts/Inter-Bold.woff"
      maxWidth={5}
    >
      Hello Three.js World
    </Text>
  );
}
```

**Text3D** renders extruded 3D text using Three.js TextGeometry:

```jsx
import { Text3D, Center } from '@react-three/drei';

function Title3D() {
  return (
    <Center>
      <Text3D
        font="/fonts/Inter_Bold.json"
        size={0.75}
        height={0.2}
        curveSegments={12}
        bevelEnabled
        bevelThickness={0.02}
        bevelSize={0.02}
        bevelOffset={0}
        bevelSegments={5}
      >
        HELLO
        <meshStandardMaterial color="gold" metalness={0.8} roughness={0.2} />
      </Text3D>
    </Center>
  );
}
```

### Html

Renders HTML content as a billboard or screen-space overlay anchored to a 3D position:

```jsx
import { Html } from '@react-three/drei';

function Annotation() {
  return (
    <mesh position={[2, 1, 0]}>
      <sphereGeometry args={[0.3]} />
      <meshStandardMaterial color="red" />
      <Html
        position={[0, 0.5, 0]}
        center
        distanceFactor={10}
        style={{
          background: 'rgba(0,0,0,0.8)',
          color: 'white',
          padding: '8px 12px',
          borderRadius: '4px',
          fontSize: '14px',
          whiteSpace: 'nowrap',
        }}
      >
        Important Point
      </Html>
    </mesh>
  );
}
```

Props: `center`, `distanceFactor` (scales with distance), `occlude` (hidden behind objects), `transform` (3D-transformed vs screen-space), `sprite` (always faces camera).

### Model Loaders

**useGLTF** -- loads GLTF/GLB models with caching and draco decompression:

```jsx
import { useGLTF } from '@react-three/drei';

function Car() {
  const { scene, nodes, materials } = useGLTF('/models/car.glb');
  return <primitive object={scene} scale={0.5} />;
}

// Preload for faster initial render
useGLTF.preload('/models/car.glb');
```

**useTexture** -- loads textures with automatic sRGB encoding:

```jsx
import { useTexture } from '@react-three/drei';

function TexturedPlane() {
  const [colorMap, normalMap, roughnessMap] = useTexture([
    '/textures/color.jpg',
    '/textures/normal.jpg',
    '/textures/roughness.jpg',
  ]);

  return (
    <mesh>
      <planeGeometry args={[4, 4]} />
      <meshStandardMaterial
        map={colorMap}
        normalMap={normalMap}
        roughnessMap={roughnessMap}
      />
    </mesh>
  );
}
```

### Atmosphere and Staging

**Sky** -- procedural sky dome based on the Preetham sky model:

```jsx
import { Sky } from '@react-three/drei';

<Sky
  distance={450000}
  sunPosition={[0, 1, 0]}
  inclination={0.49}
  azimuth={0.25}
  turbidity={8}
  rayleigh={2}
/>
```

**Stars** -- particle-based starfield:

```jsx
import { Stars } from '@react-three/drei';

<Stars
  radius={100}
  depth={50}
  count={5000}
  factor={4}
  saturation={0}
  fade
  speed={1}
/>
```

### Staging Helpers

**Stage** -- a complete product-viewer setup with lighting, shadows, and environment:

```jsx
import { Stage } from '@react-three/drei';

<Stage
  adjustCamera={1.5}
  intensity={0.5}
  environment="city"
  shadows="contact"
>
  <Model />
</Stage>
```

**Center** -- automatically centers children based on their bounding box:

```jsx
import { Center } from '@react-three/drei';

<Center top>
  <mesh>
    <torusKnotGeometry args={[1, 0.3, 128, 32]} />
    <meshStandardMaterial color="turquoise" />
  </mesh>
</Center>
```

## Complete Code Examples

### Example 1: Product Viewer

```jsx
import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import {
  OrbitControls,
  Environment,
  ContactShadows,
  useGLTF,
  Html,
  Float,
  Center,
} from '@react-three/drei';

function ProductModel() {
  const { scene } = useGLTF('/models/sneaker.glb');
  return (
    <Float speed={1.5} rotationIntensity={0.5} floatIntensity={0.5}>
      <Center>
        <primitive object={scene} scale={2} />
      </Center>
    </Float>
  );
}

function Hotspot({ position, label }) {
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[0.03]} />
        <meshBasicMaterial color="white" />
      </mesh>
      <Html center distanceFactor={5} style={{ pointerEvents: 'none' }}>
        <div style={{
          background: '#111',
          color: '#fff',
          padding: '4px 10px',
          borderRadius: '20px',
          fontSize: '12px',
          whiteSpace: 'nowrap',
        }}>
          {label}
        </div>
      </Html>
    </group>
  );
}

export default function ProductViewer() {
  return (
    <Canvas camera={{ position: [0, 1, 3], fov: 50 }}>
      <Suspense fallback={null}>
        <ProductModel />
        <Hotspot position={[0.3, 0.5, 0.2]} label="Premium Leather" />
        <Hotspot position={[-0.2, 0.1, 0.5]} label="Air Sole" />
      </Suspense>

      <Environment preset="studio" />
      <ContactShadows
        position={[0, -0.5, 0]}
        opacity={0.4}
        scale={5}
        blur={2.5}
      />
      <OrbitControls
        enablePan={false}
        minDistance={1.5}
        maxDistance={5}
        maxPolarAngle={Math.PI / 2}
      />
    </Canvas>
  );
}
```

### Example 2: Space Scene

```jsx
import { Canvas } from '@react-three/fiber';
import {
  Stars,
  Text,
  Float,
  MeshWobbleMaterial,
  OrbitControls,
} from '@react-three/drei';

function Planet({ position, color, size, wobbleSpeed }) {
  return (
    <Float speed={1} rotationIntensity={0.3}>
      <mesh position={position}>
        <sphereGeometry args={[size, 32, 32]} />
        <MeshWobbleMaterial
          color={color}
          factor={0.3}
          speed={wobbleSpeed}
          roughness={0.5}
          metalness={0.3}
        />
      </mesh>
    </Float>
  );
}

export default function SpaceScene() {
  return (
    <Canvas camera={{ position: [0, 0, 8], fov: 60 }}>
      <ambientLight intensity={0.2} />
      <pointLight position={[5, 5, 5]} intensity={1} color="#ffaa44" />

      <Stars radius={50} depth={40} count={3000} factor={3} fade speed={0.5} />

      <Planet position={[-3, 0, 0]} color="#4488ff" size={0.8} wobbleSpeed={1} />
      <Planet position={[0, 1, -2]} color="#ff6644" size={1.2} wobbleSpeed={0.5} />
      <Planet position={[3, -0.5, 1]} color="#44ff88" size={0.6} wobbleSpeed={1.5} />

      <Text
        position={[0, 3, 0]}
        fontSize={0.6}
        color="white"
        anchorX="center"
      >
        Deep Space
      </Text>

      <OrbitControls autoRotate autoRotateSpeed={0.3} />
    </Canvas>
  );
}
```

### Example 3: Multi-Texture Terrain

```jsx
import { Canvas } from '@react-three/fiber';
import { useTexture, Sky, OrbitControls } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';

function Terrain() {
  const textures = useTexture({
    map: '/textures/grass_color.jpg',
    normalMap: '/textures/grass_normal.jpg',
    roughnessMap: '/textures/grass_roughness.jpg',
    displacementMap: '/textures/grass_displacement.jpg',
  });

  // Repeat textures
  useMemo(() => {
    Object.values(textures).forEach((tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(8, 8);
    });
  }, [textures]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[20, 20, 128, 128]} />
      <meshStandardMaterial
        {...textures}
        displacementScale={1.5}
      />
    </mesh>
  );
}

export default function TerrainScene() {
  return (
    <Canvas shadows camera={{ position: [5, 5, 5], fov: 60 }}>
      <Sky sunPosition={[100, 20, 100]} turbidity={8} />
      <ambientLight intensity={0.3} />
      <directionalLight position={[10, 10, 5]} intensity={1.5} castShadow />
      <Terrain />
      <OrbitControls maxPolarAngle={Math.PI / 2.2} />
    </Canvas>
  );
}
```

## Best Practices

1. **Preload assets.** Use `useGLTF.preload()` and `useTexture.preload()` to start loading assets before the component mounts, reducing perceived load time.

2. **Use `<Suspense>` with fallbacks.** Every component using a loader hook (`useGLTF`, `useTexture`, `useFBX`) should be wrapped in a Suspense boundary.

3. **Tree-shake imports.** Import only the components you need: `import { OrbitControls } from '@react-three/drei'` rather than `import * as Drei from '@react-three/drei'`.

4. **Use Environment for realistic lighting.** An HDR environment map provides far more realistic reflections and lighting than point/directional lights alone for metallic or glossy objects.

5. **Combine ContactShadows with Environment for product shots.** This is the standard drei pattern for product viewers -- it provides soft shadows without the cost of real shadow maps.

6. **Use Center for unknown-size models.** When loading GLTF models of unknown dimensions, wrap them in `<Center>` to automatically position them at the origin.

## Common Pitfalls

1. **Not handling loading states.** `useGLTF` and `useTexture` suspend the component tree. Without `<Suspense>`, your app will crash.

2. **Using OrbitControls without `makeDefault`.** If you have multiple controls or need controls to work with other drei features, add `makeDefault` to OrbitControls.

3. **Over-using Html.** The `<Html>` component creates a real DOM element for each instance. Dozens of Html components can degrade performance -- use `<Text>` for labels that do not need HTML interactivity.

4. **Not setting repeat wrapping on textures.** If textures tile incorrectly, you need `texture.wrapS = texture.wrapT = THREE.RepeatWrapping` before setting repeat values.

5. **Using high-resolution ContactShadows.** The `resolution` prop defaults to 512. Going above 1024 significantly impacts performance for a marginal visual improvement.

6. **Forgetting to dispose of cloned scenes.** When you clone a GLTF scene for multiple instances, the clones are not tracked by R3F's disposal system. Dispose manually in a `useEffect` cleanup.

## Performance Considerations

- **Environment maps are expensive.** Use `frames={1}` on `<Environment>` if the scene does not change, so it only renders the env map once.
- **ContactShadows render every frame** by default. Set `frames={1}` for static scenes or pass `frames={Infinity}` only when objects move.
- **Stars uses a single Points object** -- it is cheap to render even with thousands of stars.
- **Use `<Instances>` and `<Merged>` from drei** to batch identical meshes into instanced draw calls, reducing draw call overhead by orders of magnitude.
- **Text uses SDF rendering** which is efficient for any resolution, but loading large font files can delay initial render. Subset your fonts to the characters you need.

## References

- [Drei Documentation](https://drei.docs.pmnd.rs/)
- [Drei GitHub Repository](https://github.com/pmndrs/drei)
- [Drei on npm](https://www.npmjs.com/package/@react-three/drei)
- [Drei Storybook Showcase](https://storybook.js.org/showcase/pmndrs-drei/)
- [Three.js Resources - Drei](https://threejsresources.com/tool/drei)

## Related Topics

- [React Three Fiber](./react-three-fiber.md)
- [Leva and Theatre.js](./leva-and-theatre.md)
- [GSAP Integration](./gsap-integration.md)
- [Environment and Atmosphere](../08-environment-and-atmosphere/)
- [Camera Systems](../09-camera-systems/)

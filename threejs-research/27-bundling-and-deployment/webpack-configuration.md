# Webpack Configuration for Three.js
> Category: 27 - Bundling and Deployment | Difficulty: Intermediate | Three.js r170+

## Overview

While Vite has become the default choice for new Three.js projects, Webpack remains widely used in production environments, enterprise applications, and legacy codebases. Webpack 5 provides robust support for Three.js through its module federation, asset modules, tree shaking, and advanced code splitting capabilities.

Configuring Webpack for Three.js requires attention to several areas: GLSL shader loading, 3D asset handling (GLB, FBX, HDR), Web Worker configuration for DRACO and KTX2 decoders, tree shaking the Three.js module graph, and bundle analysis to keep download sizes manageable.

This guide provides production-tested Webpack configurations for Three.js applications, from minimal setups to enterprise-grade builds with full optimization.

## Prerequisites

- Node.js 18+ and npm/yarn
- Basic understanding of Webpack concepts (loaders, plugins, entry/output)
- Familiarity with Three.js module imports

## Core Concepts

### Minimal Webpack 5 Setup

```bash
npm init -y
npm install three
npm install -D webpack webpack-cli webpack-dev-server \
  html-webpack-plugin css-loader style-loader
```

```js
// webpack.config.js
const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');

module.exports = {
  mode: 'development',
  entry: './src/index.js',
  output: {
    filename: '[name].[contenthash].js',
    path: path.resolve(__dirname, 'dist'),
    clean: true,
  },
  devServer: {
    static: './public',
    port: 3000,
    hot: true,
    open: true,
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: './src/index.html',
    }),
  ],
  module: {
    rules: [
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader'],
      },
    ],
  },
};
```

### GLSL Shader Loading

Webpack 5 provides built-in `asset/source` type that replaces the old `raw-loader` for loading shaders as strings:

```js
// webpack.config.js
module.exports = {
  module: {
    rules: [
      // GLSL shaders as raw text (Webpack 5 asset modules)
      {
        test: /\.(glsl|vert|frag|vs|fs)$/,
        type: 'asset/source',
      },
    ],
  },
};
```

For shader files with `#include` support, use `webpack-glsl-loader` or `glslify-loader`:

```bash
npm install -D webpack-glsl-loader
```

```js
{
  test: /\.(glsl|vert|frag)$/,
  use: ['webpack-glsl-loader'],
}
```

Usage in source code:

```js
import vertexShader from './shaders/vertex.glsl';
import fragmentShader from './shaders/fragment.glsl';

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
});
```

### Asset Modules for 3D Files

Webpack 5 asset modules handle binary files without additional loaders:

```js
module.exports = {
  module: {
    rules: [
      // 3D models as file URLs
      {
        test: /\.(glb|gltf|fbx|obj|mtl)$/,
        type: 'asset/resource',
        generator: {
          filename: 'models/[name].[hash][ext]',
        },
      },
      // Textures and images
      {
        test: /\.(png|jpg|jpeg|gif|webp|svg|hdr|exr)$/,
        type: 'asset/resource',
        generator: {
          filename: 'textures/[name].[hash][ext]',
        },
      },
      // Audio files
      {
        test: /\.(mp3|wav|ogg)$/,
        type: 'asset/resource',
        generator: {
          filename: 'audio/[name].[hash][ext]',
        },
      },
      // WASM files (for DRACO decoder)
      {
        test: /\.wasm$/,
        type: 'asset/resource',
      },
    ],
  },
};
```

```js
// Import assets by URL
import sceneUrl from './models/scene.glb';
import textureUrl from './textures/albedo.jpg';

const loader = new GLTFLoader();
loader.load(sceneUrl, (gltf) => scene.add(gltf.scene));
```

### Tree Shaking Three.js

Three.js supports tree shaking via ES module imports. Webpack 5 handles this through its `usedExports` and `sideEffects` optimizations:

```js
// webpack.config.js (production)
module.exports = {
  mode: 'production',
  optimization: {
    usedExports: true,    // Mark unused exports
    sideEffects: true,    // Respect package.json sideEffects field
    minimize: true,
    minimizer: [
      new TerserPlugin({
        terserOptions: {
          compress: {
            drop_console: true,
          },
        },
      }),
    ],
  },
};
```

**Important caveat**: Three.js's internal module structure means tree shaking provides only modest size reductions (~10-20%). Many modules have cross-dependencies that prevent dead code elimination. Named imports like `import { Vector3 } from 'three'` work but still pull in most of the core.

```js
// These produce similar bundle sizes:
import * as THREE from 'three';          // ~680KB (minified)
import { Scene, WebGLRenderer } from 'three'; // ~620KB (minified)
```

The real tree shaking benefit comes from excluding large addon modules you do not import:

```js
// This does NOT add OrbitControls to the bundle
import * as THREE from 'three';
// OrbitControls only included if you explicitly import it:
// import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
```

### Bundle Analysis

Use `webpack-bundle-analyzer` to visualize what is in your bundle:

```bash
npm install -D webpack-bundle-analyzer
```

```js
const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');

module.exports = {
  plugins: [
    new BundleAnalyzerPlugin({
      analyzerMode: 'static',       // Generate HTML report
      openAnalyzer: false,
      reportFilename: 'bundle-report.html',
    }),
  ],
};
```

Run `npx webpack --profile --json > stats.json` to generate stats that can be visualized with various tools.

### Web Worker Configuration

DRACO and KTX2 decoders require Web Workers. Configure Webpack to handle worker files:

```js
module.exports = {
  module: {
    rules: [
      {
        test: /\.worker\.js$/,
        use: { loader: 'worker-loader' },
      },
    ],
  },
};
```

For Three.js's built-in decoders, copy decoder files to the output directory:

```bash
npm install -D copy-webpack-plugin
```

```js
const CopyPlugin = require('copy-webpack-plugin');

module.exports = {
  plugins: [
    new CopyPlugin({
      patterns: [
        {
          from: 'node_modules/three/examples/jsm/libs/draco',
          to: 'draco',
        },
        {
          from: 'node_modules/three/examples/jsm/libs/basis',
          to: 'basis',
        },
      ],
    }),
  ],
};
```

## Complete Code Examples

### Example 1: Development Configuration

```js
// webpack.dev.js
const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = {
  mode: 'development',
  devtool: 'eval-source-map',

  entry: './src/index.js',

  output: {
    filename: '[name].js',
    path: path.resolve(__dirname, 'dist'),
    clean: true,
  },

  devServer: {
    static: [
      { directory: path.join(__dirname, 'public') },
    ],
    port: 3000,
    hot: true,
    open: true,
    historyApiFallback: true,
  },

  module: {
    rules: [
      // CSS
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader'],
      },
      // GLSL shaders
      {
        test: /\.(glsl|vert|frag|vs|fs)$/,
        type: 'asset/source',
      },
      // 3D models
      {
        test: /\.(glb|gltf|fbx|obj)$/,
        type: 'asset/resource',
        generator: { filename: 'models/[name][ext]' },
      },
      // Textures
      {
        test: /\.(png|jpg|jpeg|hdr|exr|webp)$/,
        type: 'asset/resource',
        generator: { filename: 'textures/[name][ext]' },
      },
    ],
  },

  plugins: [
    new HtmlWebpackPlugin({
      template: './src/index.html',
      title: 'Three.js Dev',
    }),
    new CopyPlugin({
      patterns: [
        { from: 'public', to: '' },
        { from: 'node_modules/three/examples/jsm/libs/draco', to: 'draco' },
      ],
    }),
  ],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
};
```

### Example 2: Production Configuration

```js
// webpack.prod.js
const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require('copy-webpack-plugin');
const TerserPlugin = require('terser-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CssMinimizerPlugin = require('css-minimizer-webpack-plugin');
const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');

const isAnalyze = process.env.ANALYZE === 'true';

module.exports = {
  mode: 'production',
  devtool: 'source-map',

  entry: './src/index.js',

  output: {
    filename: '[name].[contenthash:8].js',
    chunkFilename: '[name].[contenthash:8].chunk.js',
    path: path.resolve(__dirname, 'dist'),
    clean: true,
    publicPath: '/',
  },

  module: {
    rules: [
      {
        test: /\.css$/,
        use: [MiniCssExtractPlugin.loader, 'css-loader'],
      },
      {
        test: /\.(glsl|vert|frag|vs|fs)$/,
        type: 'asset/source',
      },
      {
        test: /\.(glb|gltf|fbx|obj)$/,
        type: 'asset/resource',
        generator: { filename: 'models/[name].[hash:8][ext]' },
      },
      {
        test: /\.(png|jpg|jpeg|hdr|exr|webp)$/,
        type: 'asset/resource',
        generator: { filename: 'textures/[name].[hash:8][ext]' },
      },
    ],
  },

  optimization: {
    minimize: true,
    minimizer: [
      new TerserPlugin({
        terserOptions: {
          compress: {
            drop_console: true,
            drop_debugger: true,
            passes: 2,
          },
          mangle: true,
          output: {
            comments: false,
          },
        },
        extractComments: false,
      }),
      new CssMinimizerPlugin(),
    ],
    splitChunks: {
      chunks: 'all',
      cacheGroups: {
        three: {
          test: /[\\/]node_modules[\\/]three[\\/]/,
          name: 'three',
          priority: 10,
          reuseExistingChunk: true,
        },
        vendors: {
          test: /[\\/]node_modules[\\/]/,
          name: 'vendors',
          priority: -10,
          reuseExistingChunk: true,
        },
      },
    },
    runtimeChunk: 'single',
    usedExports: true,
    sideEffects: true,
  },

  plugins: [
    new HtmlWebpackPlugin({
      template: './src/index.html',
      minify: {
        collapseWhitespace: true,
        removeComments: true,
        removeRedundantAttributes: true,
      },
    }),
    new MiniCssExtractPlugin({
      filename: '[name].[contenthash:8].css',
    }),
    new CopyPlugin({
      patterns: [
        { from: 'public', to: '' },
        { from: 'node_modules/three/examples/jsm/libs/draco', to: 'draco' },
      ],
    }),
    ...(isAnalyze ? [new BundleAnalyzerPlugin()] : []),
  ],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },

  performance: {
    maxAssetSize: 512000,       // Warn if any asset exceeds 500KB
    maxEntrypointSize: 512000,  // Warn if entry exceeds 500KB
    hints: 'warning',
    assetFilter: (filename) => {
      // Exclude 3D models and textures from size warnings
      return !/\.(glb|gltf|hdr|exr|png|jpg)$/.test(filename);
    },
  },
};
```

### Example 3: Merged Config with webpack-merge

```js
// webpack.common.js
const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = {
  entry: './src/index.js',
  output: {
    path: path.resolve(__dirname, 'dist'),
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.(glsl|vert|frag)$/,
        type: 'asset/source',
      },
      {
        test: /\.(glb|gltf|fbx)$/,
        type: 'asset/resource',
      },
      {
        test: /\.(png|jpg|jpeg|hdr|webp)$/,
        type: 'asset/resource',
      },
    ],
  },
  plugins: [
    new HtmlWebpackPlugin({ template: './src/index.html' }),
    new CopyPlugin({
      patterns: [{ from: 'public', to: '' }],
    }),
  ],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
};
```

```js
// webpack.dev.js
const { merge } = require('webpack-merge');
const common = require('./webpack.common.js');

module.exports = merge(common, {
  mode: 'development',
  devtool: 'eval-source-map',
  output: { filename: '[name].js' },
  devServer: { port: 3000, hot: true, open: true },
  module: {
    rules: [
      { test: /\.css$/, use: ['style-loader', 'css-loader'] },
    ],
  },
});
```

```js
// webpack.prod.js
const { merge } = require('webpack-merge');
const common = require('./webpack.common.js');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

module.exports = merge(common, {
  mode: 'production',
  devtool: 'source-map',
  output: { filename: '[name].[contenthash:8].js' },
  module: {
    rules: [
      { test: /\.css$/, use: [MiniCssExtractPlugin.loader, 'css-loader'] },
    ],
  },
  plugins: [new MiniCssExtractPlugin()],
  optimization: {
    splitChunks: {
      chunks: 'all',
      cacheGroups: {
        three: {
          test: /[\\/]node_modules[\\/]three[\\/]/,
          name: 'three',
          priority: 10,
        },
      },
    },
  },
});
```

```json
// package.json scripts
{
  "scripts": {
    "dev": "webpack serve --config webpack.dev.js",
    "build": "webpack --config webpack.prod.js",
    "analyze": "ANALYZE=true webpack --config webpack.prod.js"
  }
}
```

## Best Practices

1. **Separate Three.js into its own chunk** using `splitChunks.cacheGroups`. This prevents re-downloading the ~150KB (gzipped) Three.js core when your application code changes.

2. **Use `contenthash` in filenames** for cache busting. This ensures browsers download new files when content changes but keep cached files when nothing changed.

3. **Copy DRACO/KTX2 decoder files** to the output directory using `copy-webpack-plugin`. These files must be loadable at runtime by Web Workers.

4. **Use `asset/source` for GLSL** instead of the deprecated `raw-loader`. Webpack 5 asset modules are built-in and require no additional loader.

5. **Split dev and production configs** using `webpack-merge`. Development needs HMR and source maps; production needs minification and optimization.

6. **Run bundle analysis regularly** with `webpack-bundle-analyzer`. A common Three.js application should be under 300KB gzipped for initial load (excluding 3D assets).

7. **Set performance hints** to catch unexpected bundle size increases during development.

## Common Pitfalls

1. **Using `raw-loader` in Webpack 5**: The `raw-loader` is deprecated. Use `type: 'asset/source'` instead.

2. **Missing `publicPath`**: Without a correct `publicPath`, Three.js loaders cannot find model and texture files in production. Set it to `'/'` or your CDN URL.

3. **DRACO decoder path mismatch**: `DRACOLoader.setDecoderPath()` must match where the decoder files are served from, not where they are in the source tree.

4. **Tree shaking disabled in development mode**: Webpack only tree-shakes in `mode: 'production'`. Do not rely on dev bundle sizes for production estimates.

5. **Content-hash in dev mode**: Using `[contenthash]` in development slows down rebuilds. Use `[name].js` in dev and `[name].[contenthash].js` in production.

6. **Large source maps**: The `source-map` devtool generates large, accurate source maps. Use `eval-source-map` in development for faster rebuilds.

## Performance Considerations

- **Build time**: Webpack production builds for Three.js projects typically take 5-15 seconds. Enable `cache: { type: 'filesystem' }` for faster rebuilds.
- **Tree shaking effectiveness**: Three.js core is hard to tree shake due to module interdependencies. Focus tree shaking efforts on your own code and on excluding unused addon imports.
- **Chunk splitting**: Over-splitting creates many small files that increase HTTP overhead. Aim for 3-5 main chunks (runtime, vendor, three, app).
- **Terser compression**: Use `passes: 2` in terser options for better compression at the cost of slightly longer build times.
- **Source maps in production**: Use `hidden-source-map` to generate source maps for error reporting without exposing them to users.

```js
// Filesystem cache for faster rebuilds
module.exports = {
  cache: {
    type: 'filesystem',
    buildDependencies: {
      config: [__filename],
    },
  },
};
```

## References

- [Webpack 5 Documentation](https://webpack.js.org/guides/)
- [Webpack Asset Modules](https://webpack.js.org/guides/asset-modules/)
- [Webpack Tree Shaking Guide](https://webpack.js.org/guides/tree-shaking/)
- [webpack-bundle-analyzer](https://github.com/webpack-contrib/webpack-bundle-analyzer)
- [webpack-glsl-loader](https://github.com/grieve/webpack-glsl-loader)
- [Three.js with Webpack Discussion](https://github.com/mattdesl/webpack-three-hmr-test)
- [Tree Shaking and Code Splitting - LogRocket](https://blog.logrocket.com/tree-shaking-and-code-splitting-in-webpack/)

## Related Topics

- [Vite Configuration](./vite-configuration.md)
- [Code Splitting Strategies](./code-splitting-strategies.md)
- [CDN and Compression](./cdn-and-compression.md)

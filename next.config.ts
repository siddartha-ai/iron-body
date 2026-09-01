import type { NextConfig } from 'next';

/**
 * PROJECT ATLAS — Next.js 15 configuration.
 *
 * M0 scope: framework foundation only. This wires up the toolchain the
 * architecture depends on (React Three Fiber transpilation, GLSL shader
 * imports, KTX2/Draco-friendly asset handling) without implementing any
 * scenes, pages, or visuals.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  // The three.js ecosystem ships modern ESM; transpile it through Next so
  // R3F/drei/postprocessing behave consistently across dev and build.
  transpilePackages: ['three', '@react-three/fiber', '@react-three/drei', '@react-three/postprocessing'],

  eslint: {
    // Lint the whole architecture tree, not just app/.
    dirs: ['app', 'src'],
  },

  // Import .glsl/.vert/.frag shader chunks (src/shaders/) as source strings
  // using webpack's built-in asset/source type — no extra loader dependency.
  // (`next dev` and `next build` both use webpack here; Turbopack is opt-in
  // and intentionally not enabled while the shader toolchain is webpack-based.)
  webpack: (config) => {
    config.module.rules.push({
      test: /\.(glsl|vert|frag)$/,
      type: 'asset/source',
    });
    return config;
  },
};

export default nextConfig;

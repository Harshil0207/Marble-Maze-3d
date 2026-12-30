// Single, individually cacheable vendors. The Rapier compatibility build
// contains its own base64 WebAssembly, so no WASM fetch path is required.
export default {
  base: './',
  build: {
    target: ['es2022', 'safari16', 'chrome110', 'firefox115'],
    chunkSizeWarningLimit: 4500,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('/node_modules/three/')) return 'three';
          if (id.includes('/node_modules/@dimforge/')) return 'physics';
        },
      },
    },
  },
};

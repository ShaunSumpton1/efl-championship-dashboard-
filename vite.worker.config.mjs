import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    lib: {
      entry: 'server/worker.mjs',
      formats: ['es'],
      fileName: () => 'worker.js'
    },
    outDir: 'worker-dist',
    emptyOutDir: true,
    target: 'es2022',
    minify: false
  }
});

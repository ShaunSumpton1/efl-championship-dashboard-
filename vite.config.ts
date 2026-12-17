import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { liveChampionshipPlugin } from './server/live-data.mjs';

export default defineConfig({
  plugins: [react(), liveChampionshipPlugin()],
  server: {
    port: 3000,
    strictPort: true
  }
});

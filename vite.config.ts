import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const demo = (mode: string) => mode === 'demo';
const d = (f: string) => fileURLToPath(new URL(`./src/demo/${f}`, import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      ...(demo(mode) ? [
        { find: /^firebase\/app$/, replacement: d('misc.ts') },
        { find: /^firebase\/app-check$/, replacement: d('misc.ts') },
        { find: /^firebase\/storage$/, replacement: d('misc.ts') },
        { find: /^firebase\/messaging$/, replacement: d('misc.ts') },
        { find: /^firebase\/auth$/, replacement: d('auth.ts') },
        { find: /^firebase\/firestore$/, replacement: d('firestore.ts') },
        { find: /^firebase\/functions$/, replacement: d('functions.ts') },
      ] : []),
      { find: '@shared', replacement: fileURLToPath(new URL('./shared', import.meta.url)) },
      { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
    ],
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1500,
    rollupOptions: demo(mode) ? {} : { output: { manualChunks: { firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/functions'] } } },
  },
}));

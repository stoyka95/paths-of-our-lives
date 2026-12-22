import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: { '/socket.io': { target: 'http://localhost:3000', ws: true } },
  },
  // Scény se načítají dynamicky; bez předem připravených balíčků by první otevření stránku obnovilo.
  optimizeDeps: { include: ['three', '@react-three/fiber', '@react-three/drei'] },
});

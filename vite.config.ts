import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the build works at a domain root or under a sub path.
  base: './',
  plugins: [react()],
});

import { defineConfig } from 'vitest/config';
// base relativa: funziona sia in locale sia sotto /rally-san-marino/ su GitHub Pages
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 900 }, test: { include: ['test/**/*.test.ts'], testTimeout: 60000 } });

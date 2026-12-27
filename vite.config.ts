import { defineConfig } from 'vitest/config';
/** Ora della costruzione: distingue una versione dall'altra e finisce anche in `versione.json`, che il gioco rilegge a ogni apertura. */
const versione = new Date().toISOString().slice(0, 16);
// base relativa: funziona sia in locale sia sotto /rally-san-marino/ su GitHub Pages
export default defineConfig({
  base: './', define: { __VERSIONE__: JSON.stringify(versione) }, build: { target: 'es2022', chunkSizeWarningLimit: 900 }, test: { include: ['test/**/*.test.ts'], testTimeout: 60000 },
  plugins: [{ name: 'versione', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'versione.json', source: JSON.stringify({ versione }) }); } }],
});

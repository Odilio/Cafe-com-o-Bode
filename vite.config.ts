import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, Plugin } from 'vite';

/**
 * V44 Item 29: Keeps dev workspace files in `public/assets/aistudio/` untouched while
 * excluding non-runtime reference/paste artifacts from the playable `dist/` bundle.
 */
function excludeNonRuntimeDistArtifacts(): Plugin {
  return {
    name: 'exclude-non-runtime-dist-artifacts',
    apply: 'build',
    closeBundle() {
      const strayDir = path.resolve(__dirname, 'dist', 'assets', 'aistudio');
      if (fs.existsSync(strayDir)) {
        fs.rmSync(strayDir, { recursive: true, force: true });
      }
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [react(), tailwindcss(), excludeNonRuntimeDistArtifacts()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

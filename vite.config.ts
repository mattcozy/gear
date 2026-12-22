import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// `npm run build` makes a normal site. `npx vite build --mode single` packs everything into one file.
export default defineConfig(({ mode }) => ({ base: './', plugins: mode === 'single' ? [viteSingleFile()] : [], build: { target: 'es2022', outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 1500, assetsInlineLimit: mode === 'single' ? 1e8 : 0 } }));

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

const DESIGN_SYSTEM_SRC = fileURLToPath(
  new URL('../../packages/design-system/src', import.meta.url)
);
const FOUNDATION_SHIM = fileURLToPath(
  new URL('../../packages/design-system/src/styles/_vdbus-foundation.scss', import.meta.url)
);
const FOUNDATION_SHIM_URL = new URL(
  '../../packages/design-system/src/styles/_vdbus-foundation.scss',
  import.meta.url
).href;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: '@vdbus/design-system',
        replacement: fileURLToPath(
          new URL('../../packages/design-system/src/index.ts', import.meta.url)
        ),
      },
      // Cho phep `@use 'vdbus-foundation' as *;` trong moi workspace
      { find: /^vdbus-foundation$/, replacement: FOUNDATION_SHIM },
    ],
  },
  css: {
    preprocessorOptions: {
      scss: {
        includePaths: [DESIGN_SYSTEM_SRC],
        // Sass modern compiler resolve alias `vdbus-foundation` nhanh hon importer tu dinh
        importers: [
          {
            findFileUrl(url) {
              if (url === 'vdbus-foundation' || url === 'vdbus-foundation.scss') {
                return new URL(FOUNDATION_SHIM_URL);
              }
              return null;
            },
          },
        ],
      },
    },
  },
  server: {
    port: 3000,
  },
});

import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function stripExternalDocUrls(): Plugin {
  return {
    name: 'strip-external-doc-urls',
    renderChunk(code) {
      if (!code.includes('https://react.dev/errors/')) return null;
      return {
        code: code.replaceAll('https://react.dev/errors/', 'react-error/'),
        map: null,
      };
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), stripExternalDocUrls()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 4096,
    modulePreload: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            return 'vendor';
          }
          return undefined;
        },
      },
    },
  },
});

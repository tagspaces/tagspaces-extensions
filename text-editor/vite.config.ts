import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  return {
    base: './', // Use a relative path for built assets
    build: {
      sourcemap: mode === 'development', // Enable sourcemap only in development mode
      outDir: 'build',
    },
    resolve: {
      // ../common/extension-ui is imported as source: resolve its
      // dependencies from this extension's node_modules
      dedupe: [
        'react',
        'react-dom',
        'react-i18next',
        '@mui/material',
        '@mui/icons-material',
        '@emotion/react',
        '@emotion/styled',
      ],
    },
    server: {
      fs: { allow: ['.', '../common'] },
    },
    plugins: [react()],
  };
});

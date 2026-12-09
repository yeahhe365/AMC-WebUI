/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve('./src'),
      'pdfjs-dist': path.resolve('./node_modules/pdfjs-dist/build/pdf.mjs'),
      '@panzoom/panzoom': path.resolve('./node_modules/@panzoom/panzoom/dist/panzoom.es.js'),
    },
  },
  test: {
    globals: true,
    // OpenUI's per-component ESM entries use extensionless internal imports.
    server: { deps: { inline: [/@openuidev\/react-ui/] } },
    environment: 'jsdom',
    environmentOptions: {
      jsdom: {
        url: 'http://localhost/',
      },
    },
    setupFiles: ['./src/test/setup.ts'],
    include: [
      'src/**/*.{test,spec}.{ts,tsx}',
      'scripts/**/*.{test,spec}.ts',
      'server/src/**/*.{test,spec}.ts',
      'shared/**/*.{test,spec}.ts',
    ],
    css: true,
  },
});

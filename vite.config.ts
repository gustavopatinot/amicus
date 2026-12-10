import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: true
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.spec.ts']
  }
});

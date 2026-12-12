import { defineConfig } from 'vitest/config'
import { readFileSync } from 'node:fs'
import tailwindcss from 'tailwindcss'

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    {
      name: 'distribution-attribution',
      apply: 'build',
      generateBundle() {
        for (const fileName of ['LICENSE', 'NOTICE'])
          this.emitFile({ type: 'asset', fileName, source: readFileSync(fileName) })
      },
    },
  ],
  build:
    mode === 'portable'
      ? { outDir: '.cache/portable', rollupOptions: { output: { inlineDynamicImports: true } } }
      : {},
  server: { host: '127.0.0.1' },
  css: { postcss: { plugins: [tailwindcss({ content: ['./index.html', './src/**/*.{ts,tsx}'] })] } },
  test: { include: ['tests/**/*.test.ts'] },
}))

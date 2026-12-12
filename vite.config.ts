import { defineConfig } from 'vitest/config'
import tailwindcss from 'tailwindcss'

export default defineConfig({
  base: './',
  server: { host: '127.0.0.1' },
  css: { postcss: { plugins: [tailwindcss({ content: ['./index.html','./src/**/*.{ts,tsx}'] })] } },
  test: { include: ['tests/**/*.test.ts'] },
})

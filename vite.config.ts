import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Served from https://shreyasvenadan.github.io/portfolio/
  base: '/portfolio/',
  plugins: [react(), tailwindcss()],
  build: {
    // More pages, so /portfolio/resume/, /portfolio/sealens/, /portfolio/mykaleidoscope/, /portfolio/football/, /portfolio/academy/,
    // /portfolio/institute/, /portfolio/rmit/ and /portfolio/youtube/ work on GitHub
    // Pages without a router.
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        resume: fileURLToPath(new URL('resume/index.html', import.meta.url)),
        sealens: fileURLToPath(new URL('sealens/index.html', import.meta.url)),
        mykaleidoscope: fileURLToPath(new URL('mykaleidoscope/index.html', import.meta.url)),
        football: fileURLToPath(new URL('football/index.html', import.meta.url)),
        academy: fileURLToPath(new URL('academy/index.html', import.meta.url)),
        institute: fileURLToPath(new URL('institute/index.html', import.meta.url)),
        rmit: fileURLToPath(new URL('rmit/index.html', import.meta.url)),
        youtube: fileURLToPath(new URL('youtube/index.html', import.meta.url)),
      },
    },
  },
})

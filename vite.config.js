import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// GitHub Pages serves the app under /fitcheck-react/: the Pages workflow sets VITE_BASE. Netlify and local builds use "/".
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
})

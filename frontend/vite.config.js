import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // No dev proxy: the app calls the API at an absolute URL (see src/utils/runtimeConfig.js).
  // A proxy on paths like /admin would also catch page loads of the React route /admin.
  server: {
    port: 5173,
  },
})

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' lets the built app run from any folder, such as username.github.io/larder/
export default defineConfig({
  base: './',
  plugins: [react()],
})

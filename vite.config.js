import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
   server: {
    host: true, // or true, to listen on all addresses
    allowedHosts: true // to allow any host
  },
})

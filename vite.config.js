import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [cloudflare()],
  optimizeDeps: {
    holdUntilCrawlEnd: false,
    noDiscovery: true,
    include: ['three', 'three/addons/geometries/RoundedBoxGeometry.js', 'lucide'],
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\/build\/three\.core/ },
            { name: 'webgl', test: /three\/build\/three\.module/ },
          ],
        },
      },
    },
  },
})

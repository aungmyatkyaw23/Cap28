import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'assets/*.png', 'assets/*.svg'],
      manifest: {
        name: 'Cap28',
        short_name: 'Cap28',
        description: 'Track your shifts and keep your weekly work hours in balance with Cap28.',
        theme_color: '#f6f7f3',
        background_color: '#f6f7f3',
        display: 'standalone',
        icons: [
          {
            src: 'favicon.png',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: 'favicon.png',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: 'favicon.png',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'maskable',
          },
        ],
        screenshots: [
          {
            src: 'hero.png',
            sizes: '343x361',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Cap28 Dashboard - Desktop View',
          },
          {
            src: 'hero.png',
            sizes: '343x361',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Cap28 Dashboard - Mobile View',
          },
        ],
      },
    }),
  ],
})

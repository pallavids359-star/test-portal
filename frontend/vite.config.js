import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// The finished files go to "dist". The Node backend serves that folder, so there is only one address.
export default defineConfig({ plugins: [react()], build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0 } });

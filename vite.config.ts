import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {benchBridge} from './scripts/vite-bench-bridge.mjs';
export default defineConfig({ plugins: [react(), benchBridge()], server: { port: 1420, strictPort: true, watch: { ignored: ['**/review/**', '**/src-tauri/target/**', '**/.playwright-mcp/**'] } }, clearScreen: false });

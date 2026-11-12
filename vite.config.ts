import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {benchBridge} from './scripts/vite-bench-bridge.mjs';
export default defineConfig(({mode})=>({ plugins: [react(), benchBridge()], define:{'import.meta.env.VITE_ARCADIA_BENCH':JSON.stringify(mode==='benchmark'?'1':'0')}, build:{outDir:mode==='benchmark'?'review/performance/production-build':'dist'}, server: { port: 1420, strictPort: true, watch: { ignored: ['**/review/**', '**/src-tauri/target/**', '**/.playwright-mcp/**'] } }, clearScreen: false }));

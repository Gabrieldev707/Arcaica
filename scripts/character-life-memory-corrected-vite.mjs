import {mergeConfig} from 'vite';
import observer from './character-life-memory-production-vite.mjs';
export default mergeConfig(observer,{build:{outDir:'review/character-life-memory-command-2026-10-11/private-production-corrected',emptyOutDir:false},preview:{port:1425,strictPort:true}});

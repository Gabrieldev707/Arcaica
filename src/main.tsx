import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './foundation/typography.css';
if (import.meta.env.DEV) void import('./foundation/benchRunner').then(m => m.startBenchRunner());
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);

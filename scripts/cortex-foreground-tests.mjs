import test from 'node:test';import assert from 'node:assert/strict';
import {renderForeground} from '../src/nucleus/graph/foregroundPolicy.mjs';
test('focused WebView child keeps the visible Cortex alive despite native parent focus mismatch',()=>{assert.equal(renderForeground(false,true,false),true)});
test('minimization always suspends frames, even with stale focus reports',()=>{for(const native of [true,false])for(const webview of [true,false])assert.equal(renderForeground(native,webview,true),false)});
test('background suspends and genuine native focus resumes',()=>{assert.equal(renderForeground(false,false,false),false);assert.equal(renderForeground(true,false,false),true)});

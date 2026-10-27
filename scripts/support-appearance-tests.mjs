import test from 'node:test';import assert from 'node:assert/strict';
import {parseSupportAppearance,supportAppearanceKey,applySupportAppearance} from '../src/support/appearanceModel.mjs';
import {MeshStandardMaterial} from 'three';
test('cosmetic support preferences validate identity and colors without Agent semantics',()=>{
 assert.equal(supportAppearanceKey('support-git'),'support-git');assert.equal(supportAppearanceKey('other-agent'),null);
 assert.deepEqual(parseSupportAppearance({shell:'invalid',accent:'#aabbcc',led:'#ff0000'}),{accent:'#aabbcc'});
 assert.deepEqual(parseSupportAppearance(JSON.parse('{"__proto__":{"shell":"#ff0000"},"shell":"#123456"}')),{shell:'#123456'});
});
test('customization changes owned shell/trim and preserves operational optics and original reset colors',()=>{
 const shell=new MeshStandardMaterial({color:'#eeeeee'}),trim=new MeshStandardMaterial({color:'#444444'}),led=new MeshStandardMaterial({color:'#23bcff'});shell.name='SupportCeramic';trim.name='SupportMachined';led.name='PresenceLEDOptical';
 const originals=new Map([shell,trim,led].map(material=>[material,material.color.clone()]));
 applySupportAppearance(originals,{shell:'#dd5577',accent:'#3388aa'});
 assert.equal(shell.color.getHexString(),'dd5577');assert.equal(trim.color.getHexString(),'3388aa');assert.equal(led.color.getHexString(),'23bcff');
 applySupportAppearance(originals,{});assert.equal(shell.color.getHexString(),'eeeeee');assert.equal(trim.color.getHexString(),'444444');
 shell.dispose();trim.dispose();led.dispose();
});

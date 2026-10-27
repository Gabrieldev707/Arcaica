import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {MeshoptEncoder} from 'meshoptimizer/meshopt_encoder.module.js';
import {MeshoptDecoder} from 'meshoptimizer/meshopt_decoder.module.js';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);const results=[];
for(const asset of ['vessel-hull','vessel-access-kit','vessel-pressure-shell','vessel-dome-front','vessel-botanical-kit']){
 const file=await readFile(`public/assets/arcadia/${asset}.glb`),size=file.readUInt32LE(12),json=JSON.parse(file.subarray(20,20+size)),bin=file.subarray(28+size);let rawBytes=0,encodedBytes=0,decodeMs=0,views=0;
 const attributes=new Set(json.meshes.flatMap(m=>m.primitives.flatMap(p=>Object.values(p.attributes))));
 for(const id of attributes){
  const accessor=json.accessors[id],view=json.bufferViews[accessor.bufferView];const components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[accessor.type],bytes={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4}[accessor.componentType];
  if(!components||!bytes)continue;const element=components*bytes,stride=Math.ceil(element/4)*4,count=accessor.count,source=new Uint8Array(count*stride),offset=(view.byteOffset||0)+(accessor.byteOffset||0);
  for(let i=0;i<count;i++)source.set(bin.subarray(offset+i*(view.byteStride||element),offset+i*(view.byteStride||element)+element),i*stride);
  const encoded=MeshoptEncoder.encodeVertexBuffer(source,count,stride),decoded=new Uint8Array(source.length);const start=performance.now();MeshoptDecoder.decodeVertexBuffer(decoded,count,stride,encoded);decodeMs+=performance.now()-start;assert.deepEqual(decoded,source);rawBytes+=source.length;encodedBytes+=encoded.length;views++;
 }
 assert.ok(views>0,'Actual geometry must be tested, not an empty set');
 results.push({asset,glbBytes:file.length,views,rawVertexBytes:rawBytes,encodedVertexBytes:encodedBytes,savingPercent:100*(1-encodedBytes/rawBytes),decodeMs,roundtripExact:true});
}
await writeFile('review/runtime-final-art/compression-evaluation.json',JSON.stringify({scope:'Offline vertex-buffer Meshopt lossless roundtrip, Node CPU. Not a compressed GLB, not browser decoding/FPS evidence. Original runtime GLBs remain unchanged. Draco not enabled (animated canonical/protected assets); KTX2 encoder absent.',results},null,2));console.log(JSON.stringify(results));

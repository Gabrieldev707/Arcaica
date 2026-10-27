import {readFile,writeFile} from 'node:fs/promises';
const path='src/world/completion/roomLayout.json',layout=JSON.parse(await readFile(path,'utf8')),room=layout.COMMAND;
room.route=[[.6,2.35],[1.0,1.6],[1.1,1.1],[1.72,.75],[1.1,1.1],[0,1.72],[-1.65,1.75],[-1.72,.85],[-1.65,1.75],[.6,1.75],[.6,2.35]];
room.durations=[4,4,4,4,5,4,5,4,7,3];room.dwells=[1,1,3,1,4,1,3,1,1,1];room.stationIndices=[0,1,1,2,2,3,3,4,4,4];room.targets[2][2]=-.36;
await writeFile(path,JSON.stringify(layout,null,2)+'\n');console.log(JSON.stringify({cycle:room.durations.reduce((n,d,i)=>n+d+room.dwells[i],0),tableOffsetZ:-.36}));

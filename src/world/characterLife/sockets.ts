import {Group,Object3D} from 'three';import type {Vec3} from './types';
/** Physical attachment, not a world-Y follower or camera billboard. */
export function attachSocket(parent:Object3D,name:string,local:Vec3):Object3D{
 const existing=parent.children.find(node=>node.name===name);if(existing)return existing;
 const socket=new Group();socket.name=name;socket.position.set(...local);socket.userData={visualOnly:true,localSocket:[...local]};parent.add(socket);return socket;
}

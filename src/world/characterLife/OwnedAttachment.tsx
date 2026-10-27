import {useLayoutEffect} from 'react';
import type {Object3D} from 'three';

const owners = new WeakMap<Object3D, symbol>();

/** Own only attachment lifetime. Geometry/material disposal stays with its creator. */
export function attachOwnedObject(parent: Object3D, object: Object3D): () => void {
  if (owners.has(object)) throw Error('Object already has an attachment owner');
  if (object.parent && object.parent !== parent) throw Error('Cannot steal an attached object');
  const token = Symbol('owned-attachment');
  owners.set(object, token);
  parent.add(object);
  return () => {
    if (owners.get(object) !== token) return;
    owners.delete(object);
    if (object.parent === parent) parent.remove(object);
  };
}

/** Primitive-only socket overlays need no mirrored R3F store or event layer. */
export function OwnedAttachment({parent, object}: {parent: Object3D; object: Object3D}) {
  useLayoutEffect(() => attachOwnedObject(parent, object), [parent, object]);
  return null;
}

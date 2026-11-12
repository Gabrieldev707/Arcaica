/*
MIT License

Copyright (c) 2020 react-spring

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
/** Local resource-managed adapter of drei MeshReflectorMaterial (MIT).
 * Same reflection/blur rendering; explicitly owns and releases render targets.
 */
import _extends from '@babel/runtime/helpers/esm/extends';
import * as React from 'react';
import { Box3, Frustum, Plane, Vector3, Matrix4, Vector4, PerspectiveCamera, NoToneMapping, WebGLRenderTarget, DepthTexture, DepthFormat, UnsignedShortType, LinearFilter, HalfFloatType } from 'three';
import { extend, useThree, useFrame } from '@react-three/fiber';
import { BlurPass } from '@react-three/drei/materials/BlurPass.js';
import { MeshReflectorMaterial as MeshReflectorMaterial$1 } from '@react-three/drei/materials/MeshReflectorMaterial.js';

// The renderer caches transmission buffers by camera id. Reuse the bounded
// reflection cameras across preset/surface remounts instead of creating ids.
const reflectionCameras = new WeakMap();
const reflectionStatistics={updates:0,skipped:0};
if(import.meta.env.DEV)Object.assign(globalThis,{__ARCADIA_REFLECTION_STATS__:reflectionStatistics});
function ownedReflectionCamera(scene, resolution) {
  let cameras = reflectionCameras.get(scene);
  if (!cameras) { cameras = new Map(); reflectionCameras.set(scene, cameras); }
  if (!cameras.has(resolution)) cameras.set(resolution, new PerspectiveCamera());
  return cameras.get(resolution);
}
const ManagedReflection = /* @__PURE__ */React.forwardRef(({
  mixBlur = 0,
  mixStrength = 1,
  resolution = 256,
  blur = [0, 0],
  minDepthThreshold = 0.9,
  maxDepthThreshold = 1,
  depthScale = 0,
  depthToBlurRatioBias = 0.25,
  mirror = 0,
  distortion = 1,
  mixContrast = 1,
  distortionMap,
  reflectorOffset = 0,
  ...props
}, ref) => {
  extend({
    MeshReflectorMaterialImpl: MeshReflectorMaterial$1
  });
  const gl = useThree(({
    gl
  }) => gl);
  const camera = useThree(({
    camera
  }) => camera);
  const scene = useThree(({
    scene
  }) => scene);
  blur = Array.isArray(blur) ? blur : [blur, blur];
  const hasBlur = blur[0] + blur[1] > 0;
  const blurX = blur[0];
  const blurY = blur[1];
  const materialRef = React.useRef(null);
  React.useImperativeHandle(ref, () => materialRef.current, []);
  const [reflectorPlane] = React.useState(() => new Plane());
  const [normal] = React.useState(() => new Vector3());
  const [reflectorWorldPosition] = React.useState(() => new Vector3());
  const [cameraWorldPosition] = React.useState(() => new Vector3());
  const [rotationMatrix] = React.useState(() => new Matrix4());
  const [lookAtPosition] = React.useState(() => new Vector3(0, 0, -1));
  const [clipPlane] = React.useState(() => new Vector4());
  const [view] = React.useState(() => new Vector3());
  const [target] = React.useState(() => new Vector3());
  const [q] = React.useState(() => new Vector4());
  const [textureMatrix] = React.useState(() => new Matrix4());
  const [virtualCamera] = React.useState(() => ownedReflectionCamera(scene, resolution));
  const beforeRender = React.useCallback(() => {
    var _materialRef$current;
    const parent = materialRef.current.parent || ((_materialRef$current = materialRef.current) == null || (_materialRef$current = _materialRef$current.__r3f.parent) == null ? void 0 : _materialRef$current.object);
    if (!parent || !parent.visible) return false;
    reflectorWorldPosition.setFromMatrixPosition(parent.matrixWorld);
    cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);
    rotationMatrix.extractRotation(parent.matrixWorld);
    normal.set(0, 0, 1);
    normal.applyMatrix4(rotationMatrix);
    reflectorWorldPosition.addScaledVector(normal, reflectorOffset);
    view.subVectors(reflectorWorldPosition, cameraWorldPosition);
    // Avoid rendering when reflector is facing away
    if (view.dot(normal) > 0) return false;
    view.reflect(normal).negate();
    view.add(reflectorWorldPosition);
    rotationMatrix.extractRotation(camera.matrixWorld);
    lookAtPosition.set(0, 0, -1);
    lookAtPosition.applyMatrix4(rotationMatrix);
    lookAtPosition.add(cameraWorldPosition);
    target.subVectors(reflectorWorldPosition, lookAtPosition);
    target.reflect(normal).negate();
    target.add(reflectorWorldPosition);
    virtualCamera.position.copy(view);
    virtualCamera.up.set(0, 1, 0);
    virtualCamera.up.applyMatrix4(rotationMatrix);
    virtualCamera.up.reflect(normal);
    virtualCamera.lookAt(target);
    virtualCamera.far = camera.far; // Used in WebGLBackground
    virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(camera.projectionMatrix);
    // Update the texture matrix
    textureMatrix.set(0.5, 0.0, 0.0, 0.5, 0.0, 0.5, 0.0, 0.5, 0.0, 0.0, 0.5, 0.5, 0.0, 0.0, 0.0, 1.0);
    textureMatrix.multiply(virtualCamera.projectionMatrix);
    textureMatrix.multiply(virtualCamera.matrixWorldInverse);
    textureMatrix.multiply(parent.matrixWorld);
    // Now update projection matrix with new clip plane, implementing code from: http://www.terathon.com/code/oblique.html
    // Paper explaining this technique: http://www.terathon.com/lengyel/Lengyel-Oblique.pdf
    reflectorPlane.setFromNormalAndCoplanarPoint(normal, reflectorWorldPosition);
    reflectorPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
    clipPlane.set(reflectorPlane.normal.x, reflectorPlane.normal.y, reflectorPlane.normal.z, reflectorPlane.constant);
    const projectionMatrix = virtualCamera.projectionMatrix;
    q.x = (Math.sign(clipPlane.x) + projectionMatrix.elements[8]) / projectionMatrix.elements[0];
    q.y = (Math.sign(clipPlane.y) + projectionMatrix.elements[9]) / projectionMatrix.elements[5];
    q.z = -1.0;
    q.w = (1.0 + projectionMatrix.elements[10]) / projectionMatrix.elements[14];
    // Calculate the scaled plane vector
    clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
    // Replacing the third row of the projection matrix
    projectionMatrix.elements[2] = clipPlane.x;
    projectionMatrix.elements[6] = clipPlane.y;
    projectionMatrix.elements[10] = clipPlane.z + 1.0;
    projectionMatrix.elements[14] = clipPlane.w;
    return true;
  }, [camera, reflectorOffset]);
  const [fbo1, fbo2, blurpass, reflectorProps] = React.useMemo(() => {
    const parameters = {
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      type: HalfFloatType
    };
    const fbo1 = new WebGLRenderTarget(resolution, resolution, parameters);
    fbo1.depthBuffer = true;
    fbo1.depthTexture = new DepthTexture(resolution, resolution);
    fbo1.depthTexture.format = DepthFormat;
    fbo1.depthTexture.type = UnsignedShortType;
    const fbo2 = new WebGLRenderTarget(resolution, resolution, parameters);
    const blurpass = new BlurPass({
      gl,
      resolution,
      width: blurX,
      height: blurY,
      minDepthThreshold,
      maxDepthThreshold,
      depthScale,
      depthToBlurRatioBias
    });
    const reflectorProps = {
      mirror,
      textureMatrix,
      mixBlur,
      tDiffuse: fbo1.texture,
      tDepth: fbo1.depthTexture,
      tDiffuseBlur: fbo2.texture,
      hasBlur,
      mixStrength,
      minDepthThreshold,
      maxDepthThreshold,
      depthScale,
      depthToBlurRatioBias,
      distortion,
      distortionMap,
      mixContrast,
      'defines-USE_BLUR': hasBlur ? '' : undefined,
      'defines-USE_DEPTH': depthScale > 0 ? '' : undefined,
      'defines-USE_DISTORTION': distortionMap ? '' : undefined
    };
    return [fbo1, fbo2, blurpass, reflectorProps];
  }, [gl, blurX, blurY, textureMatrix, resolution, mirror, hasBlur, mixBlur, mixStrength, minDepthThreshold, maxDepthThreshold, depthScale, depthToBlurRatioBias, distortion, distortionMap, mixContrast]);
  React.useEffect(() => () => {
    fbo1.dispose(); fbo2.dispose();
    blurpass.renderTargetA.dispose(); blurpass.renderTargetB.dispose();
    blurpass.convolutionMaterial.dispose(); blurpass.screen.geometry.dispose();
  }, [fbo1, fbo2, blurpass]);
  const secondaryGlass=React.useMemo(()=>[],[]);
  const visibility=React.useMemo(()=>({frustum:new Frustum(),matrix:new Matrix4(),bounds:new Box3()}),[]);
  const hideSecondaryGlass=React.useCallback(object=>{
    if(!object.isMesh||!object.visible)return;
    const materials=object.material;
    if(Array.isArray(materials)?materials.some(material=>material.transmission>0):materials.transmission>0){secondaryGlass.push(object);object.visible=false;}
  },[secondaryGlass]);
  useFrame(() => {
    if(import.meta.env.VITE_ARCADIA_BENCH==='1'&&Reflect.get(globalThis,'__ARCADIA_PERF_FLAGS__')?.reflection===false)return;
    var _materialRef$current2;
    const parent = materialRef.current.parent || ((_materialRef$current2 = materialRef.current) == null || (_materialRef$current2 = _materialRef$current2.__r3f.parent) == null ? void 0 : _materialRef$current2.object);
    if (!parent) return;
    // Hidden surfaces must not render a secondary scene or be made visible by cleanup.
    for(let ancestor=parent;ancestor;ancestor=ancestor.parent)if(!ancestor.visible)return;
    camera.updateMatrixWorld();parent.updateWorldMatrix(true,false);
    visibility.frustum.setFromProjectionMatrix(visibility.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(!parent.geometry.boundingBox)parent.geometry.computeBoundingBox();
    visibility.bounds.copy(parent.geometry.boundingBox).applyMatrix4(parent.matrixWorld);
    if(!visibility.frustum.intersectsBox(visibility.bounds))return;
    if(!beforeRender())return;
    parent.visible = false;
    const currentXrEnabled = gl.xr.enabled;
    const currentShadowAutoUpdate = gl.shadowMap.autoUpdate;
    const currentShadowNeedsUpdate=gl.shadowMap.needsUpdate;
    gl.xr.enabled = false;
    gl.shadowMap.autoUpdate = false;gl.shadowMap.needsUpdate=false;
    gl.setRenderTarget(fbo1);
    gl.state.buffers.depth.setMask(true);
    if (!gl.autoClear) gl.clear();
    // Secondary floor reflection omits refractive peripheral rails. Primary
    // camera keeps physical glass; avoid another whole-scene transmission pass.
    secondaryGlass.length=0;
    scene.traverse(hideSecondaryGlass);
    // A room floor reflects its own enclosure. Do not submit the other four
    // rooms, the station shell and the panorama again for this local surface.
    const roomScope=parent.parent?.userData?.asset==='room-command'?parent.parent:null;
    const outside=[];
    if(roomScope){for(let branch=roomScope;branch&&branch!==scene;branch=branch.parent){for(const sibling of branch.parent?.children??[])if(sibling!==branch&&sibling.visible&&!sibling.isLight&&sibling.type!=='GroupLight'){outside.push(sibling);sibling.visible=false;}}}
    const currentToneMapping = gl.toneMapping;
    gl.toneMapping = NoToneMapping;
    try {
      gl.render(scene, virtualCamera);
      if(import.meta.env.DEV)reflectionStatistics.updates++;
      if (hasBlur) blurpass.render(gl, fbo1, fbo2);
    } finally {
      gl.toneMapping = currentToneMapping;
      secondaryGlass.forEach(object => { object.visible = true; });
      outside.forEach(object=>{object.visible=true});
      gl.xr.enabled=currentXrEnabled;
      gl.shadowMap.autoUpdate=currentShadowAutoUpdate;gl.shadowMap.needsUpdate=currentShadowNeedsUpdate;
      parent.visible=true;gl.setRenderTarget(null);
    }
  });
  return /*#__PURE__*/React.createElement("meshReflectorMaterialImpl", _extends({
    attach: "material"
    // Defines can't be updated dynamically, so we need to recreate the material
    ,
    key: 'key' + reflectorProps['defines-USE_BLUR'] + reflectorProps['defines-USE_DEPTH'] + reflectorProps['defines-USE_DISTORTION'],
    ref: materialRef
  }, reflectorProps, props));
});

export { ManagedReflection };

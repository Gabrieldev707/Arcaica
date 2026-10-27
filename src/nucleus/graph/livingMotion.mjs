// Decorative motion only. This clock never represents backend or model activity.
export const livingGLSL=`
uniform float livingTime;
uniform float livingMotion;
vec3 livingOffset(vec3 p){
  return livingMotion*vec3(
    sin(livingTime*.34+p.y*.45+p.z*.24)*.045,
    sin(livingTime*.42+p.x*.37-p.z*.29)*.075,
    cos(livingTime*.29+p.x*.2+p.y*.33)*.06
  );
}
float livingBreath(vec3 p){return 1.-livingMotion*(.14-.14*sin(livingTime*.88+p.x*.61+p.y*.43+p.z*.38));}
`;
export function livingOffset(p,time,motion=1){
 return [Math.sin(time*.34+p[1]*.45+p[2]*.24)*.045*motion,
   Math.sin(time*.42+p[0]*.37-p[2]*.29)*.075*motion,
   Math.cos(time*.29+p[0]*.2+p[1]*.33)*.06*motion];
}

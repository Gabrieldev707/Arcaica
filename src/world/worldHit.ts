/** A click that landed on something in the 3D world (a robot, a building, the tree). The App's outside-click
 * dismissal checks this so selecting a robot in a focused room no longer closes the room. */
let at = -Infinity;
export const markWorldHit = () => {at = performance.now();};
export const recentWorldHit = () => performance.now() - at < 400;

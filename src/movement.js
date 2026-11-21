const TAU = Math.PI * 2;
const ARRIVAL_EPSILON = 0.025;
const FACING_EPSILON = 0.035;

export function shortestYawDelta(from, to) {
  return ((to - from + Math.PI) % TAU + TAU) % TAU - Math.PI;
}

export function rotateYawToward(current, target, maxRadians) {
  const delta = shortestYawDelta(current, target);
  if (Math.abs(delta) <= maxRadians) return target;
  return current + Math.sign(delta) * maxRadians;
}

// The models face local -Z. Three.js positive Y rotation maps local -Z toward
// world -X, so the X component must use the negative sine of the yaw.
export function yawForDirection(dx, dz) {
  return Math.atan2(-dx, -dz);
}

// forward/strafe are camera-local inputs; output is a normalized world-space vector.
export function cameraRelativeDirection(yaw, forward, strafe) {
  const inputLength = Math.hypot(forward, strafe);
  if (!inputLength) return { x: 0, z: 0 };
  const f = forward / inputLength;
  const s = strafe / inputLength;
  return {
    // The third-person camera sits at (+sin(yaw), +cos(yaw)) from the player
    // and looks back toward them. Its screen-forward vector is therefore the
    // opposite of that offset; screen-right is the matching perpendicular.
    x: -Math.sin(yaw) * f + Math.cos(yaw) * s,
    z: -Math.cos(yaw) * f - Math.sin(yaw) * s,
  };
}

// Prefer the direct step. If blocked, slide along a clear axis without ever
// inventing a displacement away from the requested step.
export function resolveCollisionStep(position, dx, dz, canOccupy) {
  const direct = { x: position.x + dx, z: position.z + dz };
  if (canOccupy(direct.x, direct.z)) {
    return { x: direct.x, z: direct.z, dx, dz };
  }

  let x = position.x;
  let z = position.z;
  if (dx && canOccupy(x + dx, z)) x += dx;
  if (dz && canOccupy(x, z + dz)) z += dz;
  return { x, z, dx: x - position.x, dz: z - position.z };
}

// Third-person keyboard control is camera-relative, but the avatar turns toward
// the collision-resolved direction and waits to walk until its -Z axis aligns.
export function controlledStepXZ(position, bodyYaw, cameraYaw, forward, strafe, speed, dt, canOccupy, turnRate = 7.5) {
  const direction = cameraRelativeDirection(cameraYaw, forward, strafe);
  if (!direction.x && !direction.z) {
    return { x: position.x, z: position.z, yaw: bodyYaw, moving: false, turning: false, distance: 0 };
  }

  const candidate = resolveCollisionStep(position, direction.x * speed * dt, direction.z * speed * dt, canOccupy);
  const distance = Math.hypot(candidate.dx, candidate.dz);
  if (distance <= 1e-9) {
    return { x: position.x, z: position.z, yaw: bodyYaw, moving: false, turning: false, distance: 0 };
  }

  const targetYaw = yawForDirection(candidate.dx, candidate.dz);
  const yaw = rotateYawToward(bodyYaw, targetYaw, turnRate * dt);
  if (Math.abs(shortestYawDelta(yaw, targetYaw)) > .06) {
    return { x: position.x, z: position.z, yaw, moving: false, turning: true, distance: 0 };
  }
  return { x: candidate.x, z: candidate.z, yaw, moving: true, turning: false, distance };
}

// Destination movement turns in place first, then travels along the normalized
// world-space destination vector at a fixed speed, snapping only inside a small
// arrival radius. This prevents overshoot, backing up, and idle foot sliding.
export function stepTowardXZ(position, yaw, destination, speed, dt, turnRate = 6) {
  const dx = destination.x - position.x;
  const dz = destination.z - position.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= ARRIVAL_EPSILON) {
    return { x: destination.x, z: destination.z, yaw, arrived: true, moving: false, turning: false, distance };
  }

  const targetYaw = yawForDirection(dx, dz);
  const nextYaw = rotateYawToward(yaw, targetYaw, turnRate * dt);
  if (Math.abs(shortestYawDelta(nextYaw, targetYaw)) > FACING_EPSILON) {
    return { x: position.x, z: position.z, yaw: nextYaw, arrived: false, moving: false, turning: true, distance: 0 };
  }

  const stepDistance = Math.min(distance, Math.max(0, speed * dt));
  const scale = stepDistance / distance;
  const x = stepDistance === distance ? destination.x : position.x + dx * scale;
  const z = stepDistance === distance ? destination.z : position.z + dz * scale;
  const remaining = Math.hypot(destination.x - x, destination.z - z);
  const arrived = remaining <= ARRIVAL_EPSILON;
  return { x: arrived ? destination.x : x, z: arrived ? destination.z : z, yaw: nextYaw, arrived, moving: stepDistance > 0, turning: false, distance: stepDistance };
}

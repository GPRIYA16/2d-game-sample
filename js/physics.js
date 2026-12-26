// 2D Physics Engine for Kinetic Lab
const Physics = (() => {
  const WORLD_W = 960;
  const WORLD_H = 600;
  const GRAVITY = 980;
  const SUBSTEPS = 6;
  const MAX_SPEED = 1400;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  // Resolve Circle vs Oriented Bounding Box (OBB)
  // box: { x, y, w, h, angle, restitution, friction }
  function resolveCircleOBB(ball, box) {
    const cos = Math.cos(-box.angle);
    const sin = Math.sin(-box.angle);

    const dx = ball.x - box.x;
    const dy = ball.y - box.y;

    // Transform ball center into box's local space
    const localX = dx * cos - dy * sin;
    const localY = dx * sin + dy * cos;

    const halfW = box.w / 2;
    const halfH = box.h / 2;

    const closestX = clamp(localX, -halfW, halfW);
    const closestY = clamp(localY, -halfH, halfH);

    let distX = localX - closestX;
    let distY = localY - closestY;
    let distSq = distX * distX + distY * distY;

    if (distSq >= ball.r * ball.r) {
      return false;
    }

    let dist = Math.sqrt(distSq);
    let nxLocal = 0;
    let nyLocal = 0;
    let penetration = 0;

    if (dist > 1e-6) {
      nxLocal = distX / dist;
      nyLocal = distY / dist;
      penetration = ball.r - dist;
    } else {
      // Ball center is inside the box; push out along shallowest axis
      const overlapX = halfW - Math.abs(localX);
      const overlapY = halfH - Math.abs(localY);
      if (overlapX < overlapY) {
        nxLocal = localX >= 0 ? 1 : -1;
        nyLocal = 0;
        penetration = overlapX + ball.r;
      } else {
        nxLocal = 0;
        nyLocal = localY >= 0 ? 1 : -1;
        penetration = overlapY + ball.r;
      }
    }

    // Transform normal back to world space
    const cosW = Math.cos(box.angle);
    const sinW = Math.sin(box.angle);
    const nx = nxLocal * cosW - nyLocal * sinW;
    const ny = nxLocal * sinW + nyLocal * cosW;

    // Positional correction
    ball.x += nx * penetration;
    ball.y += ny * penetration;

    // Relative velocity along normal
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      const restitution = box.restitution ?? 0.55;
      const friction = box.friction ?? 0.04;

      const j = -(1 + restitution) * vn;
      ball.vx += j * nx;
      ball.vy += j * ny;

      // Apply simple tangential friction
      const tx = -ny;
      const ty = nx;
      const vt = ball.vx * tx + ball.vy * ty;
      ball.vx -= vt * friction;
      ball.vy -= vt * friction;

      return Math.abs(vn);
    }

    return 0;
  }

  // Resolve Circle vs Static Circle (e.g., Bouncy Bumper)
  function resolveCircleCircle(ball, bumper) {
    const dx = ball.x - bumper.x;
    const dy = ball.y - bumper.y;
    const minDist = ball.r + bumper.r;
    const distSq = dx * dx + dy * dy;

    if (distSq >= minDist * minDist || distSq < 1e-8) {
      return false;
    }

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const ny = dy / dist;
    const penetration = minDist - dist;

    ball.x += nx * penetration;
    ball.y += ny * penetration;

    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      const restitution = bumper.restitution ?? 1.15;
      const j = -(1 + restitution) * vn;
      ball.vx += j * nx;
      ball.vy += j * ny;

      // Give bumpers a minimum pop speed so they feel lively
      const speed = Math.hypot(ball.vx, ball.vy);
      if (bumper.minPop && speed < bumper.minPop) {
        ball.vx = nx * bumper.minPop;
        ball.vy = ny * bumper.minPop;
      }
      return true;
    }
    return false;
  }

  function step(state, dt) {
    const ball = state.ball;
    if (!ball || state.status !== "running") return;

    const subDt = dt / SUBSTEPS;

    for (let s = 0; s < SUBSTEPS; s++) {
      ball.vy += GRAVITY * subDt;

      // Check boost zones (updrafts / speed pads)
      for (const zone of state.boostZones) {
        if (
          ball.x >= zone.x - zone.w / 2 &&
          ball.x <= zone.x + zone.w / 2 &&
          ball.y >= zone.y - zone.h / 2 &&
          ball.y <= zone.y + zone.h / 2
        ) {
          ball.vx += (zone.fx || 0) * subDt;
          ball.vy += (zone.fy || 0) * subDt;
          if (!zone._cooldown || zone._cooldown <= 0) {
            SoundFX.boost();
            zone._cooldown = 0.25;
          }
        }
        if (zone._cooldown > 0) zone._cooldown -= subDt;
      }

      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;

      // Clamp max speed
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > MAX_SPEED) {
        const scale = MAX_SPEED / speed;
        ball.vx *= scale;
        ball.vy *= scale;
      }

      // World boundaries (left, right, ceiling; bottom is out-of-bounds)
      if (ball.x - ball.r < 0) {
        ball.x = ball.r;
        ball.vx = Math.abs(ball.vx) * 0.6;
      } else if (ball.x + ball.r > WORLD_W) {
        ball.x = WORLD_W - ball.r;
        ball.vx = -Math.abs(ball.vx) * 0.6;
      }
      if (ball.y - ball.r < 0) {
        ball.y = ball.r;
        ball.vy = Math.abs(ball.vy) * 0.6;
      }

      // Static walls
      for (const wall of state.walls) {
        const impact = resolveCircleOBB(ball, wall);
        if (impact > 75) {
          SoundFX.bounce(impact);
        }
      }

      // Movable bridges
      if (state.bridges) {
        for (const br of state.bridges) {
          br._t = (br._t || 0) + subDt * (br.speed || 1.2);
          const offset = Math.sin(br._t) * (br.range || 0);
          br.x = br.baseX + (br.axis === "x" ? offset : 0);
          br.y = br.baseY + (br.axis === "y" ? offset : 0);
          br.angle = (br.baseAngle || 0) + (br.axis === "angle" ? offset : 0);
          const impact = resolveCircleOBB(ball, br);
          if (impact > 60) {
            SoundFX.bounce(impact);
          }
        }
      }

      // Flywheels (rotational momentum + tangential spin/backspin transfer)
      if (state.flywheels) {
        for (const fw of state.flywheels) {
          fw.angularVel = fw.angularVel ?? (fw.speed || 0.5) * 2.5;
          fw.angle = (fw.angle || 0) + fw.angularVel * subDt;
          fw.angularVel *= 1 - 0.04 * subDt; // subtle bearing damping

          const dx = ball.x - fw.x;
          const dy = ball.y - fw.y;
          const minDist = ball.r + fw.r;
          const distSq = dx * dx + dy * dy;
          if (distSq < minDist * minDist && distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            ball.x += nx * (minDist - dist);
            ball.y += ny * (minDist - dist);

            const vn = ball.vx * nx + ball.vy * ny;
            if (vn < 0) {
              const j = -(1 + 0.65) * vn;
              ball.vx += j * nx;
              ball.vy += j * ny;

              // Tangential surface velocity transfers spin / backspin
              const tx = -ny;
              const ty = nx;
              const surfSpeed = fw.angularVel * fw.r;
              const vt = ball.vx * tx + ball.vy * ty;
              const spinImpulse = (surfSpeed - vt) * 0.45;
              ball.vx += tx * spinImpulse;
              ball.vy += ty * spinImpulse;
              fw.angularVel -= spinImpulse / Math.max(20, fw.r) * 0.15;
              SoundFX.bounce(Math.abs(vn) + Math.abs(spinImpulse));
            }
          }
        }
      }

      // Vibrating strings (pluck when ball crosses)
      if (state.strings) {
        for (const str of state.strings) {
          const midX = (str.x1 + str.x2) / 2;
          const midY = (str.y1 + str.y2) / 2;
          const halfLen = Math.hypot(str.x2 - str.x1, str.y2 - str.y1) / 2;
          const dist = Math.hypot(ball.x - midX, ball.y - midY);
          if (dist < halfLen && Math.abs((ball.x - str.x1) * (str.y2 - str.y1) - (ball.y - str.y1) * (str.x2 - str.x1)) / (halfLen * 2) < ball.r + 6) {
            if (!str._cooldown || str._cooldown <= 0) {
              str._amp = 14 / (str.tension || 1);
              str._phase = 0;
              str._cooldown = 0.35;
              SoundFX.pluck((str.freq || 330) * (str.tension || 1));
            }
          }
          if (str._cooldown > 0) str._cooldown -= subDt;
        }
      }

      // Monochord assemblies (solid body + vibrating string + movable bridge collider)
      if (state.monochords) {
        for (const mc of state.monochords) {
          const impact = resolveCircleOBB(ball, { ...mc, restitution: 0.75, friction: 0.02 });
          if (impact > 40) {
            mc._amp = 12;
            mc._phase = 0;
            SoundFX.pluck(330 / (mc.bridgeRatio ?? 0.5));
          }

          // Physical collision with the movable bridge support on top of the monochord
          const ratio = mc.bridgeRatio ?? 0.5;
          const strStart = -mc.w / 2 + 16;
          const strEnd = mc.w / 2 - 10;
          const localBX = strStart + (strEnd - strStart) * ratio;
          const localBY = -mc.h / 2 - 5;
          const cos = Math.cos(mc.angle);
          const sin = Math.sin(mc.angle);
          const bx = mc.x + localBX * cos - localBY * sin;
          const by = mc.y + localBX * sin + localBY * cos;
          const bImpact = resolveCircleOBB(ball, { x: bx, y: by, w: 14, h: 10, angle: mc.angle, restitution: 0.85, friction: 0.01 });
          if (bImpact > 30) {
            mc._amp = 10;
            mc._phase = 0;
            SoundFX.bounce(bImpact);
          }
        }
      }

      // Player-placed items
      for (const item of state.placedItems) {
        if (item.kind === "plank" || item.kind === "bouncyPlank") {
          const impact = resolveCircleOBB(ball, item);
          if (impact > 60) {
            SoundFX.bounce(impact);
            item._flash = 1;
          }
        } else if (item.kind === "bumper") {
          const hit = resolveCircleCircle(ball, item);
          if (hit) {
            SoundFX.bumper();
            item._flash = 1;
          }
        }
      }

      // Hazards
      for (const haz of state.hazards) {
        const hit = resolveCircleOBB(ball, { ...haz, restitution: 0.2, friction: 0 });
        if (hit !== false) {
          state.status = "failed";
          state.failReason = "Hit a hazard!";
          SoundFX.shatter();
          return;
        }
      }

      // Collectible stars
      for (const star of state.stars) {
        if (!star.collected) {
          const dist = Math.hypot(ball.x - star.x, ball.y - star.y);
          if (dist < ball.r + 16) {
            star.collected = true;
            SoundFX.star();
          }
        }
      }

      // Goal portal
      const goalDist = Math.hypot(ball.x - state.goal.x, ball.y - state.goal.y);
      if (goalDist < ball.r + state.goal.r - 4) {
        state.status = "won";
        SoundFX.win();
        return;
      }

      // Fell off bottom
      if (ball.y - ball.r > WORLD_H + 30) {
        state.status = "failed";
        state.failReason = "Orb fell out of bounds!";
        SoundFX.shatter();
        return;
      }
    }
  }

  return {
    WORLD_W,
    WORLD_H,
    step,
  };
})();

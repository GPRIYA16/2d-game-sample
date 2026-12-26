// Five playable puzzle levels for Kinetic Lab
const LEVELS = [
  {
    id: 1,
    name: "First Bounce",
    hint: "Practice Lab (Calm): Slide the monochord bridge to 1:2 (0.50), pluck strings [P], or place a plank & Launch!",
    spawn: { x: 160, y: 110, vx: 40, vy: 0 },
    goal: { x: 780, y: 450, r: 28 },
    inventory: [
      { kind: "plank", label: "Plank", count: 2 },
    ],
    walls: [
      { x: 160, y: 540, w: 220, h: 24, angle: 0, restitution: 0.5 },
      { x: 780, y: 520, w: 220, h: 24, angle: 0, restitution: 0.5 },
    ],
    hazards: [],
    boostZones: [],
    flywheels: [
      { x: 240, y: 260, r: 95, speed: 0.55 },
      { x: 700, y: 240, r: 115, speed: -0.4 },
    ],
    bridges: [
      { baseX: 470, baseY: 460, w: 130, h: 18, baseAngle: 0, axis: "y", range: 35, speed: 1.4, restitution: 0.6 },
    ],
    strings: [
      { x1: 280, y1: 170, x2: 430, y2: 330, freq: 262, tension: 0.9 },
      { x1: 580, y1: 160, x2: 720, y2: 240, freq: 392, tension: 1.25 },
      { x1: 210, y1: 390, x2: 360, y2: 390, freq: 330, tension: 1.0 },
    ],
    monochords: [
      { x: 520, y: 240, w: 160, h: 22, angle: 0.15, bridgeRatio: 0.25, targetRatio: 0.5, targetLabel: "1:2" },
    ],
    monochords: [
      { x: 240, y: 180, w: 140, h: 22, angle: 0.2, bridgeRatio: 0.6, targetRatio: 0.25, targetLabel: "1:4" },
      { x: 500, y: 190, w: 140, h: 22, angle: -0.15, bridgeRatio: 0.3, targetRatio: 0.667, targetLabel: "2:3" },
      { x: 740, y: 260, w: 140, h: 22, angle: 0.1, bridgeRatio: 0.4, targetRatio: 0.75, targetLabel: "3:4" },
    ],
    stars: [
      { x: 380, y: 310 },
      { x: 560, y: 270 },
      { x: 710, y: 370 },
    ],
  },
  {
    id: 2,
    name: "Ricochet Alley",
    hint: "90s Timer! Align the monochord (1:3), watch the fading portal, and counter torque spikes.",
    timeLimit: 90,
    changingTargetVisibility: true,
    spawn: { x: 140, y: 100, vx: 60, vy: 0 },
    goal: { x: 810, y: 190, r: 28 },
    inventory: [
      { kind: "plank", label: "Plank", count: 2 },
      { kind: "bumper", label: "Bumper", count: 1 },
    ],
    walls: [
      { x: 480, y: 390, w: 26, h: 320, angle: 0, restitution: 0.6 },
      { x: 810, y: 260, w: 180, h: 22, angle: 0, restitution: 0.5 },
    ],
    hazards: [],
    boostZones: [],
    flywheels: [
      { x: 240, y: 260, r: 95, speed: 0.55 },
      { x: 700, y: 240, r: 115, speed: -0.4 },
    ],
    bridges: [
      { baseX: 470, baseY: 460, w: 130, h: 18, baseAngle: 0, axis: "y", range: 35, speed: 1.4, restitution: 0.6 },
    ],
    strings: [
      { x1: 280, y1: 170, x2: 430, y2: 330, freq: 262, tension: 0.9 },
      { x1: 580, y1: 160, x2: 720, y2: 240, freq: 392, tension: 1.25 },
      { x1: 210, y1: 390, x2: 360, y2: 390, freq: 330, tension: 1.0 },
    ],
    monochords: [
      { x: 520, y: 240, w: 160, h: 22, angle: 0.15, bridgeRatio: 0.25, targetRatio: 0.5, targetLabel: "1:2" },
    ],
    monochords: [
      { x: 240, y: 180, w: 140, h: 22, angle: 0.2, bridgeRatio: 0.6, targetRatio: 0.25, targetLabel: "1:4" },
      { x: 500, y: 190, w: 140, h: 22, angle: -0.15, bridgeRatio: 0.3, targetRatio: 0.667, targetLabel: "2:3" },
      { x: 740, y: 260, w: 140, h: 22, angle: 0.1, bridgeRatio: 0.4, targetRatio: 0.75, targetLabel: "3:4" },
    ],
    stars: [
      { x: 280, y: 340 },
      { x: 480, y: 170 },
      { x: 680, y: 180 },
    ],
  },
  {
    id: 3,
    name: "Updraft Canyon",
    hint: "Align both monochord assemblies (1:3 & 2:3), use the updraft, and watch the synchronized flywheels!",
    spawn: { x: 130, y: 140, vx: 50, vy: 0 },
    goal: { x: 820, y: 150, r: 28 },
    inventory: [
      { kind: "plank", label: "Plank", count: 2 },
      { kind: "bouncyPlank", label: "Bouncy Plank", count: 1 },
    ],
    walls: [
      { x: 150, y: 470, w: 220, h: 24, angle: 0, restitution: 0.5 },
      { x: 810, y: 230, w: 200, h: 24, angle: 0, restitution: 0.5 },
      { x: 640, y: 410, w: 24, h: 240, angle: 0, restitution: 0.5 },
    ],
    hazards: [],
    boostZones: [
      { x: 480, y: 340, w: 110, h: 320, fx: 80, fy: -1950 },
    ],
    flywheels: [
      { x: 360, y: 300, r: 105, speed: 0.85 },
      { x: 600, y: 300, r: 105, speed: -0.85 },
    ],
    bridges: [
      { baseX: 290, baseY: 420, w: 115, h: 18, baseAngle: 0, axis: "x", range: 45, speed: 1.4, restitution: 0.6 },
      { baseX: 700, baseY: 320, w: 110, h: 18, baseAngle: -0.2, axis: "y", range: 40, speed: 1.6, restitution: 0.65 },
    ],
    monochords: [
      { x: 260, y: 230, w: 150, h: 22, angle: 0.12, bridgeRatio: 0.7, targetRatio: 0.333, targetLabel: "1:3" },
      { x: 660, y: 180, w: 150, h: 22, angle: -0.1, bridgeRatio: 0.25, targetRatio: 0.667, targetLabel: "2:3" },
    ],
    strings: [
      { x1: 180, y1: 180, x2: 320, y2: 330, freq: 262, tension: 0.9 },
      { x1: 420, y1: 150, x2: 540, y2: 150, freq: 392, tension: 1.2 },
      { x1: 580, y1: 380, x2: 740, y2: 450, freq: 440, tension: 1.35 },
    ],
    monochords: [
      { x: 240, y: 180, w: 140, h: 22, angle: 0.2, bridgeRatio: 0.6, targetRatio: 0.25, targetLabel: "1:4" },
      { x: 500, y: 190, w: 140, h: 22, angle: -0.15, bridgeRatio: 0.3, targetRatio: 0.667, targetLabel: "2:3" },
      { x: 740, y: 260, w: 140, h: 22, angle: 0.1, bridgeRatio: 0.4, targetRatio: 0.75, targetLabel: "3:4" },
    ],
    stars: [
      { x: 290, y: 380 },
      { x: 480, y: 220 },
      { x: 690, y: 140 },
    ],
  },
  {
    id: 4,
    name: "Laser Gauntlet",
    hint: "60s Countdown! Heavy torque spikes, unstable flywheels & 3 monochord ratios (1:4, 2:3, 3:4).",
    timeLimit: 60,
    fogSpeed: 3.0,
    torqueMultiplier: 1.8,
    unstableFlywheels: true,
    spawn: { x: 150, y: 90, vx: 70, vy: 0 },
    goal: { x: 800, y: 480, r: 28 },
    inventory: [
      { kind: "plank", label: "Plank", count: 3 },
      { kind: "bumper", label: "Bumper", count: 1 },
    ],
    walls: [
      { x: 800, y: 545, w: 200, h: 24, angle: 0, restitution: 0.5 },
    ],
    hazards: [
      { x: 340, y: 280, w: 220, h: 20, angle: 0 },
      { x: 630, y: 370, w: 220, h: 20, angle: -0.25 },
    ],
    boostZones: [],
    flywheels: [
      { x: 340, y: 280, r: 105, speed: -0.6 },
      { x: 640, y: 220, r: 90, speed: 0.65 },
    ],
    bridges: [
      { baseX: 500, baseY: 470, w: 120, h: 18, baseAngle: 0, axis: "y", range: 40, speed: 1.5, restitution: 0.6 },
    ],
    strings: [
      { x1: 200, y1: 180, x2: 200, y2: 380 },
      { x1: 740, y1: 240, x2: 860, y2: 380 },
    ],
    monochords: [
      { x: 240, y: 180, w: 140, h: 22, angle: 0.2, bridgeRatio: 0.6, targetRatio: 0.25, targetLabel: "1:4" },
      { x: 500, y: 190, w: 140, h: 22, angle: -0.15, bridgeRatio: 0.3, targetRatio: 0.667, targetLabel: "2:3" },
      { x: 740, y: 260, w: 140, h: 22, angle: 0.1, bridgeRatio: 0.4, targetRatio: 0.75, targetLabel: "3:4" },
    ],
    stars: [
      { x: 220, y: 220 },
      { x: 490, y: 220 },
      { x: 760, y: 320 },
    ],
  },
  {
    id: 5,
    name: "Kinetic Finale",
    hint: "Final Lab: Align 3 interconnected monochords (1:4, 1:3, 3:4), tame powerful torque spikes & dense fog!",
    timeLimit: 60,
    fogSpeed: 2.5,
    torqueMultiplier: 2.2,
    unstableFlywheels: true,
    spawn: { x: 120, y: 100, vx: 60, vy: 0 },
    goal: { x: 830, y: 140, r: 28 },
    inventory: [
      { kind: "plank", label: "Plank", count: 2 },
      { kind: "bouncyPlank", label: "Bouncy Plank", count: 1 },
      { kind: "bumper", label: "Bumper", count: 2 },
    ],
    walls: [
      { x: 330, y: 310, w: 22, h: 240, angle: 0, restitution: 0.55 },
      { x: 820, y: 220, w: 190, h: 24, angle: 0, restitution: 0.5 },
    ],
    hazards: [
      { x: 480, y: 560, w: 520, h: 22, angle: 0 },
      { x: 630, y: 310, w: 150, h: 20, angle: 0.2 },
    ],
    boostZones: [
      { x: 500, y: 360, w: 100, h: 280, fx: 120, fy: -2000 },
    ],
    flywheels: [
      { x: 220, y: 260, r: 110, speed: 0.5 },
      { x: 500, y: 340, r: 135, speed: -0.75 },
      { x: 770, y: 390, r: 95, speed: 0.6 },
    ],
    bridges: [
      { baseX: 660, baseY: 430, w: 125, h: 18, baseAngle: 0, axis: "x", range: 50, speed: 1.5, restitution: 0.65 },
    ],
    monochords: [
      { x: 210, y: 200, w: 145, h: 22, angle: 0.18, bridgeRatio: 0.65, targetRatio: 0.25, targetLabel: "1:4" },
      { x: 480, y: 150, w: 145, h: 22, angle: 0, bridgeRatio: 0.75, targetRatio: 0.333, targetLabel: "1:3" },
      { x: 740, y: 270, w: 145, h: 22, angle: -0.15, bridgeRatio: 0.3, targetRatio: 0.75, targetLabel: "3:4" },
    ],
    strings: [
      { x1: 350, y1: 140, x2: 460, y2: 240, freq: 262, tension: 0.9 },
      { x1: 680, y1: 100, x2: 680, y2: 230, freq: 392, tension: 1.25 },
      { x1: 180, y1: 360, x2: 320, y2: 440, freq: 523, tension: 1.4 },
    ],
    monochords: [
      { x: 240, y: 180, w: 140, h: 22, angle: 0.2, bridgeRatio: 0.6, targetRatio: 0.25, targetLabel: "1:4" },
      { x: 500, y: 190, w: 140, h: 22, angle: -0.15, bridgeRatio: 0.3, targetRatio: 0.667, targetLabel: "2:3" },
      { x: 740, y: 260, w: 140, h: 22, angle: 0.1, bridgeRatio: 0.4, targetRatio: 0.75, targetLabel: "3:4" },
    ],
    stars: [
      { x: 220, y: 390 },
      { x: 500, y: 210 },
      { x: 710, y: 130 },
    ],
  },
];

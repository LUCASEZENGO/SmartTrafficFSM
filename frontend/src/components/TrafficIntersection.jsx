import React, { useEffect, useRef, useState } from 'react';
import { useFSM } from '../context/FSMContext';
import { useTheme } from '../context/ThemeContext';

// Color maps for signal states
const SIGNAL_COLORS = {
  green:  { on: '#10b981', glow: 'rgba(16,185,129,0.8)', off: '#064e3b' },
  yellow: { on: '#f59e0b', glow: 'rgba(245,158,11,0.8)',  off: '#78350f' },
  red:    { on: '#ef4444', glow: 'rgba(239,68,68,0.8)',   off: '#7f1d1d' },
};

const VEHICLE_TYPES = ['car', 'car', 'car', 'truck', 'bus'];
const VEHICLE_COLORS = ['#475569', '#1e293b', '#065f46', '#92400e', '#581c87', '#134e4a', '#431407'];

function createVehicle(lane, canvasW, canvasH, vehicleRate = 3) {
  const cx = canvasW / 2;
  const cy = canvasH / 2;
  const laneOffset = 16;
  
  let x, y, dx, dy;
  
  switch (lane) {
    case 'north': x = cx + laneOffset; y = -40; dx = 0; dy = 2.5; break;
    case 'south': x = cx - laneOffset; y = canvasH + 40; dx = 0; dy = -2.5; break;
    case 'east':  x = canvasW + 40; y = cy + laneOffset; dx = -2.5; dy = 0; break;
    case 'west':  x = -40; y = cy - laneOffset; dx = 2.5; dy = 0; break;
    default: x = 0; y = 0; dx = 0; dy = 0;
  }

  // Magari ya East au West yanaweza kupinda North au South
  let turn = 'straight';
  if (lane === 'east' || lane === 'west') {
    const turnRand = Math.random();
    if (turnRand < 0.35) {
      turn = 'north';
    } else if (turnRand < 0.7) {
      turn = 'south';
    }
  }

  const base = {
    id: Math.random(),
    lane, x, y, dx, dy, stopped: false, turn
  };

  const prob = Math.random();
  const vehicleRateAdj = 0.0045 * vehicleRate;
  
  if (prob < Math.min(0.035, vehicleRateAdj)) {
    return {
      ...base,
      type: 'ambulance',
      color: '#f8fafc',
      speed: 2.6 + Math.random() * 0.8,
      length: 32, width: 16,
    };
  } else if (prob < Math.min(0.065, vehicleRateAdj * 1.8)) {
    return {
      ...base,
      type: 'police',
      color: '#0f172a', // Dark blue/black
      speed: 2.8 + Math.random() * 0.9,
      length: 28, width: 14,
    };
  } else if (prob < Math.min(0.095, vehicleRateAdj * 2.5)) {
    return {
      ...base,
      type: 'fire_truck',
      color: '#b91c1c', // Fire red
      speed: 2.4 + Math.random() * 0.6,
      length: 44, width: 18,
    };
  } else if (prob < Math.min(0.125, vehicleRateAdj * 3.0)) {
    return {
      ...base,
      type: 'vvip',
      color: '#020617', // Pitch black
      speed: 2.2 + Math.random() * 0.5,
      length: 30, width: 15,
    };
  }
  
  return {
    ...base,
    type: VEHICLE_TYPES[Math.floor(Math.random() * VEHICLE_TYPES.length)],
    color: VEHICLE_COLORS[Math.floor(Math.random() * VEHICLE_COLORS.length)],
    speed: 1.8 + Math.random() * 1.2,
    length: 28 + Math.random() * 10,
    width: 13 + Math.random() * 3,
  };
}

function isNearStopLine(vehicle, canvasW, canvasH) {
  const cx = canvasW / 2;
  const cy = canvasH / 2;
  const stopDist = 65;
  switch (vehicle.lane) {
    case 'north': return vehicle.y > 0 && vehicle.y < cy - stopDist;
    case 'south': return vehicle.y < canvasH && vehicle.y > cy + stopDist;
    case 'east':  return vehicle.x < canvasW && vehicle.x > cx + stopDist;
    case 'west':  return vehicle.x > 0 && vehicle.x < cx - stopDist;
    default: return false;
  }
}

function shouldStop(vehicle, nsSignal, ewSignal, bypass) {
  const priorityTypes = ['ambulance', 'police', 'fire_truck', 'vvip'];
  if (priorityTypes.includes(vehicle.type) && bypass?.active && bypass.lane === vehicle.lane) {
    return false;
  }
  const isNS = vehicle.lane === 'north' || vehicle.lane === 'south';
  const signal = isNS ? nsSignal : ewSignal;
  return signal === 'red' || signal === 'yellow';
}

function isOutOfBounds(vehicle, canvasW, canvasH) {
  return vehicle.x < -100 || vehicle.x > canvasW + 100 ||
         vehicle.y < -100 || vehicle.y > canvasH + 100;
}

function drawRoad(ctx, w, h, theme) {
  const cx = w / 2;
  const cy = h / 2;
  const roadW = 84;
  const curbW = 4;
  
  // 1. Terrain/Grass Background
  ctx.fillStyle = theme === 'dark' ? '#1a2e1a' : '#3f6212'; // Deep green terrain vs brighter grass
  ctx.fillRect(0, 0, w, h);
  
  // Add subtle texture to grass
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  for(let i=0; i<400; i++) {
    ctx.fillRect(Math.random()*w, Math.random()*h, 2, 2);
  }

  // 2. Road Surface (Asphalt)
  ctx.fillStyle = theme === 'dark' ? '#1e293b' : '#334155'; // Darker slate asphalt vs lighter gray
  
  // Vertical Road
  ctx.fillRect(cx - roadW / 2, 0, roadW, h);
  // Horizontal Road
  ctx.fillRect(0, cy - roadW / 2, w, roadW);
  
  // Intersection asphalt
  ctx.fillStyle = theme === 'dark' ? '#242f42' : '#3d4b5f';
  ctx.fillRect(cx - roadW / 2, cy - roadW / 2, roadW, roadW);

  // 3. Curbs (Vizingiti)
  ctx.fillStyle = theme === 'dark' ? '#475569' : '#94a3b8';
  // Vertical curbs
  ctx.fillRect(cx - roadW/2 - curbW, 0, curbW, h);
  ctx.fillRect(cx + roadW/2, 0, curbW, h);
  // Horizontal curbs
  ctx.fillRect(0, cy - roadW/2 - curbW, w, curbW);
  ctx.fillRect(0, cy + roadW/2, w, curbW);

  // 4. Sidewalk Corners (Detailed)
  ctx.fillStyle = theme === 'dark' ? '#334155' : '#cbd5e1';
  const swSize = 40;
  // Top-Left
  roundRect(ctx, 0, 0, cx - roadW/2 - curbW, cy - roadW/2 - curbW, 0); ctx.fill();
  // Top-Right
  roundRect(ctx, cx + roadW/2 + curbW, 0, w, cy - roadW/2 - curbW, 0); ctx.fill();
  // Bottom-Left
  roundRect(ctx, 0, cy + roadW/2 + curbW, cx - roadW/2 - curbW, h, 0); ctx.fill();
  // Bottom-Right
  roundRect(ctx, cx + roadW/2 + curbW, cy + roadW/2 + curbW, w, h, 0); ctx.fill();

  // 5. Center Lines (Double Yellow)
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([]);
  
  // Vertical center lines
  ctx.beginPath();
  ctx.moveTo(cx - 2, 0); ctx.lineTo(cx - 2, cy - roadW/2 - 10);
  ctx.moveTo(cx + 2, 0); ctx.lineTo(cx + 2, cy - roadW/2 - 10);
  ctx.moveTo(cx - 2, cy + roadW/2 + 10); ctx.lineTo(cx - 2, h);
  ctx.moveTo(cx + 2, cy + roadW/2 + 10); ctx.lineTo(cx + 2, h);
  ctx.stroke();

  // Horizontal center lines
  ctx.beginPath();
  ctx.moveTo(0, cy - 2); ctx.lineTo(cx - roadW/2 - 10, cy - 2);
  ctx.moveTo(0, cy + 2); ctx.lineTo(cx - roadW/2 - 10, cy + 2);
  ctx.moveTo(cx + roadW/2 + 10, cy - 2); ctx.lineTo(w, cy - 2);
  ctx.moveTo(cx + roadW/2 + 10, cy + 2); ctx.lineTo(w, cy + 2);
  ctx.stroke();

  // 6. Lane Dividers (Dashed White)
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.setLineDash([8, 12]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  // Lanes
  ctx.moveTo(cx - roadW/4, 0); ctx.lineTo(cx - roadW/4, cy - roadW/2);
  ctx.moveTo(cx + roadW/4, 0); ctx.lineTo(cx + roadW/4, cy - roadW/2);
  ctx.moveTo(cx - roadW/4, cy + roadW/2); ctx.lineTo(cx - roadW/4, h);
  ctx.moveTo(cx + roadW/4, cy + roadW/2); ctx.lineTo(cx + roadW/4, h);
  ctx.stroke();
  ctx.setLineDash([]);

  // 7. Stop Lines (Thick White)
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  // North stop
  ctx.moveTo(cx - roadW/2, cy - roadW/2 - 4); ctx.lineTo(cx, cy - roadW/2 - 4);
  // South stop
  ctx.moveTo(cx, cy + roadW/2 + 4); ctx.lineTo(cx + roadW/2, cy + roadW/2 + 4);
  // East stop
  ctx.moveTo(cx + roadW/2 + 4, cy - roadW/2); ctx.lineTo(cx + roadW/2 + 4, cy);
  // West stop
  ctx.moveTo(cx - roadW/2 - 4, cy); ctx.lineTo(cx - roadW/2 - 4, cy + roadW/2);
  ctx.stroke();

  // 8. Crosswalks (Zebra Stripes)
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  const stripeW = 6, stripeH = 18, stripes = 6;
  const laneG = roadW / stripes;
  
  // North
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(cx - roadW/2 + i*laneG + 2, cy - roadW/2 - 28, stripeW, stripeH);
  }
  // South
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(cx - roadW/2 + i*laneG + 2, cy + roadW/2 + 10, stripeW, stripeH);
  }
  // East
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(cx + roadW/2 + 10, cy - roadW/2 + i*laneG + 2, stripeH, stripeW);
  }
  // West
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(cx - roadW/2 - 28, cy - roadW/2 + i*laneG + 2, stripeH, stripeW);
  }

  // Direction labels
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.font = '900 12px sans-serif';
  ctx.fillText('NORTH', cx, 15);
  ctx.fillText('SOUTH', cx, h - 10);
  ctx.save();
  ctx.translate(15, cy); ctx.rotate(-Math.PI/2); ctx.fillText('WEST', 0, 0); ctx.restore();
  ctx.save();
  ctx.translate(w-15, cy); ctx.rotate(Math.PI/2); ctx.fillText('EAST', 0, 0); ctx.restore();
}

function drawTrafficLight(ctx, x, y, signal, label) {
  const boxW = 24, boxH = 64, r = 8;
  
  // 1. Pole and Mounting
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y + boxH / 2); ctx.lineTo(x, y + boxH / 2 + 15);
  ctx.stroke();
  
  // 2. Housing (Metallic Gradient)
  const grad = ctx.createLinearGradient(x - boxW/2, y, x + boxW/2, y);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.5, '#334155');
  grad.addColorStop(1, '#0f172a');
  
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  roundRect(ctx, x - boxW / 2, y - boxH / 2, boxW, boxH, 6);
  ctx.fill(); ctx.stroke();
  
  // 3. Bulbs (Glass Effect)
  const drawBulb = (by, bCol, active) => {
    // Outer glass/rim
    ctx.fillStyle = active ? bCol.on : bCol.off;
    if (active) {
      // Primary Glow
      ctx.shadowColor = bCol.glow;
      ctx.shadowBlur = 15;
      circle(ctx, x, by, r);
      ctx.fill();
      
      // Secondary Intense Glow
      ctx.shadowBlur = 30;
      circle(ctx, x, by, r - 2);
      ctx.fill();
      
      // Core Shine
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      circle(ctx, x - 2, by - 2, 2);
      ctx.fill();
    } else {
      ctx.shadowBlur = 0;
      circle(ctx, x, by, r);
      ctx.fill();
      // Reflection on dark glass
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      circle(ctx, x - 2, by - 2, 2);
      ctx.fill();
    }
  };

  drawBulb(y - 20, SIGNAL_COLORS.red, signal === 'red');
  drawBulb(y, SIGNAL_COLORS.yellow, signal === 'yellow');
  drawBulb(y + 20, SIGNAL_COLORS.green, signal === 'green');
  
  // 4. Label Badge
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  roundRect(ctx, x - 10, y + boxH/2 + 20, 20, 12, 3);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + boxH / 2 + 29);
}

function drawVehicle(ctx, v) {
  ctx.save();
  
  const isVertical = v.lane === 'north' || v.lane === 'south';
  // Adjust dimensions based on type
  let length = v.length;
  let width = v.width;
  if (v.type === 'ambulance') {
    length *= 1.12;
    width *= 1.06;
  } else if (v.type === 'bus') {
    length *= 1.5;
  } else if (v.type === 'truck') {
    length *= 1.3;
    width *= 1.2;
  }
  
  const vw = isVertical ? width : length;
  const vh = isVertical ? length : width;
  
  ctx.translate(v.x, v.y);

  if (['ambulance', 'police', 'fire_truck', 'vvip'].includes(v.type)) {
    const flash = Math.floor(Date.now() / 150) % 2 === 0;
    const blueFlash = !flash;
    
    // 1. Shadow & Body Base
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, -vw / 2 + 2, -vh / 2 + 2, vw, vh, 5);
    ctx.fill();
    
    const bodyGrad = ctx.createLinearGradient(-vw/2, -vh/2, vw/2, vh/2);
    bodyGrad.addColorStop(0, v.color);
    bodyGrad.addColorStop(1, shadeColor(v.color, -15));
    ctx.fillStyle = bodyGrad;
    roundRect(ctx, -vw / 2, -vh / 2, vw, vh, 5);
    ctx.fill();

    // 2. Specialized Details
    if (v.type === 'ambulance') {
      ctx.fillStyle = '#dc2626'; // Red stripe
      if (isVertical) ctx.fillRect(-vw / 2, -4, vw, 8);
      else ctx.fillRect(-4, -vh / 2, 8, vh);
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+', 0, 4);
    } else if (v.type === 'police') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; // White door/stripes
      if (isVertical) {
        ctx.fillRect(-vw/2, -vh/4, 2, vh/2);
        ctx.fillRect(vw/2 - 2, -vh/4, 2, vh/2);
      } else {
        ctx.fillRect(-vw/4, -vh/2, vw/2, 2);
        ctx.fillRect(-vw/4, vh/2 - 2, vw/2, 2);
      }
    } else if (v.type === 'fire_truck') {
       // Ladder/Storage detail
       ctx.fillStyle = 'rgba(255,255,255,0.2)';
       if (isVertical) ctx.fillRect(-vw/4, -vh/2 + 10, vw/2, vh - 20);
       else ctx.fillRect(-vw/2 + 10, -vh/4, vw - 20, vh/2);
    } else if (v.type === 'vvip') {
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1;
      roundRect(ctx, -vw/2 + 2, -vh/2 + 2, vw - 4, vh - 4, 3);
      ctx.stroke();
    }

    // 3. Flashing Lights (Beacons)
    const drawBeacon = (bx, by, color, active) => {
      ctx.shadowBlur = active ? 12 : 0;
      ctx.shadowColor = color;
      ctx.fillStyle = active ? color : shadeColor(color, -60);
      ctx.fillRect(bx, by, 6, 6);
      ctx.shadowBlur = 0;
    };

    if (v.type === 'vvip') {
      // Small white/blue LED strobes for VVIP
      const vFlash = Math.floor(Date.now() / 80) % 3 === 0;
      drawBeacon(-vw/2, -vh/2, '#ffffff', vFlash);
      drawBeacon(vw/2 - 6, -vh/2, '#3b82f6', !vFlash);
    } else {
      // Standard Red/Blue beacons
      if (isVertical) {
        drawBeacon(-6, -vh/2 - 2, '#ef4444', flash);
        drawBeacon(0, -vh/2 - 2, '#3b82f6', blueFlash);
      } else {
        drawBeacon(-vw/2 - 2, -6, '#ef4444', flash);
        drawBeacon(-vw/2 - 2, 0, '#3b82f6', blueFlash);
      }
    }

    // 4. Windows & Headlights
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    if (isVertical) ctx.fillRect(-vw/2+2, vh/2-10, vw-4, 6);
    else ctx.fillRect(vw/2-10, -vh/2+2, 6, vh-4);

    ctx.fillStyle = '#fde047';
    if (isVertical) {
      ctx.fillRect(-vw/2+2, vh/2-2, 4, 2); ctx.fillRect(vw/2-6, vh/2-2, 4, 2);
    } else {
      ctx.fillRect(vw/2-2, -vh/2+2, 2, 4); ctx.fillRect(vw/2-2, vh/2-6, 2, 4);
    }

    // Turn indicators for emergency/VVIP
    if (v.turn && v.turn !== 'straight' && v.turn !== 'completed') {
      const flashInd = Math.floor(Date.now() / 300) % 2 === 0;
      if (flashInd) {
        ctx.fillStyle = '#f97316';
        ctx.shadowColor = '#f97316';
        ctx.shadowBlur = 6;
        let bx1, by1, bx2, by2;
        if (v.lane === 'east') {
          const sideY = v.turn === 'north' ? -vh / 2 : vh / 2;
          bx1 = -vw / 2 + 2; by1 = sideY + (v.turn === 'north' ? 1 : -3);
          bx2 = vw / 2 - 5;  by2 = sideY + (v.turn === 'north' ? 1 : -3);
        } else if (v.lane === 'west') {
          const sideY = v.turn === 'north' ? -vh / 2 : vh / 2;
          bx1 = vw / 2 - 5;  by1 = sideY + (v.turn === 'north' ? 1 : -3);
          bx2 = -vw / 2 + 2; by2 = sideY + (v.turn === 'north' ? 1 : -3);
        }
        if (bx1 !== undefined) {
          ctx.fillRect(bx1, by1, 3, 2);
          ctx.fillRect(bx2, by2, 3, 2);
        }
        ctx.shadowBlur = 0;
      }
    }
    
    ctx.restore();
    return;
  }
  
  // 1. Wheels (Small black rectangles)
  ctx.fillStyle = '#000000';
  const wheelW = 4, wheelH = 8;
  const wheelOffsetW = vw/2 - 2;
  const wheelOffsetH = vh/2 - 8;
  
  if (isVertical) {
    ctx.fillRect(-wheelOffsetW - 2, -wheelOffsetH, 3, wheelH); // TL
    ctx.fillRect(wheelOffsetW - 1, -wheelOffsetH, 3, wheelH);  // TR
    ctx.fillRect(-wheelOffsetW - 2, wheelOffsetH, 3, wheelH);  // BL
    ctx.fillRect(wheelOffsetW - 1, wheelOffsetH, 3, wheelH);   // BR
  } else {
    ctx.fillRect(-wheelOffsetH, -wheelOffsetW - 2, wheelH, 3); // TL
    ctx.fillRect(wheelOffsetH - wheelH, -wheelOffsetW - 2, wheelH, 3); // TR
    ctx.fillRect(-wheelOffsetH, wheelOffsetW - 1, wheelH, 3);  // BL
    ctx.fillRect(wheelOffsetH - wheelH, wheelOffsetW - 1, wheelH, 3);   // BR
  }

  // 2. Body Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-vw / 2 + 2, -vh / 2 + 2, vw, vh);
  
  // 3. Main Body Body
  const bodyGrad = ctx.createLinearGradient(-vw/2, -vh/2, vw/2, vh/2);
  bodyGrad.addColorStop(0, v.color);
  bodyGrad.addColorStop(1, shadeColor(v.color, -20));
  
  ctx.fillStyle = bodyGrad;
  ctx.shadowColor = v.color + '60';
  ctx.shadowBlur = 4;
  roundRect(ctx, -vw / 2, -vh / 2, vw, vh, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  
  // 4. Windows
  ctx.fillStyle = 'rgba(15, 23, 42, 0.7)'; // Dark tinted glass
  if (v.type === 'bus') {
    // Many side windows for bus
    if (isVertical) {
      for (let i = -vh/2 + 8; i < vh/2 - 8; i += 8) {
        ctx.fillRect(-vw/2 + 2, i, vw - 4, 4);
      }
    } else {
      for (let i = -vw/2 + 8; i < vw/2 - 8; i += 8) {
        ctx.fillRect(i, -vh/2 + 2, 4, vh - 4);
      }
    }
  } else if (v.type === 'truck') {
    // Cabin window only
    if (isVertical) {
      const cy = v.lane === 'north' ? vh/2 - 12 : -vh/2 + 4;
      ctx.fillRect(-vw/2 + 2, cy, vw - 4, 8);
    } else {
      const cx = v.lane === 'west' ? vw/2 - 12 : -vw/2 + 4;
      ctx.fillRect(cx, -vh/2 + 2, 8, vh - 4);
    }
  } else {
    // Normal car windows (Windshield + Back)
    if (isVertical) {
      ctx.fillRect(-vw/2 + 3, vh/2 - 10, vw - 6, 6); // Front
      ctx.fillRect(-vw/2 + 3, -vh/2 + 4, vw - 6, 4);  // Back
    } else {
      ctx.fillRect(vw/2 - 10, -vh/2 + 3, 6, vh - 6); // Front
      ctx.fillRect(-vw/2 + 4, -vh/2 + 3, 4, vh - 6);  // Back
    }
  }
  
  // 5. Headlights (Bright Yellow)
  ctx.fillStyle = '#fde047';
  ctx.shadowColor = '#fef08a';
  ctx.shadowBlur = 8;
  if (isVertical) {
    const hy = v.lane === 'north' ? vh / 2 - 2 : -vh / 2 + 1;
    ctx.fillRect(-vw / 2 + 2, hy - 1, 4, 2);
    ctx.fillRect(vw / 2 - 6, hy - 1, 4, 2);
  } else {
    const hx = v.lane === 'west' ? vw / 2 - 2 : -vw / 2 + 1;
    ctx.fillRect(hx - 1, -vh / 2 + 2, 2, 4);
    ctx.fillRect(hx - 1, vh / 2 - 6, 2, 4);
  }

  // Turn indicators for regular vehicles
  if (v.turn && v.turn !== 'straight' && v.turn !== 'completed') {
    const flashInd = Math.floor(Date.now() / 300) % 2 === 0;
    if (flashInd) {
      ctx.fillStyle = '#f97316';
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 6;
      let bx1, by1, bx2, by2;
      if (v.lane === 'east') {
        const sideY = v.turn === 'north' ? -vh / 2 : vh / 2;
        bx1 = -vw / 2 + 2; by1 = sideY + (v.turn === 'north' ? 1 : -3);
        bx2 = vw / 2 - 5;  by2 = sideY + (v.turn === 'north' ? 1 : -3);
      } else if (v.lane === 'west') {
        const sideY = v.turn === 'north' ? -vh / 2 : vh / 2;
        bx1 = vw / 2 - 5;  by1 = sideY + (v.turn === 'north' ? 1 : -3);
        bx2 = -vw / 2 + 2; by2 = sideY + (v.turn === 'north' ? 1 : -3);
      }
      if (bx1 !== undefined) {
        ctx.fillRect(bx1, by1, 3, 2);
        ctx.fillRect(bx2, by2, 3, 2);
      }
      ctx.shadowBlur = 0;
    }
  }
  
  ctx.restore();
}

// Helper to darken/lighten colors
function shadeColor(color, percent) {
  let R = parseInt(color.substring(1,3),16);
  let G = parseInt(color.substring(3,5),16);
  let B = parseInt(color.substring(5,7),16);
  R = parseInt(R * (100 + percent) / 100);
  G = parseInt(G * (100 + percent) / 100);
  B = parseInt(B * (100 + percent) / 100);
  R = (R<255)?R:255;  
  G = (G<255)?G:255;  
  B = (B<255)?B:255;  
  const RR = ((R.toString(16).length==1)?"0"+R.toString(16):R.toString(16));
  const GG = ((G.toString(16).length==1)?"0"+G.toString(16):G.toString(16));
  const BB = ((B.toString(16).length==1)?"0"+B.toString(16):B.toString(16));
  return "#"+RR+GG+BB;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

const LANES = ['north', 'south', 'east', 'west'];

const TrafficIntersection = () => {
  const canvasRef = useRef(null);
  const vehiclesRef = useRef([]);
  const animRef = useRef(null);
  const { currentState, isRunning, aiSettings, registerCvCanvas, emergencyBypassRef } = useFSM();
  const { theme } = useTheme();
  const [vehicleCount, setVehicleCount] = useState(0);
  const vehicleRateRef = useRef(3);

  useEffect(() => {
    vehicleRateRef.current = aiSettings?.vehicleRate ?? 3;
  }, [aiSettings?.vehicleRate]);

  useEffect(() => {
    const c = canvasRef.current;
    registerCvCanvas?.(c ?? null);
    return () => registerCvCanvas?.(null);
  }, [registerCvCanvas]);

  const nsSignal = currentState?.ns || 'red';
  const ewSignal = currentState?.ew || 'red';
  const nsSignalRef = useRef(nsSignal);
  const ewSignalRef = useRef(ewSignal);
  const isRunningRef = useRef(isRunning);

  useEffect(() => { nsSignalRef.current = nsSignal; }, [nsSignal]);
  useEffect(() => { ewSignalRef.current = ewSignal; }, [ewSignal]);
  useEffect(() => { isRunningRef.current = isRunning; }, [isRunning]);

  const themeRef = useRef(theme);
  useEffect(() => { themeRef.current = theme; }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const roadW = 80;

    // Spawn vehicles periodically
    const spawnInterval = setInterval(() => {
      if (vehiclesRef.current.length < 24) {
        const lane = LANES[Math.floor(Math.random() * LANES.length)];
        vehiclesRef.current.push(createVehicle(lane, w, h, vehicleRateRef.current));
      }
    }, 1200);

    const loop = () => {
      const ns = nsSignalRef.current;
      const ew = ewSignalRef.current;
      const running = isRunningRef.current;

      // Update vehicles
      if (running) {
        vehiclesRef.current = vehiclesRef.current.filter(v => !isOutOfBounds(v, w, h));

        vehiclesRef.current.forEach((v, idx) => {
          const stop = shouldStop(v, ns, ew, emergencyBypassRef.current) && isNearStopLine(v, w, h);
          
          // Check if there's a vehicle ahead (simplified queue logic)
          const ahead = vehiclesRef.current.slice(0, idx).some(other => {
            if (other.lane !== v.lane) return false;
            const dist = Math.hypot(other.x - v.x, other.y - v.y);
            return dist < (v.length + 6);
          });
          
          if (!stop && !ahead) {
            // Cheki kama gari linahitaji kupinda (turn north au south)
            if (v.turn && v.turn !== 'straight' && v.turn !== 'completed') {
              const laneOffset = 16;
              if (v.lane === 'east') {
                if (v.turn === 'north' && v.x <= cx - laneOffset) {
                  v.x = cx - laneOffset;
                  v.dx = 0;
                  v.dy = -2.5;
                  v.lane = 'south';
                  v.turn = 'completed';
                } else if (v.turn === 'south' && v.x <= cx + laneOffset) {
                  v.x = cx + laneOffset;
                  v.dx = 0;
                  v.dy = 2.5;
                  v.lane = 'north';
                  v.turn = 'completed';
                }
              } else if (v.lane === 'west') {
                if (v.turn === 'north' && v.x >= cx - laneOffset) {
                  v.x = cx - laneOffset;
                  v.dx = 0;
                  v.dy = -2.5;
                  v.lane = 'south';
                  v.turn = 'completed';
                } else if (v.turn === 'south' && v.x >= cx + laneOffset) {
                  v.x = cx + laneOffset;
                  v.dx = 0;
                  v.dy = 2.5;
                  v.lane = 'north';
                  v.turn = 'completed';
                }
              }
            }

            v.x += v.dx * v.speed;
            v.y += v.dy * v.speed;
          }
        });
      }

      // Draw
      drawRoad(ctx, w, h, themeRef.current);

      // Traffic lights positions
      const tlPositions = [
        { x: cx - roadW / 2 - 22, y: cy - roadW / 2 - 22, signal: ns, label: 'NS' },
        { x: cx + roadW / 2 + 22, y: cy + roadW / 2 + 22, signal: ns, label: 'NS' },
        { x: cx + roadW / 2 + 22, y: cy - roadW / 2 - 22, signal: ew, label: 'EW' },
        { x: cx - roadW / 2 - 22, y: cy + roadW / 2 + 22, signal: ew, label: 'EW' },
      ];
      tlPositions.forEach(tl => drawTrafficLight(ctx, tl.x, tl.y, tl.signal, tl.label));

      // Draw vehicles
      vehiclesRef.current.forEach(v => drawVehicle(ctx, v));

      setVehicleCount(vehiclesRef.current.length);
      animRef.current = requestAnimationFrame(loop);
    };

    animRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animRef.current);
      clearInterval(spawnInterval);
    };
  }, []);

  return (
    <div className="relative w-full">
      <canvas
        ref={canvasRef}
        width={520}
        height={520}
        className="w-full rounded-2xl border border-white/10"
        style={{ maxWidth: '520px', display: 'block', margin: '0 auto' }}
      />
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-3">
        <span className="glass px-3 py-1 rounded-full text-xs font-mono border border-white/10">
          🚗 {vehicleCount} vehicles
        </span>
        <span className={`glass px-3 py-1 rounded-full text-xs font-mono border ${nsSignal === 'green' ? 'border-emerald-500/50 text-emerald-400' : nsSignal === 'yellow' ? 'border-yellow-500/50 text-yellow-400' : 'border-red-500/50 text-red-400'}`}>
          NS: {nsSignal.toUpperCase()}
        </span>
        <span className={`glass px-3 py-1 rounded-full text-xs font-mono border ${ewSignal === 'green' ? 'border-emerald-500/50 text-emerald-400' : ewSignal === 'yellow' ? 'border-yellow-500/50 text-yellow-400' : 'border-red-500/50 text-red-400'}`}>
          EW: {ewSignal.toUpperCase()}
        </span>
      </div>
    </div>
  );
};

export default TrafficIntersection;

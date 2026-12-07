// Harbour Lights — input.js: keyboard and mouse, turned into one small
// intent object per frame. The game never reads KeyboardEvent directly;
// it reads this, so scripted play-tests can drive the same intents.

import { CONTROLS } from './config.js';

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    moveX: 0, moveY: 0,
    sprint: false,
    passPressed: false,     // edge-triggered: true for one frame
    shootPressed: false,
    switchPressed: false,
    startPressed: false,
    restartPressed: false,
    mouse: { x: 0, y: 0, down: false, clicked: false, inside: false },
  };

  const has = (list) => list.some((c) => input.keys.has(c));

  function recompute() {
    input.moveX = (has(CONTROLS.moveRight) ? 1 : 0) - (has(CONTROLS.moveLeft) ? 1 : 0);
    input.moveY = (has(CONTROLS.moveDown) ? 1 : 0) - (has(CONTROLS.moveUp) ? 1 : 0);
    if (input.moveX !== 0 && input.moveY !== 0) {
      input.moveX *= Math.SQRT1_2;
      input.moveY *= Math.SQRT1_2;
    }
    input.sprint = has(CONTROLS.sprint);
  }

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    input.keys.add(e.code);
    if (has(CONTROLS.pass)) input.passPressed = true;
    if (has(CONTROLS.shoot)) input.shootPressed = true;
    if (has(CONTROLS.switchPlayer)) input.switchPressed = true;
    if (has(CONTROLS.start)) input.startPressed = true;
    if (has(CONTROLS.restart)) input.restartPressed = true;
    recompute();
  }

  function onKeyUp(e) {
    input.keys.delete(e.code);
    recompute();
  }

  function mousePos(e) {
    const rect = canvas.getBoundingClientRect();
    // Canvas is letterboxed by CSS; map the pointer into logical pitch units.
    const scale = Math.min(rect.width / 960, rect.height / 600);
    const ox = (rect.width - 960 * scale) / 2;
    const oy = (rect.height - 600 * scale) / 2;
    return {
      x: (e.clientX - rect.left - ox) / scale,
      y: (e.clientY - rect.top - oy) / scale,
    };
  }

  function onMouseMove(e) {
    const p = mousePos(e);
    input.mouse.x = p.x; input.mouse.y = p.y; input.mouse.inside = true;
  }

  function onMouseDown(e) {
    const p = mousePos(e);
    input.mouse.x = p.x; input.mouse.y = p.y;
    input.mouse.down = true; input.mouse.clicked = true;
  }

  function onMouseUp() { input.mouse.down = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  // Edge-triggered intents are consumed by the game loop once per frame.
  input.consumeEdges = () => {
    const edges = {
      pass: input.passPressed,
      shoot: input.shootPressed,
      switchPlayer: input.switchPressed,
      start: input.startPressed,
      restart: input.restartPressed,
      click: input.mouse.clicked,
      clickX: input.mouse.x,
      clickY: input.mouse.y,
    };
    input.passPressed = false;
    input.shootPressed = false;
    input.switchPressed = false;
    input.startPressed = false;
    input.restartPressed = false;
    input.mouse.clicked = false;
    return edges;
  };

  return input;
}

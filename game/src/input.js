// Keyboard and mouse for Ember Isle: WASD/arrows to move, E to gather, Space
// to swing the spear, C for crafting, 1–6 for the hotbar, M to mute, P to
// pause, Enter to start or restart. One clear job: own input, nothing else.

/** Fresh input state, bound to a canvas and a window. */
export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(), // keys pressed since the last frame (edge-triggered)
    mouse: { x: 0, y: 0, clicked: false, down: false },
    anyKey: false,
  };

  const onKeyDown = (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) {
      input.keys.add(k);
      input.pressed.add(k);
    }
    input.anyKey = true;
  };
  const onKeyUp = (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    input.keys.delete(k);
  };
  const onMouseMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
  };
  const onMouseDown = (e) => {
    onMouseMove(e);
    input.mouse.down = true;
    input.mouse.clicked = true;
  };
  const onMouseUp = () => {
    input.mouse.down = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  return input;
}

/** Was a key pressed since the last frame? (edge-triggered, one-shot). */
export function wasPressed(input, key) {
  return input.pressed.has(key);
}

/** Clear the edge-triggered sets at the end of a frame. */
export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
  input.anyKey = false;
}

/** The movement direction from WASD/arrows, as a unit-ish vector. */
export function moveVector(input) {
  let dx = 0;
  let dy = 0;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) dx -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) dx += 1;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) dy -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) dy += 1;
  return { dx, dy };
}

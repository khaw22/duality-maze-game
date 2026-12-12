// input.js — keyboard, on-screen D-pad and pointer swipe for DUALITY.
// Everything funnels into the same callbacks the game loop consumes:
// onMove(dirName), onUndo(), onRestart(), onToggleMute(), onConfirm().

const KEY_TO_DIR = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

export function bindKeyboard(callbacks) {
  window.addEventListener('keydown', (event) => {
    const dir = KEY_TO_DIR[event.code];
    if (dir) {
      event.preventDefault();
      callbacks.onMove(dir);
      return;
    }
    if (event.code === 'KeyZ') callbacks.onUndo();
    else if (event.code === 'KeyR') callbacks.onRestart();
    else if (event.code === 'KeyM') callbacks.onToggleMute();
    else if (event.code === 'Enter' || event.code === 'Space') callbacks.onConfirm();
  });
}

export function bindDpad(root, callbacks) {
  root.querySelectorAll('[data-dir]').forEach((button) => {
    const dir = button.getAttribute('data-dir');
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      callbacks.onMove(dir);
    });
  });
}

export function bindSwipe(element, callbacks) {
  let startX = null;
  let startY = null;
  element.addEventListener('pointerdown', (event) => {
    startX = event.clientX;
    startY = event.clientY;
  });
  element.addEventListener('pointerup', (event) => {
    if (startX === null || startY === null) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    startX = null;
    startY = null;
    const threshold = 24;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return;
    if (Math.abs(dx) > Math.abs(dy)) callbacks.onMove(dx > 0 ? 'right' : 'left');
    else callbacks.onMove(dy > 0 ? 'down' : 'up');
  });
  element.addEventListener('pointercancel', () => {
    startX = null;
    startY = null;
  });
}

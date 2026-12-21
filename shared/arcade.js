// Things every game in the arcade gets (the lobby turns them on):
//  1. No getting stuck zoomed in on phones and iPads.
//  2. A way back to the arcade, which saves your stuff first.
//
// A game that keeps progress calls onSave(fn) with a function that saves right away,
// and can call setLeaveNote('...') to say what happens if you leave.

const savers = [];
let leaveNote = '';

export function onSave(fn) { savers.push(fn); }
export function setLeaveNote(text) { leaveNote = text; }
export function saveNow() { for (const fn of savers) { try { fn(); } catch (e) { console.warn('save failed', e); } } }

// Save when the page is closed, hidden or switched away from (phones do this a lot).
addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });

// ---------- 1. No accidental zooming ----------
// Phones zoom in when you double-tap, pinch, or tap a small text box, and then the
// game no longer fits. Games have their own zoom (like pinching the town), so the
// page itself should stay at normal size.
const meta = document.querySelector('meta[name=viewport]') || Object.assign(document.head.appendChild(document.createElement('meta')), { name: 'viewport' });
const VIEWPORT = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
meta.setAttribute('content', VIEWPORT);
// Safari's pinch-to-zoom on the page (the game's own pinch still works: it uses touch events)
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
// (double-tap zoom is turned off in style.css with touch-action: manipulation, which keeps fast taps working)
// If the page got zoomed anyway (like after typing in a box), snap it back.
export function resetZoom() {
  if (!window.visualViewport || visualViewport.scale <= 1.01) return;
  meta.setAttribute('content', VIEWPORT.replace('maximum-scale=1', 'maximum-scale=1.0001'));
  requestAnimationFrame(() => meta.setAttribute('content', VIEWPORT));
}
document.addEventListener('focusout', e => { if (e.target.matches?.('input, textarea, select')) setTimeout(resetZoom, 60); });
window.visualViewport?.addEventListener('resize', () => setTimeout(resetZoom, 400));

// ---------- 2. Back to the arcade ----------
export function goToArcade() {
  if (document.getElementById('leave-box')) return;
  const box = document.createElement('div');
  box.id = 'leave-box';
  box.innerHTML = `
    <div class="leave-card">
      <h2>🏠 Back to the arcade?</h2>
      <p>${savers.length ? '💾 Your progress is saved on this device. Come back any time!' : ''} ${typeof leaveNote === 'function' ? leaveNote() : leaveNote}</p>
      <div class="leave-row">
        <button id="leave-stay" class="no">Keep playing</button>
        <button id="leave-go">🏠 Go to the arcade</button>
      </div>
    </div>`;
  document.body.appendChild(box);
  box.querySelector('#leave-stay').onclick = () => box.remove();
  box.querySelector('#leave-go').onclick = () => {
    saveNow();
    box.querySelector('p').textContent = '💾 Saved! See you soon…';
    setTimeout(() => { location.href = new URL('../../', location.href).href; }, 250);
  };
}

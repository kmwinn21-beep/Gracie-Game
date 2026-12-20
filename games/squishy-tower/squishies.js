// Drawings of the squishies.
let uid = 0;

// A round, squishy Needoh with a shiny spot and a happy face.
export function needohSVG([light, dark]) {
  const id = 'n' + uid++;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs><radialGradient id="${id}" cx="35%" cy="30%" r="80%">
      <stop offset="0" stop-color="#fff"/><stop offset="0.3" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
    </radialGradient></defs>
    <ellipse cx="50" cy="58" rx="45" ry="39" fill="url(#${id})"/>
    <circle cx="38" cy="56" r="4.5" fill="#2b2b2b"/><circle cx="62" cy="56" r="4.5" fill="#2b2b2b"/>
    <path d="M43 67 Q50 74 57 67" stroke="#2b2b2b" stroke-width="3" fill="none" stroke-linecap="round"/>
    <ellipse cx="29" cy="66" rx="6" ry="3.5" fill="#ff8fab" opacity="0.7"/>
    <ellipse cx="71" cy="66" rx="6" ry="3.5" fill="#ff8fab" opacity="0.7"/>
  </svg>`;
}

// A puffy dumpling squishy with pleats on top.
export function dumplingSVG() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M6 72 Q6 30 50 24 Q94 30 94 72 Q50 86 6 72Z" fill="#fff8ec" stroke="#e0cba4" stroke-width="3"/>
    <path d="M28 36 Q33 44 31 52 M40 29 Q43 39 42 48 M60 29 Q57 39 58 48 M72 36 Q67 44 69 52"
      stroke="#e0cba4" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="40" cy="62" r="4" fill="#2b2b2b"/><circle cx="60" cy="62" r="4" fill="#2b2b2b"/>
    <path d="M45 69 Q50 74 55 69" stroke="#2b2b2b" stroke-width="3" fill="none" stroke-linecap="round"/>
    <ellipse cx="31" cy="70" rx="5.5" ry="3" fill="#ff8fab" opacity="0.7"/>
    <ellipse cx="69" cy="70" rx="5.5" ry="3" fill="#ff8fab" opacity="0.7"/>
  </svg>`;
}

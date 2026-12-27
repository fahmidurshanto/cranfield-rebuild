// Gold geometric motif from the client sample, shared by the login
// brand panel and the portal shell hero band.

export function CornerMotif({ className }: { className: string }) {
  const grid = [0, 150, 300, 450, 600];
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 600 600" fill="none">
      {/* Subtle navy geometric shades */}
      <polygon points="300,0 600,0 600,150 450,300 300,150" fill="#1b3a5c" opacity="0.45" />
      <polygon points="0,300 150,150 300,300 150,450 0,450" fill="#16324f" opacity="0.35" />
      <polygon points="450,450 600,300 600,600 450,600" fill="#1b3a5c" opacity="0.3" />
      <rect x="82" y="332" width="86" height="86" fill="#24486e" opacity="0.35" />
      {/* Thin blue grid */}
      {grid.map((v) => (
        <g key={v} stroke="#7d9bbd" strokeWidth="1" opacity="0.28">
          <line x1={v} y1="0" x2={v} y2="600" />
          <line x1="0" y1={v} x2="600" y2={v} />
        </g>
      ))}
      {/* Faint diagonals in outer cells */}
      <g stroke="#7d9bbd" strokeWidth="1" opacity="0.35">
        <line x1="150" y1="300" x2="300" y2="150" />
        <line x1="450" y1="450" x2="600" y2="600" />
        <line x1="0" y1="150" x2="150" y2="300" />
      </g>
      {/* Gold axes through the motif centre */}
      <g stroke="#c9a24d" strokeWidth="1.4" opacity="0.85">
        <line x1="150" y1="300" x2="600" y2="300" />
        <line x1="300" y1="0" x2="300" y2="450" />
        <line x1="300" y1="300" x2="600" y2="0" />
      </g>
      {/* Interlocking quarter-circle arcs: one circle per cell around centre */}
      <g stroke="#c9a24d" strokeWidth="1.4" opacity="0.9">
        <ellipse cx="300" cy="300" rx="150" ry="64" />
        <ellipse cx="300" cy="300" rx="64" ry="150" />
      </g>
    </svg>
  );
}

export function LeftEdgeMotif({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 360 560" fill="none">
      {/* Chevron/triangle shades clipped by the panel left edge */}
      <polygon points="0,70 120,190 0,310" fill="#24486e" opacity="0.38" />
      <polygon points="0,330 110,440 0,550" fill="#1b3a5c" opacity="0.34" />
      <polygon points="70,280 250,90 250,280" fill="#16324f" opacity="0.3" />
      <polygon points="70,280 250,280 250,500" fill="#132c4a" opacity="0.28" />
      {/* Vertical + horizontal axes through the motif centre */}
      <g stroke="#7d9bbd" strokeWidth="1.2" opacity="0.5">
        <line x1="250" y1="30" x2="250" y2="530" />
        <line x1="0" y1="280" x2="340" y2="280" />
      </g>
      {/* Faint blue diagonals forming the chevrons */}
      <g stroke="#8fb0d4" strokeWidth="1.2" opacity="0.55">
        <line x1="0" y1="60" x2="250" y2="280" />
        <line x1="90" y1="70" x2="250" y2="215" />
        <line x1="0" y1="280" x2="250" y2="500" />
        <line x1="70" y1="280" x2="250" y2="90" />
      </g>
      {/* Small quarter arc sweeping into the vertical axis, as in the sample */}
      <path d="M250 500 Q 320 400 345 360" stroke="#8fb0d4" strokeWidth="1.2" opacity="0.45" />
    </svg>
  );
}

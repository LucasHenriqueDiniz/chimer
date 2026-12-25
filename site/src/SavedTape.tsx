/** The tape the program keeps a person's own sounds on, turning. */
export function SavedTape({ label }: { label: string }) {
  return (
    <svg viewBox="0 0 300 200" className="saved-tape" role="img" aria-label={label}>
      <rect x="4" y="4" width="292" height="186" rx="24" fill="#221436" />
      <path d="M4 160h292v6a24 24 0 0 1-24 24H28a24 24 0 0 1-24-24z" fill="#0f0820" />
      <rect x="26" y="24" width="248" height="112" rx="14" fill="#c9301c" />
      <path d="M26 38a14 14 0 0 1 14-14h220a14 14 0 0 1 14 14v20H26z" fill="#fff3dc" />
      <text x="150" y="48" textAnchor="middle" fontWeight="800" fontSize="17" fill="#221436">{label}</text>
      <rect x="58" y="72" width="184" height="54" rx="27" fill="#221436" />
      {[90, 210].map((x) => (
        <g key={x} className="reel">
          <circle cx={x} cy="99" r="21" fill="#6a35e0" />
          <circle cx={x} cy="99" r="15" fill="none" stroke="#fff3dc" strokeWidth="8" strokeDasharray="7.854 7.854" />
        </g>
      ))}
      <path d="M124 99h52" stroke="#ffc94d" strokeWidth="9" strokeLinecap="round" strokeDasharray="0.100 17.300" />
      <path d="M78 190l13-28h118l13 28z" fill="#fff3dc" opacity="0.25" />
    </svg>
  );
}

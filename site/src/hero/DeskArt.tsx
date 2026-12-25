/**
 * The things on the desk in option 1. Each is drawn in a 120 x 120 box, and the
 * parts that move carry a class that desk.css animates while its sound plays.
 */
const INK = '#2a1b17';

export function BinArt() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <g className="bin-paper">
        <path d="M44 34l9-8 12 3 5 11-7 10-13-1z" fill="#fff8ea" />
        <path d="M53 26l3 12 14 2M56 38l-6 11" stroke="#d9c7a6" strokeWidth="2.4" fill="none" />
      </g>
      <g className="bin-paper is-late">
        <path d="M66 38l8-7 11 4 2 10-9 7-10-3z" fill="#ffe9bd" />
        <path d="M74 31l2 11 11 3" stroke="#d3b67d" strokeWidth="2.4" fill="none" />
      </g>
      <path d="M25 46h70l-8 60a10 10 0 0 1-10 9H43a10 10 0 0 1-10-9z" fill="#3aa76d" />
      <path d="M78 46h17l-8 60a10 10 0 0 1-10 9h-9z" fill="#2a8855" />
      <path d="M44 58l4 45M60 58v45M76 58l-4 45" stroke="#d8f5e3" strokeWidth="6" strokeLinecap="round" />
      <g className="bin-lid">
        <rect x="19" y="36" width="82" height="13" rx="6.5" fill="#1f6f43" />
        <path d="M49 36v-3a7 7 0 0 1 7-7h8a7 7 0 0 1 7 7v3" fill="none" stroke="#1f6f43" strokeWidth="7" />
      </g>
    </svg>
  );
}

export function BellArt() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <g className="bell-lines" stroke="#fff4c9" strokeWidth="6" strokeLinecap="round">
        <path d="M18 40L8 32M24 24l-6-11M102 40l10-8M96 24l6-11" />
      </g>
      <g className="bell-knob">
        <rect x="54" y="25" width="12" height="16" rx="4" fill="#8d5a00" />
        <rect x="45" y="18" width="30" height="13" rx="6.5" fill="#ffdf7e" />
      </g>
      <g className="bell-dome">
        <path d="M18 92a42 46 0 0 1 84 0z" fill="#ffbe1f" />
        <path d="M74 50a42 46 0 0 1 28 42H82c2-18-1-32-8-42z" fill="#e69a00" />
        <path d="M32 78c2-13 9-21 18-24" stroke="#fff2c4" strokeWidth="7" strokeLinecap="round" fill="none" />
      </g>
      <rect x="10" y="92" width="100" height="19" rx="9.5" fill={INK} />
    </svg>
  );
}

export function ErrorArt() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle className="error-glow" cx="60" cy="56" r="54" fill="#ff3b30" />
      <path d="M12 96l8-14h80l8 14v9a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10z" fill={INK} />
      <g className="error-cap">
        <path d="M20 84V60a40 40 0 0 1 80 0v24a5 5 0 0 1-5 5H25a5 5 0 0 1-5-5z" fill="#e02b22" />
        <path d="M76 23a40 40 0 0 1 24 37v24a5 5 0 0 1-5 5H80c5-24 4-48-4-66z" fill="#b01a14" />
        <path d="M46 45l28 28M74 45L46 73" stroke="#fff" strokeWidth="12" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function WarnArt() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <rect x="22" y="101" width="76" height="14" rx="7" fill={INK} />
      <rect x="54" y="84" width="12" height="22" fill="#6b4a3a" />
      <g className="warn-sign">
        <path d="M51 14a10 10 0 0 1 18 0l38 68a10 10 0 0 1-9 15H22a10 10 0 0 1-9-15z" fill="#ffd21f" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <rect x="54" y="35" width="12" height="32" rx="6" fill={INK} />
        <circle cx="60" cy="80" r="7" fill={INK} />
      </g>
    </svg>
  );
}

export function BlindArt() {
  return (
    <svg viewBox="0 0 160 170" aria-hidden="true">
      <rect x="4" y="4" width="152" height="150" rx="16" fill="#fff6e4" />
      <clipPath id="pane"><rect x="15" y="15" width="130" height="128" rx="8" /></clipPath>
      <g clipPath="url(#pane)">
        <rect x="15" y="15" width="130" height="128" fill="#8fdcff" />
        <circle cx="113" cy="48" r="17" fill="#fff0a3" />
        <path d="M15 118c22-26 46-26 66-8 18-20 40-20 64-2v40H15z" fill="#4fbf6b" />
        <path d="M15 130c34-14 72-12 130 4v14H15z" fill="#2f9a50" />
        <g className="blind-slats">
          <rect x="15" y="15" width="130" height="130" fill="#ff8a5c" />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x="15" y={36 + i * 26} width="130" height="5" fill="#d9623a" />
          ))}
        </g>
      </g>
      <rect x="10" y="10" width="140" height="17" rx="8.5" fill="#d9623a" />
      <path className="blind-cord" d="M132 26v44" stroke="#d9623a" strokeWidth="4" strokeLinecap="round" />
      <rect x="0" y="150" width="160" height="17" rx="8.5" fill="#f3d9b0" />
    </svg>
  );
}

export function SpeakerArt() {
  return (
    <svg viewBox="0 0 70 130" aria-hidden="true">
      <rect x="3" y="3" width="64" height="122" rx="16" fill={INK} />
      <circle cx="35" cy="32" r="13" fill="#6b4a42" />
      <circle cx="35" cy="32" r="6" fill="#d9b9a4" />
      <circle cx="35" cy="84" r="25" fill="#6b4a42" />
      <g className="cone">
        <circle cx="35" cy="84" r="18" fill="#d9b9a4" />
        <circle cx="35" cy="84" r="8" fill={INK} />
      </g>
    </svg>
  );
}

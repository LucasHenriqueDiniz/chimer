import styles from "./BigTape.module.css";

/** The tape the sounds are kept on: turning while it waits for the first ones, or chewed up. */
export function BigTape({ chewed = false }: { chewed?: boolean }) {
  return (
    <svg viewBox="0 0 520 210" aria-hidden="true" className={chewed ? styles.chewed : styles.waiting}>
      {chewed && (
        <path
          className={styles.loose}
          d="M176 176c-30 40-96 18-92-22s62-34 58 6-92 26-122-6M344 176c34 38 88 20 86-16s-54-36-52 2 82 34 118-4"
          fill="none"
          stroke="var(--strong)"
          strokeWidth="9"
          strokeLinecap="round"
        />
      )}
      <rect x="130" y="16" width="260" height="164" rx="20" fill="var(--ink)" stroke="rgb(255 243 220 / 0.3)" strokeWidth="4" />
      <path d="M130 156h260v4a20 20 0 0 1-20 20H150a20 20 0 0 1-20-20z" fill="#000" opacity="0.5" />
      <rect x="150" y="34" width="220" height="100" rx="12" fill="var(--red)" />
      <rect x="150" y="34" width="220" height="24" rx="12" fill="var(--cream)" />
      <rect x="178" y="70" width="164" height="50" rx="25" fill="var(--ink)" />
      {[206, 314].map((x) => (
        <g key={x} className={styles.reel}>
          <circle cx={x} cy="95" r="19" fill="var(--violet)" />
          <circle cx={x} cy="95" r="14" fill="none" stroke="var(--cream)" strokeWidth="7" strokeDasharray="7.330 7.330" />
        </g>
      ))}
      <path d="M236 95h48" stroke="var(--sun)" strokeWidth="8" strokeLinecap="round" strokeDasharray="0.100 16" />
      <path d="M196 180l12-26h104l12 26z" fill="var(--cream)" opacity="0.28" />
    </svg>
  );
}

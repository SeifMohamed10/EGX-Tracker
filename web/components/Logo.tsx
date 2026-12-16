export default function Logo() {
  return (
    <span className="brand">
      <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="1" y="1" width="30" height="30" rx="8" fill="var(--panel)" stroke="var(--line)" />
        <path
          d="M6 22 L12 15 L17 18 L25 8"
          fill="none"
          stroke="var(--green)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="9.5" y="17" width="3" height="8" rx="1" fill="var(--red)" opacity="0.9" />
        <rect x="18.5" y="12" width="3" height="7" rx="1" fill="var(--green)" opacity="0.9" />
        <circle cx="25" cy="8" r="2.3" fill="var(--green)" />
      </svg>
      <span className="brand-text">
        <strong>EGX</strong>
        <span>Tracker</span>
      </span>
    </span>
  )
}

interface SeraLogoProps {
  className?: string;
}

export function SeraLogo({ className = 'w-7 h-7' }: SeraLogoProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="8" fill="#0F766E" />
      <path
        d="M9 26V13.5L18 8.5L27 13.5V26"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14 26V17.5H22V26"
        stroke="#CCFBF1"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 26H29"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="18" cy="13.5" r="1.5" fill="#FFFFFF" />
    </svg>
  );
}

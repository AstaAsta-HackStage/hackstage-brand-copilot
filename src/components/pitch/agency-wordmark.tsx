interface AgencyWordmarkProps {
  slug: string;
  name: string;
  className?: string;
}

export function AgencyWordmark({ slug, name, className }: AgencyWordmarkProps) {
  const isNova = slug.toLowerCase().includes("nova");

  if (isNova) {
    return (
      <svg
        viewBox="0 0 212 36"
        className={className ?? "h-7 w-auto"}
        role="img"
        aria-label={name}
      >
        <circle cx="18" cy="18" r="13" fill="none" stroke="#F4EFE6" strokeWidth="2.2" />
        <circle cx="18" cy="18" r="7.5" fill="none" stroke="#F4EFE6" strokeOpacity="0.35" strokeWidth="1" />
        <circle cx="18" cy="18" r="3.4" fill="#E11D48" />
        <path d="M18 3 L21 18 L18 33 L15 18 Z" fill="#E11D48" />
        <text
          x="40"
          y="17"
          fontFamily="var(--font-display), system-ui, sans-serif"
          fontSize="15"
          fontWeight="700"
          fill="#F4EFE6"
          letterSpacing="-0.3"
        >
          Nova
        </text>
        <text
          x="41"
          y="29"
          fontFamily="var(--font-mono), monospace"
          fontSize="7.5"
          fill="#9BA3B4"
          letterSpacing="2.4"
        >
          RECORDS
        </text>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 220 36"
      className={className ?? "h-7 w-auto"}
      role="img"
      aria-label={name}
    >
      <path
        d="M3 20 C9 6, 17 6, 23 20 S37 34, 43 20"
        fill="none"
        stroke="#2563EB"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="43" cy="20" r="3.5" fill="#F4EFE6" />
      <text
        x="55"
        y="17"
        fontFamily="var(--font-display), system-ui, sans-serif"
        fontSize="15"
        fontWeight="700"
        fill="#F4EFE6"
        letterSpacing="-0.3"
      >
        Wave
      </text>
      <text
        x="56"
        y="29"
        fontFamily="var(--font-mono), monospace"
        fontSize="7.5"
        fill="#9BA3B4"
        letterSpacing="2.2"
      >
        TALENT LAB
      </text>
    </svg>
  );
}

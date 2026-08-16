export default function Logo({
  size = 36,
  withText = true,
  className = "",
}: {
  size?: number;
  withText?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="GOSAFIRI">
        <defs>
          <linearGradient id="gsf-g" x1="0" y1="0" x2="64" y2="64">
            <stop offset="0%" stopColor="#00C853" />
            <stop offset="100%" stopColor="#00A344" />
          </linearGradient>
        </defs>
        {/* Pin */}
        <path
          d="M32 3C20.4 3 11 12.4 11 24c0 15.1 17.6 33.6 19.6 35.7a2.1 2.1 0 0 0 3 0C35.4 57.6 53 39.1 53 24 53 12.4 43.6 3 32 3Z"
          fill="url(#gsf-g)"
        />
        {/* Route dans le pin */}
        <path
          d="M21 38c0-8 6-9 11-12s11-4 11-12"
          stroke="#0F172A"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray="1 8"
        />
        {/* Point départ / arrivée */}
        <circle cx="21" cy="38" r="3.4" fill="#0F172A" />
        <circle cx="43" cy="14" r="3.4" fill="#0F172A" />
      </svg>
      {withText && (
        <span className="font-extrabold tracking-tight text-xl text-slate-900 dark:text-white">
          GO<span className="text-[#00C853]">SAFIRI</span>
        </span>
      )}
    </span>
  );
}

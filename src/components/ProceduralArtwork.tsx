interface ProceduralArtworkProps {
  title?: string;
  className?: string;
}

/**
 * Museum-grade twelve-fold Seljuk girih rosette plate rendered cleanly via inline SVG.
 * Serves both as the Chapter 3 art destination and a zero-404 image fallback.
 */
export function ProceduralArtwork({ title = 'Twelve-Fold Girih Rosette Plate', className = '' }: ProceduralArtworkProps) {
  const rays = Array.from({ length: 12 }, (_, i) => i * 30);
  const innerRays = Array.from({ length: 12 }, (_, i) => i * 30 + 15);

  return (
    <div
      className={`relative w-full aspect-[4/3] max-h-[380px] rounded-lg overflow-hidden bg-[#101c24] border border-[#d4a656]/30 flex items-center justify-center ${className}`}
      role="img"
      aria-label={title}
    >
      <svg viewBox="0 0 640 480" className="w-full h-full">
        <defs>
          <radialGradient id="lapisBg" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stopColor="#1b3a47" />
            <stop offset="55%" stopColor="#10212b" />
            <stop offset="100%" stopColor="#090f14" />
          </radialGradient>
          <linearGradient id="goldLeaf" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fae09e" />
            <stop offset="50%" stopColor="#d4a656" />
            <stop offset="100%" stopColor="#8d6221" />
          </linearGradient>
          <linearGradient id="turquoiseGlaze" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5fc5c2" />
            <stop offset="100%" stopColor="#1d6d73" />
          </linearGradient>
        </defs>

        <rect width="640" height="480" fill="url(#lapisBg)" />
        <rect x="24" y="24" width="592" height="432" fill="none" stroke="url(#goldLeaf)" strokeWidth="2.5" opacity="0.7" />
        <rect x="34" y="34" width="572" height="412" fill="none" stroke="#5fc5c2" strokeWidth="1.2" opacity="0.45" />

        <g transform="translate(320, 240)">
          {/* Outer celestial rings */}
          <circle r="186" fill="none" stroke="url(#goldLeaf)" strokeWidth="2" opacity="0.8" />
          <circle r="172" fill="none" stroke="#5fc5c2" strokeWidth="1.2" strokeDasharray="6 4" opacity="0.6" />
          <circle r="142" fill="rgba(16, 44, 54, 0.72)" stroke="url(#goldLeaf)" strokeWidth="1.8" />

          {/* 12-Fold interlacing petal geometry */}
          {rays.map((deg) => (
            <g key={`ray-${deg}`} transform={`rotate(${deg})`}>
              <polygon
                points="0,-172 20,-108 0,-64 -20,-108"
                fill="url(#turquoiseGlaze)"
                fillOpacity="0.48"
                stroke="url(#goldLeaf)"
                strokeWidth="1.6"
              />
              <line x1="0" y1="-186" x2="0" y2="-172" stroke="url(#goldLeaf)" strokeWidth="2" />
            </g>
          ))}

          {innerRays.map((deg) => (
            <g key={`inner-${deg}`} transform={`rotate(${deg})`}>
              <polygon
                points="0,-142 14,-88 0,-42 -14,-88"
                fill="none"
                stroke="#f0cb75"
                strokeWidth="1.5"
                opacity="0.85"
              />
              <circle cx="0" cy="-156" r="4" fill="#fae09e" />
            </g>
          ))}

          {/* Central 12-pointed gilded star */}
          <polygon
            points={Array.from({ length: 24 }, (_, i) => {
              const r = i % 2 === 0 ? 74 : 38;
              const a = (i * Math.PI) / 12 - Math.PI / 2;
              return `${Math.cos(a) * r},${Math.sin(a) * r}`;
            }).join(' ')}
            fill="url(#goldLeaf)"
            fillOpacity="0.86"
            stroke="#fff3c9"
            strokeWidth="1.4"
          />

          <circle r="24" fill="#0d1e26" stroke="#fae09e" strokeWidth="2.2" />
          <circle r="9" fill="#5fc5c2" />
        </g>

        {/* Arabic & date inscriptions */}
        <text
          x="320"
          y="58"
          textAnchor="middle"
          fill="#f3d489"
          fontFamily="Amiri, Georgia, serif"
          fontSize="20"
        >
          شمسة سلجوقية اثنا عشرية • أصفهان
        </text>
        <text
          x="320"
          y="436"
          textAnchor="middle"
          fill="#a3c2c4"
          fontFamily="Cinzel, Georgia, serif"
          fontSize="12"
          letterSpacing="2"
        >
          ISFAHAN GEOMETRIC STUDY · 597 AH
        </text>
      </svg>
    </div>
  );
}

import { useState } from 'react';

interface ArtworkPlaceholderProps {
  name: string;
  artists?: string[];
  tags?: string[];
  aspectRatio?: string;
  className?: string;
}

// Generate consistent visual palette based on name hash
function stringToColorPair(str: string): { bg1: string; bg2: string; accent: string } {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }

  const palettes = [
    { bg1: '#091e3a', bg2: '#2b1055', accent: '#38bdf8' },
    { bg1: '#2e1065', bg2: '#172554', accent: '#c084fc' },
    { bg1: '#022c22', bg2: '#134e4a', accent: '#34d399' },
    { bg1: '#431407', bg2: '#78350f', accent: '#fbbf24' },
    { bg1: '#18181b', bg2: '#3f3f46', accent: '#f43f5e' },
    { bg1: '#1e1b4b', bg2: '#312e81', accent: '#818cf8' },
    { bg1: '#1c1917', bg2: '#292524', accent: '#fb923c' },
    { bg1: '#0f172a', bg2: '#1e293b', accent: '#22d3ee' },
  ];

  const idx = Math.abs(hash) % palettes.length;
  return palettes[idx];
}

export function ArtworkPlaceholder({
  name,
  className = '',
}: ArtworkPlaceholderProps) {
  const { bg1, bg2, accent } = stringToColorPair(name);
  const patternId = `pattern-${name.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
      style={{
        background: `radial-gradient(circle at 75% 25%, ${bg2} 0%, ${bg1} 100%)`,
      }}
    >
      <svg
        className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id={patternId} width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.25" fill={accent} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
        <circle cx="80%" cy="28%" r="86" fill="none" stroke={accent} strokeWidth="1.25" strokeDasharray="4 4" />
        <circle cx="22%" cy="78%" r="58" fill="none" stroke="white" strokeWidth="0.75" opacity="0.25" />
      </svg>
    </div>
  );
}

export function ImageWithFallback({
  src,
  alt,
  name,
  artists,
  tags,
  className = '',
  onClick,
}: {
  src?: string;
  alt: string;
  name: string;
  artists?: string[];
  tags?: string[];
  className?: string;
  onClick?: () => void;
}) {
  const [imgError, setImgError] = useState(false);

  if (!src || imgError) {
    return (
      <div onClick={onClick} className={`cursor-pointer overflow-hidden ${className}`}>
        <ArtworkPlaceholder name={name} artists={artists} tags={tags} />
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={`relative group overflow-hidden bg-[#161b22] cursor-pointer ${className}`}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
      />
    </div>
  );
}

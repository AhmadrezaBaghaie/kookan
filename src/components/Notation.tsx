type Props = {
  src: string;
  alt: string;
  big?: boolean;
  loading?: 'lazy' | 'eager';
};

const CORNERS = ['tl', 'tr', 'bl', 'br'] as const;

function Crest() {
  return (
    <svg className="nc-crest" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="19.5" fill="#f7f1e5" />
      <circle
        cx="20"
        cy="20"
        r="15.4"
        fill="#faf4e6"
        stroke="#a9854f"
        strokeWidth="1.1"
      />
      <g
        fill="none"
        stroke="#9a3a22"
        strokeWidth="1"
        strokeLinejoin="round"
      >
        <rect x="14.6" y="14.6" width="10.8" height="10.8" />
        <rect
          x="14.6"
          y="14.6"
          width="10.8"
          height="10.8"
          transform="rotate(45 20 20)"
        />
      </g>
      <circle cx="20" cy="20" r="2.3" fill="#a9854f" />
      <circle cx="20" cy="20" r="0.9" fill="#9a3a22" />
    </svg>
  );
}

function Corner({ pos }: { pos: (typeof CORNERS)[number] }) {
  return (
    <svg
      className={`nc-corner nc-${pos}`}
      viewBox="0 0 28 28"
      aria-hidden="true"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      >
        <path d="M2.5 26 V13 C2.5 7 7 2.5 13 2.5 H26" />
        <path d="M7 26 V15 C7 10.5 10.5 7 15 7 H26" opacity="0.5" />
      </g>
      <path
        d="M5 18 C5.5 12 9 7.5 14 5.5 C14.5 11 11 16.5 5 18 Z"
        fill="#b4593d"
        opacity="0.85"
      />
      <circle cx="5" cy="5" r="1.8" fill="currentColor" />
    </svg>
  );
}

export default function Notation({
  src,
  alt,
  big = false,
  loading,
}: Props) {
  return (
    <figure className={big ? 'notation big' : 'notation'}>
      <Crest />
      {CORNERS.map((pos) => (
        <Corner key={pos} pos={pos} />
      ))}
      <img
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        width={644}
        height={118}
      />
    </figure>
  );
}

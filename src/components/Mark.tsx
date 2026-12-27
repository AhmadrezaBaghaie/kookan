export default function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="mark"
    >
      <g stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 18.4c3.5 0 4.8 2 4.4 4.4-.3 1.7-2 2.4-2 3.7s2.1 1.7 3.4 3.2c1.7 2 1 5.6-2.2 7-1.1.5-2.3.7-3.6.7s-2.5-.2-3.6-.7c-3.2-1.4-3.9-5-2.2-7 1.3-1.5 3.4-1.9 3.4-3.2s-1.7-2-2-3.7c-.4-2.4.9-4.4 4.4-4.4Z" />
        <path d="M20 18.4V5.6" />
        <path d="M16.6 8.4h6.8M16.6 11.6h6.8M16.6 14.8h6.8" />
        <path d="M20 5.6c0-1.8 1.3-2.8 2.8-2.8" />
      </g>
    </svg>
  );
}

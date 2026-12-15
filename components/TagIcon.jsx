const TAG_ICONS = {
  trophy: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 2.8M16 6h4v1a3 3 0 0 1-4 2.8M12 13v4M8 21h8M10 17h4",
  flame: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z",
  gem: "M6 4h12l4 5-10 12L2 9zM2 9h20M9 4l3 5 3-5M12 9v12",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z"
};

export default function TagIcon({ name, size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TAG_ICONS[name]} />
    </svg>
  );
}

// What each plan unlocks. Prices shown here are the fallback until the matching package is published.


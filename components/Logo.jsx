// Learn Stark AI Video Academy logo: the "Kinetic S-Play" mark and its wordmark.
export function LogoMark({ size = 40, id = "ls" }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Learn Stark AI Video Academy" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`${id}-a`} x1="12" y1="8" x2="78" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5BF59A" />
          <stop offset="1" stopColor="#10A863" />
        </linearGradient>
        <linearGradient id={`${id}-b`} x1="30" y1="20" x2="95" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0E7F5A" />
          <stop offset="1" stopColor="#1FC77A" />
        </linearGradient>
        <linearGradient id={`${id}-c`} x1="20" y1="60" x2="70" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#35E58A" />
          <stop offset="1" stopColor="#0C8E5A" />
        </linearGradient>
      </defs>
      {/* play triangle, drawn as a thick ribbon */}
      <path d="M22 16 L86 50 L22 84 Z" fill="none" stroke={`url(#${id}-b)`} strokeWidth="12" strokeLinejoin="round" opacity=".85" />
      {/* the kinetic S inside it */}
      <path d="M66 31 C52 22 30 28 33 42 C36 55 62 50 64 64 C66 78 42 80 30 68" fill="none" stroke={`url(#${id}-a)`} strokeWidth="13" strokeLinecap="round" />
      <path d="M66 31 C52 22 30 28 33 42" fill="none" stroke="#9BFFC8" strokeWidth="3" strokeLinecap="round" opacity=".55" />
      <circle cx="80" cy="30" r="3.4" fill="#7CFFB4" />
      <path d="M80 30 L70 33" stroke="#7CFFB4" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="brand-word">
      <strong>LEARN STARK <em>AI</em></strong>
      <small>VIDEO ACADEMY</small>
    </span>
  );
}

export default function Brand({ size = 40, id }) {
  return (
    <>
      <LogoMark size={size} id={id} />
      <Wordmark />
    </>
  );
}

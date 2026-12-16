// Learn Stark AI Video Academy logo, from the supplied artwork (public/logo.webp = mark + wordmark, public/logo-mark.webp = mark only).
export function LogoMark({ size = 40 }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="brand-mark" src="/logo-mark.webp" width={Math.round(size * 430 / 470)} height={size} alt="Learn Stark AI Video Academy" />
  );
}

export default function Brand({ height = 46 }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="brand-logo" src="/logo.webp" width={Math.round(height * 1562 / 365)} height={height} alt="LearnStark.Ai Video Academy" />
  );
}

// Learn Stark AI Video Academy logo, from the supplied artwork. Pre-scaled transparent PNGs keep it sharp on every screen.
const LOCKUP = [206, 411, 617, 822, 1028];
const MARK = [36, 73, 109, 146, 218];
const set = (name, widths) => widths.map((w) => `/${name}-${w}.png ${w}w`).join(", ");

export function LogoMark({ size = 40 }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="brand-mark" src="/logo-mark-146.png" srcSet={set("logo-mark", MARK)} sizes={`${Math.round(size * 0.91)}px`} width={Math.round(size * 0.91)} height={size} alt="Learn Stark AI Video Academy" decoding="async" />
  );
}

export default function Brand() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="brand-logo" src="/logo-411.png" srcSet={set("logo", LOCKUP)} sizes="(max-width: 560px) 160px, 260px" width="206" height="60" alt="LearnStark.Ai Video Academy" decoding="async" />
  );
}

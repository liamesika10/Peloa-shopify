import { useCopy } from "./ui";

/**
 * Branded loading state: the Peloa mark inside a turning arc.
 * `size` is the mark's diameter in px; the arc scales with it.
 * Holds still (no spin) when the viewer has asked for reduced motion.
 */
export function PeloaLoader({
  size = 64,
  label,
  sub,
}: {
  size?: number;
  label?: string;
  sub?: string;
}) {
  const copy = useCopy();
  return (
    <div className="pl-loader" role="status" aria-live="polite">
      <span className="pl-loader-ring" style={{ ["--d" as string]: `${size}px` }}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle className="pl-loader-track" cx="50" cy="50" r="45" />
          <circle className="pl-loader-arc" cx="50" cy="50" r="45" />
        </svg>
        <img src="/brand/peloa-mark.png" alt="" />
      </span>
      {label && <span className="pl-loader-label">{label}</span>}
      {sub && <span className="pl-loader-sub">{sub}</span>}
      <span className="pl-sr">{label ?? copy.generating}</span>
    </div>
  );
}

/** Small inline version for buttons. */
export function PeloaSpinner() {
  return <span className="pl-loader-mini" aria-hidden="true" />;
}

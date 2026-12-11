/**
 * 1px lit-edge gradient ring (from workspace SKILL.md).
 * Sits inside an `isolate overflow-hidden` glass element and inherits border radius.
 */
export default function GlassEdge({ diagonal = false, className = '' }) {
  const gradient = diagonal
    ? 'linear-gradient(160deg, rgb(255 255 255 / 0.85), rgb(255 255 255 / 0.2) 32%, rgb(255 255 255 / 0.06) 72%, rgb(255 255 255 / 0.25))'
    : 'linear-gradient(to bottom, rgb(255 255 255 / 0.85), rgb(255 255 255 / 0.2) 30%, rgb(255 255 255 / 0.06) 70%, rgb(255 255 255 / 0.25))';

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 rounded-[inherit] p-px opacity-90 dark:opacity-40 ${className}`}
      style={{
        background: gradient,
        WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
        WebkitMaskComposite: 'xor',
        maskComposite: 'exclude',
      }}
    />
  );
}

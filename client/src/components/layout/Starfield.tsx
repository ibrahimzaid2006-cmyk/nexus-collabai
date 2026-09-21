/**
 * Ambient outer-space backdrop: a few soft, slowly-drifting nebula blobs
 * plus three layered star fields that twinkle at different speeds.
 * Pure CSS (no canvas, no JS animation loop) so it's cheap to render
 * behind every page. Mount once near the root of a page/layout.
 */
export function Starfield() {
  return (
    <div className="starfield-root" aria-hidden="true">
      <div
        className="starfield-nebula left-[-10%] top-[-10%] h-[42vw] w-[42vw] max-h-[520px] max-w-[520px] animate-drift-slow bg-signal/30"
      />
      <div
        className="starfield-nebula bottom-[-15%] right-[-10%] h-[48vw] w-[48vw] max-h-[600px] max-w-[600px] animate-drift bg-nebula/25"
      />
      <div
        className="starfield-nebula left-[35%] top-[55%] h-[26vw] w-[26vw] max-h-[360px] max-w-[360px] animate-drift-slow bg-aurora/15"
      />

      <div className="starfield-stars starfield-stars-lg animate-twinkle-slow" />
      <div className="starfield-stars starfield-stars-md animate-twinkle" />
      <div className="starfield-stars starfield-stars-sm animate-twinkle-slow" />
    </div>
  );
}

/**
 * Ambient outer-space backdrop: a few soft, slowly-drifting nebula blobs
 * plus three layered star fields that twinkle at different speeds.
 * Pure CSS (no canvas, no JS animation loop) so it's cheap to render
 * behind every page. Mount once near the root of a page/layout.
 */
/**
 * Clean ambient luxury backdrop matching the reference design system.
 * Subtle deep navy/midnight gradients with gentle indigo glow,
 * without outer-space stars, planets, or cosmic clutter.
 */
export function Starfield() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#080b11]" aria-hidden="true">
      {/* Subtle soft gradient glows */}
      <div className="absolute -top-[20%] left-1/2 -translate-x-1/2 h-[500px] w-[800px] rounded-full bg-indigo-600/10 blur-[120px]" />
      <div className="absolute top-[35%] -left-[10%] h-[450px] w-[500px] rounded-full bg-cyan-600/5 blur-[120px]" />
      <div className="absolute top-[40%] -right-[10%] h-[450px] w-[500px] rounded-full bg-purple-600/5 blur-[120px]" />

      {/* Subtle detailed starfield matching Reference Screenshot 1 */}
      <svg className="absolute inset-0 h-full w-full opacity-60" xmlns="http://www.w3.org/2000/svg">
        <circle cx="5%" cy="8%" r="1" fill="#ffffff" opacity="0.4" />
        <circle cx="12%" cy="22%" r="0.75" fill="#22d3ee" opacity="0.5" />
        <circle cx="18%" cy="14%" r="1.2" fill="#ffffff" opacity="0.6" />
        <circle cx="25%" cy="32%" r="0.8" fill="#a855f7" opacity="0.4" />
        <circle cx="33%" cy="9%" r="1" fill="#ffffff" opacity="0.5" />
        <circle cx="42%" cy="28%" r="0.75" fill="#22d3ee" opacity="0.4" />
        <circle cx="52%" cy="12%" r="1" fill="#ffffff" opacity="0.6" />
        <circle cx="61%" cy="25%" r="0.8" fill="#a855f7" opacity="0.5" />
        <circle cx="70%" cy="8%" r="1.1" fill="#ffffff" opacity="0.5" />
        <circle cx="78%" cy="20%" r="0.75" fill="#22d3ee" opacity="0.4" />
        <circle cx="85%" cy="15%" r="1" fill="#ffffff" opacity="0.6" />
        <circle cx="92%" cy="28%" r="0.8" fill="#a855f7" opacity="0.5" />
        <circle cx="96%" cy="10%" r="1.2" fill="#ffffff" opacity="0.7" />

        <circle cx="7%" cy="45%" r="1" fill="#ffffff" opacity="0.4" />
        <circle cx="14%" cy="60%" r="0.8" fill="#22d3ee" opacity="0.5" />
        <circle cx="22%" cy="75%" r="1.1" fill="#ffffff" opacity="0.5" />
        <circle cx="30%" cy="52%" r="0.75" fill="#a855f7" opacity="0.4" />
        <circle cx="38%" cy="68%" r="1" fill="#ffffff" opacity="0.6" />
        <circle cx="48%" cy="85%" r="0.8" fill="#22d3ee" opacity="0.4" />
        <circle cx="58%" cy="70%" r="1" fill="#ffffff" opacity="0.5" />
        <circle cx="67%" cy="58%" r="0.75" fill="#a855f7" opacity="0.5" />
        <circle cx="75%" cy="80%" r="1.2" fill="#ffffff" opacity="0.6" />
        <circle cx="82%" cy="62%" r="0.8" fill="#22d3ee" opacity="0.5" />
        <circle cx="89%" cy="74%" r="1" fill="#ffffff" opacity="0.4" />
        <circle cx="95%" cy="55%" r="0.75" fill="#a855f7" opacity="0.6" />

        <circle cx="9%" cy="88%" r="0.8" fill="#ffffff" opacity="0.5" />
        <circle cx="28%" cy="92%" r="1" fill="#ffffff" opacity="0.4" />
        <circle cx="63%" cy="94%" r="0.75" fill="#22d3ee" opacity="0.5" />
        <circle cx="87%" cy="90%" r="1.1" fill="#ffffff" opacity="0.6" />
      </svg>
    </div>
  );
}


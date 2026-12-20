export function SafeZoneOverlay() {
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between">
      <div className="h-[11%] bg-rose-500/15 border-b border-dashed border-rose-400/60 flex items-center justify-center">
        <span className="text-[9px] font-mono uppercase tracking-widest text-rose-200 bg-rose-950/70 px-1.5 py-0.5 rounded">
          Top UI Safe Zone
        </span>
      </div>

      <div className="relative flex-1 flex justify-end items-end pr-1.5 pb-3">
        <div className="w-[17%] h-[58%] rounded-lg bg-rose-500/15 border border-dashed border-rose-400/60 flex flex-col items-center justify-around py-2">
          {['♥', '💬', '↗', '⋯'].map((icon) => (
            <span key={icon} className="text-xs text-rose-200/80">
              {icon}
            </span>
          ))}
        </div>
      </div>

      <div className="h-[19%] bg-rose-500/15 border-t border-dashed border-rose-400/60 px-3 pt-2 flex flex-col justify-start">
        <span className="text-[9px] font-mono uppercase tracking-widest text-rose-200 bg-rose-950/70 px-1.5 py-0.5 rounded self-start">
          Shorts / Reels Bottom Bar
        </span>
        <div className="mt-2 h-2 w-2/3 rounded bg-rose-300/20" />
        <div className="mt-1.5 h-2 w-1/2 rounded bg-rose-300/20" />
      </div>
    </div>
  );
}

import { describeOrographicConditions, mountainPeak, type OrographicSettings, type Phase } from "./orographicModel";

type Props = { settings: OrographicSettings; phase: Phase; playing: boolean };

export function OrographicScene({ settings, phase, playing }: Props) {
  const result = describeOrographicConditions(settings);
  const peak = mountainPeak(settings.height);
  const windwardLeft = settings.direction === "right";
  const mirror = windwardLeft ? undefined : "translate(1000 0) scale(-1 1)";
  const mountain = `M 0 424 C 105 412 170 408 220 400 C 290 389 332 365 374 315 C 422 252 455 ${peak + 16} 500 ${peak} C 545 ${peak + 16} 578 252 626 315 C 668 365 710 389 780 400 C 830 408 895 412 1000 424 L 1000 520 L 0 520 Z`;
  const windwardX = windwardLeft ? 290 : 710;
  const leeX = windwardLeft ? 720 : 280;
  const cloudY = Math.max(112, peak - 74);
  return <div className="overflow-hidden rounded-[1.75rem] border border-sky-200 bg-sky-50 shadow-lg shadow-sky-950/5">
    <style>{`@keyframes orographic-flow { to { stroke-dashoffset: -42; } } @keyframes orographic-rain { to { transform: translateY(14px); opacity: .3; } } .orographic-flow-running { animation: orographic-flow 1.8s linear infinite; } .orographic-rain-running { animation: orographic-rain 1.2s linear infinite alternate; } @media (prefers-reduced-motion: reduce) { .orographic-flow-running,.orographic-rain-running { animation: none; } }`}</style>
    <svg viewBox="0 0 1000 520" className="block h-auto w-full" role="img" aria-label={`Mặt cắt núi: gió từ ${windwardLeft ? "trái sang phải" : "phải sang trái"}; sườn đón gió ở bên ${result.windward}; ${result.rain ? "có mưa minh họa" : result.cloud ? "có mây nhưng chưa có mưa" : "chưa có mây hoặc mưa"}.`}>
      <defs>
        <linearGradient id="oro-sky" x2="0" y2="1"><stop stopColor="#0b2749" /><stop offset=".45" stopColor="#3b7fa4" /><stop offset="1" stopColor="#b8dcd5" /></linearGradient>
        <linearGradient id="oro-mountain" x2=".7" y2="1"><stop stopColor="#93aa88" /><stop offset=".55" stopColor="#496e5f" /><stop offset="1" stopColor="#203f43" /></linearGradient>
        <linearGradient id="oro-lee" x2="0" y2="1"><stop stopColor="#efcf89" stopOpacity=".04" /><stop offset="1" stopColor="#edb96e" stopOpacity=".56" /></linearGradient>
        <linearGradient id="oro-rain-zone" x2="0" y2="1"><stop stopColor="#bdeefa" stopOpacity=".03" /><stop offset="1" stopColor="#55b6d9" stopOpacity=".32" /></linearGradient>
        <filter id="oro-cloud-shadow"><feGaussianBlur stdDeviation="5" /></filter>
        <clipPath id="oro-land-clip"><path d={mountain} /></clipPath>
      </defs>
      <rect width="1000" height="520" fill="url(#oro-sky)" />
      <path d="M0 340 C180 300 320 300 500 330 S820 355 1000 290" fill="none" stroke="#f1ffff" strokeOpacity=".09" strokeWidth="60" />
      <circle cx="845" cy="86" r="36" fill="#f6e8b1" opacity=".7" />
      <circle cx="845" cy="86" r="55" fill="#fff0bd" opacity=".08" />
      <path d="M0 420 C250 380 320 410 500 400 S740 390 1000 420 L1000 520 H0Z" fill="#264f57" />
      {result.rain && <path d={`M ${windwardLeft ? 170 : 510} 205 C ${windwardLeft ? 340 : 660} 177 ${windwardLeft ? 420 : 570} 275 500 330 L500 480 H${windwardLeft ? 0 : 1000}Z`} fill="url(#oro-rain-zone)" opacity={phase >= 2 ? 1 : .58} />}
      <path d={mountain} fill="url(#oro-mountain)" stroke="#c5d6ad" strokeWidth="3" />
      <g clipPath="url(#oro-land-clip)">
        <path d="M0 435 C270 397 365 410 500 345 C650 410 800 397 1000 435" fill="none" stroke="#d2dfb0" strokeWidth="5" opacity=".3" />
        <path d="M0 465 C270 427 365 440 500 375 C650 440 800 427 1000 465" fill="none" stroke="#1b4b52" strokeWidth="8" opacity=".32" />
      </g>
      <path d={`M 500 ${peak} C 545 ${peak + 16} 578 252 626 315 C 668 365 710 389 780 400 C 830 408 895 412 1000 424 L1000 520 H500 Z`} fill="url(#oro-lee)" opacity={windwardLeft ? 1 : 0} />
      <path d={`M 500 ${peak} C 455 ${peak + 16} 422 252 374 315 C 332 365 290 389 220 400 C 170 408 105 412 0 424 L0 520 H500 Z`} fill="url(#oro-lee)" opacity={windwardLeft ? 0 : 1} />
      <g transform={mirror} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {[0, 1, 2].map((index) => <path key={index} d={`M 35 ${277 + index * 32} C 166 ${270 + index * 32} 248 ${275 + index * 24} 310 ${250 + index * 12} S 414 ${peak - 23 + index * 10} 480 ${peak - 30 + index * 6} C 605 ${peak - 44 + index * 9} 675 ${292 + index * 12} 922 ${304 + index * 17}`} stroke="#ddf8fb" strokeWidth={phase === 1 ? 4 : 3} strokeOpacity={phase === 1 ? .9 : .62} strokeDasharray="24 18" className={playing ? "orographic-flow-running" : undefined} />)}
        <path d={`M 908 319 l 17 9 -18 7`} stroke="#ddf8fb" strokeWidth="3" />
      </g>
      {result.cloud && <g opacity={phase >= 1 ? 1 : .64}>
        <ellipse cx={windwardX + (windwardLeft ? 55 : -55)} cy={cloudY + 14} rx="105" ry="30" fill="#092b44" opacity=".3" filter="url(#oro-cloud-shadow)" />
        <ellipse cx={windwardX - 32} cy={cloudY + 8} rx="52" ry="26" fill="#e6f6f4" />
        <ellipse cx={windwardX + 18} cy={cloudY - 7} rx="70" ry="34" fill="#f2faf7" />
        <ellipse cx={windwardX + 78} cy={cloudY + 12} rx="51" ry="24" fill="#d3e9e8" />
      </g>}
      {result.rain && <g opacity={phase >= 2 ? 1 : .45} className={playing ? "orographic-rain-running" : undefined} stroke="#a8e5f5" strokeWidth="3" strokeLinecap="round">
        {Array.from({ length: 13 }, (_, index) => { const x = windwardX - 46 + index * 15; const y = cloudY + 48 + (index % 3) * 11; return <path key={index} d={`M${x} ${y} l-9 25`} />; })}
      </g>}
      <g fontFamily="inherit" fontWeight="700" fontSize="24" fill="#f8fffc">
        <text x={windwardX} y="466" textAnchor="middle">Sườn đón gió</text>
        <text x={leeX} y="466" textAnchor="middle">Sườn khuất gió</text>
      </g>
      <g fontFamily="inherit" fontSize="18" fill="#effcff">
        <text x={windwardX} y="495" textAnchor="middle">Không khí nâng lên · lạnh đi</text>
        <text x={leeX} y="495" textAnchor="middle">Không khí hạ xuống · ấm lên</text>
      </g>
      <rect x="22" y="22" width="230" height="38" rx="19" fill="#071d35" fillOpacity=".62" />
      <text x="137" y="48" textAnchor="middle" fontSize="17" fontWeight="700" fill="#f3faf7">MẶT CẮT ĐỊA HÌNH</text>
    </svg>
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sky-200 bg-white px-4 py-3 text-xs text-slate-600">
      <span>Minh họa định tính · không theo tỉ lệ thực</span>
      <span>{result.rain ? "Có mưa trong tình huống này" : result.cloud ? "Có thể có mây · chưa hiện mưa" : "Chưa đủ điều kiện hình thành mưa"}</span>
    </div>
  </div>;
}

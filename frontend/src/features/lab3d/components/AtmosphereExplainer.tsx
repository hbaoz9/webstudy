import { useState } from "react";

const layers = [
  { id: "exosphere", label: "Tầng ngoài", height: "trên ~600 km", color: "#d7b06a", top: 9, bottom: 194, upper: 76 },
  { id: "thermosphere", label: "Tầng nhiệt", height: "~85–600 km", color: "#aa8ed0", top: 24, bottom: 298, upper: 194 },
  { id: "mesosphere", label: "Tầng giữa", height: "~50–85 km", color: "#80a7d5", top: 42, bottom: 374, upper: 298 },
  { id: "stratosphere", label: "Tầng bình lưu", height: "~12–50 km", color: "#70bda9", top: 57, bottom: 446, upper: 374 },
  { id: "troposphere", label: "Tầng đối lưu", height: "0–~12 km", color: "#6abbd6", top: 73, bottom: 510, upper: 446 },
] as const;

const arc = (centerY: number) => `M -30 ${centerY + 82} Q 450 ${centerY - 82} 930 ${centerY + 82}`;
const band = (upper: number, lower: number) => `${arc(upper)} L 930 ${lower + 82} Q 450 ${lower - 82} -30 ${lower + 82} Z`;

export function AtmosphereExplainer({ activeHotspotId, onSelectHotspot }: {
  activeHotspotId: string;
  onSelectHotspot: (id: string) => void;
}) {
  const [focused, setFocused] = useState(false);
  return <div className="relative isolate h-[420px] overflow-hidden rounded-2xl bg-[#06172b] sm:h-[460px]" role="group" aria-label="Mặt cắt khí quyển bao quanh Trái Đất">
    <svg viewBox="0 0 900 560" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true">
      <defs>
        <linearGradient id="atmosphere-space" x2="0" y2="1"><stop stopColor="#040b1a"/><stop offset=".6" stopColor="#122b4b"/><stop offset="1" stopColor="#2675a0"/></linearGradient>
        <linearGradient id="atmosphere-ocean" x2="0" y2="1"><stop stopColor="#2b8fb1"/><stop offset="1" stopColor="#0a496b"/></linearGradient>
        <linearGradient id="atmosphere-glow" x2="0" y2="1"><stop stopColor="#b5e7f7" stopOpacity=".42"/><stop offset="1" stopColor="#b5e7f7" stopOpacity="0"/></linearGradient>
        <pattern id="atmosphere-stars" width="89" height="71" patternUnits="userSpaceOnUse"><circle cx="11" cy="17" r="1" fill="#dbeafe" opacity=".5"/><circle cx="70" cy="46" r=".7" fill="#dbeafe" opacity=".35"/></pattern>
      </defs>
      <rect width="900" height="560" fill="url(#atmosphere-space)"/>
      <rect width="900" height="315" fill="url(#atmosphere-stars)"/>
      {layers.map((layer) => <g key={layer.id} opacity={focused && activeHotspotId !== layer.id ? 0.28 : 1}>
        <path d={band(layer.upper, layer.bottom)} fill={layer.color} opacity={activeHotspotId === layer.id ? .29 : .16} stroke={activeHotspotId === layer.id ? "#f8fafc" : "none"} strokeWidth="1.5" onClick={() => onSelectHotspot(layer.id)} className="cursor-pointer" />
        <path d={arc(layer.upper)} fill="none" stroke={layer.color} strokeOpacity=".65" strokeWidth="1.4" strokeDasharray="5 7" />
      </g>)}
      <path d={arc(510)} fill="none" stroke="url(#atmosphere-glow)" strokeWidth="17"/>
      <path d={`${arc(510)} L 930 620 L -30 620 Z`} fill="url(#atmosphere-ocean)" stroke="#97dddf" strokeWidth="2"/>
      <path d="M 155 523 Q 295 452 410 508 M 535 511 Q 650 455 758 520" fill="none" stroke="#5aa98b" strokeWidth="24" strokeLinecap="round" opacity=".75"/>
      <g fill="#e7f7ff" opacity=".9" onClick={() => onSelectHotspot("troposphere")} className="cursor-pointer"><ellipse cx="390" cy="443" rx="28" ry="12"/><ellipse cx="416" cy="436" rx="25" ry="18"/><ellipse cx="442" cy="445" rx="27" ry="11"/><path d="M 396 465 l -5 15 m 24 -15 l -5 15 m 24 -15 l -5 15" stroke="#b6eaff" strokeWidth="3"/></g>
      <path d="M 250 417 Q 450 340 650 417" fill="none" stroke="#a7edc8" strokeWidth="6" opacity=".5" onClick={() => onSelectHotspot("stratosphere")} className="cursor-pointer"/>
      <g onClick={() => onSelectHotspot("mesosphere")} className="cursor-pointer"><path d="M 530 289 L 484 321" stroke="#ffbf78" strokeWidth="8" strokeLinecap="round" opacity=".7"/><circle cx="479" cy="325" r="7" fill="#ffe7ad"/></g>
      <g onClick={() => onSelectHotspot("thermosphere")} className="cursor-pointer"><path d="M 335 231 Q 365 169 397 218 T 462 210 T 525 188" fill="none" stroke="#9ae4c9" strokeWidth="11" opacity=".65"/><path d="M 340 241 Q 370 178 402 224 T 467 218 T 530 197" fill="none" stroke="#bd9ce9" strokeWidth="7" opacity=".55"/></g>
      <g transform="translate(510 125) rotate(-18)" fill="#dbeafe" onClick={() => onSelectHotspot("exosphere")} className="cursor-pointer"><rect x="-22" y="-7" width="44" height="14" rx="2"/><rect x="-58" y="-12" width="26" height="24" fill="#6daec9"/><rect x="32" y="-12" width="26" height="24" fill="#6daec9"/><path d="M -32 0 H -22 M 22 0 H 32" stroke="#dbeafe" strokeWidth="3"/></g>
    </svg>
    <div className="absolute inset-y-0 left-2 flex flex-col justify-around py-5 sm:left-4">
      {layers.map((layer) => <button key={layer.id} type="button" aria-pressed={activeHotspotId === layer.id} onClick={() => onSelectHotspot(layer.id)}
        className={`max-w-[135px] rounded-lg border px-2 py-1 text-left text-[11px] leading-tight backdrop-blur-sm focus-visible:outline-2 focus-visible:outline-emerald sm:max-w-[185px] sm:px-3 sm:py-2 sm:text-xs ${activeHotspotId === layer.id ? "border-white/70 bg-slate-950/85 text-white" : "border-white/15 bg-slate-950/55 text-slate-100 hover:bg-slate-950/80"}`}>
        <span className="block font-bold">{layer.label}</span><span className="text-[10px] text-slate-300 sm:text-[11px]">{layer.height}</span>
      </button>)}
    </div>
    <button type="button" onClick={() => setFocused((value) => !value)} className="absolute right-2 top-3 min-h-10 max-w-[145px] rounded-lg border border-white/30 bg-slate-950/80 px-2 text-[10px] font-bold text-white hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-emerald sm:right-3 sm:max-w-none sm:px-3 sm:text-xs">
      {focused ? "Xem toàn cảnh" : "Tập trung tầng đang chọn"}
    </button>
  </div>;
}

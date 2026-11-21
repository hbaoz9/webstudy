const layers = [
  { id: "exosphere", name: "Tầng ngoài", altitude: "trên ~600 km", color: "#d7b06a", trend: "Không khí rất loãng; dần chuyển ra không gian", cue: "Vệ tinh" },
  { id: "thermosphere", name: "Tầng nhiệt", altitude: "~85–600 km", color: "#ac87d3", trend: "Nhiệt độ động học tăng theo độ cao", cue: "Cực quang" },
  { id: "mesosphere", name: "Tầng giữa", altitude: "~50–85 km", color: "#6f9ed4", trend: "Nhiệt độ giảm theo độ cao", cue: "Thiên thạch" },
  { id: "stratosphere", name: "Tầng bình lưu", altitude: "~12–50 km", color: "#6cbda8", trend: "Nhiệt độ tăng theo độ cao", cue: "Lớp ôdôn" },
  { id: "troposphere", name: "Tầng đối lưu", altitude: "0–~12 km", color: "#68bbd4", trend: "Nhiệt độ thường giảm theo độ cao", cue: "Mây, thời tiết" },
] as const;

export function AtmosphereProfile({ activeHotspotId, onSelectHotspot }: {
  activeHotspotId: string;
  onSelectHotspot: (id: string) => void;
}) {
  return (
    <section aria-label="Mặt cắt độ cao và xu hướng nhiệt độ khí quyển" className="rounded-2xl border border-line bg-white p-4 shadow-card">
      <h2 className="text-sm font-extrabold text-ink">Mặt cắt khí quyển · nhiệt độ theo độ cao</h2>
      <p className="mt-1 text-xs text-secondary">Ranh giới thay đổi theo điều kiện. Chiều cao các dải được nén để dễ quan sát, không theo tỉ lệ thực.</p>
      <div className="mt-3 grid min-w-0 grid-cols-[minmax(0,1fr)_116px] gap-2 sm:grid-cols-[minmax(0,1fr)_178px] sm:gap-3">
        <div className="space-y-1">
          {layers.map((layer) => (
            <button key={layer.id} type="button" onClick={() => onSelectHotspot(layer.id)} aria-pressed={activeHotspotId === layer.id}
              className={`flex min-h-[62px] w-full items-center gap-2 rounded-xl border px-2 text-left transition focus-visible:outline-2 focus-visible:outline-emerald ${activeHotspotId === layer.id ? "border-ink bg-slate-50 ring-1 ring-ink" : "border-line hover:bg-slate-50"}`}>
              <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: layer.color }} />
              <span className="min-w-0"><strong className="block text-xs text-ink">{layer.name}</strong><span className="block text-[11px] text-secondary">{layer.altitude} · {layer.cue}</span><span className="hidden text-[11px] text-secondary sm:block">{layer.trend}</span></span>
            </button>
          ))}
        </div>
        <div className="rounded-xl bg-slate-950 px-1 py-2 text-center text-[10px] font-semibold text-slate-200">
          <span>Xu hướng nhiệt độ</span>
          <svg viewBox="0 0 170 332" role="img" aria-label="Đồ thị định tính: nhiệt độ giảm ở tầng đối lưu, tăng ở tầng bình lưu, giảm ở tầng giữa, tăng ở tầng nhiệt; tầng ngoài không có nhiệt độ không khí cố định" className="mt-1 h-[315px] w-full">
            {layers.map((layer, index) => <rect key={layer.id} x="26" y={index * 63 + 2} width="136" height="60" rx="6" fill={layer.color} opacity={activeHotspotId === layer.id ? 0.27 : 0.11} />)}
            <line x1="25" y1="3" x2="25" y2="315" stroke="#94a3b8" strokeWidth="1" />
            {["600+", "85", "50", "12", "0"].map((label, index) => <g key={label}><line x1="21" y1={index * 75 + 7} x2="163" y2={index * 75 + 7} stroke="#64748b" strokeDasharray="2 4" opacity=".7" /><text x="2" y={index * 75 + 4} fill="#cbd5e1" fontSize="9">{label}</text></g>)}
            <polyline points="112,307 58,232 116,157 61,82 129,29" fill="none" stroke="#fbbf77" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M129 29 L137 9" fill="none" stroke="#fbbf77" strokeWidth="2" strokeDasharray="3 4" opacity=".55" />
            {["112,307", "58,232", "116,157", "61,82", "129,29"].map((point) => { const [x, y] = point.split(",").map(Number); return <circle key={point} cx={x} cy={y} r="3" fill="#fff4df" />; })}
            <text x="27" y="327" fill="#cbd5e1" fontSize="10">lạnh hơn</text><text x="108" y="327" fill="#cbd5e1" fontSize="10">ấm hơn</text>
          </svg>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-secondary">Đường nhiệt độ chỉ thể hiện xu hướng, không phải số đo tại một nơi hay thời điểm. Tầng ngoài quá loãng để gán một nhiệt độ không khí quen thuộc.</p>
    </section>
  );
}

import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from "react";
import { ArrowLeft, Compass, LocateFixed, Minus, Plus, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import data from "../../features/practicalLab/mapData.json";
import { ARCHIPELAGO_SOURCE, VIETNAM_ARCHIPELAGOS } from "../../features/practicalLab/vietnamArchipelagos";
import { isTerrainStyle, mapTilerKey, MAP_PRESETS, type BasemapStyle, type MapPreset } from "../../features/practicalLab/mapStyles";
import {
  INITIAL_VIEW, MAP_BOUNDS, MAP_HEIGHT, MAP_WIDTH, clampView, formatCoordinate,
  geometryPath, project, unproject, zoomView, type Coordinate, type Geometry, type ViewBox,
} from "../../features/practicalLab/mapMath";

type FeatureKind = "point" | "line" | "area" | "archipelago";
type Selection = { id: string; name: string; kind: FeatureKind; coordinate: Coordinate };
type Layers = Record<"point" | "line" | "area", boolean>;
type Mode = "explore" | "practice";
const MapLibreLearningMap = lazy(() => import("../../features/practicalLab/MapLibreLearningMap"));
const DEFAULT_LAYERS: Layers = { point: true, line: true, area: true };
const KIND_LABEL: Record<FeatureKind, string> = { point: "Điểm", line: "Đường", area: "Vùng", archipelago: "Vị trí đại diện" };
const countryNames: Record<string, string> = {
  Vietnam: "Việt Nam", Laos: "Lào", Cambodia: "Campuchia", Thailand: "Thái Lan", Myanmar: "Myanmar",
  Malaysia: "Malaysia", Philippines: "Philippines", Indonesia: "Indonesia", Brunei: "Brunei", India: "Ấn Độ", China: "Trung Quốc", Bangladesh: "Bangladesh",
};
const placeNames: Record<string, string> = { Hanoi: "Hà Nội", Bangkok: "Bangkok", Vientiane: "Viêng Chăn", "Phnom Penh": "Phnôm Pênh", Manila: "Manila", "Kuala Lumpur": "Kuala Lumpur", Jakarta: "Jakarta" };
const countries = data.countries.map((feature) => ({ ...feature, path: geometryPath(feature.geometry as Geometry) }));
const rivers = data.rivers.map((feature) => ({ ...feature, path: geometryPath(feature.geometry as Geometry) }));
const places = data.places.map((feature) => ({ ...feature, coordinates: feature.coordinates as Coordinate, position: project(feature.coordinates as Coordinate) }));
const tasks = [
  { title: "Nhận biết kí hiệu", prompt: "Chấm tròn màu xanh trên bản đồ biểu thị loại đối tượng nào?", options: ["Đô thị", "Sông", "Quốc gia"], answer: "Đô thị", explanation: "Chấm tròn là kí hiệu đặt tại vị trí đô thị. Hình học của dữ liệu này là điểm." },
  { title: "Xác định vị trí", prompt: "Chạm hoặc bấm vào kí hiệu Hà Nội trên bản đồ.", explanation: "Hà Nội được thể hiện bằng một điểm có tọa độ lấy từ Natural Earth; bản đồ không dùng GPS của thiết bị." },
  { title: "Đọc đối tượng đường", prompt: "Sông Mê Công trong dữ liệu bản đồ này có kiểu hình học nào?", options: ["Điểm", "Đường", "Vùng"], answer: "Đường", explanation: "Sông được số hóa thành đường. Kiểu hình học đường khác với phương pháp kí hiệu đường chuyển động dùng để biểu hiện hướng và quy mô một hiện tượng." },
] as const;

function mapPoint(event: { clientX: number; clientY: number }, svg: SVGSVGElement, view: ViewBox): [number, number] {
  const rect = svg.getBoundingClientRect();
  return [view.x + (event.clientX - rect.left) / rect.width * view.width, view.y + (event.clientY - rect.top) / rect.height * view.height];
}

export default function StudentInteractiveMapPage() {
  const [mode, setMode] = useState<Mode>("explore");
  const [layers, setLayers] = useState<Layers>(DEFAULT_LAYERS);
  const [view, setView] = useState<ViewBox>(INITIAL_VIEW);
  const [cursor, setCursor] = useState<Coordinate | null>(null);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [taskIndex, setTaskIndex] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [engine, setEngine] = useState<"loading" | "ready" | "fallback">(() => typeof WebGLRenderingContext === "undefined" || !navigator.onLine ? "fallback" : "loading");
  useEffect(() => {
    const restoreMap = () => { if (typeof WebGLRenderingContext !== "undefined") setEngine("loading"); };
    window.addEventListener("online", restoreMap);
    return () => window.removeEventListener("online", restoreMap);
  }, []);
  const [basemap, setBasemap] = useState<BasemapStyle>("streets");
  const [terrainStatus, setTerrainStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [preset, setPreset] = useState<{ id: number; name: MapPreset }>({ id: 0, name: "region" });
  const [focus, setFocus] = useState<{ id: string; coordinate: Coordinate } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ x: number; y: number; view: ViewBox } | null>(null);
  const movedRef = useRef(false);

  const choose = (feature: Selection) => {
    if (movedRef.current) return;
    setSelected(feature);
    setFocus({ id: feature.id, coordinate: feature.coordinate });
    if (mode === "practice" && taskIndex === 1) {
      setFeedback(feature.id === "hanoi"
        ? { correct: true, text: `Đúng! ${tasks[1].explanation}` }
        : { correct: false, text: `Em vừa chọn ${feature.name}. Hãy tìm kí hiệu Hà Nội ở phía bắc Việt Nam.` });
    }
  };

  const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    dragRef.current = { x: event.clientX, y: event.clientY, view };
    movedRef.current = false;
  };
  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const position = mapPoint(event, svg, view);
    setCursor(unproject(position));
    const drag = dragRef.current;
    if (!drag) return;
    const rect = svg.getBoundingClientRect();
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) < 5 && !movedRef.current) return;
    if (!movedRef.current) { movedRef.current = true; svg.setPointerCapture(event.pointerId); }
    setView(clampView({ ...drag.view, x: drag.view.x - dx / rect.width * drag.view.width, y: drag.view.y - dy / rect.height * drag.view.height }));
  };
  const onPointerUp = (event: ReactPointerEvent<SVGSVGElement>) => {
    dragRef.current = null;
    if (svgRef.current?.hasPointerCapture(event.pointerId)) svgRef.current.releasePointerCapture(event.pointerId);
  };
  const onWheel = (event: ReactWheelEvent<SVGSVGElement>) => {
    event.preventDefault();
    if (!svgRef.current) return;
    setView((current) => zoomView(current, event.deltaY < 0 ? 1.2 : 1 / 1.2, mapPoint(event, svgRef.current!, current)));
  };
  const zoom = (factor: number) => setView((current) => zoomView(current, factor, [current.x + current.width / 2, current.y + current.height / 2]));
  const toggleLayer = (kind: keyof Layers) => {
    setLayers((current) => ({ ...current, [kind]: !current[kind] }));
    if (selected?.kind === kind) setSelected(null);
  };
  const chooseAnswer = (answer: string) => {
    const task = tasks[taskIndex];
    if (!("answer" in task)) return;
    const correct = answer === task.answer;
    setFeedback({ correct, text: `${correct ? "Đúng!" : `Chưa đúng. Đáp án là ${task.answer}.`} ${task.explanation}` });
  };
  const chooseFromList = (id: string) => {
    const archipelago = VIETNAM_ARCHIPELAGOS.find((item) => item.id === id);
    if (archipelago) { choose({ id, name: archipelago.name, kind: "archipelago", coordinate: archipelago.coordinate }); return; }
    const place = places.find((item) => item.id === id);
    if (place) { choose({ id, name: placeNames[place.name] ?? place.name, kind: "point", coordinate: place.coordinates }); return; }
    const river = rivers.find((item) => item.id === id);
    if (river) { choose({ id, name: "Sông Mê Công", kind: "line", coordinate: river.labelCoordinates as Coordinate }); return; }
    const country = countries.find((item) => item.id === id);
    if (country) choose({ id, name: countryNames[country.name] ?? country.name, kind: "area", coordinate: country.labelCoordinates as Coordinate });
  };
  const changeMode = (next: Mode) => { setMode(next); setTaskIndex(0); setFeedback(null); if (next === "practice") setLayers(DEFAULT_LAYERS); };
  const changeBasemap = (next: BasemapStyle) => { setTerrainStatus(isTerrainStyle(next) ? "loading" : "idle"); setBasemap(next); };

  return <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 text-ink sm:px-6">
    <header className="relative overflow-hidden rounded-3xl bg-slate-950 p-5 text-white sm:p-7">
      <div className="pointer-events-none absolute -right-8 -top-24 size-64 rounded-full border border-sky-300/20" aria-hidden="true" />
      <Link to="/student/practical-lab" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/25 px-3 text-sm font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"><ArrowLeft size={16} /> Phòng thực hành</Link>
      <p className="mt-4 text-xs font-bold uppercase tracking-[0.17em] text-sky-300">Bài 2–3 · Sử dụng bản đồ</p>
      <h1 className="mt-2 flex items-center gap-3 text-2xl font-extrabold sm:text-3xl"><Compass className="size-7 text-sky-300" /> Bản đồ tương tác</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-200">Khám phá bản đồ chi tiết từ Đông Nam Á tới đô thị: chuyển góc nhìn, bật các lớp dữ liệu, chạm vào đối tượng và luyện đọc kí hiệu, vị trí, kiểu hình học.</p>
    </header>

    <nav aria-label="Chế độ bản đồ" className="flex gap-2 rounded-2xl bg-slate-100 p-1">
      {(["explore", "practice"] as const).map((item) => <button key={item} type="button" aria-current={mode === item ? "page" : undefined} onClick={() => changeMode(item)} className={`min-h-11 flex-1 rounded-xl px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-emerald ${mode === item ? "bg-white shadow-sm" : "text-secondary hover:bg-white/70"}`}>{item === "explore" ? "Khám phá" : "Luyện tập đọc bản đồ"}</button>)}
    </nav>

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(310px,1fr)]">
      <section className="min-w-0 overflow-hidden rounded-3xl border border-sky-200 bg-white shadow-card" aria-label="Bản đồ Đông Nam Á">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div><h2 className="text-sm font-extrabold">Đông Nam Á và lân cận</h2><p className="text-xs text-secondary">Kéo để di chuyển · cuộn để phóng to{basemap === "terrain3d" ? " · kéo nút phải hoặc chạm hai ngón để nghiêng, xoay" : ""}</p></div>
          {engine === "fallback" && <div className="flex gap-1">
            <button type="button" onClick={() => zoom(1.4)} aria-label="Phóng to bản đồ" title="Phóng to" className="grid size-10 place-items-center rounded-lg border border-line hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald"><Plus size={18} /></button>
            <button type="button" onClick={() => zoom(1 / 1.4)} aria-label="Thu nhỏ bản đồ" title="Thu nhỏ" className="grid size-10 place-items-center rounded-lg border border-line hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald"><Minus size={18} /></button>
            <button type="button" onClick={() => setView(INITIAL_VIEW)} aria-label="Đặt lại khung nhìn" title="Đặt lại khung nhìn" className="grid size-10 place-items-center rounded-lg border border-line hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald"><RotateCcw size={18} /></button>
          </div>}
        </div>
        {engine !== "fallback" && <div className="space-y-3 border-b border-line px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2"><span className="w-full font-bold text-secondary sm:w-auto">Góc nhìn</span>
            {(Object.keys(MAP_PRESETS) as MapPreset[]).map((name) => <button key={name} type="button" onClick={() => setPreset((current) => ({ id: current.id + 1, name }))} className="min-h-10 rounded-lg border border-line bg-white px-3 font-semibold hover:border-emerald focus-visible:outline-2 focus-visible:outline-emerald">{MAP_PRESETS[name].label}</button>)}
          </div>
          <div role="group" aria-label="Kiểu bản đồ nền" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center"><span className="col-span-2 font-bold text-secondary sm:mr-1">Nền bản đồ</span>
            {([ ["streets", "Đường sá"], ["light", "Nền sáng"], ["terrain2d", "Địa hình 2D"], ["terrain3d", "Địa hình 3D"], ["hybrid", "Vệ tinh"] ] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={basemap === value} disabled={value === "hybrid" && !mapTilerKey} onClick={() => changeBasemap(value)} className={`min-h-11 rounded-xl border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald disabled:cursor-not-allowed disabled:opacity-45 ${basemap === value ? "border-emerald bg-emerald/10 text-emerald" : "border-line bg-white hover:border-emerald"}`}>{label}{value === "hybrid" && !mapTilerKey ? " · chưa cấu hình" : ""}</button>)}
          </div>
        </div>}
        {engine !== "fallback" && isTerrainStyle(basemap) && <div className="border-b border-line bg-emerald/5 px-4 py-2 text-xs leading-5 text-secondary"><strong className="text-ink">Chú giải địa hình:</strong> Vùng sáng là sườn hướng sáng, vùng tối là sườn khuất sáng; bóng đổ thể hiện hình dạng địa hình, không biểu thị khoảng cao độ. {basemap === "terrain3d" && "Bề mặt 3D theo DEM, cao độ 1×. Dùng la bàn trên bản đồ để đặt lại hướng Bắc."}</div>}
        {engine !== "fallback" && terrainStatus === "loading" && <p role="status" className="px-4 py-2 text-xs text-secondary">Đang tải dữ liệu địa hình…</p>}
        {engine !== "fallback" && terrainStatus === "error" && <p role="alert" className="px-4 py-2 text-xs text-amber-900">DEM chưa tải được. Đã chuyển về nền sáng; có thể thử lại chế độ địa hình.</p>}
        {engine === "loading" && <p role="status" className="px-4 py-2 text-xs text-secondary">Đang tải bản đồ chi tiết…</p>}
        {engine === "fallback" && <p role="status" className="px-4 py-2 text-xs text-amber-900">Bản đồ chi tiết chưa khả dụng. Đang dùng lược đồ Natural Earth để tiếp tục học và luyện tập.</p>}
        {engine !== "fallback" && <Suspense fallback={<div className="h-[360px] animate-pulse bg-sky-100 sm:h-[520px]" />}><MapLibreLearningMap style={basemap} layers={layers} focus={focus} preset={preset} onChoose={choose} onCursor={setCursor} onReady={() => setEngine("ready")} onError={() => setEngine("fallback")} onTerrainStatus={(status) => { setTerrainStatus(status); if (status === "error") setBasemap("light"); }} /></Suspense>}
        {engine === "fallback" && <>
        <svg ref={svgRef} viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} className="block h-auto w-full cursor-grab select-none bg-[#cce9ec] active:cursor-grabbing" style={{ touchAction: "none" }} role="img" aria-label="Bản đồ khái quát Đông Nam Á với các lớp đô thị, sông và quốc gia" tabIndex={0}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onPointerLeave={() => setCursor(null)} onWheel={onWheel}
          onKeyDown={(event) => {
            if (event.key === "+" || event.key === "=") { event.preventDefault(); zoom(1.4); }
            else if (event.key === "-") { event.preventDefault(); zoom(1 / 1.4); }
            else if (event.key.startsWith("Arrow")) { event.preventDefault(); setView((current) => clampView({ ...current, x: current.x + (event.key === "ArrowRight" ? 30 : event.key === "ArrowLeft" ? -30 : 0), y: current.y + (event.key === "ArrowDown" ? 30 : event.key === "ArrowUp" ? -30 : 0) })); }
          }}>
          <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="#cce9ec" />
          {[90, 100, 110, 120, 130].map((longitude) => { const x = project([longitude, 0])[0]; return <g key={longitude}><path d={`M${x} 0V${MAP_HEIGHT}`} stroke="#fff" strokeOpacity=".55" strokeDasharray="4 8" /><text x={x + 4} y="22" fill="#356575" fontSize="12">{longitude}°Đ</text></g>; })}
          {[-5, 0, 5, 10, 15, 20].map((latitude) => { const y = project([MAP_BOUNDS.west, latitude])[1]; return <g key={latitude}><path d={`M0 ${y}H${MAP_WIDTH}`} stroke="#fff" strokeOpacity=".55" strokeDasharray="4 8" /><text x="6" y={y - 5} fill="#356575" fontSize="12">{Math.abs(latitude)}°{latitude < 0 ? "N" : "B"}</text></g>; })}
          {countries.map((country) => <path key={`base-${country.id}`} d={country.path} fill="#e5eadb" stroke="#a3bbac" strokeWidth="1.2" fillRule="evenodd" />)}
          {layers.area && countries.map((country) => <path key={country.id} data-feature-id={country.id} d={country.path} fill={selected?.id === country.id ? "#6ebdb1" : "#d3e5cb"} fillOpacity=".82" stroke="#718e7f" strokeWidth="1.5" fillRule="evenodd" className="cursor-pointer focus-visible:outline-none" onClick={(event) => { const svg = svgRef.current; if (svg) choose({ id: country.id, name: countryNames[country.name] ?? country.name, kind: "area", coordinate: unproject(mapPoint(event, svg, view)) }); }}><title>{countryNames[country.name] ?? country.name} · vùng lãnh thổ</title></path>)}
          {layers.line && rivers.map((river) => <g key={river.id}>
            <path d={river.path} fill="none" stroke="#f8ffff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            <path data-feature-id={river.id} d={river.path} fill="none" stroke={selected?.id === river.id ? "#0c5477" : "#187da3"} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="cursor-pointer" onClick={(event) => { const svg = svgRef.current; if (svg) choose({ id: river.id, name: "Sông Mê Công", kind: "line", coordinate: unproject(mapPoint(event, svg, view)) }); }}><title>Sông Mê Công · đường</title></path>
          </g>)}
          {layers.point && places.map((place) => <g key={place.id} data-feature-id={place.id} transform={`translate(${place.position[0]} ${place.position[1]})`} className="cursor-pointer" onClick={() => choose({ id: place.id, name: placeNames[place.name] ?? place.name, kind: "point", coordinate: place.coordinates })}>
            <circle r="15" fill="transparent" /><circle r={selected?.id === place.id ? 7 : 5} fill="#0c698a" stroke="white" strokeWidth="2" /><title>{placeNames[place.name] ?? place.name} · đô thị</title>
          </g>)}
          {layers.point && places.filter((place) => ["hanoi", "bangkok", "vientiane", "phnom-penh", "manila"].includes(place.id)).map((place) => <text key={`label-${place.id}`} x={place.position[0] + 11} y={place.position[1] - 9} fill="#17374a" fontSize="14" fontWeight="700" paintOrder="stroke" stroke="#f3f9ef" strokeWidth="4" pointerEvents="none">{placeNames[place.name] ?? place.name}</text>)}
          {VIETNAM_ARCHIPELAGOS.map((item) => { const [x, y] = project(item.coordinate); return <g key={item.id} data-archipelago-id={item.id} transform={`translate(${x} ${y})`} className="cursor-pointer" onClick={() => choose({ id: item.id, name: item.name, kind: "archipelago", coordinate: item.coordinate })}>
            <circle r="17" fill="transparent" /><circle r="7" fill="#ad5d26" stroke="white" strokeWidth="2.5" /><text x="12" y="4" fill="#744018" fontSize="13" fontWeight="700" paintOrder="stroke" stroke="white" strokeWidth="4" pointerEvents="none">{item.name}</text><title>{item.name} · vị trí đại diện</title>
          </g>; })}
        </svg>
        </>}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-secondary"><span className="inline-flex items-center gap-1"><LocateFixed size={15} /> {cursor ? formatCoordinate(cursor) : "Di chuột hoặc chạm bản đồ để xem tọa độ"}</span><span>{engine === "fallback" ? "Lược đồ khái quát · thu phóng tối đa 5×" : "Nền chi tiết · lớp học tập chỉ hiện ở tỉ lệ phù hợp"} · không dùng vị trí thiết bị</span></div>
      </section>

      <aside className="space-y-4">
        <section className="rounded-3xl border border-line bg-white p-5 shadow-card"><h2 className="text-lg font-extrabold">Lớp dữ liệu & chú giải</h2><p className="mt-1 text-sm text-secondary">Bật lớp để xem kí hiệu tương ứng trên bản đồ.</p>
          <div className="mt-4 space-y-2">{(["point", "line", "area"] as const).map((kind) => <label key={kind} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 text-sm"><input type="checkbox" checked={layers[kind]} onChange={() => toggleLayer(kind)} className="size-4 accent-emerald" /><span aria-hidden="true" className={`shrink-0 ${kind === "point" ? "size-3 rounded-full bg-[#0c698a]" : kind === "line" ? "h-1 w-7 rounded bg-[#187da3]" : "size-4 rounded bg-[#d3e5cb] ring-1 ring-[#718e7f]"}`} /><span>{kind === "point" ? "Đô thị (điểm)" : kind === "line" ? "Sông Mê Công (đường)" : "Quốc gia (vùng)"}</span></label>)}</div>
          <div className="mt-3 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm"><span aria-hidden="true" className="mt-1 size-3 shrink-0 rounded-full bg-[#ad5d26] ring-2 ring-white" /><span>Hoàng Sa và Trường Sa · vị trí đại diện ở tỉ lệ khái quát, độc lập với bộ lọc</span></div>
          <label className="mt-4 block text-sm font-semibold">Chọn đối tượng bằng danh sách
            <select value={selected?.id ?? ""} onChange={(event) => chooseFromList(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm">
              <option value="">Chọn đối tượng trên bản đồ</option>
              {layers.point && <optgroup label="Đô thị">{places.map((place) => <option key={place.id} value={place.id}>{placeNames[place.name] ?? place.name}</option>)}</optgroup>}
              <optgroup label="Quần đảo Việt Nam · vị trí đại diện">{VIETNAM_ARCHIPELAGOS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>
              {layers.line && <optgroup label="Sông">{rivers.map((river) => <option key={river.id} value={river.id}>Sông Mê Công</option>)}</optgroup>}
              {layers.area && <optgroup label="Quốc gia">{countries.map((country) => <option key={country.id} value={country.id}>{countryNames[country.name] ?? country.name}</option>)}</optgroup>}
            </select>
          </label>
          <p className="mt-4 text-xs leading-5 text-secondary">Kiểu hình học điểm/đường/vùng mô tả cách lưu vị trí. Phương pháp kí hiệu, chấm điểm, đường chuyển động hay khoanh vùng là cách trình bày nội dung địa lí; hai khái niệm không đồng nhất.</p>
        </section>

        {mode === "explore" ? <section className="rounded-3xl border border-sky-200 bg-sky-50 p-5" aria-live="polite"><h2 className="text-lg font-extrabold text-sky-950">{selected ? selected.name : "Chọn một đối tượng"}</h2>{selected ? <dl className="mt-3 space-y-2 text-sm text-sky-950"><div><dt className="font-bold">Loại</dt><dd>{KIND_LABEL[selected.kind]}{selected.kind === "point" ? " · đô thị" : selected.kind === "line" ? " · sông" : selected.kind === "area" ? " · quốc gia" : " · quần đảo Việt Nam"}</dd></div><div><dt className="font-bold">Vị trí trên bản đồ</dt><dd>{selected.kind === "archipelago" ? `${VIETNAM_ARCHIPELAGOS.find((item) => item.id === selected.id)?.sourceDms} (VN-2000, vị trí đại diện; không phải tọa độ từng đảo)` : <>{formatCoordinate(selected.coordinate)}{selected.kind === "area" ? " (điểm em đã chọn trong vùng)" : selected.kind === "line" ? " (điểm em đã chọn trên đường)" : ""}</>}</dd></div></dl> : <p className="mt-2 text-sm leading-6 text-sky-900">Bấm vào chấm đô thị, đường sông, vùng quốc gia hoặc ký hiệu quần đảo. Em cũng có thể phóng to để quan sát các điểm gần nhau.</p>}</section> : <section className="rounded-3xl border border-emerald/30 bg-emerald/5 p-5"><p className="text-xs font-bold uppercase tracking-wider text-emerald">Nhiệm vụ {taskIndex + 1}/3</p><h2 className="mt-2 text-lg font-extrabold">{tasks[taskIndex].title}</h2><p className="mt-2 text-sm leading-6 text-secondary">{tasks[taskIndex].prompt}</p>
          {"options" in tasks[taskIndex] && <div className="mt-4 grid gap-2">{tasks[taskIndex].options?.map((option) => <button key={option} type="button" onClick={() => chooseAnswer(option)} className="min-h-11 rounded-xl border border-line bg-white px-3 text-left text-sm font-semibold hover:border-emerald focus-visible:outline-2 focus-visible:outline-emerald">{option}</button>)}</div>}
          {feedback && <p role="status" className={`mt-4 rounded-xl p-3 text-sm leading-6 ${feedback.correct ? "bg-emerald/15 text-emerald" : "bg-amber-100 text-amber-900"}`}>{feedback.text}</p>}
          {feedback?.correct && taskIndex < 2 && <button type="button" onClick={() => { setTaskIndex((index) => index + 1); setFeedback(null); if (taskIndex === 0) setLayers(DEFAULT_LAYERS); }} className="mt-4 min-h-11 rounded-xl bg-emerald px-4 text-sm font-bold text-white">Nhiệm vụ tiếp theo →</button>}
          {feedback?.correct && taskIndex === 2 && <p className="mt-3 text-sm font-semibold text-success-700">Đã hoàn thành 3 nhiệm vụ. Kết quả chỉ để tự luyện, không lưu điểm.</p>}
        </section>}

        <section className="rounded-3xl border border-line bg-white p-5 text-xs leading-5 text-secondary"><strong className="text-sm text-ink">Nguồn & giới hạn</strong><p className="mt-2">Nền đường sá: <a className="underline" href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a> / OpenStreetMap; nguồn và giấy phép hiện trên bản đồ. DEM địa hình: <a className="underline" href="https://mapterhorn.com/attribution" target="_blank" rel="noreferrer">Mapterhorn và danh mục nguồn gốc, giấy phép</a>, dữ liệu toàn cầu khoảng 30 m; attribution DEM cũng hiện trên bản đồ khi bật địa hình. Nền vệ tinh tùy chọn: MapTiler, cần cấu hình riêng. Lớp học tập và lược đồ dự phòng: <a className="underline" href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a> 1:110m. Ký hiệu Hoàng Sa, Trường Sa: <a className="underline" href={ARCHIPELAGO_SOURCE.url} target="_blank" rel="noreferrer">Danh mục địa danh theo Thông tư 33/2024/TT-BTNMT</a>, tọa độ đại diện VN-2000 tại tỉ lệ 1:6.000.000; đặt gần đúng trên nền WGS84, không coi hai hệ tọa độ tương đương. Không thể hiện vị trí chính xác từng đảo, ranh giới biển hay cơ sở xác định chủ quyền. Khi phóng gần, nền bản đồ cung cấp chi tiết riêng; không dùng bản đồ này để dẫn đường hoặc lập quy hoạch.</p></section>
      </aside>
    </div>
  </main>;
}

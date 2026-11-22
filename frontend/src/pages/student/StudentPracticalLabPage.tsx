import { useMemo, useRef, useState } from "react";
import { ArrowLeft, CloudRain, Compass, Download, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { MONTHS, analyzeClimate, emptyClimateRows, parseClimateTable, parseClimateValue, type ClimateRow } from "../../features/practicalLab/climate";
import { CLIMATE_STATIONS } from "../../features/practicalLab/climateStations";
import { MonthlySeriesChart, type MonthlySeriesChartHandle } from "../../features/practicalLab/MonthlySeriesChart";

const format = (value: number, digits = 1) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: digits }).format(value);
const monthLabels = MONTHS.map((_, index) => `T${index + 1}`);

export function buildClimateCsv(rows: ClimateRow[], metadata: { place: string; period: string; source: string }): string {
  const safe = (value: string) => `"${value.replaceAll('"', '""')}"`;
  return "\uFEFF" + [
    `Địa điểm;${safe(metadata.place)}`,
    `Giai đoạn;${safe(metadata.period)}`,
    `Nguồn;${safe(metadata.source)}`,
    "Tháng;Nhiệt độ (°C);Lượng mưa (mm)",
    ...rows.map((row, index) => `${index + 1};${safe(row.temperature)};${safe(row.rainfall)}`),
  ].join("\r\n");
}

function download(name: string, href: string) {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export default function StudentPracticalLabPage() {
  const [mode, setMode] = useState<"explore" | "practice">("explore");
  const [stationId, setStationId] = useState(CLIMATE_STATIONS[0].id);
  const [practiceRows, setPracticeRows] = useState<ClimateRow[]>(emptyClimateRows);
  const [place, setPlace] = useState("");
  const [period, setPeriod] = useState("");
  const [source, setSource] = useState("");
  const [paste, setPaste] = useState("");
  const [pasteError, setPasteError] = useState("");
  const [comment, setComment] = useState("");
  const [showGrid, setShowGrid] = useState(true);
  const [showPoints, setShowPoints] = useState(true);
  const [exportError, setExportError] = useState("");
  const chartRef = useRef<MonthlySeriesChartHandle>(null);
  const station = CLIMATE_STATIONS.find((item) => item.id === stationId) ?? CLIMATE_STATIONS[0];
  const rows = mode === "explore" ? station.rows : practiceRows;
  const summary = useMemo(() => analyzeClimate(rows), [rows]);
  const validCount = rows.filter((row) => parseClimateValue(row.temperature, "temperature") !== null && parseClimateValue(row.rainfall, "rainfall") !== null).length;
  const metadata = mode === "explore"
    ? { place: station.location, period: station.period, source: station.source + " — " + station.sourceUrl }
    : { place: place.trim() || "Chưa khai báo", period: period.trim() || "Chưa khai báo", source: source.trim() || "Học sinh tự nhập; nguồn chưa xác minh" };
  const series = useMemo(() => [
    { label: "Lượng mưa", unit: "mm", kind: "bar" as const, color: "#0284c7", values: rows.map((row) => parseClimateValue(row.rainfall, "rainfall")) },
    { label: "Nhiệt độ", unit: "°C", kind: "line" as const, color: "#ea580c", values: rows.map((row) => parseClimateValue(row.temperature, "temperature")) },
  ] as const, [rows]);

  const changeValue = (index: number, field: keyof ClimateRow, value: string) =>
    setPracticeRows((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value } : row));

  function useStationForPractice() {
    setPracticeRows(station.rows.map((row) => ({ ...row })));
    setPlace(station.location);
    setPeriod(station.period);
    setSource(station.source + " — " + station.sourceUrl);
    setMode("practice");
  }

  function importTable() {
    const result = parseClimateTable(paste);
    if ("error" in result) { setPasteError(result.error); return; }
    setPracticeRows(result.rows);
    setPasteError("");
  }

  function exportPng() {
    const image = chartRef.current?.toPng([
      `Địa điểm: ${metadata.place}`,
      `Giai đoạn: ${metadata.period}`,
      `Nguồn: ${mode === "explore" ? station.source : metadata.source}`,
      "Nhiệt độ: °C · Lượng mưa: mm",
    ]);
    if (!image) { setExportError("Chưa thể xuất biểu đồ. Vui lòng thử lại sau khi biểu đồ hiển thị."); return; }
    setExportError("");
    download("bieu-do-khi-hau.png", image);
  }

  function exportCsv() {
    const url = URL.createObjectURL(new Blob([buildClimateCsv(rows, metadata)], { type: "text/csv;charset=utf-8" }));
    download("so-lieu-khi-hau.csv", url);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 text-ink sm:px-6">
    <header className="relative overflow-hidden rounded-3xl bg-slate-950 p-6 text-white sm:p-8">
      <div className="pointer-events-none absolute -right-8 -top-20 size-56 rounded-full border border-sky-300/20 sm:size-72" aria-hidden="true" />
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-300">Phòng thực hành · Địa lí 10</p>
      <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">Biểu đồ khí hậu</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-200">Quan sát nhiệt độ và lượng mưa trong năm, rồi tự dựng biểu đồ để luyện đọc và nhận xét số liệu.</p>
      <Link to="/student/3d-lab" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/30 px-3 text-sm font-semibold hover:bg-white/10"><ArrowLeft className="size-4" /> Thư viện mô phỏng</Link>
    </header>

    <Link to="/student/practical-lab/orographic-rainfall" className="flex min-h-20 items-center gap-4 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sky-950 transition hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-sky-700">
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-sky-700 text-white"><CloudRain className="size-6" /></span>
      <span className="min-w-0"><strong className="block text-sm font-extrabold sm:text-base">Khám phá mưa địa hình · Bài 9</strong><span className="mt-1 block text-xs leading-5 text-sky-800 sm:text-sm">Đổi độ cao núi, độ ẩm và chiều gió để quan sát mưa ở sườn đón gió.</span></span>
      <span aria-hidden="true" className="ml-auto shrink-0 font-bold">→</span>
    </Link>

    <Link to="/student/practical-lab/interactive-map" className="flex min-h-20 items-center gap-4 rounded-2xl border border-emerald/25 bg-emerald/5 p-4 text-ink transition hover:border-emerald/50 focus-visible:outline-2 focus-visible:outline-emerald">
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-emerald text-white"><Compass className="size-6" /></span>
      <span className="min-w-0"><strong className="block text-sm font-extrabold sm:text-base">Bản đồ tương tác · Bài 2–3</strong><span className="mt-1 block text-xs leading-5 text-secondary sm:text-sm">Khám phá đô thị, sông và quốc gia; luyện đọc kí hiệu và vị trí trên bản đồ thật.</span></span>
      <span aria-hidden="true" className="ml-auto shrink-0 font-bold">→</span>
    </Link>

    <nav aria-label="Chế độ học tập" className="flex gap-2 rounded-2xl bg-slate-100 p-1">
      {(["explore", "practice"] as const).map((item) => <button key={item} type="button" aria-current={mode === item ? "page" : undefined} onClick={() => setMode(item)} className={`min-h-11 flex-1 rounded-xl px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-emerald ${mode === item ? "bg-white text-ink shadow-sm" : "text-secondary hover:bg-white/70"}`}>{item === "explore" ? "Khám phá" : "Thực hành"}</button>)}
    </nav>

    {mode === "explore" ? <section className="rounded-3xl border border-line bg-white p-4 shadow-card sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-lg font-extrabold">Số liệu trạm khí tượng</h2><p className="mt-1 text-sm text-secondary">Chọn trạm, quan sát cột mưa và đường nhiệt độ. Hai trục tung có đơn vị riêng.</p></div>
        <button type="button" onClick={useStationForPractice} className="min-h-10 rounded-xl bg-emerald px-4 text-sm font-bold text-white hover:opacity-90">Dùng số liệu này để thực hành</button>
      </div>
      <label className="mt-4 block max-w-sm text-sm font-semibold">Trạm khí tượng
        <select value={stationId} onChange={(event) => setStationId(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3">{CLIMATE_STATIONS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      </label>
      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="font-bold">Địa điểm</dt><dd className="text-secondary">{station.location}</dd></div>
        <div><dt className="font-bold">Giai đoạn</dt><dd className="text-secondary">{station.period}</dd></div>
        <div className="sm:col-span-2"><dt className="font-bold">Nguồn và đơn vị</dt><dd className="text-secondary"><a href={station.sourceUrl} target="_blank" rel="noreferrer" className="text-sky-700 underline">{station.source}</a>. Nhiệt độ °C, lượng mưa mm.</dd></div>
      </dl>
    </section> : <section className="rounded-3xl border border-line bg-white p-4 shadow-card sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-extrabold">Nhập số liệu 12 tháng</h2><p className="mt-1 text-sm text-secondary">Nhập từng ô hoặc dán bảng 12 dòng: nhiệt độ; lượng mưa. Dấu phẩy thập phân được chấp nhận.</p></div><button type="button" onClick={() => { setPracticeRows(emptyClimateRows()); setPasteError(""); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold hover:bg-slate-50"><RotateCcw className="size-4" /> Xóa bảng</button></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Field label="Địa điểm" value={place} onChange={setPlace} placeholder="Ví dụ: Hà Nội" />
        <Field label="Giai đoạn số liệu" value={period} onChange={setPeriod} placeholder="Ví dụ: 1991–2020" />
        <Field label="Nguồn số liệu" value={source} onChange={setSource} placeholder="Sách, trạm hoặc cơ quan công bố" />
      </div>
      <details className="mt-4 rounded-xl border border-line p-3"><summary className="cursor-pointer text-sm font-bold">Dán bảng 12 tháng</summary><p className="mt-2 text-xs text-secondary">Mỗi dòng gồm nhiệt độ và lượng mưa, ngăn bằng Tab hoặc dấu chấm phẩy; có thể thêm cột tháng ở đầu.</p><textarea aria-label="Bảng số liệu 12 tháng" value={paste} onChange={(event) => setPaste(event.target.value)} rows={5} className="mt-2 w-full rounded-lg border border-line p-2 text-sm" placeholder={"16,6;22,5\n17,7;24,6\n..."} /><button type="button" onClick={importTable} className="min-h-10 rounded-xl bg-emerald px-4 text-sm font-bold text-white">Áp dụng bảng</button>{pasteError && <p role="alert" className="mt-2 text-sm text-red-700">{pasteError}</p>}</details>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{MONTHS.map((month, index) => <div key={month} className="rounded-xl border border-line bg-slate-50 p-3"><strong className="text-sm">{month}</strong><div className="mt-2 grid grid-cols-2 gap-2">{(["temperature", "rainfall"] as const).map((field) => { const raw = practiceRows[index][field]; const invalid = raw.trim() !== "" && parseClimateValue(raw, field) === null; return <label key={field} className="block text-xs font-semibold text-secondary">{field === "temperature" ? "Nhiệt độ (°C)" : "Lượng mưa (mm)"}<input aria-label={`${month} ${field === "temperature" ? "nhiệt độ" : "lượng mưa"}`} type="text" inputMode="decimal" value={raw} onChange={(event) => changeValue(index, field, event.target.value)} aria-invalid={invalid} className={`mt-1 w-full min-w-0 rounded-lg border bg-white px-2 py-2 text-sm text-ink outline-none focus:border-emerald ${invalid ? "border-red-500" : "border-line"}`} />{invalid && <span className="mt-1 block text-[11px] text-red-700">Cần số hợp lệ{field === "rainfall" ? " ≥ 0" : ""}.</span>}</label>; })}</div></div>)}</div>
      <p className="mt-3 text-xs font-semibold text-secondary" role="status">Đủ hai giá trị hợp lệ: {validCount}/12 tháng. Dữ liệu tự nhập chỉ ở phiên này; tải lại trang sẽ xóa.</p>
    </section>}

    <section aria-labelledby="climate-chart-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="climate-chart-heading" className="text-lg font-extrabold">Biểu đồ nhiệt độ · lượng mưa</h2><p className="text-sm text-secondary">Cột: lượng mưa (mm), trục trái. Đường: nhiệt độ (°C), trục phải.</p></div><div className="flex flex-wrap gap-2"><button type="button" disabled={!summary} onClick={exportPng} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold disabled:opacity-50"><Download className="size-4" /> PNG</button><button type="button" disabled={!summary} onClick={exportCsv} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold disabled:opacity-50"><Download className="size-4" /> CSV</button></div></div>
      {mode === "practice" && <div className="flex flex-wrap gap-4 text-sm text-secondary"><label className="inline-flex items-center gap-2"><input type="checkbox" checked={showGrid} onChange={(event) => setShowGrid(event.target.checked)} /> Lưới tọa độ</label><label className="inline-flex items-center gap-2"><input type="checkbox" checked={showPoints} onChange={(event) => setShowPoints(event.target.checked)} /> Điểm trên đường nhiệt</label></div>}
      <MonthlySeriesChart ref={chartRef} labels={monthLabels} series={[series[0], series[1]]} showGrid={showGrid} showPoints={showPoints} />
      {exportError && <p role="alert" className="text-sm text-red-700">{exportError}</p>}
    </section>

    <section className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-6"><h2 className="text-lg font-extrabold">Đọc và nhận xét số liệu</h2>{summary ? <><p className="mt-1 text-xs text-secondary">Các chỉ số dưới đây được tính từ 12 tháng đã chọn; chúng không phải nhận xét của học sinh.</p><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Metric label="Nhiệt độ trung bình năm" value={`${format(summary.meanTemperature)} °C`} /><Metric label="Biên độ nhiệt năm" value={`${format(summary.temperatureRange)} °C`} /><Metric label="Tổng lượng mưa năm" value={`${format(summary.totalRainfall)} mm`} /><Metric label="Nóng nhất / lạnh nhất" value={`${MONTHS[summary.warmestMonth]} / ${MONTHS[summary.coolestMonth]}`} /><Metric label="Mưa nhiều nhất / ít nhất" value={`${MONTHS[summary.wettestMonth]} / ${MONTHS[summary.driestMonth]}`} />
    </div><p className="mt-3 text-xs text-secondary">Nếu nhiều tháng bằng nhau, bảng nêu tháng xuất hiện đầu tiên. Chưa tự kết luận mùa mưa hoặc mùa khô.{mode === "explore" && " Tổng mưa cộng từ 12 giá trị tháng đã làm tròn là 1.670,0 mm; cột năm của quy chuẩn ghi 1.670,1 mm."}</p></> : <p className="mt-3 text-sm text-secondary">Cần đủ 12 tháng hợp lệ để tính các chỉ số. Giá trị thiếu hoặc sai định dạng không được thay bằng 0.</p>}
      {mode === "practice" && <div className="mt-5"><label htmlFor="climate-comment" className="text-sm font-bold">Nhận xét của em</label><p className="mt-1 text-xs text-secondary">Gợi ý: nêu tháng cao/thấp, so sánh biến thiên nhiệt và mưa, rồi giải thích dựa trên địa điểm. Em tự viết kết luận.</p><textarea id="climate-comment" value={comment} onChange={(event) => setComment(event.target.value)} rows={4} className="mt-2 w-full rounded-xl border border-line p-3 text-sm" placeholder="Quan sát biểu đồ, em nhận thấy..." /><p className="text-xs text-secondary">Nhận xét chưa được lưu lên máy chủ hoặc gửi để chấm.</p></div>}
    </section>
  </main>;
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="text-xs font-semibold text-secondary">{label}<input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="mt-1 min-h-10 w-full rounded-lg border border-line px-3 text-sm text-ink" /></label>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-sky-50 p-4"><p className="text-xs font-semibold text-secondary">{label}</p><p className="mt-2 text-base font-extrabold text-ink">{value}</p></div>;
}

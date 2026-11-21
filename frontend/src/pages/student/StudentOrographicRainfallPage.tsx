import { useEffect, useState } from "react";
import { ArrowLeft, ArrowLeftRight, CloudRain, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { Link } from "react-router-dom";
import { OrographicScene } from "../../features/practicalLab/OrographicScene";
import { describeOrographicConditions, PHASES, type MountainHeight, type Moisture, type OrographicSettings, type Phase } from "../../features/practicalLab/orographicModel";

const INITIAL: OrographicSettings = { height: "medium", moisture: "high", direction: "right" };
const heightOptions: { value: MountainHeight; label: string }[] = [
  { value: "low", label: "Thấp" }, { value: "medium", label: "Trung bình" }, { value: "high", label: "Cao" },
];
const moistureOptions: { value: Moisture; label: string }[] = [
  { value: "low", label: "Thấp" }, { value: "medium", label: "Trung bình" }, { value: "high", label: "Cao" },
];

export default function StudentOrographicRainfallPage() {
  const [settings, setSettings] = useState<OrographicSettings>(INITIAL);
  const [phase, setPhase] = useState<Phase>(2);
  const [playing, setPlaying] = useState(false);
  const result = describeOrographicConditions(settings);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setPhase((current) => {
        if (current === 3) { setPlaying(false); return current; }
        return (current + 1) as Phase;
      });
    }, 2100);
    return () => window.clearInterval(timer);
  }, [playing]);

  function reset() {
    setPlaying(false);
    setSettings(INITIAL);
    setPhase(0);
  }

  function step() {
    setPlaying(false);
    setPhase((current) => current === 3 ? 0 : ((current + 1) as Phase));
  }

  return <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 text-ink sm:px-6">
    <header className="relative overflow-hidden rounded-3xl bg-slate-950 p-5 text-white sm:p-7">
      <div className="pointer-events-none absolute -right-10 -top-24 size-72 rounded-full border border-sky-300/20" aria-hidden="true" />
      <Link to="/student/practical-lab" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/25 px-3 text-sm font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><ArrowLeft size={16} /> Phòng thực hành</Link>
      <p className="mt-4 text-xs font-bold uppercase tracking-[0.17em] text-sky-300">Bài 9 · Khí quyển và các yếu tố khí hậu</p>
      <h1 className="mt-2 flex items-center gap-3 text-2xl font-extrabold sm:text-3xl"><CloudRain className="size-7 text-sky-300" /> Mưa địa hình</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-200">Theo dõi một khối khí đi qua núi. Đổi độ cao, độ ẩm và chiều gió để tìm hiểu khi nào có mây, mưa và vùng khuất mưa.</p>
    </header>

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(310px,1fr)]">
      <section className="min-w-0 space-y-4" aria-label="Mô phỏng mưa địa hình">
        <OrographicScene settings={settings} phase={phase} playing={playing} />
        <div className="rounded-3xl border border-line bg-white p-4 shadow-card sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-extrabold">Diễn tiến khối khí</h2><p className="text-sm text-secondary">Chọn từng bước hoặc để mô phỏng tự chạy.</p></div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { if (phase === 3) setPhase(0); setPlaying((value) => !value); }} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald px-4 text-sm font-bold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald">{playing ? <Pause size={17} /> : <Play size={17} />} {playing ? "Tạm dừng" : "Phát"}</button>
              <button type="button" onClick={step} title="Sang bước tiếp theo" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald"><SkipForward size={17} /> Từng bước</button>
              <button type="button" onClick={reset} title="Đặt lại tình huống mẫu" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-sm font-semibold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald"><RotateCcw size={17} /> Đặt lại</button>
            </div>
          </div>
          <ol className="mt-4 grid gap-2 sm:grid-cols-2">
            {PHASES.map((item, index) => <li key={item.title}><button type="button" onClick={() => { setPlaying(false); setPhase(index as Phase); }} aria-current={phase === index ? "step" : undefined} className={`flex min-h-12 w-full items-center gap-3 rounded-xl border p-3 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald ${phase === index ? "border-sky-500 bg-sky-50 text-sky-950" : "border-line text-secondary hover:bg-slate-50"}`}><span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs ${phase === index ? "bg-sky-700 text-white" : "bg-slate-100"}`}>{index + 1}</span>{item.title}</button></li>)}
          </ol>
          <div aria-live="polite" className="mt-4 rounded-2xl bg-slate-50 p-4"><strong className="text-sm">Bước {phase + 1}: {PHASES[phase].title}</strong><p className="mt-1 text-sm leading-6 text-secondary">{PHASES[phase].detail}</p></div>
        </div>
      </section>

      <aside className="space-y-4">
        <section className="rounded-3xl border border-line bg-white p-5 shadow-card" aria-labelledby="oro-controls-heading">
          <h2 id="oro-controls-heading" className="text-lg font-extrabold">Thay đổi điều kiện</h2>
          <p className="mt-1 text-sm text-secondary">Thử ít nhất hai tình huống và so sánh hai sườn núi.</p>
          <fieldset className="mt-5"><legend className="text-sm font-bold">Độ cao núi</legend><div className="mt-2 grid grid-cols-3 gap-2">{heightOptions.map((option) => <button key={option.value} type="button" aria-pressed={settings.height === option.value} onClick={() => setSettings((current) => ({ ...current, height: option.value }))} className={`min-h-11 rounded-xl border px-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-emerald sm:text-sm ${settings.height === option.value ? "border-emerald bg-emerald/10 text-emerald" : "border-line hover:bg-slate-50"}`}>{option.label}</button>)}</div></fieldset>
          <fieldset className="mt-5"><legend className="text-sm font-bold">Độ ẩm ban đầu</legend><div className="mt-2 grid grid-cols-3 gap-2">{moistureOptions.map((option) => <button key={option.value} type="button" aria-pressed={settings.moisture === option.value} onClick={() => setSettings((current) => ({ ...current, moisture: option.value }))} className={`min-h-11 rounded-xl border px-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-emerald sm:text-sm ${settings.moisture === option.value ? "border-emerald bg-emerald/10 text-emerald" : "border-line hover:bg-slate-50"}`}>{option.label}</button>)}</div></fieldset>
          <button type="button" onClick={() => setSettings((current) => ({ ...current, direction: current.direction === "right" ? "left" : "right" }))} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-sky-300 bg-sky-50 px-3 text-sm font-bold text-sky-900 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-700"><ArrowLeftRight size={18} /> Đảo hướng gió</button>
          <p className="mt-2 text-center text-xs text-secondary">Hiện tại: {settings.direction === "right" ? "trái → phải" : "phải → trái"}</p>
        </section>
        <section className="rounded-3xl border border-sky-200 bg-sky-50 p-5" aria-live="polite">
          <p className="text-xs font-bold uppercase tracking-wider text-sky-800">Quan sát tình huống này</p>
          <h2 className="mt-2 text-lg font-extrabold text-sky-950">{result.rain ? "Mưa ở sườn đón gió" : result.cloud ? "Có mây, chưa hiện mưa" : "Không phải lần vượt núi nào cũng mưa"}</h2>
          <p className="mt-2 text-sm leading-6 text-sky-950">{result.summary}</p>
          <p className="mt-3 border-t border-sky-200 pt-3 text-xs leading-5 text-sky-900">Đây là mô hình định tính, không dự báo lượng mưa hay nhiệt độ. Độ ẩm, độ cao, gió và các điều kiện khí quyển khác cùng ảnh hưởng đến hiện tượng thật.</p>
        </section>
      </aside>
    </div>

    <section className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-6">
      <h2 className="text-lg font-extrabold">Thử giải thích</h2>
      <ol className="mt-3 grid gap-3 text-sm leading-6 text-secondary md:grid-cols-3">
        <li className="rounded-2xl bg-slate-50 p-4"><strong className="text-ink">01 · So sánh</strong><p className="mt-1">Khi đổi độ ẩm từ cao xuống thấp, mây và mưa ở sườn đón gió thay đổi thế nào?</p></li>
        <li className="rounded-2xl bg-slate-50 p-4"><strong className="text-ink">02 · Đổi chiều gió</strong><p className="mt-1">Sau khi đảo gió, sườn nào trở thành sườn đón gió? Vì sao vùng khuất mưa đổi bên?</p></li>
        <li className="rounded-2xl bg-slate-50 p-4"><strong className="text-ink">03 · Giải thích</strong><p className="mt-1">Tại sao không thể kết luận cứ có núi là chắc chắn có mưa?</p></li>
      </ol>
      <p className="mt-4 text-xs text-secondary">Tham khảo: <a className="underline" href="https://forecast.weather.gov/glossary.php?word=orographic" target="_blank" rel="noreferrer">NOAA · Orographic lifting</a> và <a className="underline" href="https://weather.metoffice.gov.uk/learn-about/weather/types-of-weather/wind/foehn-effect" target="_blank" rel="noreferrer">Met Office · Foehn effect</a>.</p>
    </section>
  </main>;
}

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Box, ChartNoAxesCombined, CloudRain, Gamepad2, Image, Layers3, Map, Video } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { infographicImageUrl, listStudentInfographics, type InfographicAsset } from "../../service/api/infographics";
import { geo10Chapters, geo10Lessons } from "../../data/geo10Curriculum";

type Kind = "3D" | "Bản đồ" | "Thực hành" | "Hình ảnh" | "Trò chơi" | "Video";
const filters: Array<"Tất cả" | Kind> = ["Tất cả", "3D", "Bản đồ", "Thực hành", "Hình ảnh", "Trò chơi", "Video"];
const chapter = (number: number) => geo10Chapters.find(item => item.number === number)?.title ?? "Địa lí 10";
const lesson = (number: number) => geo10Lessons.some(item => item.number === number) ? `Bài ${number}` : "Địa lí 10";
const resources = [
  { title: "Trái Đất tự quay", description: "Quan sát ngày đêm và thay đổi góc nhìn trên quả cầu 3D.", topic: chapter(2), lesson: lesson(5), kind: "3D", path: "/student/3d-lab/earth-rotation", icon: Box, color: "from-slate-950 via-sky-950 to-teal-800", earth: true },
  { title: "Cấu tạo bên trong Trái Đất", description: "Xem các lớp vỏ, Manti và nhân bằng mặt cắt 3D.", topic: chapter(2), lesson: lesson(4), kind: "3D", path: "/student/3d-lab/earth-layers", icon: Layers3, color: "from-orange-950 via-amber-800 to-orange-500" },
  { title: "Kiến tạo mảng và núi lửa", description: "Thử các chuyển động hội tụ, phân kì và trượt ngang.", topic: chapter(3), lesson: `${lesson(6)}–${lesson(8).replace("Bài ", "")}`, kind: "3D", path: "/student/3d-lab/plate-tectonics", icon: Layers3, color: "from-slate-900 via-stone-700 to-orange-700" },
  { title: "Các tầng khí quyển", description: "Khám phá năm tầng khí quyển và vai trò của ôdôn.", topic: chapter(4), lesson: lesson(9), kind: "3D", path: "/student/3d-lab/atmosphere-layers", icon: Box, color: "from-blue-950 via-sky-700 to-cyan-400" },
  { title: "Mưa địa hình", description: "Thay đổi sườn núi, hướng gió để quan sát mưa và bóng mưa.", topic: chapter(4), lesson: "Thực hành", kind: "Thực hành", path: "/student/practical-lab/orographic-rainfall", icon: CloudRain, color: "from-sky-950 via-blue-700 to-cyan-300" },
  { title: "Biểu đồ khí hậu", description: "Nhập số liệu và dựng biểu đồ nhiệt độ, lượng mưa.", topic: chapter(4), lesson: "Thực hành", kind: "Thực hành", path: "/student/practical-lab", icon: ChartNoAxesCombined, color: "from-teal-950 via-emerald-700 to-lime-300" },
  { title: "Bản đồ tương tác 2D/3D", description: "Khám phá địa hình, ký hiệu và vị trí trên bản đồ Việt Nam.", topic: chapter(1), lesson: `${lesson(2)}–${lesson(3).replace("Bài ", "")}`, kind: "Bản đồ", path: "/student/practical-lab/interactive-map", icon: Map, color: "from-slate-900 via-emerald-800 to-sky-400" },
  { title: "Trò chơi Địa lí", description: "Ôn kiến thức bằng các trò chơi đang có trong thư viện.", topic: "Ôn tập", lesson: "Nhiều bài", kind: "Trò chơi", path: "/student/games", icon: Gamepad2, color: "from-violet-950 via-indigo-700 to-fuchsia-500" },
  { title: "Infographic của lớp", description: "Xem hình ảnh và sơ đồ giáo viên đã đăng cho lớp.", topic: "Học liệu lớp", lesson: "Theo lớp", kind: "Hình ảnh", path: "/student/infographics", icon: Image, color: "from-rose-950 via-pink-700 to-amber-300" },
  { title: "Video tương tác", description: "Xem video và hoạt động do giáo viên chia sẻ.", topic: "Học liệu lớp", lesson: "Theo lớp", kind: "Video", path: "/student/videos", icon: Video, color: "from-indigo-950 via-blue-800 to-sky-500" },
] as const;

export default function StudentExplorePage() {
  const { session } = useAuth();
  const [filter, setFilter] = useState<(typeof filters)[number]>("Tất cả");
  const [infographics, setInfographics] = useState<InfographicAsset[]>([]);
  const [imageState, setImageState] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setImageState("loading");
    void listStudentInfographics(1).then(result => { if (active) { setInfographics(result.data.slice(0, 3)); setImageState("ready"); } })
      .catch(() => { if (active) setImageState("error"); });
    return () => { active = false; };
  }, [session?.userId, retry]);
  const visible = resources.filter(item => filter === "Tất cả" || item.kind === filter);
  const topics = [...new Set(visible.map(item => item.topic))];
  return <main className="mx-auto max-w-7xl space-y-7 px-4 py-6 text-ink sm:px-6 sm:py-8">
    <header className="relative overflow-hidden rounded-[2rem] bg-slate-950 px-6 py-9 text-white sm:px-10 sm:py-12">
      <div className="pointer-events-none absolute -right-16 -top-32 size-96 rounded-full border border-sky-300/25 shadow-[0_0_100px_30px_rgba(45,212,191,.14)]" aria-hidden="true" />
      <p className="text-xs font-extrabold uppercase tracking-[.2em] text-cyan-300">Thư viện Địa lí 10</p>
      <h1 className="mt-3 max-w-2xl text-3xl font-extrabold leading-tight sm:text-5xl">Khám phá thế giới bằng quan sát và thử nghiệm.</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-slate-200 sm:text-base">Chọn một chủ đề, mở học liệu và tự tìm câu trả lời qua bản đồ, mô hình, biểu đồ và trò chơi.</p>
    </header>
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc loại học liệu">{filters.map(item => <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)} className={`min-h-11 rounded-full border px-4 text-sm font-bold focus-visible:outline-2 focus-visible:outline-emerald ${filter === item ? "border-emerald bg-emerald text-white" : "border-line bg-white text-secondary hover:border-emerald hover:text-ink"}`}>{item}</button>)}</div>
    {topics.map(topic => <section key={topic} aria-label={`Học liệu chủ đề ${topic}`} className="space-y-3">
      <h2 className="text-xl font-extrabold">{topic}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{visible.filter(item => item.topic === topic).map(item => {
      const Icon = item.icon;
      return <Link key={item.path} to={item.path} className="group flex min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-card focus-visible:outline-2 focus-visible:outline-emerald">
        <div className={`relative flex h-44 items-end overflow-hidden bg-gradient-to-br ${item.color} p-5 text-white`}>
          {"earth" in item && item.earth ? <img src="/textures/earth-natural-earth-110m.png" alt="" className="pointer-events-none absolute -right-12 -top-16 size-64 rounded-full object-cover opacity-85 shadow-[0_0_50px_rgba(56,189,248,.7)]" /> : <Icon className="pointer-events-none absolute -right-7 -top-9 size-52 rotate-12 text-white/15" strokeWidth={0.75} aria-hidden="true" />}
          <span className="relative rounded-full border border-white/30 bg-slate-950/35 px-3 py-1 text-xs font-bold backdrop-blur-sm">{item.topic} · {item.lesson}</span>
        </div>
        <div className="flex flex-1 flex-col p-5"><span className="text-xs font-extrabold uppercase tracking-wide text-emerald">{item.kind}</span><h3 className="mt-2 text-lg font-extrabold group-hover:text-emerald">{item.title}</h3><p className="mt-2 text-sm leading-6 text-secondary">{item.description}</p><span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-bold text-emerald">Vào trải nghiệm <ArrowUpRight className="size-4" /></span></div>
      </Link>;
    })}</div></section>)}
    {(filter === "Tất cả" || filter === "Hình ảnh") && <section aria-labelledby="infographic-preview" className="space-y-3"><div className="flex flex-wrap items-end justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-widest text-emerald">Từ lớp học của em</p><h2 id="infographic-preview" className="mt-1 text-xl font-extrabold">Infographic mới</h2></div><Link to="/student/infographics" className="min-h-11 text-sm font-bold text-emerald">Xem tất cả →</Link></div>
      {imageState === "loading" ? <p role="status" className="rounded-2xl border border-line bg-white p-5 text-sm">Đang tải infographic…</p> : imageState === "error" ? <p role="alert" className="rounded-2xl border border-line bg-white p-5 text-sm">Không thể tải infographic. <button type="button" className="font-bold text-emerald underline" onClick={() => setRetry(value => value + 1)}>Thử lại</button></p> : infographics.length === 0 ? <p className="rounded-2xl border border-line bg-white p-5 text-sm text-secondary">Lớp của em chưa có infographic được đăng.</p> : <div className="grid gap-3 sm:grid-cols-3">{infographics.map(item => <Link key={`${item.id}:${item.classroomId}`} to="/student/infographics" className="overflow-hidden rounded-2xl border border-line bg-white"><img src={infographicImageUrl(item)} alt="" className="h-36 w-full bg-canvas object-cover" /><span className="block p-3 text-sm font-bold">{item.title}<span className="mt-1 block text-xs font-normal text-secondary">{item.classroomName}</span></span></Link>)}</div>}
    </section>}
  </main>;
}

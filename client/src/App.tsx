import { BoardView } from "./components/BoardView";

export default function App() {
  return (
    <div className="min-h-screen bg-zinc-100">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-3">
            <span className="grid size-8 place-items-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              C
            </span>
            <div>
              <h1 className="text-sm font-semibold text-zinc-900">CRM</h1>
              <p className="text-xs text-zinc-500">Equipo Tecnoros</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <span className="grid size-7 place-items-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
              SO
            </span>
            <span>Sofi · Admin</span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-6">
        <BoardView />
      </main>
    </div>
  );
}

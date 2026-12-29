export default function Carregando() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-7 w-48 rounded-lg bg-neutral-800/80" />
        <div className="h-9 w-32 rounded-lg bg-neutral-800/80" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 rounded-xl border border-neutral-800 bg-neutral-900/50" />
        ))}
      </div>
      <div className="h-64 rounded-xl border border-neutral-800 bg-neutral-900/50" />
    </div>
  );
}

export default function MenuLoading() {
  return (
    <div className="min-h-screen bg-stone-50 animate-pulse">
      <div className="bg-stone-200 h-48 rounded-b-3xl" />
      <div className="max-w-2xl mx-auto px-4 pt-4 pb-2">
        <div className="h-10 bg-stone-200 rounded-xl mb-3" />
        <div className="flex gap-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-8 w-20 bg-stone-200 rounded-full" />
          ))}
        </div>
      </div>
      <div className="max-w-2xl mx-auto px-4 py-5 space-y-6">
        <div className="h-5 w-24 bg-stone-200 rounded mb-4" />
        <div className="flex gap-3 overflow-hidden">
          {[1, 2].map((i) => (
            <div key={i} className="shrink-0 w-48 rounded-xl bg-stone-200 h-44" />
          ))}
        </div>
        {[1, 2, 3].map((i) => (
          <div key={i}>
            <div className="h-5 w-32 bg-stone-200 rounded mb-3" />
            <div className="space-y-3">
              {[1, 2].map((j) => (
                <div key={j} className="flex gap-3 rounded-xl bg-stone-200 p-3.5 h-24" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

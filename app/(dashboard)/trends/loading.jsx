export default function Loading() {
  return (
    <div className="space-y-5">
      <div className="h-32 animate-pulse rounded-2xl bg-default-100" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="h-24 animate-pulse rounded-xl bg-default-100" />
        ))}
      </div>
    </div>
  );
}

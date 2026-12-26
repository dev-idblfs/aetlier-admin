export default function PackagesLoading() {
    return (
        <div className="space-y-3 p-4 animate-pulse">
            <div className="h-10 rounded-lg bg-gray-200" />
            {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-16 rounded-xl bg-gray-200" />
            ))}
        </div>
    );
}

export default function Loading() {
  return (
    <div className="min-h-screen bg-white dark:bg-[#0a0a0a] flex flex-col items-center justify-center">
      <div className="text-pink-500 text-6xl animate-pulse mb-8">
        ❤️
      </div>
      <p className="text-zinc-400 font-medium animate-pulse">Unwrapping gift...</p>
    </div>
  );
}

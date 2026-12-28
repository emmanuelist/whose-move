import site from "@/lib/site.json";

export default function Home() {
  return (
    <main className="grid min-h-svh place-items-center p-4">
      <h1 className="text-display">{site.name}</h1>
    </main>
  );
}

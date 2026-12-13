import Dashboard from "./Dashboard";

export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  return <Dashboard en={(await searchParams).lang === "en"} />;
}

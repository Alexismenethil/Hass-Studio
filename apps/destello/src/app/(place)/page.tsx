import { Landing } from "@/components/landing";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Landing fresh={(await searchParams).nuevo !== undefined} />;
}

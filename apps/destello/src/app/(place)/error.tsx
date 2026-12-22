"use client";
import { Lost } from "@/components/lost";
import { useStage } from "@/components/stage";

export default function Error({ retry }: { error: Error; retry: () => void }) {
  const { w } = useStage();
  return <Lost title={w.error} lead={w.trouble.down} again={retry} />;
}

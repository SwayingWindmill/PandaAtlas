import { feedOf } from "@/features/live/showings";

export function streamOf(institution: string, recorded: string | null | undefined): string | null {
  return recorded || (feedOf(institution)?.url ?? null);
}

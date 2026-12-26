import { Note } from "@/components/words";

export function LoadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Note action="再试一次" onAction={onRetry}>
      {message}
    </Note>
  );
}

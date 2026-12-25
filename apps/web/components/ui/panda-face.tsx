/* eslint-disable @next/next/no-img-element -- licensed panda photos are served from the public media origin. */

import type { PhotoFocus } from "@/lib/my-panda/my-panda-store";
import { cn } from "@/lib/utils";

/** A round crop of a panda's photo, zoomed in on its face. The name beside it is the text alternative. */
export function PandaFace({ src, focus, lazy = false, className }: { src: string; focus: PhotoFocus | null; lazy?: boolean; className?: string }) {
  const at = focus ? `${focus.x}% ${focus.y}%` : undefined;
  return (
    <span className={cn("block aspect-square overflow-hidden rounded-full", className)} aria-hidden="true">
      <img
        src={src}
        alt=""
        decoding="async"
        loading={lazy ? "lazy" : undefined}
        className="size-full object-cover"
        style={focus ? { objectPosition: at, transformOrigin: at, transform: `scale(${focus.zoom})` } : undefined}
      />
    </span>
  );
}

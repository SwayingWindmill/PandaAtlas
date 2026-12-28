/* eslint-disable @next/next/no-img-element -- licensed panda photos are served from the public media origin. */

import type { PhotoFocus } from "@zhipanda/my-panda";
import { ZhiPandaMark } from "@/components/brand/zhipanda-logo";
import { cn } from "@/lib/utils";

/** A round crop of a panda's photo, zoomed in on its face, or the site's mark when there is no photo. The name beside it is the text alternative. */
export function PandaFace({ src, focus, lazy = false, className }: { src: string | null; focus: PhotoFocus | null; lazy?: boolean; className?: string }) {
  if (!src) return <span className={cn("grid aspect-square place-items-center overflow-hidden rounded-full", className)} aria-hidden="true"><ZhiPandaMark className="w-3/5" /></span>;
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

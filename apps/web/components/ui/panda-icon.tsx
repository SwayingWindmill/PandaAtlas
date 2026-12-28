import { cn } from "@/lib/utils";

const circle = (x: number, y: number, r: number) => `M${x} ${y - r}a${r} ${r} 0 1 0 0 ${2 * r}a${r} ${r} 0 1 0 0 ${-2 * r}z`;

// What a panda is doing: solid shapes, so they read at a glance and never look like a button.
const SOLID = {
  eating: "M7.4 2.6h3.4L9.8 7.3H6.4zM6 9.3h3.4l-1 4.9H5zM4.6 16.2H8l-1 5.2H3.6zM12.3 8.7c.6-3.7 3.6-5.7 9.3-5.5-.6 4.3-3.7 6.3-9.3 5.5zM11 14.8c4-2.4 7.7-1.6 10.4 2.5-3.9 2.6-7.5 1.7-10.4-2.5z",
  resting: "M20.5 14.3A8.7 8.7 0 1 1 9.7 3.5a7 7 0 0 0 10.8 10.8z",
  playing: `M12 12.2c-3 0-5.8 2.9-5.8 5.5 0 1.9 1.4 3 3 3 1.1 0 1.8-.5 2.8-.5s1.7.5 2.8.5c1.6 0 3-1.1 3-3 0-2.6-2.8-5.5-5.8-5.5z${circle(4, 11, 1.5)}${circle(9, 5.5, 1.7)}${circle(15, 5.5, 1.7)}${circle(20, 11, 1.5)}`,
};

const LINE = {
  again: "M20.3 10.5A8.6 8.6 0 0 0 5 7L3 9.2M3 4v5.2h5.2M3.7 13.5A8.6 8.6 0 0 0 19 17l2-2.2M21 20v-5.2h-5.2",
  bell: "M12 3a6 6 0 0 0-6 6c0 5.5-2.2 7-2.2 7h16.4S18 14.5 18 9a6 6 0 0 0-6-6zM10 20a2.3 2.3 0 0 0 4 0",
  bookmark: "M6.5 3.5h11a1.5 1.5 0 0 1 1.5 1.5v15.5l-7-4.8-7 4.8V5a1.5 1.5 0 0 1 1.5-1.5z",
  bus: "M5 4h14a1.5 1.5 0 0 1 1.5 1.5V17h-17V5.5A1.5 1.5 0 0 1 5 4zM3.5 11.5h17M7 17v3M17 17v3M7.5 14.3h.01M16.5 14.3h.01",
  cake: "M4 20.5V14a2.3 2.3 0 0 1 2.3-2.3h11.4A2.3 2.3 0 0 1 20 14v6.5M2.5 20.5h19M4 15.8c1.8 1.7 3.7 1.7 5.3 0 1.7 1.7 3.7 1.7 5.4 0 1.6 1.7 3.5 1.7 5.3 0M12 11.7V8.2M12 4.2v.4",
  check: "M4 12.8l5.2 5.2L20 6.8",
  cross: "M5.5 5.5l13 13M18.5 5.5l-13 13",
  days: "M5.5 5h13A2.5 2.5 0 0 1 21 7.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-11A2.5 2.5 0 0 1 5.5 5zM3 10.5h18M8 2.8V6M16 2.8V6",
  download: "M12 3.5V15M7.5 10.5L12 15l4.5-4.5M4.5 13v5A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5v-5",
  eye: `M2.5 12c2.4-4.4 5.6-6.5 9.5-6.5s7.1 2.1 9.5 6.5c-2.4 4.4-5.6 6.5-9.5 6.5S4.9 16.4 2.5 12z${circle(12, 12, 2.6)}`,
  find: `${circle(10.5, 10.5, 6.5)}M15.5 15.5l5 5`,
  go: "M4 12h15M13 6l6 6-6 6",
  heart: "M12 20.5C5.3 15.9 2.8 12.8 2.8 9.2a4.9 4.9 0 0 1 9.2-2.4 4.9 4.9 0 0 1 9.2 2.4c0 3.6-2.5 6.7-9.2 11.3z",
  open: circle(12, 12, 4.5),
  pin: `M12 21.5c-4.7-4.2-7.2-7.7-7.2-11.3a7.2 7.2 0 0 1 14.4 0c0 3.6-2.5 7.1-7.2 11.3z${circle(12, 10.2, 2.2)}`,
  share: "M12 15V3.5M7.5 8L12 3.5 16.5 8M4.5 13v5A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5v-5",
  skip: "M4.5 5l9 7-9 7zM19 5v14",
  ticket: "M3.5 6h17v4a2 2 0 0 0 0 4v4h-17v-4a2 2 0 0 0 0-4zM14.5 6v12",
  train: "M7 3.5h10a2 2 0 0 1 2 2V15a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 15V5.5a2 2 0 0 1 2-2zM5 11h14M8 17.5L6 21M16 17.5l2 3.5M8.8 14.3h.01M15.2 14.3h.01",
};

export type PandaIconName = keyof typeof SOLID | keyof typeof LINE;

/** A bare glyph sized to the text beside it. That text is what it says, so the glyph itself stays silent. */
export function PandaIcon({ name, filled = false, className }: { name: PandaIconName; filled?: boolean; className?: string }) {
  const solid = name in SOLID;
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn("inline-block size-[1.25em] shrink-0", className)}
      fill={solid || filled ? "currentColor" : "none"}
      stroke={solid ? "none" : "currentColor"}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={{ ...SOLID, ...LINE }[name]} />
    </svg>
  );
}

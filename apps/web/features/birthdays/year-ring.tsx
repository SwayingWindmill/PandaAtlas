import type { ReactNode } from "react";

import { RING_DAYS, RING_EDGE, dayOfYear, ringMarks, ringPath, type Birthdays } from "./birthdays";
import styles from "./year-ring.module.css";

/** The year as a ring with one mark per panda, turned so the chosen day is at the top. The text sits in the middle. */
export function YearRing({ birthdays, day, label, children }: { birthdays: Birthdays; day: string; label: string; children: ReactNode }) {
  const born = birthdays[day];
  return (
    <svg viewBox={`${-RING_EDGE} ${-RING_EDGE} ${2 * RING_EDGE} ${2 * RING_EDGE}`} className={styles.ring} role="img" aria-label={label}>
      <g style={{ transform: `rotate(${(-360 * dayOfYear(day)) / RING_DAYS}deg)` }}>
        <path d={ringPath(birthdays)} />
        {born ? <path data-selected="" d={ringMarks(day, born.length)} /> : null}
      </g>
      {children}
    </svg>
  );
}

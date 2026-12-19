"use client"

import * as React from "react"
import { Progress as ProgressPrimitive } from "radix-ui"
import { cn } from "@/lib/utils"
import { formatProgressValueLabel, normalizeProgressValue } from "./accessibility-helpers"

function Progress({
  className,
  value,
  max = 100,
  getValueLabel = formatProgressValueLabel,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root>) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100
  const normalizedValue = normalizeProgressValue(value, safeMax)
  const percent = normalizedValue === null ? 0 : (normalizedValue / safeMax) * 100

  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={normalizedValue}
      max={safeMax}
      getValueLabel={getValueLabel}
      className={cn(
        "relative h-2 w-full overflow-hidden rounded-full bg-primary/20",
        className
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className="h-full w-full flex-1 bg-primary transition-all"
        style={{ transform: `translateX(-${100 - percent}%)` }}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }

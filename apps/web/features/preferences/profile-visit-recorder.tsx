"use client";

import { useEffect } from "react";

import { recordRecentPanda } from "@/features/preferences/recent-pandas";

export function ProfileVisitRecorder({ pandaId }: { pandaId: string }) {
  useEffect(() => recordRecentPanda(pandaId), [pandaId]);
  return null;
}

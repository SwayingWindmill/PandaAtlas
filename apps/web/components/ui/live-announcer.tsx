"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface LiveAnnouncement {
  id: number;
  message: string;
}

export interface LiveAnnouncerProps {
  polite?: LiveAnnouncement | null;
  assertive?: LiveAnnouncement | null;
}

export function LiveAnnouncer({ polite = null, assertive = null }: LiveAnnouncerProps) {
  const [politeText, setPoliteText] = useState("");
  const [assertiveText, setAssertiveText] = useState("");

  useEffect(() => {
    const message = polite?.message.trim() ?? "";
    if (!polite || !message) return;

    let innerFrame = 0;
    const outerFrame = window.requestAnimationFrame(() => {
      setPoliteText("");
      innerFrame = window.requestAnimationFrame(() => {
        setPoliteText(message);
      });
    });

    return () => {
      window.cancelAnimationFrame(outerFrame);
      window.cancelAnimationFrame(innerFrame);
    };
  }, [polite]);

  useEffect(() => {
    const message = assertive?.message.trim() ?? "";
    if (!assertive || !message) return;

    let innerFrame = 0;
    const outerFrame = window.requestAnimationFrame(() => {
      setAssertiveText("");
      innerFrame = window.requestAnimationFrame(() => {
        setAssertiveText(message);
      });
    });

    return () => {
      window.cancelAnimationFrame(outerFrame);
      window.cancelAnimationFrame(innerFrame);
    };
  }, [assertive]);

  return (
    <>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        data-slot="live-announcer-polite"
      >
        {politeText}
      </div>
      <div
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
        data-slot="live-announcer-assertive"
      >
        {assertiveText}
      </div>
    </>
  );
}

export function useLiveAnnouncer() {
  const seqRef = useRef(0);
  const [polite, setPolite] = useState<LiveAnnouncement | null>(null);
  const [assertive, setAssertive] = useState<LiveAnnouncement | null>(null);

  const announcePolite = useCallback((message: string) => {
    const trimmed = message.trim();
    if (!trimmed) return;
    seqRef.current += 1;
    setPolite({ id: seqRef.current, message: trimmed });
  }, []);

  const announceAssertive = useCallback((message: string) => {
    const trimmed = message.trim();
    if (!trimmed) return;
    seqRef.current += 1;
    setAssertive({ id: seqRef.current, message: trimmed });
  }, []);

  return {
    polite,
    assertive,
    announcePolite,
    announceAssertive,
  };
}

"use client";

import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import { fanMutationOptions } from "@/features/fan/api/queries";
import { beginSignIn, signInRequired } from "@/features/fan/api/session";
import type { GameAttemptInput } from "@/features/fan/api/types";
import { ApiRequestError } from "@/lib/api/request";
import { isEngagementUiEnabled } from "@/lib/feature-flags";

export type SaveState = "idle" | "saving" | "saved" | "failed";

const WAITING_KEY = "zhipanda:waiting-faces:v1";

function readWaiting(): GameAttemptInput[] {
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(WAITING_KEY) ?? "[]");
    return Array.isArray(value)
      ? value.filter((item) => typeof item?.questionId === "string" && typeof item.selectedPandaId === "string")
      : [];
  } catch {
    return [];
  }
}

function writeWaiting(attempts: GameAttemptInput[]): void {
  try {
    if (attempts.length) window.sessionStorage.setItem(WAITING_KEY, JSON.stringify(attempts));
    else window.sessionStorage.removeItem(WAITING_KEY);
  } catch {
    // Storage is blocked: the answers cannot wait for a sign-in, but they can still be sent now.
  }
}

/** Sends answers one by one. Each waits in this tab until the server has it, and none is sent again after that. */
function useSendFaces() {
  const { mutateAsync } = useMutation(fanMutationOptions.saveGameAttempt());
  const done = useRef(new Set<string>());
  return useCallback(async (answers: GameAttemptInput[]) => {
    // The server counts every attempt it gets, so one question goes out once.
    const attempts = [...new Map(answers.map((attempt) => [attempt.questionId, attempt])).values()]
      .filter((attempt) => !done.current.has(attempt.questionId));
    for (const [index, attempt] of attempts.entries()) {
      writeWaiting(attempts.slice(index));
      try {
        await mutateAsync(attempt);
      } catch (error) {
        // The question has been withdrawn since, so there is nothing left to save for it.
        if (!(error instanceof ApiRequestError && (error.status === 404 || error.status === 422))) throw error;
      }
      done.current.add(attempt.questionId);
    }
    writeWaiting([]);
  }, [mutateAsync]);
}

/** Saves the answers of a round to the account, by way of the sign-in page when there is no session. */
export function useSaveFaces(returnPath: string): [SaveState, (attempts: GameAttemptInput[]) => Promise<void>] {
  const [state, setState] = useState<SaveState>("idle");
  const send = useSendFaces();
  async function save(attempts: GameAttemptInput[]) {
    if (state === "saving" || state === "saved") return;
    setState("saving");
    try {
      await send([...readWaiting(), ...attempts]);
      setState("saved");
    } catch (error) {
      setState(signInRequired(error) ? "idle" : "failed");
      if (signInRequired(error)) beginSignIn(returnPath);
    }
  }
  return [state, save];
}

/** Saves what was still waiting when the page opened, such as on the way back from signing in. True once it is saved. */
export function useSaveWaitingFaces(): boolean {
  const [saved, setSaved] = useState(false);
  const started = useRef(false);
  const send = useSendFaces();
  useEffect(() => {
    const waiting = isEngagementUiEnabled() && !started.current ? readWaiting() : [];
    if (!waiting.length) return;
    started.current = true;
    // Someone who came back without signing in keeps the answers waiting.
    send(waiting).then(() => setSaved(true), () => undefined);
  }, [send]);
  return saved;
}

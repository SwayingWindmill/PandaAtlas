"use client";

import { useMutation } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ZhiPandaMark } from "@/components/brand/zhipanda-logo";
import { FramedPhoto } from "@/components/ui/framed-photo";
import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import { fanMutationOptions } from "@/features/fan/api/queries";
import type { GuessQuestion } from "@/features/fan/api/types";
import { keepAnswer } from "@/features/games/face-memory";
import type { PublicLocale } from "@/lib/locales";

import styles from "./home-page.module.css";

const copy = {
  zh: {
    title: "你认得这张脸吗？",
    invite: "你认得几张熊猫脸？",
    options: "选一个名字",
    photo: "要认的熊猫",
    photoFailed: "照片没加载出来",
    right: (name: string) => `认对了，是${name}`,
    wrong: (name: string) => `这是${name}`,
    failed: "没成功，再选一次",
    next: "再认一只",
    open: (name: string) => `看看${name}`,
    play: "去认脸",
    round: "一口气来五题",
  },
  en: {
    title: "Do you know this face?",
    invite: "How many panda faces do you know?",
    options: "Choose a name",
    photo: "The panda to name",
    photoFailed: "The photo did not load",
    right: (name: string) => `Yes, this is ${name}`,
    wrong: (name: string) => `This is ${name}`,
    failed: "That did not go through. Choose again.",
    next: "Another face",
    open: (name: string) => `Meet ${name}`,
    play: "Play the face game",
    round: "Play a round of five",
  },
} as const;

export function FaceQuiz({ locale }: { locale: PublicLocale }) {
  const t = copy[locale];
  const sectionRef = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState<GuessQuestion | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const answer = useMutation({
    ...fanMutationOptions.answerGuess(),
    // Faces named here count in the face game too, and the missed ones come back there, if they can be asked there.
    onSuccess: ({ answer: panda, correct }) => {
      const keep = () => keepAnswer({ pandaId: panda.pandaId, correct });
      if (correct) return void keep();
      // The questions are too much to load for the home page alone. Without them this face is not asked again.
      import("@zhipanda/my-panda/questions").then(({ canBeAsked }) => { if (canBeAsked(panda)) keep(); }, () => undefined);
    },
  });
  // The answered face stays on screen until the next one has arrived.
  const question = useMutation({
    ...fanMutationOptions.getGuessQuestion(),
    onSuccess: (received) => {
      answer.reset();
      setSelected(null);
      setCurrent(received);
    },
  });
  const { mutate: loadQuestion } = question;

  // The first question waits until the section is close, so it costs nothing to a visitor who leaves early.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      loadQuestion({ locale });
    }, { rootMargin: "400px" });
    observer.observe(section);
    return () => observer.disconnect();
  }, [loadQuestion, locale]);

  const result = answer.data;

  function choose(pandaId: string) {
    if (!current || result || answer.isPending) return;
    setSelected(pandaId);
    answer.mutate({ questionId: current.questionId, selectedPandaId: pandaId, locale });
  }

  return (
    <section ref={sectionRef} className={styles.quiz} aria-labelledby="home-quiz">
      <div className={styles.quizPhoto}>
        {current
          ? <FramedPhoto src={current.imageUrl} alt={result ? result.answer.name : t.photo} fallbackText={t.photoFailed} className={styles.quizFrame} />
          : <ZhiPandaMark className={styles.quizMark} />}
      </div>
      <div>
        <h2 id="home-quiz" aria-live="polite">
          {!current ? t.invite : !result ? t.title : result.correct ? t.right(result.answer.name) : t.wrong(result.answer.name)}
        </h2>
        {current ? (
          <>
            <div className={styles.quizOptions} role="group" aria-label={t.options}>
              {current.options.map((option) => {
                const right = result?.answer.pandaId === option.pandaId;
                const chosen = selected === option.pandaId;
                return (
                  <button
                    key={option.pandaId}
                    type="button"
                    aria-disabled={Boolean(result) || answer.isPending}
                    aria-pressed={chosen}
                    data-right={right ? "" : undefined}
                    onClick={() => choose(option.pandaId)}
                  >
                    {right || (result && chosen) ? <PandaIcon name={right ? "check" : "cross"} /> : null}
                    {option.name}
                  </button>
                );
              })}
            </div>
            {answer.isError ? <p role="alert">{t.failed}</p> : null}
            {result ? (
              <>
                {result.recognitionTips[0] ? <p className={styles.quizTip}>{result.recognitionTips[0]}</p> : null}
                <div className={styles.quizNext}>
                  <button type="button" className={page.primary} onClick={() => loadQuestion({ locale })} disabled={question.isPending}><PandaIcon name="again" />{t.next}</button>
                  <Link href={`/${locale}/pandas/${result.answer.slug}` as Route} className={page.quiet}>{t.open(result.answer.name)}</Link>
                  <Link href={`/${locale}/games/guess` as Route} className={page.quiet}>{t.round}</Link>
                </div>
              </>
            ) : null}
          </>
        ) : (
          <Link href={`/${locale}/games/guess` as Route} className={page.primary}>{t.play}</Link>
        )}
      </div>
    </section>
  );
}

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useRef, useState, type RefObject } from "react";

import { ZhiPandaMark } from "@/components/brand/zhipanda-logo";
import { FramedPhoto } from "@/components/ui/framed-photo";
import page from "@/components/ui/full-page.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { PandaIcon } from "@/components/ui/panda-icon";
import { useFocusTransition } from "@/components/ui/use-focus-return";
import { fanMutationOptions } from "@/features/fan/api/queries";
import { getGuessQuestion } from "@/features/fan/api/service";
import type { GuessAnswer, GuessQuestion } from "@/features/fan/api/types";
import { ApiRequestError } from "@/lib/api/request";
import { isEngagementUiEnabled } from "@/lib/feature-flags";
import type { PublicLocale } from "@/lib/locales";
import { visitorDay } from "@/lib/my-panda/panda-day";

import styles from "./face-game.module.css";
import { dueFaces, forgetQuestion, readFaceMemory, rememberAnswer, writeFaceMemory } from "./face-memory";
import { useSaveFaces, useSaveWaitingFaces } from "./use-save-faces";

/** Each round gets harder towards the end. */
const ROUND: ReadonlyArray<GuessQuestion["difficulty"]> = ["easy", "easy", "easy", "medium", "hard"];
const DRAWS = 4;

const copy = {
  zh: {
    ask: "这是谁？",
    loading: "正在找下一张脸…",
    step: (step: number) => `第 ${step} 张，一共 ${ROUND.length} 张`,
    back: "上次没认出来的脸，再认一次",
    options: "选一个名字",
    photo: "要认的熊猫",
    photoFailed: "照片没加载出来",
    right: (name: string) => `认对了，是${name}`,
    wrong: (name: string) => `它是${name}`,
    youSaid: (name: string) => `你选的是${name}。明天再认一次。`,
    correct: "正确",
    incorrect: "错误",
    offline: "没成功，再选一次",
    unavailable: "现在拿不到照片",
    retry: "再试一次",
    next: "下一张",
    finish: "看看结果",
    open: (name: string) => `看看${name}`,
    progress: "这一轮",
    mark: { open: "还没认", right: "认对了", wrong: "没认出来" },
    known: { one: "只熊猫，你认得出了", many: "只熊猫，你认得出了" },
    noneKnown: "还没有认得的脸",
    allRight: "五张全对。",
    tomorrow: (names: string) => `${names}明天会再来，看你记住没有。`,
    results: "这一轮的脸",
    again: "再来五张",
    save: "存到我的熊猫",
    saving: "正在存…",
    saved: "存好了",
    saveFailed: "没存上，再试一次",
    book: "看看我认识的熊猫",
    savedBefore: "刚才认的脸已经存到“我的熊猫”。",
    dailyTitle: "不看照片，也能猜",
    dailyBody: "每天一只神秘熊猫。猜错一次，多给一条线索，一共六次机会。",
    daily: "猜今天的熊猫",
  },
  en: {
    ask: "Who is this?",
    loading: "Finding the next face…",
    step: (step: number) => `Face ${step} of ${ROUND.length}`,
    back: "A face you missed last time. Try again",
    options: "Choose a name",
    photo: "The panda to name",
    photoFailed: "The photo did not load",
    right: (name: string) => `Yes, this is ${name}`,
    wrong: (name: string) => `This is ${name}`,
    youSaid: (name: string) => `You said ${name}. This face comes back tomorrow.`,
    correct: "Correct",
    incorrect: "Incorrect",
    offline: "That did not go through. Choose again.",
    unavailable: "No photos right now",
    retry: "Try again",
    next: "Next face",
    finish: "See how you did",
    open: (name: string) => `Meet ${name}`,
    progress: "This round",
    mark: { open: "not yet", right: "right", wrong: "missed" },
    known: { one: "panda you know by face", many: "pandas you know by face" },
    noneKnown: "No familiar faces yet",
    allRight: "All five right.",
    tomorrow: (names: string) => `Back tomorrow to see if you remember: ${names}.`,
    results: "The faces in this round",
    again: "Five more",
    save: "Save to my pandas",
    saving: "Saving…",
    saved: "Saved",
    saveFailed: "Not saved. Try again",
    book: "See the pandas I know",
    savedBefore: "The faces you just named are saved to your pandas.",
    dailyTitle: "Guess without a photo",
    dailyBody: "One mystery panda a day. Each wrong guess gives you another clue, and you have six guesses.",
    daily: "Guess today's panda",
  },
} as const;

interface Answered {
  question: GuessQuestion;
  selectedPandaId: string;
  result: GuessAnswer;
}

/** The next question: first the faces that were missed on an earlier day, then a fresh draw. */
async function nextQuestion(locale: PublicLocale, difficulty: GuessQuestion["difficulty"], asked: Set<string>): Promise<{ question: GuessQuestion; back: boolean }> {
  const due = dueFaces(readFaceMemory(), locale, visitorDay(new Date())).find((question) => !asked.has(question.questionId));
  let question = due ?? await getGuessQuestion({ locale, difficulty });
  // Draws are random, so a face already seen in this visit can come up again.
  for (let draw = 1; !due && asked.has(question.questionId) && draw < DRAWS; draw += 1) {
    question = await getGuessQuestion({ locale, difficulty });
  }
  asked.add(question.questionId);
  return { question, back: Boolean(due) };
}

export function FaceGame({ locale }: { locale: PublicLocale }) {
  const t = copy[locale];
  const [round, setRound] = useState(0);
  // Questions are kept per visit to the page: coming back starts on new faces.
  const [visit] = useState(() => String(Math.random()));
  const asked = useRef(new Set<string>());
  const savedBefore = useSaveWaitingFaces();
  return (
    <div className={page.page}>
      <p role="status" className={savedBefore ? styles.notice : "sr-only"}>{savedBefore ? t.savedBefore : null}</p>
      <FaceRound key={round} locale={locale} roundKey={`${visit}:${round}`} asked={asked} fresh={round === 0} onAgain={() => setRound(round + 1)} />
      <section className={styles.daily} aria-labelledby="faces-daily">
        <h2 id="faces-daily">{t.dailyTitle}</h2>
        <p>{t.dailyBody}</p>
        <Link href={`/${locale}/games/daily` as Route} className={page.solid}><PandaIcon name="days" />{t.daily}</Link>
      </section>
    </div>
  );
}

function FaceRound({ locale, roundKey, asked, fresh, onAgain }: {
  locale: PublicLocale;
  roundKey: string;
  asked: RefObject<Set<string>>;
  /** The first round of the visit leaves the keyboard focus where it is. */
  fresh: boolean;
  onAgain: () => void;
}) {
  const t = copy[locale];
  const [index, setIndex] = useState(0);
  const [log, setLog] = useState<Answered[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [knownCount, setKnownCount] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const queryClient = useQueryClient();

  const over = index === ROUND.length;
  const questionOptions = (step: number) => ({
    queryKey: ["face", locale, roundKey, step],
    queryFn: () => nextQuestion(locale, ROUND[step]!, asked.current),
    staleTime: Infinity,
    retry: 1,
  });
  const current = useQuery({ ...questionOptions(Math.min(index, ROUND.length - 1)), enabled: !over });
  const question = current.data?.question;
  const answered = log[index];

  const answer = useMutation({
    ...fanMutationOptions.answerGuess(),
    onSuccess: (result, { selectedPandaId }) => {
      if (!question) return;
      const memory = rememberAnswer(readFaceMemory(), {
        question,
        locale,
        pandaId: result.answer.pandaId,
        correct: result.correct,
        today: visitorDay(new Date()),
      });
      writeFaceMemory(memory);
      setKnownCount(memory.known.length);
      setLog([...log, { question, selectedPandaId, result }]);
      // The next photo loads while this answer is being read.
      if (index + 1 < ROUND.length) {
        void queryClient.prefetchQuery(questionOptions(index + 1)).then(() => {
          const next = queryClient.getQueryData<{ question: GuessQuestion }>(questionOptions(index + 1).queryKey);
          if (next) new Image().src = next.question.imageUrl;
        });
      }
    },
    onError: (error) => {
      setSelected(null);
      if (!question || !(error instanceof ApiRequestError && error.status === 404)) return;
      // The question has been withdrawn since it was drawn.
      forgetQuestion(question.questionId);
      void current.refetch();
    },
  });

  // A new question, an answer and the result each change the heading; the keyboard focus follows it.
  useFocusTransition(headingRef, index + log.length, !fresh || index + log.length > 0);

  function choose(pandaId: string) {
    if (!question || answered || answer.isPending) return;
    setSelected(pandaId);
    answer.mutate({ questionId: question.questionId, selectedPandaId: pandaId, locale });
  }

  if (over) return <FaceResult locale={locale} log={log} knownCount={knownCount} headingRef={headingRef} onAgain={onAgain} />;

  const result = answered?.result;
  const saidName = question?.options.find((option) => option.pandaId === selected)?.name ?? "";
  const failed = current.isError && !current.isFetching;
  return (
    <section className={styles.game} aria-labelledby="faces-title">
      <div className={styles.head}>
        <ol className={styles.progress} aria-label={t.progress}>
          {ROUND.map((_, step) => {
            const done = log[step];
            const mark = !done ? "open" : done.result.correct ? "right" : "wrong";
            return (
              <li key={step} data-mark={mark}>
                <PandaIcon name={mark === "open" ? "open" : mark === "right" ? "check" : "cross"} />
                <span className="sr-only">{t.mark[mark]}</span>
              </li>
            );
          })}
        </ol>
        <h1 id="faces-title" ref={headingRef} tabIndex={-1}>
          {failed ? t.unavailable : !result ? t.ask : result.correct ? t.right(result.answer.name) : t.wrong(result.answer.name)}
        </h1>
        <p className={styles.note}>
          {failed ? null : result && !result.correct ? t.youSaid(saidName) : !question ? t.loading : current.data?.back && !result ? t.back : t.step(index + 1)}
        </p>
      </div>

      <div className={styles.photo}>
        {question
          ? <FramedPhoto src={question.imageUrl} alt={result?.answer.name ?? t.photo} fallbackText={t.photoFailed} fetchPriority="high" className={styles.frame} />
          : <ZhiPandaMark className={styles.mark} />}
      </div>

      <div className={styles.choices}>
        {failed ? (
          <button type="button" className={page.primary} onClick={() => void current.refetch()}><PandaIcon name="again" />{t.retry}</button>
        ) : null}
        {question ? (
          <div className={styles.options} data-done={result ? (result.correct ? "right" : "wrong") : undefined} role="group" aria-label={t.options}>
            {question.options.map((option) => {
              const right = result?.answer.pandaId === option.pandaId;
              const wrong = Boolean(result) && !right && selected === option.pandaId;
              return (
                <button
                  key={option.pandaId}
                  type="button"
                  aria-disabled={Boolean(result) || answer.isPending}
                  aria-pressed={selected === option.pandaId}
                  data-right={right ? "" : undefined}
                  data-wrong={wrong ? "" : undefined}
                  onClick={() => choose(option.pandaId)}
                >
                  {right || wrong ? <PandaIcon name={right ? "check" : "cross"} /> : null}
                  {option.name}
                  {right || wrong ? <span className="sr-only">{right ? t.correct : t.incorrect}</span> : null}
                </button>
              );
            })}
          </div>
        ) : null}
        {answer.isError && question && !result && answer.variables.questionId === question.questionId ? <p role="alert">{t.offline}</p> : null}
        {result ? (
          <>
            {result.recognitionTips[0] ? <p className={styles.tip}>{result.recognitionTips[0]}</p> : null}
            <div className={styles.actions}>
              <button
                type="button"
                className={page.primary}
                onClick={() => {
                  setSelected(null);
                  setIndex(index + 1);
                }}
              >
                {index + 1 < ROUND.length ? t.next : t.finish}
              </button>
              <Link href={`/${locale}/pandas/${result.answer.slug}` as Route} className={page.quiet}>{t.open(result.answer.name)}</Link>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}

function FaceResult({ locale, log, knownCount, headingRef, onAgain }: {
  locale: PublicLocale;
  log: Answered[];
  knownCount: number;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onAgain: () => void;
}) {
  const t = copy[locale];
  const [saveState, save] = useSaveFaces(`/${locale}/games/guess`);
  // Once few faces are left a question can come up twice; its last answer decides whether it comes back.
  const last = new Map(log.map((item) => [item.question.questionId, item.result]));
  const missed = [...new Set([...last.values()].filter((result) => !result.correct).map((result) => result.answer.name))];
  const allRight = log.every((item) => item.result.correct);
  const names = locale === "zh" ? missed.join("、") : new Intl.ListFormat("en").format(missed);
  return (
    <section className={styles.result} aria-labelledby="faces-title">
      <h1 id="faces-title" ref={headingRef} tabIndex={-1}>
        {knownCount ? <><b>{knownCount}</b> {t.known[knownCount === 1 ? "one" : "many"]}</> : t.noneKnown}
      </h1>
      <ul className={styles.faces} aria-label={t.results}>
        {log.map(({ question, result }, index) => (
          <li key={index} data-missed={result.correct ? undefined : ""}>
            <Link href={`/${locale}/pandas/${result.answer.slug}` as Route}>
              <PandaFace src={question.imageUrl} focus={null} className={styles.face} />
              <span><PandaIcon name={result.correct ? "check" : "cross"} />{result.answer.name}</span>
              <span className="sr-only">{result.correct ? t.mark.right : t.mark.wrong}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className={styles.verdict}>{missed.length ? t.tomorrow(names) : allRight ? t.allRight : null}</p>
      <div className={styles.actions}>
        <button type="button" className={page.primary} onClick={onAgain}><PandaIcon name="again" />{t.again}</button>
        {!isEngagementUiEnabled() ? null : saveState === "saved" ? (
          <Link href={`/${locale}/me#known` as Route} className={page.quiet}>{t.book}</Link>
        ) : (
          <button
            type="button"
            className={page.quiet}
            aria-disabled={saveState === "saving"}
            onClick={() => void save(log.map(({ question, selectedPandaId }) => ({ questionId: question.questionId, selectedPandaId })))}
          >
            {saveState === "saving" ? t.saving : t.save}
          </button>
        )}
      </div>
      <p role="status" className={styles.saveNote}>{saveState === "saved" ? t.saved : saveState === "failed" ? t.saveFailed : null}</p>
    </section>
  );
}

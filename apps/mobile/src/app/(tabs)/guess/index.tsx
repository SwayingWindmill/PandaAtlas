import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";

import { ListCell, ListSection } from "@/components/grouped-list";
import { Icon } from "@/components/icon";
import { Check, X } from "@/components/icons";
import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { PhotoOutline } from "@/components/photo-outline";
import { PressScale } from "@/components/press-scale";
import { RemoteImage } from "@/components/remote-image";
import { ScreenState } from "@/components/screen-state";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { PAGE_ENTER } from "@/design/motion";
import { component } from "@/design/tokens";
import {
  DIFFICULTIES,
  type GuessDifficulty,
  type GuessOutcome,
  type GuessQuestion,
  type LevelProbe,
  NoQuestionError,
  answerQuestion,
  difficultyOf,
  levelChecksQueryOptions,
  offeredLevels,
  questionQueryOptions,
} from "@/features/guess/guess";
import { nextRound, useRound } from "@/features/guess/round";
import { recordGuestGame } from "@/features/engagement/guest-store";
import { localToday } from "@/features/engagement/seen";
import { openPanda } from "@/features/pandas/panda-row";
import { useSession } from "@/features/session/session";
import { selectionHaptic, successHaptic } from "@/lib/haptics";
import { RADIUS } from "@/lib/surface";
import { useIOSColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Load =
  { status: "loading" } | { status: "ready"; question: GuessQuestion } | { status: "empty" } | { status: "failed" };

const TITLE = "这是谁？";

/** The choice made and, once sent, what it came to. It belongs to one question: a refresh can bring another. */
interface Answered {
  questionId: string;
  chosen: string;
  outcome: GuessOutcome | null;
}

type Level = "any" | GuessDifficulty;

type Probes = Partial<Record<GuessDifficulty, LevelProbe>>;

/**
 * 随机 and the levels that have questions. While the levels are being checked the control is a placeholder of the
 * same height, so a level with no questions never appears and then vanishes. With only 随机 left there is no choice.
 */
function LevelPicker({
  value,
  probes,
  onChange,
}: {
  value: Level;
  probes: Probes | null;
  onChange: (level: Level) => void;
}) {
  if (probes === null) {
    return (
      <Skeleton
        className="w-full rounded-control"
        style={{ height: component.segmented.height }}
        accessibilityLabel="正在查看难度"
      />
    );
  }
  const offered = offeredLevels(probes, value);
  if (offered.length === 0) return null;
  const options: { value: Level; label: string }[] = [
    { value: "any", label: "随机" },
    ...DIFFICULTIES.filter((item) => offered.includes(item.value)).map(({ value: level, label }) => ({ value: level, label })),
  ];
  return <Segmented value={value} options={options} onChange={onChange} accessibilityLabel="难度" />;
}

function pairs<T>(items: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let start = 0; start < items.length; start += 2) rows.push(items.slice(start, start + 2));
  return rows;
}

function MoreGames() {
  return (
    <ListSection>
      <ListCell label="更多玩法" role="link" href="/play" last />
    </ListSection>
  );
}

export default function GuessScreen() {
  const colors = useIOSColors();
  const { state: session } = useSession();
  const round = useRound();
  const [answered, setAnswered] = useState<Answered | null>(null);
  const [answerFailed, setAnswerFailed] = useState(false);
  const [level, setLevel] = useState<Level>("any");
  const [emptyLevels, setEmptyLevels] = useState<Probes>({});

  const checks = useQuery(levelChecksQueryOptions());
  const drawn = useQuery(questionQueryOptions(level === "any" ? undefined : level, round));
  const empty = drawn.error instanceof NoQuestionError;
  const current = answered?.questionId === drawn.data?.questionId ? answered : null;
  const chosen = current?.chosen ?? null;
  const outcome = current?.outcome ?? null;
  const load: Load = drawn.data
    ? { status: "ready", question: drawn.data }
    : drawn.isError
      ? { status: empty ? "empty" : "failed" }
      : { status: "loading" };
  // A level found to have no question to draw stays out of the picker for the session, even if its first check said otherwise.
  if (empty && level !== "any" && emptyLevels[level] !== "empty") setEmptyLevels({ ...emptyLevels, [level]: "empty" });
  const probes: Probes | null = checks.data
    ? {
        ...Object.fromEntries(DIFFICULTIES.map(({ value }) => [value, checks.data[value].probe])),
        ...emptyLevels,
      }
    : checks.isError
      ? {}
      : null;

  function changeLevel(value: Level) {
    if (value === level) return;
    selectionHaptic();
    setAnswered(null);
    setAnswerFailed(false);
    setLevel(value);
  }

  function choose(question: GuessQuestion, pandaId: string) {
    if (chosen || drawn.isPlaceholderData) return;
    const { questionId } = question;
    setAnswered({ questionId, chosen: pandaId, outcome: null });
    setAnswerFailed(false);
    answerQuestion(questionId, pandaId, session.status === "signedIn")
      .then((result) => {
        if (result.correct) successHaptic();
        else selectionHaptic();
        setAnswered((now) => (now?.questionId === questionId ? { ...now, outcome: result } : now));
        if (session.status === "signedOut") {
          void recordGuestGame(result.answerPandaId, "guess_panda", localToday()).catch(() => undefined);
        }
      })
      .catch(() => {
        setAnswered((now) => (now?.questionId === questionId ? null : now));
        setAnswerFailed(true);
      });
  }

  if (load.status !== "ready") {
    return (
      <Page back={false} title={TITLE}>
        <LevelPicker value={level} probes={probes} onChange={changeLevel} />
        {load.status === "loading" ? (
          <View className="gap-inset" accessibilityLabel="正在出题">
            <Skeleton className="w-full rounded-card" style={{ aspectRatio: 4 / 3 }} />
            <Skeleton className="h-28 w-full rounded-control" />
          </View>
        ) : null}
        {load.status === "empty" ? (
          level === "any" ? (
            <ScreenState message="现在还没有可以猜的题目。" />
          ) : (
            <ScreenState
              message={`${difficultyOf(level).label}这一档暂时没有题目。`}
              actionLabel="换成随机"
              onAction={() => changeLevel("any")}
            />
          )
        ) : null}
        {load.status === "failed" ? <LoadFailed message="题目暂时打不开。" onRetry={() => void drawn.refetch()} /> : null}
        <MoreGames />
      </Page>
    );
  }

  const { question } = load;
  const answer = outcome ? question.options.find((option) => option.pandaId === outcome.answerPandaId) : undefined;
  const picked = outcome && !outcome.correct ? question.options.find((option) => option.pandaId === chosen) : undefined;
  const shown = difficultyOf(question.difficulty);
  return (
    <Page back={false} label={`第 ${round} 题`} title={TITLE}>
      <LevelPicker value={level} probes={probes} onChange={changeLevel} />
      <View className="overflow-hidden rounded-card bg-media-placeholder" style={{ borderCurve: "continuous" }}>
        <RemoteImage
          source={question.photoUrl}
          style={{ width: "100%", aspectRatio: 4 / 3 }}
          contentFit="cover"
          accessibilityLabel="待猜熊猫的照片"
        />
        <PhotoOutline radius={RADIUS.card} />
      </View>

      <Text variant="footnote" className="text-muted-foreground">
        {`${shown.label}　${shown.meaning}`}
      </Text>

      <View role="group" accessibilityLabel="选项" className="gap-row">
        {pairs(question.options).map((row) => (
          <View key={row.map((option) => option.pandaId).join()} className="flex-row gap-row">
            {row.map((option) => {
              const isAnswer = outcome?.answerPandaId === option.pandaId;
              const wrongPick = outcome !== null && chosen === option.pandaId && !isAnswer;
              const waiting = outcome === null && chosen === option.pandaId;
              return (
                <PressScale
                  key={option.pandaId}
                  onPress={() => choose(question, option.pandaId)}
                  disabled={chosen !== null || drawn.isPlaceholderData}
                  role="button"
                  accessibilityLabel={
                    isAnswer ? `${option.name}，是它` : wrongPick ? `${option.name}，不是它` : option.name
                  }
                  containerStyle={{ flex: 1 }}
                  className={cn(
                    "min-h-14 flex-row items-center justify-center gap-stack-tight rounded-control border-2 bg-card px-row py-row",
                    isAnswer
                      ? "border-primary"
                      : wrongPick
                        ? "border-destructive"
                        : waiting
                          ? "border-border"
                          : "border-transparent",
                    outcome !== null && !isAnswer && !wrongPick && "opacity-50",
                  )}
                  style={{ borderCurve: "continuous" }}
                >
                  {isAnswer ? <Icon icon={Check} size="subhead" tone="tint" /> : null}
                  {wrongPick ? <Icon icon={X} size="subhead" color={colors.destructive} /> : null}
                  <Text
                    variant="headline"
                    numberOfLines={2}
                    className={cn("text-center", isAnswer && "text-primary", wrongPick && "text-destructive")}
                  >
                    {option.name}
                  </Text>
                </PressScale>
              );
            })}
            {row.length === 1 ? <View className="flex-1" /> : null}
          </View>
        ))}
      </View>

      {answerFailed ? (
        <Text variant="footnote" className="text-destructive">
          没能提交，请再选一次。
        </Text>
      ) : null}

      {outcome ? (
        <Animated.View entering={PAGE_ENTER} className="gap-row" accessibilityLiveRegion="polite">
          <Text variant="title">{outcome.correct ? "猜对了" : "这次没猜对"}</Text>
          {outcome.tips.map((tip) => (
            <Text key={tip} variant="body" className="text-muted-foreground">
              {tip}
            </Text>
          ))}
          <View className="gap-stack-tight pt-stack-tight">
            <Button
              onPress={() => {
                setAnswered(null);
                nextRound();
              }}
            >
              <Text>下一题</Text>
            </Button>
            {answer?.slug && picked?.slug ? (
              <Button
                variant="tinted"
                onPress={() =>
                  router.push({ pathname: "/compare", params: { a: answer.slug as string, b: picked.slug as string } })
                }
              >
                <Text className="text-center">{`比一比${answer.name}和${picked.name}`}</Text>
              </Button>
            ) : null}
            {answer?.slug ? (
              <Button variant={picked?.slug ? "secondary" : "tinted"} onPress={() => openPanda(answer.slug as string)}>
                <Text className="text-center">{`看${answer.name}的资料`}</Text>
              </Button>
            ) : null}
          </View>
        </Animated.View>
      ) : null}
      <MoreGames />
    </Page>
  );
}

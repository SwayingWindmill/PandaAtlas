import { useQuery } from "@tanstack/react-query";
import { FACE_ROUND } from "@zhipanda/my-panda";
import { Image } from "expo-image";
import { router } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import { Platform, Pressable, View, useWindowDimensions } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/icon";
import { Check, Circle, X } from "@/components/icons";
import { LinkList } from "@/components/link-list";
import { PandaFace } from "@/components/panda-face";
import { RemoteImage } from "@/components/remote-image";
import { Scrim } from "@/components/scrim";
import { StageButton } from "@/components/stage-button";
import { StagePage, useStageTop } from "@/components/stage-page";
import { Text } from "@/components/ui/text";
import { PAGE_ENTER } from "@/design/motion";
import { recordGuestGame } from "@/features/engagement/guest-store";
import { localToday } from "@/features/engagement/seen";
import {
  type AnsweredFace,
  faceQueryOptions,
  finishRound,
  forgetFace,
  goToUpcomingFace,
  keepAnswer,
  useFaceMemory,
  useFaceRound,
} from "@/features/guess/face-round";
import { type GuessQuestion, NoQuestionError, answerQuestion } from "@/features/guess/guess";
import { openPanda } from "@/features/pandas/panda-row";
import { useSession } from "@/features/session/session";
import { selectionHaptic, successHaptic } from "@/lib/haptics";
import { queryClient } from "@/lib/query-client";
import { PAGE_COLUMN } from "@/lib/surface";
import { cn } from "@/lib/utils";

const DOUBLE_TAP_MS = 350;

function answerOf({ question, outcome }: AnsweredFace) {
  return question.options.find((option) => option.pandaId === outcome.answerPandaId);
}

function answerName(answer: AnsweredFace): string {
  return answerOf(answer)?.name ?? "熊猫";
}

/** The five faces of a round: not asked yet, known, or missed. */
function RoundMarks({ answers }: { answers: readonly AnsweredFace[] }) {
  const right = answers.filter(({ outcome }) => outcome.correct).length;
  return (
    <View className="flex-row gap-stack-tight" accessible accessibilityLabel={`这一轮一共 ${FACE_ROUND.length} 张，认了 ${answers.length} 张，认对 ${right} 张`}>
      {FACE_ROUND.map((_, step) => {
        const answer = answers[step];
        return (
          <View key={step} className={answer ? undefined : "opacity-50"}>
            <Icon icon={!answer ? Circle : answer.outcome.correct ? Check : X} size={20} tone={answer?.outcome.correct ? "pink" : "onMedia"} strokeWidth={2.6} />
          </View>
        );
      })}
    </View>
  );
}

function Stage({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="gap-stack bg-black pb-section" style={{ paddingTop: insets.top + (Platform.OS === "ios" ? 12 : 24) }}>
      {children}
    </View>
  );
}

function Column({ children }: { children: ReactNode }) {
  return (
    <View className="gap-stack px-gutter" style={PAGE_COLUMN}>
      {children}
    </View>
  );
}

function Choices({ question, waitingId, disabled, onChoose }: { question: GuessQuestion; waitingId: string | null; disabled: boolean; onChoose: (pandaId: string) => void }) {
  return (
    <View role="group" accessibilityLabel="选一个名字" className="flex-row flex-wrap gap-row">
      {question.options.map(({ pandaId, name }) => (
        <Pressable
          key={pandaId}
          role="button"
          accessibilityLabel={name}
          disabled={disabled}
          onPress={() => onChoose(pandaId)}
          className={cn(
            "min-h-14 grow items-center justify-center rounded-control px-row py-row active:opacity-70",
            waitingId === pandaId ? "bg-on-media/40" : "bg-on-media/15",
          )}
          style={{ flexBasis: "45%", borderCurve: "continuous" }}
        >
          <Text variant="headline" role="none" className="text-center text-on-media">
            {name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Question({ round, step, answers }: { round: number; step: number; answers: readonly AnsweredFace[] }) {
  const toTop = useStageTop();
  const { state: session } = useSession();
  const { width, height } = useWindowDimensions();
  const { data, error, isError, isFetching, refetch } = useQuery(faceQueryOptions({ round, step }));
  const [waitingId, setWaitingId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [notSent, setNotSent] = useState(false);
  const answered = answers[step];
  const question = answered?.question ?? data?.question;
  const insets = useSafeAreaInsets();
  // The four names stay in sight under the photo; 360 is everything on the screen but the photo and the insets.
  const photoSize = { width: Math.min(width, Math.max(200, height - insets.top - insets.bottom - 360)), aspectRatio: 1 };
  const last = step + 1 === FACE_ROUND.length;

  // The names appear where 下一张 was, so the second tap of a double tap would pick one.
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), DOUBLE_TAP_MS);
    return () => clearTimeout(timer);
  }, []);

  async function choose(asked: GuessQuestion, chosenId: string) {
    setWaitingId(chosenId);
    setNotSent(false);
    try {
      const outcome = await answerQuestion(asked.questionId, chosenId, session.status === "signedIn");
      if (outcome.correct) {
        successHaptic();
        if (session.status === "signedOut") void recordGuestGame(outcome.answerPandaId, "guess_panda", localToday()).catch(() => undefined);
      } else {
        selectionHaptic();
      }
      await keepAnswer({ round, step }, { question: asked, chosenId, outcome });
      // The next photo loads while this answer is being read. It is picked after this one is kept, or it could be the same.
      if (!last) {
        void queryClient
          .prefetchQuery(faceQueryOptions({ round, step: step + 1 }))
          .then(() => queryClient.getQueryData(faceQueryOptions({ round, step: step + 1 }).queryKey))
          .then((next) => (next ? Image.prefetch(next.question.photoUrl) : undefined))
          .catch(() => undefined);
      }
    } catch (failure) {
      if (failure instanceof NoQuestionError) {
        await forgetFace(asked.questionId);
        void refetch();
      } else {
        setNotSent(true);
      }
    } finally {
      setWaitingId(null);
    }
  }

  if (!question) {
    const failed = isError && !isFetching;
    const none = error instanceof NoQuestionError;
    return (
      <Stage>
        <Column>
          <RoundMarks answers={answers} />
          <View className="gap-1">
            <Text variant="display" className="text-on-media">
              {!failed ? "这是谁？" : none ? "现在没有可以认的脸" : "照片没读出来"}
            </Text>
            {failed ? null : (
              <Text variant="body" className="text-on-media">
                正在找下一张脸…
              </Text>
            )}
          </View>
          {failed ? (
            <View className="flex-row">
              <StageButton primary label="再试一次" onPress={() => void refetch()} />
            </View>
          ) : null}
        </Column>
        {failed ? null : <View className="self-center bg-media-placeholder" style={photoSize} />}
      </Stage>
    );
  }

  const answer = answered ? answerOf(answered) : undefined;
  const chosen = answered ? question.options.find((option) => option.pandaId === answered.chosenId) : undefined;
  return (
    <Stage>
      <Column>
        <RoundMarks answers={answers} />
        <View className="gap-1" accessibilityLiveRegion="polite">
          <Text
            variant="display"
            className="text-on-media"
            accessibilityLabel={answered?.outcome.correct ? `认对了，是${answerName(answered)}` : undefined}
          >
            {!answered ? "这是谁？" : answered.outcome.correct ? "认对了" : "没认出来"}
          </Text>
          <Text variant="body" className="text-on-media">
            {answered && !answered.outcome.correct
              ? `你选的是${chosen?.name ?? "别的熊猫"}，它是${answerName(answered)}。明天再认一次。`
              : data?.again && !answered
                ? "上次没认出来的脸，再认一次"
                : `第 ${step + 1} 张，一共 ${FACE_ROUND.length} 张`}
          </Text>
        </View>
      </Column>
      <View className="self-center overflow-hidden bg-media-placeholder" style={photoSize}>
        <RemoteImage
          source={question.photoUrl}
          contentFit="cover"
          transition={200}
          style={{ flex: 1 }}
          accessibilityLabel={answered ? answerName(answered) : "要认的熊猫"}
        />
        {answered ? (
          <Animated.View entering={PAGE_ENTER} className="absolute inset-0 justify-end" aria-hidden>
            <Scrim id="face-name" />
            <Text variant="hero" role="none" className="px-gutter pb-row text-on-media" numberOfLines={2}>
              {answerName(answered)}
            </Text>
          </Animated.View>
        ) : null}
      </View>
      <Column>
        {answered ? (
          <Animated.View key="answer" entering={PAGE_ENTER} className="gap-stack">
            {answered.outcome.tips[0] ? (
              <Text variant="body" className="text-on-media">
                {answered.outcome.tips[0]}
              </Text>
            ) : null}
            <View className="flex-row flex-wrap gap-row">
              <StageButton
                primary
                label={last ? "看看结果" : "下一张"}
                onPress={() => {
                  if (last) finishRound();
                  else goToUpcomingFace();
                  toTop();
                }}
              />
              {answer?.slug ? <StageButton label={`看看${answer.name}`} onPress={() => openPanda(answer.slug!)} /> : null}
            </View>
          </Animated.View>
        ) : (
          <Choices question={question} waitingId={waitingId} disabled={!ready || waitingId !== null} onChoose={(pandaId) => void choose(question, pandaId)} />
        )}
        {notSent && !answered ? (
          <Text variant="body" role="alert" className="text-on-media">
            没成功，再选一次。
          </Text>
        ) : null}
      </Column>
    </Stage>
  );
}

function Result({ answers }: { answers: readonly AnsweredFace[] }) {
  const toTop = useStageTop();
  const known = useFaceMemory()?.known.length ?? 0;
  const missed = [...new Set(answers.filter(({ outcome }) => !outcome.correct).map(answerName))];
  return (
    <Stage>
      <Column>
        <View>
          {known > 0 ? (
            <Text variant="hero" role="none" className="text-pink">
              {known}
            </Text>
          ) : null}
          <Text variant="display" className="text-on-media">
            {known > 0 ? "只熊猫，你认得出了" : "还没有认得的脸"}
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-stack">
          {answers.map((answer, index) => {
            const { slug } = answerOf(answer) ?? {};
            const { correct } = answer.outcome;
            return (
              <Pressable
                key={index}
                role="link"
                accessibilityLabel={`${answerName(answer)}，${correct ? "认对了" : "没认出来"}`}
                disabled={!slug}
                onPress={() => slug && openPanda(slug)}
                className="items-center gap-stack-tight active:opacity-70"
                style={{ width: 96 }}
              >
                <View className={cn("rounded-full", correct ? "border-pink" : "border-transparent")} style={{ borderWidth: 3, padding: 3 }}>
                  <PandaFace url={answer.question.photoUrl} focus={null} size={84} />
                </View>
                <View className="max-w-full flex-row items-center gap-1">
                  <Icon icon={correct ? Check : X} size={16} tone={correct ? "pink" : "onMedia"} strokeWidth={2.6} />
                  <Text variant="subheadline" className="shrink font-semibold text-on-media" numberOfLines={1}>
                    {answerName(answer)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text variant="body" className="text-on-media">
          {missed.length > 0 ? `${missed.join("、")}明天会再来，看你记住没有。` : "五张全对。"}
        </Text>
        <View className="flex-row flex-wrap gap-row">
          <StageButton
            primary
            label="再来五张"
            onPress={() => {
              goToUpcomingFace();
              toTop();
            }}
          />
          <StageButton label="看看我认识的熊猫" onPress={() => router.push("/book")} />
        </View>
      </Column>
    </Stage>
  );
}

export default function FacesScreen() {
  const { round, step, answers } = useFaceRound();
  return (
    <StagePage
      stage={
        step === FACE_ROUND.length ? (
          <Result answers={answers} />
        ) : (
          <Question key={`${round}-${step}`} round={round} step={step} answers={answers} />
        )
      }
    >
      <LinkList
        links={[
          { label: "猜今天的熊猫", href: "/daily" },
          { label: "更多玩法", href: "/play" },
        ]}
      />
    </StagePage>
  );
}

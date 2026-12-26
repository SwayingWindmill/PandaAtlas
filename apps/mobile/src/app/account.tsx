import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { TextField } from "@/components/text-field";
import { Text } from "@/components/ui/text";
import { Part, Words } from "@/components/words";
import {
  type PrivacyKind,
  type PrivacyRequest,
  canRequest,
  latestRequest,
  requestReason,
  DELETION_NOTICE,
  requestStatus,
} from "@/features/account/privacy";
import {
  VerificationRequired,
  createPrivacyRequest,
  newRequestKey,
  privacyRequestsQueryKey,
  privacyRequestsQueryOptions,
  saveExport,
} from "@/features/account/requests";
import { shortDay } from "@/features/engagement/seen";
import { useAccount } from "@/features/session/account";
import { useSession } from "@/features/session/session";
import { SignInMethodsSection } from "@/features/session/sign-in-methods-section";
import { Verification } from "@/features/session/verification";
import { failedWithoutData } from "@/lib/query-failed";

function Status({ request }: { request: PrivacyRequest }) {
  return <Text className="pb-2">{`${shortDay(request.requestedAt.slice(0, 10))}申请的，${requestStatus(request)}`}</Text>;
}

type Work = "idle" | "working" | "failed";

function useWork() {
  const [status, setStatus] = useState<Work>("idle");
  async function run(action: () => Promise<void>) {
    if (status === "working") return;
    setStatus("working");
    try {
      await action();
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  }
  return [status, run] as const;
}

function ExportSection({
  request,
  onRequest,
  onDownload,
}: {
  request: PrivacyRequest | null;
  onRequest: () => Promise<void>;
  onDownload: (requestId: string) => Promise<void>;
}) {
  const [status, run] = useWork();
  const ready = request?.kind === "access_export" && request.state === "completed";
  const again = canRequest(request);
  return (
    <Part title="带走我的数据">
      <Text className="pb-2">会做成一个 JSON 文件，做好后 24 小时内可以下载。</Text>
      {request ? <Status request={request} /> : null}
      {ready ? <Words main label="下载" onPress={() => void run(() => onDownload(request.requestId))} /> : null}
      {again ? <Words label={ready ? "重新做一份" : "做一份"} onPress={() => void run(onRequest)} /> : null}
      {status === "failed" ? <Text accessibilityLiveRegion="polite">没做成，稍后再试。</Text> : null}
    </Part>
  );
}

function DeletionSection({
  request,
  reason,
  onReasonChange,
  onRequest,
}: {
  request: PrivacyRequest | null;
  reason: string;
  onReasonChange: (reason: string) => void;
  onRequest: (reason: string) => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [status, run] = useWork();
  const open = canRequest(request) && !confirming;

  return (
    <Part title="注销账号">
      <Text className="pb-2">{DELETION_NOTICE}</Text>
      {request ? <Status request={request} /> : null}
      {open ? <Words label="申请注销" onPress={() => setConfirming(true)} /> : null}
      {confirming ? (
        <View className="gap-3">
          <TextField
            value={reason}
            onChangeText={(value) => onReasonChange(value.slice(0, 1000))}
            placeholder="为什么要走（可以不写）"
            accessibilityLabel="注销原因"
            multiline
            textAlignVertical="top"
          />
          <Words
            main
            label="确定注销"
            disabled={status === "working"}
            onPress={() =>
              void run(async () => {
                await onRequest(reason);
                setConfirming(false);
              })
            }
          />
          <Words label="先不注销" onPress={() => setConfirming(false)} />
          {status === "failed" ? <Text accessibilityLiveRegion="polite">没交上去，稍后再试。</Text> : null}
        </View>
      ) : null}
    </Part>
  );
}

export default function AccountScreen() {
  const { state: session } = useSession();
  const { accountId, unavailable } = useAccount();
  const queryClient = useQueryClient();
  const email = session.status === "signedIn" ? session.email : null;
  const phone = session.status === "signedIn" ? session.phone : null;
  const authProvider = session.status === "signedIn" ? session.authProvider : "other";
  // Privacy requests require recent email-code authentication on a live session; the API says when it lapses.
  const list = useQuery({ ...privacyRequestsQueryOptions(accountId ?? ""), enabled: accountId !== null });
  const requests = list.data;
  const pendingAction = useRef<(() => Promise<void>) | null>(null);
  // Held here so the typed reason survives the verification screen replacing the form.
  const [deletionReason, setDeletionReason] = useState("");
  const [actionGate, setActionGate] = useState<"verify" | "resuming" | "failed" | null>(null);

  const lapsed = list.isError && list.error instanceof VerificationRequired;
  // A refetch with no data resets the query to pending, which would otherwise unmount the code form mid-entry.
  if (lapsed && actionGate === null) setActionGate("verify");
  const gate =
    actionGate === "resuming" ? "checking"
    : actionGate === "verify" ? "verify"
    : actionGate === "failed" || failedWithoutData(list) || unavailable ? "failed"
    : requests ? "open"
    : "checking";

  function reload() {
    setActionGate(null);
    if (accountId) void list.refetch();
  }

  // One key per request the fan means to file, kept across retries until it succeeds.
  const keys = useRef<Partial<Record<PrivacyKind, string>>>({});

  async function performRequest(kind: PrivacyKind, written = "") {
    const key = (keys.current[kind] ??= newRequestKey());
    const created = await createPrivacyRequest(kind, requestReason(kind, written), key);
    delete keys.current[kind];
    if (kind === "account_deletion") setDeletionReason("");
    if (accountId) {
      const queryKey = privacyRequestsQueryKey(accountId);
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<PrivacyRequest[]>(queryKey, (current) => [
        created,
        ...(current ?? []).filter((item) => item.requestId !== created.requestId),
      ]);
    }
  }

  async function request(kind: PrivacyKind, written = "") {
    try {
      await performRequest(kind, written);
    } catch (error) {
      if (error instanceof VerificationRequired) {
        pendingAction.current = () => performRequest(kind, written);
        setActionGate("verify");
        return;
      }
      throw error;
    }
  }

  async function download(requestId: string) {
    try {
      await saveExport(requestId);
    } catch (error) {
      if (error instanceof VerificationRequired) {
        pendingAction.current = () => saveExport(requestId);
        setActionGate("verify");
        return;
      }
      throw error;
    }
  }

  async function handleVerified() {
    setActionGate("resuming");
    const pending = pendingAction.current;
    pendingAction.current = null;
    try {
      if (pending) await pending();
      const { error } = await list.refetch({ throwOnError: false });
      if (error) throw error;
      setActionGate(null);
    } catch (error) {
      if (error instanceof VerificationRequired) {
        pendingAction.current = pending;
        setActionGate("verify");
        return;
      }
      setActionGate("failed");
    }
  }

  return (
    <Page title="我的账号">
      {session.status === "signedIn" ? <SignInMethodsSection email={email} phone={phone} /> : null}
      {gate === "failed" ? (
        <LoadFailed message="暂时打不开。" onRetry={reload} />
      ) : null}
      {gate === "checking" ? (
        <Text>正在打开</Text>
      ) : null}
      {gate === "verify" ? <Verification email={email} phone={phone} authProvider={authProvider} onVerified={() => void handleVerified()} /> : null}
      {gate === "open" && requests ? (
        <>
          <ExportSection
            request={latestRequest(requests, "access_export")}
            onRequest={() => request("access_export")}
            onDownload={download}
          />
          <DeletionSection
            request={latestRequest(requests, "account_deletion")}
            reason={deletionReason}
            onReasonChange={setDeletionReason}
            onRequest={(reason) => request("account_deletion", reason)}
          />
        </>
      ) : null}
    </Page>
  );
}

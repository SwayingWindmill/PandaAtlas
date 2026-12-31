import { useQuery } from "@tanstack/react-query";

import { readPhoneSignIn } from "@/lib/supabase";

/** Whether a phone number can be used to sign in. False until the service has said so. */
export function usePhoneSignIn(): boolean {
  return useQuery({ queryKey: ["auth", "phone-sign-in"], queryFn: readPhoneSignIn, staleTime: 60 * 60_000 }).data ?? false;
}

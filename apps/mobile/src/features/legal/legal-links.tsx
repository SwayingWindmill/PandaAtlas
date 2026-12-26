import * as WebBrowser from "expo-web-browser";

import { Text } from "@/components/ui/text";

import { signInConsent } from "./legal";

function openDocument(url: string) {
  void WebBrowser.openBrowserAsync(url);
}

/** Shown on the sign-in screen: logging in agrees to both documents. */
export function SignInConsent() {
  return (
    <Text className="text-muted-foreground">
      {signInConsent.before}
      <Text
        role="link"
        accessibilityRole="link"
        accessibilityLabel={signInConsent.terms.label}
        className="font-strong text-foreground underline"
        onPress={() => openDocument(signInConsent.terms.url)}
      >
        {signInConsent.terms.label}
      </Text>
      {signInConsent.between}
      <Text
        role="link"
        accessibilityRole="link"
        accessibilityLabel={signInConsent.privacy.label}
        className="font-strong text-foreground underline"
        onPress={() => openDocument(signInConsent.privacy.url)}
      >
        {signInConsent.privacy.label}
      </Text>
    </Text>
  );
}

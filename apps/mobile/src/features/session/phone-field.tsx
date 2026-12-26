import type { ComponentProps } from "react";
import type { TextInput } from "react-native";

import { TextField } from "@/components/text-field";

/** Codes go only to mainland numbers. */
export function PhoneField(props: ComponentProps<typeof TextInput>) {
  return (
    <TextField
      placeholder="手机号"
      accessibilityLabel="手机号"
      keyboardType="phone-pad"
      inputMode="tel"
      textContentType="telephoneNumber"
      autoComplete="tel"
      maxLength={13}
      {...props}
    />
  );
}

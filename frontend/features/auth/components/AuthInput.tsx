import React from "react";
import { FormField, TextInput } from "@/components/ui/Input";

interface AuthInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  id: string;
  error?: string;
  hint?: string;
}

export function AuthInput({
  label,
  id,
  error,
  hint,
  required,
  ...props
}: AuthInputProps) {
  return (
    <FormField
      label={label}
      htmlFor={id}
      error={error}
      hint={hint}
      required={required}
    >
      <TextInput id={id} required={required} {...props} />
    </FormField>
  );
}

export default AuthInput;

"use client";

import "@/styles/components/input.css";
import React, { useState } from "react";

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
}: FormFieldProps) {
  return (
    <div className="ct-field">
      <label htmlFor={htmlFor} className="ct-field__label">
        {label}
        {required && <span className="ct-field__req">*</span>}
      </label>
      {children}
      {hint && !error && <p className="ct-field__hint">{hint}</p>}
      {error && (
        <p className="ct-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`ct-input ${className}`.trim()} {...props} />;
}

export function SelectInput({
  className = "",
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`ct-select ${className}`.trim()} {...props}>
      {children}
    </select>
  );
}

export function TextArea({
  className = "",
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea className={`ct-textarea ${className}`.trim()} {...props} />
  );
}

interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  id: string;
  error?: string;
  hint?: string;
}

export function PasswordInput({
  label,
  id,
  error,
  hint,
  required,
  className = "",
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <FormField
      label={label}
      htmlFor={id}
      error={error}
      hint={hint}
      required={required}
    >
      <div className="ct-password-wrap">
        <TextInput
          id={id}
          type={visible ? "text" : "password"}
          required={required}
          className={className}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="ct-password-toggle"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </FormField>
  );
}

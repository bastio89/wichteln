"use client";
import clsx from "clsx";
import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

export type FormState = { error?: string; ok?: string; t?: number } | null;
export type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

export function SubmitButton({
  children,
  className,
  pendingText,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || rest.disabled} className={clsx("btn", className ?? "btn-primary")} {...rest}>
      {pending ? (pendingText ?? "Einen Moment …") : children}
    </button>
  );
}

export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  onSuccess,
}: {
  action: FormAction;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      {state?.error && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
          {state.ok}
        </p>
      )}
    </form>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={clsx("block", className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="hint block">{hint}</span>}
    </label>
  );
}

export function ToggleRow({
  name,
  label,
  text,
  defaultChecked,
  emoji,
}: {
  name: string;
  label: string;
  text?: string;
  defaultChecked?: boolean;
  emoji?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl bg-white/70 p-3">
      <span className="flex gap-3">
        {emoji && <span className="text-2xl leading-none">{emoji}</span>}
        <span>
          <span className="block font-bold">{label}</span>
          {text && <span className="block text-sm text-ink-soft">{text}</span>}
        </span>
      </span>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="toggle mt-1" />
    </label>
  );
}

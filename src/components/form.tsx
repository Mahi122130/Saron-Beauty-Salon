"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import type { FormState } from "@/server/forms";
import { PasswordInput } from "./password-input";

type Action = (state: FormState, form: FormData) => Promise<FormState>;
type FieldConfig = {
  name: string;
  label: string;
  hint?: string;
  defaultValue?: string;
  options?: { value: string; label: string }[];
  /** Options shown as large buttons, each with room for an explanation. */
  choices?: { value: string; label: string; hint: string }[];
  optional?: boolean;
  multiline?: boolean;
} & Pick<ComponentProps<"input">, "type" | "autoComplete" | "inputMode">;

export function ActionForm({
  action,
  fields,
  submit,
  hidden = {},
  hideWhenDone = false,
  beforeSubmit,
  children,
}: {
  action: Action;
  fields: FieldConfig[];
  submit: string;
  hidden?: Record<string, string>;
  hideWhenDone?: boolean;
  /** What has to be read before the form is sent. */
  beforeSubmit?: ReactNode;
  children?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = useTranslations("FormErrors");
  const status = useTranslations("FormStatus");
  const auth = useTranslations("Auth");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  const done = Boolean(state.status);
  return (
    <div className="max-w-md">
      <div role="status">
        {state.status && <p className="mb-6 border-l-4 border-success bg-blush p-4">{status(state.status)}</p>}
      </div>
      <div role="alert">
        {state.error && <p className="mb-6 border-l-4 border-danger bg-blush p-4">{errors(state.error)}</p>}
      </div>
      {!(done && hideWhenDone) && (
        <form ref={formRef} action={formAction} noValidate className="grid gap-5">
          {Object.entries(hidden).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          {fields.map(({ name, label, hint, options, choices, optional, multiline, defaultValue, ...input }) => {
            const error = state.fieldErrors?.[name];
            const value = state.values?.[name] ?? defaultValue;
            const describedBy = [error && `${name}-error`, hint && `${name}-hint`].filter(Boolean).join(" ");
            if (choices) {
              return (
                <fieldset key={name}>
                  <legend className="mb-2 font-semibold">{label}</legend>
                  {/* The key brings the choice back after each submit, as with the list below. */}
                  <div key={value} className="grid gap-3">
                    {choices.map((c) => (
                      <label key={c.value} className="flex cursor-pointer gap-3 rounded-3xl border border-mauve px-5 py-4 hover:border-plum has-checked:border-plum has-checked:bg-rose">
                        <input type="radio" name={name} value={c.value} defaultChecked={c.value === value} className="mt-0.5 size-6 shrink-0 accent-plum" />
                        <span>
                          <span className="block font-semibold">{c.label}</span>
                          <span className="block">{c.hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            }
            const shared = {
              id: name,
              name,
              className: "field",
              "aria-invalid": error ? true : undefined,
              "aria-describedby": describedBy || undefined,
            } as const;
            return (
              <div key={name} className="grid gap-1.5">
                <label htmlFor={name} className="font-semibold">
                  {label}
                </label>
                {options ? (
                  // The key resets the list after each submit; React would otherwise show the old choice.
                  <select key={value} {...shared} defaultValue={value}>
                    {options.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : multiline ? (
                  <textarea {...shared} rows={3} required={!optional} defaultValue={value} />
                ) : input.type === "password" ? (
                  <PasswordInput {...shared} {...input} required={!optional} defaultValue={value} />
                ) : (
                  <input {...shared} {...input} required={!optional} defaultValue={value} />
                )}
                {hint && (
                  <p id={`${name}-hint`} className="text-sm text-mauve">
                    {hint}
                  </p>
                )}
                {error && (
                  <p id={`${name}-error`} className="text-danger">
                    {errors(error)}
                  </p>
                )}
              </div>
            );
          })}
          {beforeSubmit}
          <button type="submit" className="btn" disabled={pending}>
            {pending ? auth("pending") : submit}
          </button>
        </form>
      )}
      {children}
    </div>
  );
}

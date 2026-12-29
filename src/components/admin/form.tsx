"use client";

import { useTranslations } from "next-intl";
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useTransition, type ComponentProps, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { FormState } from "@/server/forms";

const State = createContext<FormState>({});
export type AffectedTexts = Record<"title" | "body" | "confirm", string>;

/**
 * A form for the dashboards. What was typed stays when the server finds a mistake. When a change touches booked
 * visits, they are listed and the same button then confirms it.
 */
export function AdminForm({ action, submit, affected, resetWhenDone = false, quiet = false, children }: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  /** Needed only where a change can touch booked visits. */
  affected?: AffectedTexts;
  resetWhenDone?: boolean;
  quiet?: boolean;
  children?: ReactNode;
}) {
  const [state, formAction, answering] = useActionState(action, {});
  const [preparing, prepare] = useTransition();
  const pending = preparing || answering;
  const errors = useTranslations("FormErrors");
  const status = useTranslations("FormStatus");
  const auth = useTranslations("Auth");
  const form = useRef<HTMLFormElement>(null);
  const warning = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.affected) warning.current?.focus();
    else form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    if (state.status && resetWhenDone) form.current?.reset();
  }, [state, resetWhenDone]);

  return (
    <State value={state}>
      <form
        ref={form}
        action={formAction}
        noValidate
        className="grid gap-6"
        onSubmit={(event) => {
          // Sent by hand, because React empties a form that it sends itself.
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          prepare(async () => {
            for (const [name, value] of [...data]) if (value instanceof File && value.size > 0) data.set(name, await smaller(value));
            startTransition(() => formAction(data));
          });
        }}
      >
        {children}
        {state.affected && affected && (
          <div ref={warning} tabIndex={-1} role="alert" className="rounded-3xl bg-rose p-6">
            <p className="font-semibold">{affected.title}</p>
            <p className="mt-1">{affected.body}</p>
            <ul className="mt-3">
              {state.affected.visits.map((v) => (
                <li key={v.id}>
                  <Link href={`/admin/bookings/${v.id}`} target="_blank" className="link">
                    {v.text}
                  </Link>
                </li>
              ))}
            </ul>
            <input type="hidden" name="confirmed" value={state.affected.digest} />
          </div>
        )}
        <div role="alert" className="empty:hidden">
          {(state.error || state.fieldErrors) && (
            <p className="border-l-4 border-danger bg-blush p-4">{errors(state.error ?? "checkFields")}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="submit" className={`btn ${quiet ? "btn-line" : ""}`} disabled={pending}>
            {pending ? auth("pending") : state.affected && affected ? affected.confirm : submit}
          </button>
          <p role="status" className="font-semibold text-success">
            {!pending && state.status && status(state.status)}
          </p>
        </div>
      </form>
    </State>
  );
}

type FieldProps = {
  name: string;
  label: string;
  hint?: string;
  options?: { value: string; label: string }[];
  multiline?: boolean;
  optional?: boolean;
  className?: string;
} & Pick<ComponentProps<"input">, "type" | "defaultValue" | "inputMode" | "autoComplete" | "min" | "max" | "step" | "lang">;

export function Field({ name, label, hint, options, multiline, optional, className = "", defaultValue, ...input }: FieldProps) {
  const errors = useTranslations("FormErrors");
  const error = useContext(State).fieldErrors?.[name];
  const shared = {
    id: name,
    name,
    defaultValue,
    className: "field",
    required: !optional,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [error && `${name}-error`, hint && `${name}-hint`].filter(Boolean).join(" ") || undefined,
  } as const;
  return (
    <div className={`grid content-start gap-1.5 ${className}`}>
      <label htmlFor={name} className="font-semibold">
        {label}
      </label>
      {options ? (
        <select {...shared}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : multiline ? (
        <textarea {...shared} rows={3} lang={input.lang} />
      ) : (
        <input {...shared} {...input} />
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
}

export function Check({ name, value, label, hint, defaultChecked }: { name: string; value?: string; label: string; hint?: string; defaultChecked?: boolean }) {
  const errors = useTranslations("FormErrors");
  const error = useContext(State).fieldErrors?.[name];
  const id = value ? `${name}-${value}` : name;
  return (
    <div>
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
        <input
          type="checkbox"
          id={id}
          name={name}
          value={value ?? "on"}
          defaultChecked={defaultChecked}
          aria-invalid={error ? true : undefined}
          aria-describedby={[error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined}
          className="mt-0.5 size-6 shrink-0 accent-plum"
        />
        <span>{label}</span>
      </label>
      {hint && (
        <p id={`${id}-hint`} className="ml-9 text-sm text-mauve">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="ml-9 text-danger">
          {errors(error)}
        </p>
      )}
    </div>
  );
}

const SIDE = 1800;
/** Just under the limit for a form in next.config.ts. */
const MAX_BYTES = 3_800_000;

/**
 * Makes a photo smaller before it is sent: a phone photo of 5 MB becomes about half a megabyte. What the browser
 * cannot read goes as it is, and the server decides. If that is too large to send, only its name goes, and the
 * server answers that it is not a photo it can use.
 */
async function smaller(file: File) {
  let best = file;
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, SIDE / Math.max(picture.width, picture.height));
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) });
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    if (blob && (blob.size < file.size || scale < 1)) best = new File([blob], "photo.jpg", { type: "image/jpeg" });
  } catch {
    // Not a picture this browser knows.
  }
  return best.size > MAX_BYTES ? new File(["too large"], file.name) : best;
}

/** Chooses a photo. The form makes it smaller when it is sent. */
export function PhotoField({ name, label, hint, optional }: { name: string; label: string; hint: string; optional?: boolean }) {
  const errors = useTranslations("FormErrors");
  const error = useContext(State).fieldErrors?.[name];
  return (
    <div className="grid gap-1.5">
      <label htmlFor={name} className="font-semibold">
        {label}
      </label>
      <input
        type="file"
        id={name}
        name={name}
        accept="image/*"
        required={!optional}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${error ? `${name}-error ` : ""}${name}-hint`}
        className="field file:mr-4 file:min-h-9 file:cursor-pointer file:rounded-full file:border-0 file:bg-rose file:px-4 file:font-semibold file:text-deep"
      />
      <p id={`${name}-hint`} className="text-sm text-mauve">
        {hint}
      </p>
      {error && (
        <p id={`${name}-error`} className="text-danger">
          {errors(error)}
        </p>
      )}
    </div>
  );
}

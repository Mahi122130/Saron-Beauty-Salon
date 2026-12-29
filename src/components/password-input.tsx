"use client";

import { useTranslations } from "next-intl";
import { useState, type ComponentProps } from "react";
import { EyeIcon, EyeOffIcon } from "./icons";

/** A password field with a button that shows what was typed. */
export function PasswordInput({ className = "", ...input }: Omit<ComponentProps<"input">, "type">) {
  const t = useTranslations("Auth");
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input {...input} type={shown ? "text" : "password"} className={`${className} pr-14`} />
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={shown ? t("hidePassword") : t("showPassword")}
        className="absolute inset-y-0 right-1 my-auto grid size-11 cursor-pointer place-items-center rounded-full text-plum hover:bg-rose"
      >
        {shown ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </div>
  );
}

"use client";

import { useTranslations } from "next-intl";
import { useRef, type ReactNode } from "react";
import { CloseIcon, MenuIcon } from "./icons";

/** A full-screen menu. The browser's own dialog keeps the focus inside, closes on Escape and returns the focus. */
export function MobileMenu({ children }: { children: ReactNode }) {
  const t = useTranslations("Common");
  const dialog = useRef<HTMLDialogElement>(null);
  const button = "grid size-11 shrink-0 place-items-center rounded-full hover:bg-rose";
  return (
    <div className="nav:hidden">
      <button type="button" aria-label={t("menu")} aria-haspopup="dialog" className={button} onClick={() => dialog.current?.showModal()}>
        <MenuIcon />
      </button>
      <dialog
        ref={dialog}
        aria-label={t("menu")}
        className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-blush text-deep"
        onClick={(e) => (e.target as Element).closest("a") && dialog.current?.close()}
      >
        <div className="page flex min-h-full flex-col pt-4 pb-8">
          <div className="flex items-center justify-between gap-4">
            <p className="font-serif text-xl">{t("salonName")}</p>
            <button type="button" aria-label={t("closeMenu")} className={button} onClick={() => dialog.current?.close()}>
              <CloseIcon />
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </div>
  );
}

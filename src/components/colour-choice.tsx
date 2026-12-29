"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { useRouter } from "@/i18n/navigation";
import { COLOUR_COOKIE, COLOURS, readColour, type Colour } from "@/lib/colour";
import { Dropdown } from "./dropdown";

const SWATCH = "rounded-full bg-linear-135 from-petal from-50% to-plum to-50% ring-1 ring-white";
const YEAR = 365 * 24 * 60 * 60;
const CHANGED = "colourchange";

const current = () => readColour(document.documentElement.dataset.colour);
const subscribe = (listener: () => void) => {
  window.addEventListener(CHANGED, listener);
  return () => window.removeEventListener(CHANGED, listener);
};

function choose(colour: Colour) {
  document.documentElement.dataset.colour = colour;
  document.cookie = `${COLOUR_COOKIE}=${colour}; path=/; max-age=${YEAR}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  window.dispatchEvent(new Event(CHANGED));
}

/** Round buttons that change the colour of the whole site, at once and for the next visit. */
export function ColourChoice({ chosen, className = "" }: { chosen: Colour; className?: string }) {
  const t = useTranslations("Common");
  const router = useRouter();
  const colour = useSyncExternalStore(subscribe, current, () => chosen);
  return (
    <div role="group" aria-label={t("colour")} className={`flex flex-wrap gap-1.5 ${className}`}>
      {COLOURS.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={t(c)}
          aria-pressed={c === colour}
          onClick={() => {
            choose(c);
            router.refresh(); // pages kept in memory still have the old colour
          }}
          className="group grid size-11 place-items-center rounded-full"
        >
          <span
            data-colour={c}
            className={`size-8 outline-offset-3 outline-current transition-transform group-hover:scale-110 group-aria-pressed:outline-2 ${SWATCH}`}
          />
        </button>
      ))}
    </div>
  );
}

/** The same choice behind one small button, for the top of the page. */
export function ColourSwitcher({ chosen, className }: { chosen: Colour; className?: string }) {
  const t = useTranslations("Common");
  return (
    <Dropdown label={t("colour")} className={className} button={<span className={`size-6 ${SWATCH}`} />}>
      <ColourChoice chosen={chosen} />
    </Dropdown>
  );
}

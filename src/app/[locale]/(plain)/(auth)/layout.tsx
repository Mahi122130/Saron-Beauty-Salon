import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ScissorsIcon } from "@/components/icons";
import { Photo } from "@/components/photo";

/** One look for every step of getting into an account: a photo beside the form, or above it on small screens. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  const salon = useTranslations("Salon");
  return (
    <div className="overflow-hidden rounded-4xl bg-white shadow-soft lg:grid lg:grid-cols-2">
      <div className="bg-rose lg:grid lg:place-content-center lg:p-12">
        <div className="frame aspect-2/1 lg:arch lg:w-96">
          <Photo name="brush" priority sizes="(min-width: 64rem) 45rem, 94vw" className="object-[40%_50%]" />
        </div>
        <p className="px-6 py-3 text-center text-sm lg:px-0 lg:pt-5 lg:pb-0">{salon("stockShort")}</p>
      </div>
      <div className="grid items-center px-6 py-10 sm:px-12 lg:py-16">
        <div className="mx-auto w-full max-w-md">
          <span className="mb-5 grid size-14 place-items-center rounded-full bg-rose text-plum">
            <ScissorsIcon />
          </span>
          {children}
        </div>
      </div>
    </div>
  );
}

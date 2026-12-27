import { getTranslations } from "next-intl/server";
import { signOutAction } from "@/server/auth/actions";

export async function SignOutButton() {
  const t = await getTranslations("Auth");
  return (
    <form action={signOutAction} className="mt-12">
      <button type="submit" className="link cursor-pointer">
        {t("signOut")}
      </button>
    </form>
  );
}

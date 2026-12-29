import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: [".next/**", "src/generated/**", "next-env.d.ts", "playwright-report/**", "test-results/**"] },
  {
    // An admin function that takes an Admin only as proof of the check calls it "_".
    rules: { "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_$", ignoreRestSiblings: true }] },
  },
  {
    // Interface text must come from messages/*.json.
    files: ["src/**/*.tsx"],
    rules: {
      "react/jsx-no-literals": ["error", { noStrings: false, ignoreProps: true }],
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXAttribute[name.name=/^(alt|title|placeholder|label|aria-label|aria-description|aria-roledescription)$/] > Literal[value=/\\S/][value!='blur']",
          message: "Translate this text through next-intl.",
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "next/link", message: "Use Link from @/i18n/navigation." },
            { name: "next/navigation", importNames: ["redirect", "useRouter", "usePathname"], message: "Use @/i18n/navigation." },
          ],
        },
      ],
    },
  },
];
export default config;

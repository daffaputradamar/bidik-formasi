import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Native dialogs block the page and ignore the app's look. Use useKonfirmasi() from components/ui/konfirmasi.
      "no-restricted-globals": [
        "error",
        ...["alert", "confirm", "prompt"].map((name) => ({ name, message: "Use useKonfirmasi() from @/components/ui/konfirmasi instead." })),
      ],
      "no-restricted-properties": [
        "error",
        ...["alert", "confirm", "prompt"].map((property) => ({ object: "window", property, message: "Use useKonfirmasi() from @/components/ui/konfirmasi instead." })),
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-verify/**",
    "verify-artifacts/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;

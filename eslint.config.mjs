import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import prettier from "eslint-plugin-prettier/recommended";

export default defineConfig([
  globalIgnores([".next/**", "load_tests/**", "next-env.d.ts"]),
  ...nextVitals,
  ...nextTypescript,
  prettier,
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      // Código anterior à regra: aparece no `yarn lint` sem barrar o build.
      "react-hooks/set-state-in-effect": "warn",
      "@typescript-eslint/no-explicit-any": "warn"
    }
  },
  {
    files: ["src/**"],
    ignores: ["src/components/molecules/AppMap/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@react-google-maps/api",
              importNames: ["GoogleMap"],
              message:
                "Cada mapa criado é cobrado. Use `AppMap`, que reaproveita os existentes."
            }
          ]
        }
      ]
    }
  },
  {
    // O `use` das fixtures do Playwright não é o hook do React.
    files: ["e2e/**"],
    rules: { "react-hooks/rules-of-hooks": "off" }
  },
  {
    files: ["*.config.js"],
    rules: { "@typescript-eslint/no-require-imports": "off" }
  }
]);

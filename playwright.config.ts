import path from "path";
import { defineConfig, devices } from "@playwright/test";

/**
 * Sobe o backend real (banco descartável, sem Firebase, SMTP ou Maps) e o painel, só em localhost.
 * O backend vem da pasta vizinha; use COLETAPP_BACKEND_DIR para apontar outra.
 */
const backendDir =
  process.env.COLETAPP_BACKEND_DIR ??
  path.resolve(__dirname, "..", "coletapp-backend");

const API_URL = "http://localhost:18080";
const WEB_URL = "http://localhost:3100";

process.env.PANEL_E2E_API_URL = API_URL;
process.env.PANEL_E2E_OUTBOX = path.join(
  backendDir,
  "target",
  "panel-e2e-outbox"
);

export default defineConfig({
  testDir: "./e2e",
  // Um banco para todos os testes: em série, um não interfere no outro.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  snapshotPathTemplate: "{testDir}/__snapshots__/{testFileName}/{arg}{ext}",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: WEB_URL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure"
  },
  projects: [
    // Grava como o painel é hoje: precisa do banco ainda sem o que os outros testes criam.
    { name: "atual", testMatch: "comportamentoAtual.spec.ts" },
    {
      name: "equipe",
      testIgnore: "comportamentoAtual.spec.ts",
      dependencies: ["atual"]
    }
  ],
  webServer: [
    {
      command:
        "mvn -q -B spring-boot:test-run -Dspring-boot.run.main-class=com.pegasusambiental.coletapp.panel.PanelE2eServer",
      cwd: backendDir,
      url: `${API_URL}/auth/me`,
      timeout: 300_000,
      reuseExistingServer: false
    },
    {
      command: "yarn build && yarn start -p 3100",
      url: WEB_URL,
      timeout: 600_000,
      reuseExistingServer: false,
      // Vencem o .env local: nada de API, e-mail ou push reais.
      env: {
        NEXT_PUBLIC_API_URL: API_URL,
        NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: "e2e",
        NEXT_PUBLIC_BUILD_ID: "e2e",
        NODEMAILER_USER: "",
        NODEMAILER_PASS: "",
        NEXT_PUBLIC_NODEMAILER_USER: "",
        NEXT_PUBLIC_NODEMAILER_PASS: "",
        EXPO_ACCESS_TOKEN: ""
      }
    }
  ]
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

// One project per application of oqas.json; the harness gives each its base address when it runs the tests.
interface Environment {
  name: string;
  uiUrl?: string;
  apis?: { baseUrl: string }[];
}
interface Application {
  id: string;
  environments: Environment[];
}
interface Configuration {
  applications: Application[];
  repository?: { appsDir?: string; stateDir?: string };
}

const config = JSON.parse(readFileSync(join(import.meta.dirname, "oqas.json"), "utf8")) as Configuration;
const appsDir = config.repository?.appsDir ?? "apps";
const stateDir = config.repository?.stateDir ?? ".oqas";
const environment = process.env.OQAS_ENVIRONMENT;
const variable = (id: string) => `OQAS_BASE_URL_${id.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
// The base address of an application: its interface, or else its first API.
const baseOf = (env: Environment | undefined) => env?.uiUrl ?? env?.apis?.[0]?.baseUrl;

export default defineConfig({
  testDir: appsDir,
  outputDir: join(stateDir, "test-results"),
  // A test left focused never passes for the others, and none is retried: a test that fails once has failed.
  forbidOnly: true,
  retries: 0,
  reporter: [["list"], ["html", { outputFolder: join(stateDir, "report"), open: "never" }], ["junit", { outputFile: join(stateDir, "junit.xml") }]],
  // What is kept of a failed test, for the report: its trace and a screenshot.
  use: { trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: config.applications.map((application) => ({
    name: application.id,
    testDir: join(appsDir, application.id, "tests"),
    use: { baseURL: process.env[variable(application.id)] ?? baseOf(application.environments.find((env) => env.name === environment)) },
  })),
});

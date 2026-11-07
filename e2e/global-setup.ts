import { loginAll } from "./auth";

// Log both dev-only e2e users in programmatically before every run (see e2e/.env.e2e).
export default async function globalSetup() {
  await loginAll();
}

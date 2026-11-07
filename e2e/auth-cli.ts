import { loginAll } from "./auth.ts";

loginAll().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});

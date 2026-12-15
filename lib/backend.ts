import { createClient } from "@aws-amplifygen3/backend-client-js";

export const backend = createClient(
  process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL!,
  process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
  {
    auth: {
      sessionStore: "cookie",
    },
  },
);

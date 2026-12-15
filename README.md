# Otter River Ops — Amplify Gen 3 Postgres + Amazon Ergo

A standalone Next.js demo for the Amplify Gen 3 webinar: managed Postgres, built-in Better Auth, and Amazon Ergo on Amazon Bedrock in one otter-themed app.

Users sign in with email/password, save owner-scoped otter field observations in Postgres, ask Amazon Ergo for a conservation operations brief, and save the generated brief back to Postgres.

## What it demonstrates

- **Amplify Gen 3 managed Postgres** through the data API: `otter_observations` and `ergo_briefs` use row-level security with `auth.uid()`.
- **Built-in Better Auth**: email/password sign-up and sign-in configured in `amplify.jsonc`; no Auth0 or Cognito.
- **Amazon Ergo on Bedrock**: `POST /api/ergo` verifies the signed-in session, then calls the cross-Region inference profile `us.amazon.ergo-1.0` with the user's observations. Usage is limited to five Ergo requests per user per hour, recorded in the insert-only `ergo_usage_events` table.
- **Server-side AWS access**: the deployed Amplify backend role invokes Bedrock; no AWS credentials or Bedrock keys are exposed to the browser.

Postgres data branching is intentionally not part of the demo: Amplify Gen 3 Postgres does not support data branches yet, though the team has said it is coming. Preview/prod environments still isolate their own backend databases.

## Run locally

Needs AWS CLI v2 (`aws amplifygen3`), Docker and Node 22+.

```bash
npm install
aws amplifygen3 local run
```

The local backend starts in Docker, applies `migrations/`, and runs Next.js on <http://localhost:3000>. Local Ergo calls need AWS credentials available to the Next.js process and Bedrock access to `us.amazon.ergo-1.0`; Postgres/auth work locally without cloud resources.

## Build

`next build` prerenders the page, so it needs `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` in the environment (`next.config.ts` exposes them to the browser as `NEXT_PUBLIC_*`).

## Deploy

```bash
aws amplifygen3 create
aws amplifygen3 integration connect bedrock \
  --name ergo \
  --env production \
  --arn arn:aws:bedrock:us-east-1:<account-id>:inference-profile/us.amazon.ergo-1.0
aws amplifygen3 deploy --env production
```

The Bedrock integration passes `BEDROCK_REGION` and `BEDROCK_MODEL_ID` to the app and gives its backend role permission to invoke the inference profile. In accounts where `integration connect` fails because the undocumented `AmplifyGen3ServiceRole` does not exist, use the escape hatch this demo was deployed with:

```bash
aws amplifygen3 env edit --env production --role-permissions-mode full
aws amplifygen3 var set BEDROCK_REGION us-east-1 --env production
aws amplifygen3 var set BEDROCK_MODEL_ID us.amazon.ergo-1.0 --env production
```

## Layout

- `amplify.jsonc`: app name, build settings and `backend.auth`.
- `migrations/`: SQL migrations; application tables are protected by row-level security.
- `app/api/ergo/route.ts`: authenticated server route that invokes Amazon Ergo through Bedrock Converse.
- `app/river-ops-app.tsx`: sign-in/sign-up, observation capture, Ergo prompt and saved briefs.
- `lib/backend.ts`: the `@aws-amplifygen3/backend-client-js` client.

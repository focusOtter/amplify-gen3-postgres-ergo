import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { cookies } from "next/headers";

const MODEL_ID = process.env.BEDROCK_MODEL_ID ?? "us.amazon.ergo-1.0";
const REGION = process.env.BEDROCK_REGION ?? "us-east-1";

export async function POST(request: Request) {
  const backendUrl = process.env.AMPLIFY_BACKEND_URL;
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!backendUrl || !publishableKey) {
    return Response.json(
      { error: "Amplify backend environment is not configured." },
      { status: 500 },
    );
  }

  const auth = createServerAuth({
    baseUrl: `${backendUrl.replace(/\/$/, "")}/auth`,
    publishableKey,
    cookies: await cookies(),
  });
  const { data } = await auth.getSession();
  if (!data?.session?.user?.email) {
    return Response.json({ error: "Sign in before asking Ergo." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as
    | { prompt?: string; observations?: unknown[] }
    | null;
  const prompt = body?.prompt?.trim();
  if (!prompt) {
    return Response.json({ error: "A prompt is required." }, { status: 400 });
  }

  const client = new BedrockRuntimeClient({ region: REGION });
  let response;
  try {
    response = await client.send(
      new ConverseCommand({
        modelId: MODEL_ID,
        system: [
          {
            text:
              "You are Amazon Ergo helping a river conservation team. Turn otter field observations into concise, practical operations briefs. Use clear sections, prioritize evidence from the supplied observations, and include agentic follow-up steps a small team could automate.",
          },
        ],
        messages: [
          {
            role: "user",
            content: [
              {
                text: `Request:\n${prompt}\n\nObservations JSON:\n${JSON.stringify(body?.observations ?? [], null, 2)}`,
              },
            ],
          },
        ],
        inferenceConfig: {
          maxTokens: 8192,
          temperature: 0.4,
        },
      }),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bedrock invocation failed";
    return Response.json({ error: `Ergo/Bedrock: ${message}` }, { status: 502 });
  }

  const text = response.output?.message?.content
    ?.map((part) => ("text" in part ? part.text : ""))
    .filter(Boolean)
    .join("\n\n");

  return Response.json({
    text: text || "Ergo returned an empty response.",
    modelId: MODEL_ID,
    usage: response.usage,
  });
}

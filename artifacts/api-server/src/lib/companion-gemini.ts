import { pauseGeminiRequests, takeGeminiRequest } from "./companion-limits";
import type { companionTopics } from "./companion-topics";

type Candidate = {
  topic: (typeof companionTopics)[number];
  matches: readonly string[];
};

interface GeminiError {
  error?: { details?: { reason?: string; retryDelay?: string }[] };
}

function waitForQuota(response: Response, data: GeminiError) {
  const header = response.headers.get("Retry-After");
  if (header) {
    const delay = /^\d+$/.test(header)
      ? Number(header)
      : (Date.parse(header) - Date.now()) / 1_000;
    if (Number.isFinite(delay) && delay > 0) return delay;
  }
  const delay = data.error?.details?.find(
    (detail) => detail.retryDelay,
  )?.retryDelay;
  return delay && /^\d+(?:\.\d+)?s$/.test(delay)
    ? Number(delay.slice(0, -1))
    : 60;
}

/**
 * Send only terms and IDs from our own catalog. Gemini never sees the raw
 * question, the reader's location, user data, or Quran Foundation content.
 */
export async function chooseCompanionTopic(candidates: readonly Candidate[]) {
  const first = candidates[0]?.topic;
  const model = process.env.GEMINI_MODEL?.trim();
  const keys = [
    ...new Set(
      [
        process.env.GEMINI_API_KEY?.trim(),
        process.env.GEMINI_API_KEY_BACKUP_1?.trim(),
        process.env.GEMINI_API_KEY_BACKUP_2?.trim(),
      ].filter((key): key is string => Boolean(key)),
    ),
  ];
  if (
    candidates.length < 2 ||
    !keys.length ||
    !model ||
    !/^gemini-[a-z0-9.-]+$/.test(model)
  )
    return first;

  const options = candidates.slice(0, 4);
  const body = JSON.stringify({
    systemInstruction: {
      parts: [
        {
          text: "Choose the topic whose matched terms are most specific. On a tie choose the first listed topic. Return only the topic ID in the specified JSON shape.",
        },
      ],
    },
    contents: [
      {
        role: "user",
        parts: [
          {
            text: JSON.stringify(
              options.map(({ topic, matches }) => ({
                id: topic.id,
                matchedTerms: matches,
              })),
            ),
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 128,
      responseMimeType: "application/json",
      responseJsonSchema: {
        type: "object",
        properties: {
          topicId: {
            type: "string",
            enum: options.map(({ topic }) => topic.id),
          },
        },
        required: ["topicId"],
        additionalProperties: false,
      },
    },
  });

  try {
    const signal = AbortSignal.timeout(3_500);
    for (const key of keys) {
      if (signal.aborted || !(await takeGeminiRequest())) return first;
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          redirect: "error",
          signal,
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key,
          },
          body,
        },
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as GeminiError;
        if (response.status === 429) {
          await pauseGeminiRequests(waitForQuota(response, data));
          return first;
        }
        const invalidCredential = data.error?.details?.some(
          ({ reason }) =>
            reason === "API_KEY_INVALID" || reason === "API_KEY_EXPIRED",
        );
        if (response.status === 401 || invalidCredential) continue;
        return first;
      }
      const data = (await response.json()) as {
        candidates?: {
          finishReason?: string;
          content?: { parts?: { text?: string; thought?: boolean }[] };
        }[];
      };
      const answer = data.candidates?.[0];
      if (answer?.finishReason !== "STOP") return first;
      const output = answer.content?.parts
        ?.filter((part) => !part.thought)
        .map((part) => part.text)
        .join("");
      if (!output || output.length > 200) return first;
      const result: unknown = JSON.parse(output);
      if (
        !result ||
        typeof result !== "object" ||
        Object.keys(result).length !== 1 ||
        !("topicId" in result)
      )
        return first;
      return (
        options.find(({ topic }) => topic.id === result.topicId)?.topic ?? first
      );
    }
  } catch {
    // The source-based answer remains available during provider failures.
  }
  return first;
}

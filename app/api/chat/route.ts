
type UploadedFile = {
  name: string;
  mimeType: string;
  data: string;
};

type ChatMessage = {
  role: string;
  content: string;
};

type GeminiPart = {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
};

type GeminiContent = {
  role: "user" | "model";
  parts: GeminiPart[];
};

const TEXT_MODEL = "gemini-3.5-flash-lite";

const API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

const MAX_FILE_SIZE = 3 * 1024 * 1024;

const ALLOWED_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

function cleanFileData(data: string): string {
  return data
    .replace(/^data:[^,]+,/, "")
    .replace(/\s/g, "");
}

function normalizeMessages(
  messages: ChatMessage[]
): GeminiContent[] {
  const normalized: GeminiContent[] = [];

  for (const message of messages.slice(-20)) {
    if (
      !message ||
      typeof message.content !== "string"
    ) {
      continue;
    }

    const role =
      message.role === "assistant" ? "model" : "user";

    const content = message.content.trim();

    if (!content) continue;

    const previous =
      normalized[normalized.length - 1];

    if (previous && previous.role === role) {
      previous.parts[0].text =
        (previous.parts[0].text || "") +
        "\n\n" +
        content;
    } else {
      normalized.push({
        role,
        parts: [{ text: content }],
      });
    }
  }

  while (
    normalized.length &&
    normalized[0].role !== "user"
  ) {
    normalized.shift();
  }

  return normalized;
}

async function callGemini(
  apiKey: string,
  contents: GeminiContent[]
) {
  const response = await fetch(
    `${API_BASE}/${TEXT_MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text:
                "You are BILLU AI, a smart, friendly and helpful AI assistant. " +
                "Give accurate, detailed and useful answers. " +
                "Respond in the language used by the user. " +
                "Use headings, bullet points, examples and step-by-step explanations when useful. " +
                "Understand the full conversation before answering. " +
                "Carefully analyze uploaded images and PDF documents. " +
                "If you are unsure, be honest. Never invent facts or claim to perform actions you did not perform."
            },
          ],
        },
        contents,
        generationConfig: {
          maxOutputTokens: 4096,
        },
      }),
      signal: AbortSignal.timeout(90000),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    console.error("Gemini API Error:", data);

    const error = new Error(
      data.error?.message || "Gemini API request failed."
    ) as Error & { status?: number };

    error.status = response.status;

    throw error;
  }

  return data;
}

export async function POST(req: Request) {
  try {
    const apiKey =
      process.env.GOOGLE_GENERATIVE_AI_API_KEY;

    if (!apiKey) {
      return Response.json(
        {
          error:
            "Gemini API key missing. Check your .env.local file and Vercel Environment Variables.",
        },
        { status: 500 }
      );
    }

    let body: {
      messages?: ChatMessage[];
      files?: UploadedFile[];
      explainWithImages?: boolean;
    };

    try {
      body = await req.json();
    } catch {
      return Response.json(
        { error: "Invalid request. Please try again." },
        { status: 400 }
      );
    }

    const messages = Array.isArray(body.messages)
      ? body.messages
      : [];

    const files = Array.isArray(body.files)
      ? body.files
      : [];

    const explainWithImages =
      body.explainWithImages === true;

    if (!messages.length) {
      return Response.json(
        { error: "Please enter a message." },
        { status: 400 }
      );
    }

    const lastMessage =
      messages[messages.length - 1];

    if (
      !lastMessage ||
      lastMessage.role === "assistant" ||
      typeof lastMessage.content !== "string" ||
      (!lastMessage.content.trim() && !files.length)
    ) {
      return Response.json(
        { error: "Please enter a message or upload a file." },
        { status: 400 }
      );
    }

    const userPrompt =
      lastMessage.content.trim();

    // AI image generation is temporarily disabled
    // to avoid Google image-model quota errors.
    const wantsGeneratedImage =
      /\b(generate|create|draw|make|design)\b[\s\S]*\b(image|picture|photo|art|poster|illustration)\b/i.test(
        userPrompt
      ) ||
      /\b(image|picture|photo|poster)\b[\s\S]*\b(generate|create|draw|make)\b/i.test(
        userPrompt
      ) ||
      /(ಚಿತ್ರ ರಚಿಸು|ಚಿತ್ರ ಮಾಡು|ಚಿತ್ರ ಬಿಡಿಸು|ಪೋಸ್ಟರ್ ಮಾಡು|ಚಿತ್ರ ತಯಾರಿಸು)/i.test(
        userPrompt
      );

    if (wantsGeneratedImage) {
      return Response.json({
        text:
          "AI Image Generation is temporarily unavailable because the Google image API Free Tier quota is exhausted. You can still create professional posters using the BILLU AI Poster Maker.",
        images: [],
      });
    }

    const contents =
      normalizeMessages(messages);

    if (!contents.length) {
      return Response.json(
        { error: "Please start a new conversation." },
        { status: 400 }
      );
    }

    const latestUser = [...contents]
      .reverse()
      .find((message) => message.role === "user");

    if (!latestUser) {
      return Response.json(
        { error: "No user message found." },
        { status: 400 }
      );
    }

    // Attach uploaded images and PDFs.
    let totalSize = 0;

    for (const file of files) {
      if (
        !file ||
        !ALLOWED_FILE_TYPES.includes(file.mimeType) ||
        typeof file.data !== "string" ||
        !file.data
      ) {
        continue;
      }

      const cleanData =
        cleanFileData(file.data);

      if (
        !cleanData ||
        !/^[A-Za-z0-9+/]*={0,2}$/.test(cleanData) ||
        cleanData.length % 4 !== 0
      ) {
        continue;
      }

      const estimatedSize = Math.floor(
        (cleanData.length * 3) / 4
      );

      totalSize += estimatedSize;

      if (totalSize > MAX_FILE_SIZE) {
        return Response.json(
          {
            error:
              "Total uploaded file size must be under 3 MB in this version. Please upload a smaller file.",
          },
          { status: 413 }
        );
      }

      // Gemini REST API uses inlineData and mimeType.
      latestUser.parts.push({
        inlineData: {
          mimeType: file.mimeType,
          data: cleanData,
        },
      });
    }

    // Explain with Images mode.
    if (explainWithImages) {
      const textPart =
        latestUser.parts.find((part) => part.text);

      if (textPart) {
        textPart.text =
          "Explain the topic in a clear and educational way. " +
          "Use simple language, step-by-step explanations, examples, " +
          "visual descriptions and diagrams where useful. " +
          "If a file is attached, analyze it carefully.\n\n" +
          textPart.text;
      }
    }

    // Normal BILLU AI chat.
    const data = await callGemini(
      apiKey,
      contents
    );

    const answer =
      data.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) =>
          part.text || ""
        )
        .join("")
        .trim() || "";

    if (!answer) {
      return Response.json(
        {
          error:
            "BILLU AI could not generate an answer. Please try again.",
        },
        { status: 502 }
      );
    }

    // Optional educational image search.
    let images: {
      url: string;
      title: string;
      source: string;
    }[] = [];

    const needsImages =
      explainWithImages ||
      /\b(show me|find images|image of|picture of|diagram|visualize)\b/i.test(
        userPrompt
      ) ||
      /(ಚಿತ್ರ ತೋರಿಸು|ಚಿತ್ರ ಬೇಕು|ಚಿತ್ರ ಹುಡುಕು|ರೇಖಾಚಿತ್ರ)/i.test(
        userPrompt
      );

    if (needsImages && userPrompt) {
      try {
        const imageUrl = new URL(
          "https://commons.wikimedia.org/w/api.php"
        );

        imageUrl.searchParams.set("action", "query");
        imageUrl.searchParams.set("format", "json");
        imageUrl.searchParams.set("origin", "*");
        imageUrl.searchParams.set("generator", "search");
        imageUrl.searchParams.set(
          "gsrsearch",
          userPrompt.slice(0, 100)
        );
        imageUrl.searchParams.set("gsrnamespace", "6");
        imageUrl.searchParams.set("gsrlimit", "4");
        imageUrl.searchParams.set("prop", "imageinfo");
        imageUrl.searchParams.set("iiprop", "url");
        imageUrl.searchParams.set("iiurlwidth", "700");

        const imageResponse = await fetch(
          imageUrl.toString(),
          {
            headers: {
              "User-Agent":
                "BILLUAI/1.0 (educational AI assistant)",
            },
            signal: AbortSignal.timeout(15000),
          }
        );

        if (imageResponse.ok) {
          const imageData =
            await imageResponse.json();

          const pages = Object.values(
            imageData.query?.pages || {}
          ) as Array<{
            title: string;
            imageinfo?: Array<{
              thumburl?: string;
              url?: string;
            }>;
          }>;

          images = pages
            .filter(
              (page) =>
                page.imageinfo?.[0]?.thumburl ||
                page.imageinfo?.[0]?.url
            )
            .map((page) => ({
              url:
                page.imageinfo?.[0]?.thumburl ||
                page.imageinfo?.[0]?.url ||
                "",
              title: page.title.replace(
                /^File:/,
                ""
              ),
              source: "Wikimedia Commons",
            }))
            .filter((image) => image.url);
        }
      } catch (imageError) {
        console.error(
          "Image search error:",
          imageError
        );
      }
    }

    return Response.json({
      text: answer,
      images,
    });

  } catch (error) {
    console.error("BILLU AI Error:", error);

    const apiError = error as Error & {
      status?: number;
    };

    if (
      apiError.status === 429 ||
      /quota|rate limit|resource exhausted/i.test(
        apiError.message || ""
      )
    ) {
      return Response.json(
        {
          error:
            "Google Gemini API quota exceeded. Please check your Google AI Studio usage and try again later.",
        },
        { status: 429 }
      );
    }

    if (apiError.name === "TimeoutError") {
      return Response.json(
        {
          error:
            "The AI request took too long. Please try again.",
        },
        { status: 504 }
      );
    }

    return Response.json(
      {
        error:
          apiError.message ||
          "Something went wrong. Please try again.",
      },
      { status: apiError.status || 500 }
    );
  }
}

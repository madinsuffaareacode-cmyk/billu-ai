
type UploadedFile = {
  name: string;
  mimeType: string;
  data: string;
};

type ChatMessage = {
  role: string;
  content: string;
};

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "Gemini API key missing in .env.local" },
        { status: 500 }
      );
    }

    const body = await req.json();

    const messages: ChatMessage[] = body.messages || [];
    const files: UploadedFile[] = body.files || [];
    const explainWithImages = body.explainWithImages === true;

    if (!messages.length) {
      return Response.json(
        { error: "Please enter a message." },
        { status: 400 }
      );
    }

    const lastMessage = messages[messages.length - 1].content || "";

    const contents = messages.map((message, index) => {
      const parts: any[] = [
        { text: message.content || "" }
      ];

      if (
        index === messages.length - 1 &&
        message.role !== "assistant"
      ) {
        for (const file of files) {
          if (
            !file.mimeType ||
            !file.data ||
            !/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(
              file.mimeType
            )
          ) {
            continue;
          }

          parts.push({
            inline_data: {
              mime_type: file.mimeType,
              data: file.data.replace(/^data:[^,]+,/, ""),
            },
          });
        }

        if (explainWithImages) {
          parts[0].text =
            "Explain the topic clearly using visual explanations, " +
            "simple diagrams where useful, and step-by-step descriptions.\n\n" +
            parts[0].text;
        }
      }

      return {
        role: message.role === "assistant" ? "model" : "user",
        parts,
      };
    });

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ contents }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API Error:", data);

      return Response.json(
        { error: data.error?.message || "Gemini API failed" },
        { status: response.status }
      );
    }

    const answer =
      data.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part.text || "")
        .join("") || "No response received.";

    let images: {
      url: string;
      title: string;
      source: string;
    }[] = [];

    const wantsGeneratedImage =
      /\b(generate|create|draw|make)\b.*\b(image|picture|photo|art)\b/i.test(
        lastMessage
      ) ||
      /(ಚಿತ್ರ ರಚಿಸು|ಚಿತ್ರ ಮಾಡು|ಚಿತ್ರ ಬಿಡಿಸು)/i.test(lastMessage);

    if (wantsGeneratedImage) {
      try {
        const imageResponse = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              contents: [
                {
                  role: "user",
                  parts: [{ text: lastMessage }],
                },
              ],
              generationConfig: {
                responseModalities: ["TEXT", "IMAGE"],
              },
            }),
          }
        );

        const imageData = await imageResponse.json();

        if (imageResponse.ok) {
          const imagePart =
            imageData.candidates?.[0]?.content?.parts?.find(
              (part: {
                inlineData?: {
                  data?: string;
                  mimeType?: string;
                };
              }) => part.inlineData?.data
            );

          if (imagePart?.inlineData?.data) {
            images.push({
              url: `data:${imagePart.inlineData.mimeType || "image/png"};base64,${imagePart.inlineData.data}`,
              title: "AI Generated Image",
              source: "BILLU AI",
            });
          }
        } else {
          console.error("Image generation error:", imageData);
        }
      } catch (error) {
        console.error("Image generation failed:", error);
      }
    } else {
      const needsImages =
        explainWithImages ||
        /\b(explain|describe|what is|how does|show me|tell me about|diagram)\b/i.test(
          lastMessage
        ) ||
        /(ವಿವರಿಸು|ತೋರಿಸು|ಏನು|ಹೇಗೆ|ವಿವರಣೆ|ಚಿತ್ರ)/i.test(lastMessage);

      if (needsImages) {
        try {
          const imageUrl = new URL(
            "https://commons.wikimedia.org/w/api.php"
          );

          imageUrl.searchParams.set("action", "query");
          imageUrl.searchParams.set("format", "json");
          imageUrl.searchParams.set("generator", "search");
          imageUrl.searchParams.set(
            "gsrsearch",
            lastMessage.slice(0, 100)
          );
          imageUrl.searchParams.set("gsrnamespace", "6");
          imageUrl.searchParams.set("gsrlimit", "4");
          imageUrl.searchParams.set("prop", "imageinfo");
          imageUrl.searchParams.set("iiprop", "url");
          imageUrl.searchParams.set("iiurlwidth", "700");

          const imageResponse = await fetch(imageUrl.toString(), {
            headers: {
              "User-Agent": "BILLUAI/1.0 (educational AI assistant)",
            },
          });

          const imageData = await imageResponse.json();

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
            .filter((page) => page.imageinfo?.[0]?.thumburl)
            .map((page) => ({
              url: page.imageinfo![0].thumburl!,
              title: page.title.replace("File:", ""),
              source: "Wikimedia Commons",
            }));
        } catch (error) {
          console.error("Image search failed:", error);
        }
      }
    }

    return Response.json({
      text: answer,
      images,
    });

  } catch (error) {
    console.error("BILLU AI Error:", error);

    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}

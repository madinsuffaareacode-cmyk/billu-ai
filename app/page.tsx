
"use client";

import { useState, useEffect, FormEvent } from "react";
import Image from "next/image";
import ReactMarkdown from "react-markdown";

type Message = {
  role: "user" | "assistant";
  content: string;
  images?: {
    url: string;
    title: string;
    source: string;
  }[];
};

export default function Home() {
  const [intro, setIntro] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIntro(false), 4300);
    return () => clearTimeout(timer);
  }, []);

  async function sendMessage(e: FormEvent) {
    e.preventDefault();

    const text = input.trim();
    if (!text || loading) return;

    const updatedMessages: Message[] = [
      ...messages,
      { role: "user", content: text },
    ];

    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updatedMessages }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Something went wrong");
      }

      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: data.text || "No response received.",
          images: Array.isArray(data.images) ? data.images : [],
        },
      ]);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Please try again.";

      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: "Sorry! " + errorMessage,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {intro && (
        <div className="cinema-intro">
          <div className="cinema-glow" />
          <div className="cinema-light" />

          <div className="intro-content">
            <div className="intro-logo">
              <Image
                src="/billu-logo.png"
                alt="BILLU AI Logo"
                width={220}
                height={220}
                priority
                className="intro-logo-img"
              />
            </div>

            <h1 className="intro-name">BILLU AI</h1>
            <p className="intro-tagline">YOUR WORLD. YOUR AI.</p>
          </div>

          <div className="intro-bottom">
            A NEW AI EXPERIENCE BEGINS
          </div>
        </div>
      )}

      <main className="min-h-screen bg-[#090d18] text-white flex flex-col">
        <header className="h-16 border-b border-white/10 flex items-center justify-between px-5 md:px-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden">
              <Image
                src="/billu-logo.png"
                alt="BILLU AI"
                width={40}
                height={40}
                className="w-full h-full object-contain"
              />
            </div>

            <div>
              <h1 className="text-xl font-bold">BILLU AI</h1>
              <p className="text-xs text-gray-400">Your World. Your AI.</p>
            </div>
          </div>

          <div className="text-sm text-green-400">● AI Assistant</div>
        </header>

        <section className="flex-1 w-full max-w-4xl mx-auto px-4 py-10 flex flex-col">
          {messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <h2 className="text-3xl md:text-5xl font-bold mb-4">
                Hello, Welcome to BILLU AI
              </h2>

              <p className="text-gray-400 text-lg mb-10">
                What can I help you with today?
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl">
                {[
                  "Explain Artificial Intelligence",
                  "Write an essay about education",
                  "Help me learn English",
                  "Create a business plan",
                ].map((item) => (
                  <button
                    key={item}
                    onClick={() => setInput(item)}
                    className="p-4 text-left rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 transition"
                  >
                    <span className="text-gray-200">{item}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 space-y-6 pb-8">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex ${
                    message.role === "user"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[95%] md:max-w-[85%] rounded-2xl px-5 py-4 leading-7 ${
                      message.role === "user"
                        ? "bg-blue-600 whitespace-pre-wrap"
                        : "bg-white/10 border border-white/10 markdown-content"
                    }`}
                  >
                    {message.role === "assistant" ? (
                      <>
                        <ReactMarkdown
                          components={{
                            h1: ({ children }) => (
                              <h1 className="text-2xl font-bold mt-4 mb-3">
                                {children}
                              </h1>
                            ),
                            h2: ({ children }) => (
                              <h2 className="text-xl font-bold mt-4 mb-3">
                                {children}
                              </h2>
                            ),
                            h3: ({ children }) => (
                              <h3 className="text-lg font-bold mt-3 mb-2">
                                {children}
                              </h3>
                            ),
                            p: ({ children }) => (
                              <p className="mb-3 last:mb-0">{children}</p>
                            ),
                            strong: ({ children }) => (
                              <strong className="font-bold text-white">
                                {children}
                              </strong>
                            ),
                            em: ({ children }) => (
                              <em className="italic text-gray-200">
                                {children}
                              </em>
                            ),
                            ul: ({ children }) => (
                              <ul className="list-disc pl-6 mb-4 space-y-2">
                                {children}
                              </ul>
                            ),
                            ol: ({ children }) => (
                              <ol className="list-decimal pl-6 mb-4 space-y-2">
                                {children}
                              </ol>
                            ),
                            li: ({ children }) => <li>{children}</li>,
                            blockquote: ({ children }) => (
                              <blockquote className="border-l-4 border-blue-400 pl-4 my-3 text-gray-300">
                                {children}
                              </blockquote>
                            ),
                            a: ({ href, children }) => (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-400 underline"
                              >
                                {children}
                              </a>
                            ),
                            code: ({ children }) => (
                              <code className="bg-black/30 rounded px-1.5 py-1 text-sm text-blue-200">
                                {children}
                              </code>
                            ),
                          }}
                        >
                          {message.content}
                        </ReactMarkdown>

                        {message.images && message.images.length > 0 && (
                          <div className="mt-5">
                            <p className="text-sm text-gray-400 mb-3">
                              Images related to your answer
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {message.images.map((image, imageIndex) => (
                                <div
                                  key={imageIndex}
                                  className="overflow-hidden rounded-xl border border-white/10 bg-black/30"
                                >
                                  <img
                                    src={image.url}
                                    alt={image.title}
                                    loading="lazy"
                                    className="w-full max-h-80 object-contain"
                                  />

                                  <div className="px-3 py-2">
                                    <p className="text-sm text-gray-200">
                                      {image.title}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-1">
                                      Source: {image.source}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      message.content
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="text-gray-400 animate-pulse">
                  BILLU AI is thinking...
                </div>
              )}
            </div>
          )}

          <form
            onSubmit={sendMessage}
            className="sticky bottom-4 mt-6 bg-[#151c2c] border border-white/15 rounded-2xl p-3 shadow-xl"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Message BILLU AI..."
              rows={2}
              className="w-full bg-transparent outline-none resize-none px-3 py-2 text-white placeholder-gray-500"
            />

            <div className="flex items-center justify-between px-2">
              <span className="text-xs text-gray-500">
                Powered by Gemini
              </span>

              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="bg-blue-600 hover:bg-blue-500 disabled:opacity-40 px-5 py-2 rounded-xl font-medium transition"
              >
                {loading ? "Thinking..." : "Send ↑"}
              </button>
            </div>
          </form>

          <p className="text-center text-xs text-gray-500 mt-4">
            BILLU AI can make mistakes. Check important information.
          </p>
        </section>
      </main>

      <style jsx global>{`
        .cinema-intro {
          position: fixed;
          inset: 0;
          z-index: 99999;
          background: #000;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          animation: intro-exit 0.8s ease 3.5s forwards;
        }

        .cinema-glow {
          position: absolute;
          width: 700px;
          height: 700px;
          border-radius: 50%;
          background: radial-gradient(
            circle,
            rgba(35, 150, 255, 0.22),
            rgba(130, 30, 255, 0.12),
            transparent 70%
          );
          filter: blur(35px);
          animation: glow-pulse 2s ease-in-out infinite alternate;
        }

        .cinema-light {
          position: absolute;
          width: 5px;
          height: 160%;
          background: linear-gradient(
            transparent,
            #20d9ff,
            #8b35ff,
            transparent
          );
          box-shadow: 0 0 25px #20d9ff, 0 0 60px #963bff;
          transform: rotate(25deg) translateX(-100vw);
          animation: light-sweep 1.5s ease-out forwards;
        }

        .intro-content {
          position: relative;
          z-index: 2;
          text-align: center;
          opacity: 0;
          transform: scale(0.65);
          animation: logo-reveal 1.4s cubic-bezier(.2,.8,.2,1) 0.8s forwards;
        }

        .intro-logo {
          width: 220px;
          height: 220px;
          margin: 0 auto 16px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .intro-logo-img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          filter: drop-shadow(0 0 22px rgba(50, 180, 255, 0.65));
        }

        .intro-name {
          color: white;
          font-size: clamp(38px, 9vw, 68px);
          font-weight: 900;
          letter-spacing: 12px;
          text-shadow: 0 0 25px rgba(120, 65, 255, 0.8);
        }

        .intro-tagline {
          color: #c7d7ff;
          font-size: 11px;
          letter-spacing: 7px;
          margin-top: 12px;
        }

        .intro-bottom {
          position: absolute;
          bottom: 12%;
          color: #9ca9cc;
          font-size: 10px;
          letter-spacing: 5px;
          opacity: 0;
          animation: tagline-show 1s ease 2.2s forwards;
        }

        @keyframes light-sweep {
          to {
            transform: rotate(25deg) translateX(100vw);
          }
        }

        @keyframes glow-pulse {
          from {
            opacity: 0.4;
            transform: scale(0.8);
          }
          to {
            opacity: 1;
            transform: scale(1.15);
          }
        }

        @keyframes logo-reveal {
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        @keyframes tagline-show {
          to {
            opacity: 1;
          }
        }

        @keyframes intro-exit {
          to {
            opacity: 0;
            visibility: hidden;
            pointer-events: none;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .cinema-intro {
            animation-duration: 0.2s;
            animation-delay: 0.8s;
          }
        }
      `}</style>
    </>
  );
}

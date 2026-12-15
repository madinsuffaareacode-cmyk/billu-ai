
"use client";

import { useState, useEffect, useRef } from "react";
import type { FormEvent, ChangeEvent } from "react";
import { Geist } from "next/font/google";
import Image from "next/image";
import ReactMarkdown from "react-markdown";

type UploadedFile = {
  name: string;
  mimeType: string;
  data: string;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  images?: {
    url: string;
    title: string;
    source: string;
  }[];
};

const geist = Geist({
  subsets: ["latin"],
  display: "swap",
});

const MAX_FILE_SIZE = 10 * 1024 * 1024;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read file."));
      }
    };

    reader.onerror = () => reject(new Error("File reading failed."));
    reader.readAsDataURL(file);
  });
}

export default function Home() {
  const [intro, setIntro] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [explainWithImages, setExplainWithImages] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showPosterMaker, setShowPosterMaker] = useState(false);
  const [posterTitle, setPosterTitle] = useState("YOUR BIG IDEA STARTS HERE");
  const [posterSubtitle, setPosterSubtitle] = useState("Dream big. Start small. Keep going.");
  const [posterFooter, setPosterFooter] = useState("BILLU AI");
  const [posterFormat, setPosterFormat] = useState("portrait");
  const [posterTheme, setPosterTheme] = useState("blue");
  const posterCanvasRef = useRef<HTMLCanvasElement>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setIntro(false), 4300);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!showPosterMaker || !posterCanvasRef.current) return;
    const canvas = posterCanvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dimensions = posterFormat === "square"
      ? [1080, 1080]
      : posterFormat === "landscape"
      ? [1350, 1080]
      : [1080, 1350];
    canvas.width = dimensions[0];
    canvas.height = dimensions[1];

    const palettes: Record<string, string[]> = {
      blue: ["#071a45", "#1459c7", "#55d6ff"],
      purple: ["#1c0b3b", "#7138c8", "#f0a6ff"],
      orange: ["#40140c", "#d65b22", "#ffd166"],
      green: ["#062e2a", "#13866e", "#9af5c5"],
    };
    const [dark, bright, accent] = palettes[posterTheme] || palettes.blue;
    const w = canvas.width;
    const h = canvas.height;

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, dark);
    bg.addColorStop(1, bright);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.globalAlpha = 0.18;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(w * 0.88, h * 0.13, w * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w * 0.08, h * 0.88, w * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.strokeRect(48, 48, w - 96, h - 96);
    ctx.fillStyle = accent;
    ctx.fillRect(88, h * 0.22, 110, 10);

    const title = posterTitle.trim() || "YOUR TITLE HERE";
    const subtitle = posterSubtitle.trim();
    const maxWidth = w - 176;
    let fontSize = posterFormat === "landscape" ? 84 : 92;
    const words = title.split(/\s+/);
    const lines: string[] = [];
    let line = "";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    while (fontSize > 48) {
      ctx.font = `800 ${fontSize}px Arial, sans-serif`;
      lines.length = 0;
      line = "";
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && line) {
          lines.push(line);
          line = word;
        } else line = test;
      }
      if (line) lines.push(line);
      if (lines.length <= (posterFormat === "landscape" ? 3 : 5)) break;
      fontSize -= 4;
    }

    const titleY = posterFormat === "landscape" ? h * 0.31 : h * 0.34;
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${fontSize}px Arial, sans-serif`;
    lines.forEach((item, i) => ctx.fillText(item, 88, titleY + i * (fontSize * 1.16), maxWidth));

    const subtitleY = titleY + lines.length * (fontSize * 1.16) + 46;
    ctx.fillStyle = "#e8efff";
    ctx.font = `400 ${posterFormat === "landscape" ? 34 : 38}px Arial, sans-serif`;
    const subWords = subtitle.split(/\s+/);
    let subLine = "";
    let subY = subtitleY;
    for (const word of subWords) {
      const test = subLine ? `${subLine} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && subLine) {
        ctx.fillText(subLine, 90, subY, maxWidth);
        subY += 52;
        subLine = word;
      } else subLine = test;
    }
    if (subLine) ctx.fillText(subLine, 90, subY, maxWidth);

    ctx.fillStyle = accent;
    ctx.font = "700 28px Arial, sans-serif";
    ctx.fillText((posterFooter.trim() || "BILLU AI").toUpperCase(), 90, h - 135);
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.font = "22px Arial, sans-serif";
    ctx.fillText("DESIGNED WITH BILLU AI", 90, h - 92);
  }, [showPosterMaker, posterTitle, posterSubtitle, posterFooter, posterFormat, posterTheme]);

  function downloadPoster() {
    const canvas = posterCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "billu-ai-poster.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const newFiles = Array.from(e.target.files || []);

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];

    const validFiles: File[] = [];
    const errors: string[] = [];

    for (const file of newFiles) {
      if (!allowedTypes.includes(file.type)) {
        errors.push(`${file.name}: Only JPG, PNG, WEBP and PDF are supported.`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name}: File must be smaller than 10 MB.`);
        continue;
      }

      validFiles.push(file);
    }

    setSelectedFiles((previous) => [...previous, ...validFiles]);

    if (errors.length) {
      alert(errors.join("\n"));
    }

    e.target.value = "";
  }

  function removeFile(index: number) {
    setSelectedFiles((previous) =>
      previous.filter((_, i) => i !== index)
    );
  }

  async function sendMessage(e: FormEvent) {
    e.preventDefault();

    if (loading) return;
    if (!input.trim() && selectedFiles.length === 0) return;

    const text =
      input.trim() ||
      "Please analyze the uploaded file and explain it.";

    const updatedMessages: Message[] = [
      ...messages,
      { role: "user", content: text },
    ];

    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    try {
      const uploadedFiles: UploadedFile[] = await Promise.all(
        selectedFiles.map(async (file) => ({
          name: file.name,
          mimeType: file.type,
          data: await fileToBase64(file),
        }))
      );

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: updatedMessages,
          files: uploadedFiles,
          explainWithImages,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Something went wrong.");
      }

      const answer = data.text || "No response received.";
      const answerImages = Array.isArray(data.images) ? data.images : [];

      // Add the assistant message first, then reveal it smoothly like a live response.
      setMessages([
        ...updatedMessages,
        { role: "assistant", content: "", images: answerImages },
      ]);

      const chunkSize = 4;
      for (let position = 0; position < answer.length; position += chunkSize) {
        const visibleText = answer.slice(0, position + chunkSize);
        setMessages([
          ...updatedMessages,
          { role: "assistant", content: visibleText, images: answerImages },
        ]);
        await new Promise((resolve) => setTimeout(resolve, 14));
      }

      setSelectedFiles([]);
      setExplainWithImages(false);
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
        <div className={`${geist.className} cinema-intro`}>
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

      <main className={`${geist.className} billu-app min-h-screen bg-[#090d18] text-white flex flex-col`}>
        <header className="billu-header h-16 border-b border-white/10 flex items-center justify-between px-5 md:px-10">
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
              <p className="text-xs text-gray-400">
                Your World. Your AI.
              </p>
            </div>
          </div>

          <div className="text-sm text-green-400">
            ● AI Assistant
          </div>
        </header>

        <section className="billu-content flex-1 w-full max-w-4xl mx-auto px-4 py-10 flex flex-col">
          {messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <h2 className="billu-welcome-title text-3xl md:text-5xl font-bold mb-4">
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
                    className={`billu-message max-w-[95%] md:max-w-[85%] rounded-2xl px-5 py-4 leading-7 ${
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
                              <p className="mb-3 last:mb-0">
                                {children}
                              </p>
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
                        {loading && index === messages.length - 1 && (
                          <span className="billu-typing-cursor" aria-label="BILLU AI is writing" />
                        )}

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

              {loading && messages[messages.length - 1]?.role === "user" && (
                <div className="billu-thinking flex items-center gap-3 text-sm text-gray-400">
                  <span className="billu-thinking-dots"><i /><i /><i /></span>
                  BILLU AI is thinking...
                </div>
              )}
            </div>
          )}

          <form
            onSubmit={sendMessage}
            className="billu-composer sticky bottom-4 mt-6 bg-[#151c2c] border border-white/15 rounded-2xl p-3 shadow-xl"
          >
            {selectedFiles.length > 0 && (
              <div className="flex flex-wrap gap-2 px-2 pb-3">
                {selectedFiles.map((file, index) => (
                  <div
                    key={`${file.name}-${index}`}
                    className="flex items-center gap-2 bg-blue-500/15 border border-blue-400/30 rounded-lg px-3 py-2 text-sm"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-blue-200">
                      {file.type === "application/pdf" ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-label="PDF file"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 15h8M8 18h5"/></svg>
                      ) : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-label="Image file"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                      )}
                    </span>

                    <span className="max-w-[160px] truncate">
                      {file.name}
                    </span>

                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      className="text-red-300 hover:text-red-100"
                      title="Remove file"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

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
              className="billu-textarea w-full bg-transparent outline-none resize-none px-3 py-2 text-white placeholder-gray-500"
            />

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              multiple
              onChange={handleFileSelect}
              className="hidden"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowPlusMenu((value) => !value)}
                  disabled={loading}
                  aria-label="Open tools menu"
                  aria-expanded={showPlusMenu}
                  className="w-10 h-10 rounded-full border border-white/20 bg-white/10 hover:bg-white/20 text-white text-2xl leading-none transition disabled:opacity-40"
                >
                  {showPlusMenu ? "×" : "+"}
                </button>

                {showPlusMenu && (
                  <div className="absolute bottom-12 left-0 z-50 w-72 rounded-2xl border border-white/10 bg-[#182338]/95 shadow-[0_18px_55px_rgba(0,0,0,0.48)] backdrop-blur-xl p-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPlusMenu(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left text-sm text-slate-100 hover:bg-white/[0.07] transition"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z"/><path d="M8 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"/></svg>
                      </span>
                      <span className="flex-1">Add photos & files</span>
                      <span className="flex items-center gap-1 text-[10px] font-semibold tracking-wide text-slate-400"><span className="rounded border border-white/15 px-1.5 py-1">IMG</span><span className="rounded border border-white/15 px-1.5 py-1">PDF</span></span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setExplainWithImages((value) => !value);
                        setShowPlusMenu(false);
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left text-sm text-slate-100 hover:bg-white/[0.07] transition"
                    >
                      <span>🖼️</span>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                      </span>
                      <span className="flex-1">Explain with Images</span>
                      {explainWithImages && <span className="text-xs text-emerald-300">✓</span>}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setInput((value) =>
                          value ? value + " " : "Please think carefully and explain step by step: "
                        );
                        setShowPlusMenu(false);
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left text-sm text-slate-100 hover:bg-white/[0.07] transition"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M9 18h6M10 22h4M8 14.5a7 7 0 1 1 8 0c-.8.6-1 1.2-1 2.5H9c0-1.3-.2-1.9-1-2.5Z"/><path d="M12 4v2M5.6 7l1.4 1M18.4 7 17 8"/></svg></span>
                      <span>Think step by step</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setInput((value) =>
                          value ? value + " " : "Create an image of "
                        );
                        setShowPlusMenu(false);
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left text-sm text-slate-100 hover:bg-white/[0.07] transition"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pink-500/15 text-pink-300"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1 2.5 2 1-2 1L19 21l-1-2.5-2-1 2-1 1-2.5Z"/></svg></span>
                      <span>Create image</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setInput((value) =>
                          value ? value + " " : "Teach me this topic step by step: "
                        );
                        setShowPlusMenu(false);
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left text-sm text-slate-100 hover:bg-white/[0.07] transition"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/><path d="M8 7h8M8 11h8"/></svg></span>
                      <span>Study and learn</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowPlusMenu(false);
                        setShowPosterMaker(true);
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left text-sm text-slate-100 hover:bg-white/[0.07] transition"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 8h10M7 12h7M7 16h10"/></svg>
                      </span>
                      <span className="flex-1">Create Poster</span>
                      <span className="text-[10px] text-emerald-300">FREE</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={
                  loading ||
                  (!input.trim() && selectedFiles.length === 0)
                }
                className="bg-blue-600 hover:bg-blue-500 disabled:opacity-40 px-5 py-2 rounded-xl font-medium transition"
              >
                {loading ? "Thinking..." : "Send ↑"}
              </button>
            </div>

            <p className="text-xs text-gray-500 px-2 pt-2">
              JPG, PNG, WEBP and PDF · Maximum 10 MB per file
            </p>
          </form>

          <p className="text-center text-xs text-gray-500 mt-4">
            BILLU AI can make mistakes. Check important information.
          </p>
        </section>
      </main>

      {showPosterMaker && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm">
          <div className="w-full max-w-5xl max-h-[94vh] overflow-y-auto rounded-3xl border border-white/15 bg-[#101a2d] p-5 shadow-2xl">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">Free Poster Maker</h2>
                <p className="mt-1 text-sm text-slate-400">Create and download a poster — no paid API required.</p>
              </div>
              <button type="button" onClick={() => setShowPosterMaker(false)} className="rounded-xl bg-white/10 px-3 py-2 text-xl hover:bg-white/20" aria-label="Close poster maker">×</button>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <label className="block text-sm font-medium text-slate-200">Poster title
                  <textarea value={posterTitle} onChange={(e) => setPosterTitle(e.target.value)} rows={3} maxLength={100} className="mt-2 w-full rounded-xl border border-white/15 bg-black/25 p-3 text-white outline-none focus:border-blue-400" placeholder="Enter your poster title" />
                </label>
                <label className="block text-sm font-medium text-slate-200">Subtitle / details
                  <textarea value={posterSubtitle} onChange={(e) => setPosterSubtitle(e.target.value)} rows={3} maxLength={180} className="mt-2 w-full rounded-xl border border-white/15 bg-black/25 p-3 text-white outline-none focus:border-blue-400" placeholder="Add a short description" />
                </label>
                <label className="block text-sm font-medium text-slate-200">Footer / brand name
                  <input value={posterFooter} onChange={(e) => setPosterFooter(e.target.value)} maxLength={35} className="mt-2 w-full rounded-xl border border-white/15 bg-black/25 p-3 text-white outline-none focus:border-blue-400" />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm text-slate-200">Size
                    <select value={posterFormat} onChange={(e) => setPosterFormat(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-[#17243b] p-3 text-white">
                      <option value="portrait">Portrait</option>
                      <option value="square">Square</option>
                      <option value="landscape">Landscape</option>
                    </select>
                  </label>
                  <label className="block text-sm text-slate-200">Theme
                    <select value={posterTheme} onChange={(e) => setPosterTheme(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-[#17243b] p-3 text-white">
                      <option value="blue">Ocean blue</option>
                      <option value="purple">Royal purple</option>
                      <option value="orange">Sunset orange</option>
                      <option value="green">Emerald green</option>
                    </select>
                  </label>
                </div>
                <button type="button" onClick={downloadPoster} className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-3 font-semibold shadow-lg transition hover:brightness-110">
                  ↓ Download Poster (PNG)
                </button>
                <p className="text-xs leading-5 text-slate-400">This free version creates a designed poster from your text and selected theme directly in your browser. AI-generated photos/backgrounds are not included, so no paid image-generation API is used.</p>
              </div>

              <div className="flex min-h-[360px] items-center justify-center rounded-2xl border border-white/10 bg-black/25 p-3">
                <canvas ref={posterCanvasRef} className="max-h-[65vh] w-auto max-w-full rounded-lg shadow-2xl" aria-label="Poster preview" />
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`

        :root {
          color-scheme: dark;
          font-synthesis: none;
          text-rendering: optimizeLegibility;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }

        html, body {
          min-height: 100%;
          background: #080c16;
        }

        body {
          margin: 0;
          font-family: "Geist", ui-sans-serif, system-ui, sans-serif;
          letter-spacing: -0.012em;
        }

        button, textarea, input {
          font: inherit;
        }

        .billu-app {
          position: relative;
          isolation: isolate;
          background:
            radial-gradient(ellipse at 50% -18%, rgba(55, 92, 190, 0.22), transparent 48%),
            radial-gradient(ellipse at 100% 65%, rgba(104, 54, 180, 0.09), transparent 35%),
            #080c16 !important;
        }

        .billu-header {
          position: sticky;
          top: 0;
          z-index: 40;
          min-height: 68px;
          background: rgba(8, 12, 22, 0.78);
          border-bottom-color: rgba(255,255,255,0.075) !important;
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
        }

        .billu-header h1 {
          font-family: "Geist", ui-sans-serif, system-ui, sans-serif;
          letter-spacing: -0.045em;
          font-weight: 750;
        }

        .billu-header p {
          letter-spacing: 0.015em;
        }

        .billu-content {
          width: min(100% - 32px, 850px);
          padding-top: clamp(36px, 8vh, 82px);
          padding-bottom: 28px;
        }

        .billu-welcome-title {
          max-width: 760px;
          line-height: 1.12;
          letter-spacing: -0.055em;
          background: linear-gradient(100deg, #ffffff 12%, #cbd9ff 58%, #a99bff 100%);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }

        .billu-content > div:first-child > p {
          letter-spacing: 0.005em;
        }

        .billu-content > div:first-child button {
          min-height: 66px;
          border-radius: 16px;
          border-color: rgba(180, 195, 230, 0.13);
          background: linear-gradient(145deg, rgba(255,255,255,0.055), rgba(255,255,255,0.025));
          box-shadow: 0 8px 26px rgba(0,0,0,0.12);
          transition: transform .2s ease, border-color .2s ease, background .2s ease;
        }

        .billu-content > div:first-child button:hover {
          transform: translateY(-2px);
          border-color: rgba(126, 155, 255, 0.42);
          background: rgba(91, 117, 210, 0.12);
        }

        .billu-thinking-dots {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 9px 12px;
          border: 1px solid rgba(255,255,255,.09);
          border-radius: 999px;
          background: rgba(255,255,255,.055);
        }

        .billu-thinking-dots i {
          display: block;
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #a5b4fc;
          animation: billu-dot-bounce 1s infinite ease-in-out;
        }

        .billu-thinking-dots i:nth-child(2) { animation-delay: .15s; }
        .billu-thinking-dots i:nth-child(3) { animation-delay: .3s; }

        .billu-typing-cursor {
          display: inline-block;
          width: 2px;
          height: 1.1em;
          margin-left: 3px;
          vertical-align: -2px;
          border-radius: 2px;
          background: #a5b4fc;
          animation: billu-cursor-blink .8s steps(2, start) infinite;
        }

        .billu-message {
          line-height: 1.8;
          font-size: 15px;
          letter-spacing: 0;
          overflow-wrap: anywhere;
        }

        .billu-message.bg-blue-600 {
          background: linear-gradient(135deg, #315fe0, #5146c9) !important;
          box-shadow: 0 8px 24px rgba(48, 83, 210, 0.18);
          border: 1px solid rgba(255,255,255,0.12);
        }

        .billu-message.markdown-content {
          background: rgba(255,255,255,0.045) !important;
          border-color: rgba(255,255,255,0.085) !important;
          border-radius: 18px;
        }

        .markdown-content p {
          line-height: 1.85;
        }

        .markdown-content h1,
        .markdown-content h2,
        .markdown-content h3 {
          letter-spacing: -0.035em;
          line-height: 1.3;
        }

        .markdown-content pre {
          overflow-x: auto;
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 12px;
          padding: 14px;
          background: rgba(0,0,0,0.28);
        }

        .billu-composer {
          border-radius: 22px !important;
          border-color: rgba(160, 177, 220, 0.18) !important;
          background: rgba(19, 27, 44, 0.92) !important;
          box-shadow: 0 18px 55px rgba(0,0,0,0.3), 0 1px 0 rgba(255,255,255,0.04) inset !important;
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          transition: border-color .2s ease, box-shadow .2s ease;
        }

        .billu-composer:focus-within {
          border-color: rgba(111, 143, 255, 0.48) !important;
          box-shadow: 0 18px 55px rgba(0,0,0,0.32), 0 0 0 3px rgba(87, 116, 230, 0.09) !important;
        }

        .billu-textarea {
          min-height: 58px;
          max-height: 220px;
          line-height: 1.65;
          font-size: 15px;
        }

        .billu-composer button[type="submit"] {
          border-radius: 13px;
          background: linear-gradient(135deg, #426cf0, #6654db);
          box-shadow: 0 6px 18px rgba(65, 91, 220, 0.22);
          transition: transform .18s ease, filter .18s ease;
        }

        .billu-composer button[type="submit"]:hover:not(:disabled) {
          transform: translateY(-1px);
          filter: brightness(1.12);
        }

        .billu-composer button:focus-visible,
        .billu-content button:focus-visible {
          outline: 2px solid #91aaff;
          outline-offset: 3px;
        }

        @media (max-width: 640px) {
          .billu-header {
            padding-left: 16px !important;
            padding-right: 16px !important;
          }
          .billu-content {
            width: min(100% - 20px, 850px);
            padding-top: 34px;
          }
          .billu-welcome-title {
            font-size: clamp(2rem, 9vw, 3rem);
          }
          .billu-message {
            max-width: 100%;
            padding: 14px 16px;
            font-size: 14px;
          }
          .billu-composer {
            bottom: 10px;
            padding: 10px !important;
          }
        }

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

        @keyframes billu-dot-bounce {
          0%, 60%, 100% { transform: translateY(0); opacity: .45; }
          30% { transform: translateY(-5px); opacity: 1; }
        }

        @keyframes billu-cursor-blink {
          to { visibility: hidden; }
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

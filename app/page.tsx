"use client";

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import { Geist } from "next/font/google";

type UploadedFile = { name: string; mimeType: string; data: string };
type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  images?: { url: string; title: string; source: string }[];
};
type Chat = { id: string; title: string; messages: ChatMessage[]; updatedAt: number; pinned: boolean };

type SpeechRecognitionResultLike = { transcript: string };
type SpeechRecognitionEventLike = { results: ArrayLike<ArrayLike<SpeechRecognitionResultLike>> };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const geist = Geist({ subsets: ["latin"], display: "swap" });
const STORAGE_KEY = "billu-ai-chats-v1";
const MAX_FILE_SIZE = 10 * 1024 * 1024;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read file."));
    reader.onerror = () => reject(new Error("File reading failed."));
    reader.readAsDataURL(file);
  });
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function Home() {
  const [intro, setIntro] = useState(true);
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activePanel, setActivePanel] = useState<"chat" | "images" | "library" | "plugins" | "more">("chat");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [explainWithImages, setExplainWithImages] = useState(false);
  const [imageEditImage, setImageEditImage] = useState<{ file: File; preview: string } | null>(null);
  const [imageEditPrompt, setImageEditPrompt] = useState("");
  const [imageEditResult, setImageEditResult] = useState("");
  const [imageEditLoading, setImageEditLoading] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showPosterMaker, setShowPosterMaker] = useState(false);
  const [posterTitle, setPosterTitle] = useState("MAKE YOUR NEXT BIG MOVE");
  const [posterSubtitle, setPosterSubtitle] = useState("A great idea deserves to be seen.");
  const [posterFooter, setPosterFooter] = useState("YOUR BRAND");
  const [posterFormat, setPosterFormat] = useState("portrait");
  const [posterTheme, setPosterTheme] = useState("midnight");
  const [posterBackground, setPosterBackground] = useState<string | null>(null);
  const [posterLogo, setPosterLogo] = useState<string | null>(null);
  const [posterOverlay, setPosterOverlay] = useState(55);
  const [posterFont, setPosterFont] = useState("Arial");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const backgroundRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceModeRef = useRef(false);
  const voiceTranscriptRef = useRef("");
  const composerFormRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setIntro(false), 4300);
    return () => window.clearTimeout(timer);
  }, []);

  // Load saved conversations once, after the page opens.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Chat[];
        if (Array.isArray(parsed)) setChats(parsed);
      }
    } catch {
      console.warn("Could not load saved BILLU AI chats.");
    }
    setHydrated(true);
  }, []);

  // Persist the complete chat list whenever it changes.
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
    } catch {
      alert("Your browser storage is full. Please remove some old chats.");
    }
  }, [chats, hydrated]);

  useEffect(() => {
    if (!showPosterMaker || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const formats: Record<string, [number, number]> = {
      portrait: [1080, 1350], square: [1080, 1080], landscape: [1350, 1080],
      story: [1080, 1920], thumbnail: [1280, 720],
    };
    const [w, h] = formats[posterFormat] || formats.portrait;
    canvas.width = w; canvas.height = h;
    const palettes: Record<string, [string, string, string]> = {
      midnight: ["#071426", "#123d72", "#68e1fd"],
      royal: ["#190b36", "#5926a5", "#f5c7ff"],
      sunset: ["#40120d", "#c84b24", "#ffd166"],
      emerald: ["#052e2b", "#087e68", "#9af5c5"],
      mono: ["#090909", "#343434", "#ffffff"],
    };
    const [dark, bright, accent] = palettes[posterTheme] || palettes.midnight;

    const draw = (photo?: HTMLImageElement, logo?: HTMLImageElement) => {
      const gradient = ctx.createLinearGradient(0, 0, w, h);
      gradient.addColorStop(0, dark); gradient.addColorStop(1, bright);
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
      if (photo) {
        const scale = Math.max(w / photo.width, h / photo.height);
        const sw = photo.width * scale, sh = photo.height * scale;
        ctx.drawImage(photo, (w - sw) / 2, (h - sh) / 2, sw, sh);
        ctx.fillStyle = `rgba(3,8,20,${posterOverlay / 100})`; ctx.fillRect(0, 0, w, h);
      }
      const margin = Math.round(w * .075);
      const glow = ctx.createRadialGradient(w * .82, h * .16, 10, w * .82, h * .16, w * .65);
      glow.addColorStop(0, `${accent}66`); glow.addColorStop(1, `${accent}00`);
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = `${accent}bb`; ctx.lineWidth = Math.max(3, w * .004);
      ctx.strokeRect(margin * .65, margin * .65, w - margin * 1.3, h - margin * 1.3);
      const maxWidth = w - margin * 2;
      let size = Math.round(w * (posterFormat === "thumbnail" ? .085 : .09));
      let lines: string[] = [];
      do {
        ctx.font = `900 ${size}px ${posterFont}, sans-serif`;
        lines = []; let line = "";
        for (const word of (posterTitle.trim() || "YOUR TITLE HERE").split(/\s+/)) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; }
          else line = test;
        }
        if (line) lines.push(line);
        if (lines.length <= (posterFormat === "thumbnail" ? 3 : 5)) break;
        size -= 4;
      } while (size > 36);
      const titleY = h * .31;
      ctx.textAlign = "left"; ctx.textBaseline = "top";
      ctx.fillStyle = "#fff"; ctx.shadowColor = "#0009"; ctx.shadowBlur = 18;
      ctx.font = `900 ${size}px ${posterFont}, sans-serif`;
      lines.forEach((line, i) => ctx.fillText(line, margin, titleY + i * size * 1.12, maxWidth));
      ctx.shadowBlur = 0;
      const subSize = Math.round(w * .032);
      ctx.font = `500 ${subSize}px ${posterFont}, sans-serif`;
      ctx.fillStyle = "#ffffff";
      let subLine = "", y = titleY + lines.length * size * 1.12 + 30;
      for (const word of posterSubtitle.split(/\s+/)) {
        const test = subLine ? `${subLine} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && subLine) {
          ctx.fillText(subLine, margin, y, maxWidth); y += subSize * 1.55; subLine = word;
        } else subLine = test;
      }
      if (subLine) ctx.fillText(subLine, margin, y, maxWidth);
      ctx.fillStyle = accent; ctx.fillRect(margin, titleY - 28, Math.max(70, w * .12), 8);
      ctx.font = `800 ${Math.round(w * .025)}px ${posterFont}, sans-serif`;
      ctx.fillText(posterFooter.toUpperCase(), margin, h - margin - 48, maxWidth);
      if (logo) {
        const max = w * .16, scale = Math.min(max / logo.width, max / logo.height);
        ctx.drawImage(logo, w - margin - logo.width * scale, margin, logo.width * scale, logo.height * scale);
      }
      ctx.font = `${Math.round(w * .014)}px Arial`; ctx.fillStyle = "#ffffff88";
      ctx.textAlign = "right"; ctx.fillText("MADE WITH BILLU AI", w - margin, h - margin - 12);
    };

    const photo = new window.Image(), logo = new window.Image();
    let photoReady = !posterBackground, logoReady = !posterLogo;
    const render = () => { if (photoReady && logoReady) draw(posterBackground ? photo : undefined, posterLogo ? logo : undefined); };
    if (posterBackground) { photo.onload = () => { photoReady = true; render(); }; photo.onerror = () => { photoReady = true; render(); }; photo.src = posterBackground; }
    if (posterLogo) { logo.onload = () => { logoReady = true; render(); }; logo.onerror = () => { logoReady = true; render(); }; logo.src = posterLogo; }
    render();
  }, [showPosterMaker, posterTitle, posterSubtitle, posterFooter, posterFormat, posterTheme, posterBackground, posterLogo, posterOverlay, posterFont]);

  function saveCurrentChat(nextMessages: ChatMessage[]) {
    if (!nextMessages.length) return;

    // Refresh the Recent title as the conversation develops.
    const latestUser = [...nextMessages].reverse().find((m) => m.role === "user");
    const latestAssistant = [...nextMessages].reverse().find((m) => m.role === "assistant" && m.content.trim());
    const clean = (value: string) => value
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/[#>*_`~\[\]()]/g, " ")
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const userTopic = clean(latestUser?.content || "");
    const assistantTopic = clean(latestAssistant?.content || "");
    const source = userTopic || assistantTopic || "New Chat";
    const words = source.split(" ").filter(Boolean);
    const title = words.slice(0, 7).join(" ").slice(0, 48) + (source.length > 48 ? "…" : "");

    const id = activeChatId || makeId();
    setActiveChatId(id);
    setChats((old) => {
      const existing = old.find((chat) => chat.id === id);
      const updated: Chat = {
        id, title, messages: nextMessages, updatedAt: Date.now(),
        pinned: existing?.pinned || false,
      };
      return [updated, ...old.filter((chat) => chat.id !== id)];
    });
  }

  function startNewChat() {
    voiceModeRef.current = false;
    setVoiceMode(false);
    recognitionRef.current?.stop();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setMessages([]);
    setActiveChatId("");
    setInput("");
    setSelectedFiles([]);
    setExplainWithImages(false);
    setActivePanel("chat");
    setShowPlusMenu(false);
  }

  function openChat(chat: Chat) {
    voiceModeRef.current = false;
    setVoiceMode(false);
    recognitionRef.current?.stop();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setActiveChatId(chat.id);
    setMessages(chat.messages);
    setInput("");
    setSelectedFiles([]);
    setActivePanel("chat");
  }

  function togglePin(chatId: string) {
    setChats((old) => old.map((chat) => chat.id === chatId ? { ...chat, pinned: !chat.pinned } : chat));
  }

  function deleteChat(chatId: string) {
    // Delete immediately without asking for confirmation.
    setChats((old) => old.filter((chat) => chat.id !== chatId));
    if (activeChatId === chatId) startNewChat();
  }

  function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    const valid: File[] = [];
    const errors: string[] = [];
    for (const file of files) {
      if (!allowed.includes(file.type)) errors.push(`${file.name}: JPG, PNG, WEBP and PDF only.`);
      else if (file.size > MAX_FILE_SIZE) errors.push(`${file.name}: Maximum size is 10 MB.`);
      else valid.push(file);
    }
    setSelectedFiles((old) => [...old, ...valid]);
    if (errors.length) alert(errors.join("\n"));
    e.target.value = "";
  }

  
  function startVoiceRecognition() {
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceMode(false);
      voiceModeRef.current = false;
      alert("Voice input is not supported in this browser. Please use the latest Google Chrome.");
      return;
    }

    const recognition = new Recognition();
    voiceTranscriptRef.current = "";
    recognition.lang = navigator.language || "en-IN";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript || "")
        .join(" ")
        .trim();
      if (transcript) {
        voiceTranscriptRef.current = transcript;
        setInput(transcript);
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
      if (voiceModeRef.current) {
        voiceModeRef.current = false;
        setVoiceMode(false);
        alert("Microphone issue. Please check Chrome microphone permission and try again.");
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
      const transcript = voiceTranscriptRef.current.trim();

      if (voiceModeRef.current && transcript) {
        window.setTimeout(() => composerFormRef.current?.requestSubmit(), 180);
      } else if (voiceModeRef.current) {
        window.setTimeout(() => {
          if (voiceModeRef.current) startVoiceRecognition();
        }, 350);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      if (voiceModeRef.current) {
        voiceModeRef.current = false;
        setVoiceMode(false);
      }
      alert("Microphone could not start. Please check browser microphone permission.");
    }
  }

  function toggleVoiceInput() {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    startVoiceRecognition();
  }

  function toggleVoiceMode() {
    const next = !voiceModeRef.current;
    voiceModeRef.current = next;
    setVoiceMode(next);
    if (next) {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      startVoiceRecognition();
    } else {
      recognitionRef.current?.stop();
      setIsListening(false);
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    }
  }

  function speakAnswer(content: string) {
    if (!("speechSynthesis" in window)) {
      alert("Voice playback is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const plainText = content
      .replace(/```[\s\S]*?```/g, " Code omitted. ")
      .replace(/[#>*_`~\[\]()]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const utterance = new SpeechSynthesisUtterance(plainText);
    utterance.lang = navigator.language || "en-IN";
    utterance.rate = 1;
    utterance.onend = () => {
      if (voiceModeRef.current) {
        window.setTimeout(() => {
          if (voiceModeRef.current) startVoiceRecognition();
        }, 250);
      }
    };
    utterance.onerror = () => {
      if (voiceModeRef.current) {
        voiceModeRef.current = false;
        setVoiceMode(false);
      }
    };
    window.speechSynthesis.speak(utterance);
  }

  useEffect(() => {
    return () => {
      voiceModeRef.current = false;
      recognitionRef.current?.stop();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

async function sendMessage(e: FormEvent) {
  e.preventDefault();

  if (loading || (!input.trim() && selectedFiles.length === 0)) return;

  const text =
    input.trim() || "Please analyze the uploaded file and explain it.";

  const nextMessages: ChatMessage[] = [
    ...messages,
    { role: "user", content: text },
  ];

  setMessages(nextMessages);
  setInput("");
  setLoading(true);
  saveCurrentChat(nextMessages);

  try {
    const files: UploadedFile[] = await Promise.all(
      selectedFiles.map(async (file) => ({
        name: file.name,
        mimeType: file.type,
        data: await fileToBase64(file),
      }))
    );

    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: nextMessages,
        files,
        explainWithImages,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Something went wrong.");
    }

    const answer = data.text || "No response received.";
    const isFounderQuestion =
      /who\s+(created|invented|made)\s+(you|billu\s*ai)|who\s+is\s+the\s+(creator|founder)\s+of\s+billu\s*ai|creator\s+of\s+billu\s*ai|founder\s+of\s+billu\s*ai/i.test(text) ||
      /(ನಿಮ್ಮನ್ನು ಯಾರು (ಸೃಷ್ಟಿಸಿದರು|ರಚಿಸಿದರು)|ಬಿಲ್ಲು ಎಐ.*(ಸ್ಥಾಪಕರು|ಸೃಷ್ಟಿಕರ್ತರು))/i.test(text);
    const answerImages = isFounderQuestion
      ? [{
          url: "/admin.png",
          title: "Fazal Abdul Rahman Anas Bin Jamaluddin Al-Furqani — Founder & Creator of BILLU AI",
          source: "BILLU AI",
        }]
      : Array.isArray(data.images) ? data.images : [];

    // Reveal the AI response gradually, like a professional chat interface.
    const words = answer.split(/(\s+)/);
    let visibleText = "";

    for (let i = 0; i < words.length; i += 2) {
      visibleText += words.slice(i, i + 2).join("");

      setMessages([
        ...nextMessages,
        {
          role: "assistant",
          content: visibleText,
          images: [],
        },
      ]);

      await new Promise((resolve) => setTimeout(resolve, 26));
    }

    const assistantMessage: ChatMessage = {
      role: "assistant",
      content: answer,
      images: answerImages,
    };

    const complete = [...nextMessages, assistantMessage];

    setMessages(complete);
    saveCurrentChat(complete);
    if (voiceModeRef.current) speakAnswer(answer);
    setSelectedFiles([]);
    setExplainWithImages(false);

  } catch (error) {
    const errorText =
      error instanceof Error ? error.message : "Please try again.";

    const failed = [
      ...nextMessages,
      {
        role: "assistant" as const,
        content: "Sorry! " + errorText,
      },
    ];

    setMessages(failed);
    saveCurrentChat(failed);

  } finally {
    setLoading(false);
  }
}


  async function handleImageEditFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      alert("Please choose a JPG, PNG or WEBP image.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      alert("Image must be smaller than 8 MB.");
      return;
    }
    try {
      const preview = await fileToBase64(file);
      setImageEditImage({ file, preview });
      setImageEditResult("");
    } catch {
      alert("Could not read this image. Please try another file.");
    }
  }

  async function runImageEdit() {
    if (!imageEditImage) {
      alert("Please upload a photo first.");
      return;
    }
    if (!imageEditPrompt.trim()) {
      alert("Please describe how you want to edit the photo.");
      return;
    }
    setImageEditLoading(true);
    setImageEditResult("");
    try {
      const response = await fetch("/api/image-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: imageEditImage.preview,
          prompt: imageEditPrompt.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Image editing failed.");
      if (!data.image) throw new Error("The AI did not return an edited image. Please try a different instruction.");
      setImageEditResult(data.image);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Could not edit the image. Please try again.");
    } finally {
      setImageEditLoading(false);
    }
  }

  function readPosterImage(file: File, setter: (value: string | null) => void) {
    if (!file.type.startsWith("image/")) { alert("Please choose an image."); return; }
    if (file.size > 8 * 1024 * 1024) { alert("Image must be smaller than 8 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => setter(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  }

  function downloadPoster() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "billu-ai-poster.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  const pinned = chats.filter((chat) => chat.pinned);
  const recent = chats.filter((chat) => !chat.pinned).sort((a, b) => b.updatedAt - a.updatedAt);
  const allImages = chats.flatMap((chat) => chat.messages.flatMap((message) => message.images || []));

  return (
    <>
      {intro && <div className={`${geist.className} cinema-intro`}>
        <div className="cinema-glow" /><div className="cinema-light" />
        <div className="intro-content">
          <Image src="/billu-logo.png" alt="BILLU AI Logo" width={220} height={220} priority className="intro-logo-img" />
          <h1 className="intro-name">BILLU AI</h1><p className="intro-tagline">YOUR WORLD. YOUR AI.</p>
        </div>
        <div className="intro-bottom">A NEW AI EXPERIENCE BEGINS</div>
      </div>}

      <main className={`${geist.className} billu-app min-h-screen text-white`}>
        {sidebarOpen && <div className="mobile-scrim" onClick={() => setSidebarOpen(false)} />}
        <aside className={`billu-sidebar ${sidebarOpen ? "sidebar-visible" : "sidebar-closed"}`}>
          <div className="sidebar-brand">
            <Image src="/billu-logo.png" alt="BILLU AI" width={36} height={36} />
            <span>BILLU AI</span>
            <button className="sidebar-collapse" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar">‹</button>
          </div>
          <button className="sidebar-new" onClick={startNewChat}><span>＋</span> New Chat</button>
          <button className={`sidebar-item ${activePanel === "images" ? "active" : ""}`} onClick={() => setActivePanel("images")}><span>▧</span> Images</button>
          <button className={`sidebar-item ${activePanel === "library" ? "active" : ""}`} onClick={() => setActivePanel("library")}><span>▤</span> Library</button>
          <button className={`sidebar-item ${activePanel === "plugins" ? "active" : ""}`} onClick={() => setActivePanel("plugins")}><span>⌘</span> Plugins</button>
          <button className={`sidebar-item ${activePanel === "more" ? "active" : ""}`} onClick={() => setActivePanel("more")}><span>•••</span> More</button>
          <div className="sidebar-scroll">
            <div className="sidebar-label">PINNED</div>
            {pinned.length === 0 && <p className="sidebar-empty">Pinned chats appear here</p>}
            {pinned.map((chat) => <div className="history-row" key={chat.id}>
              <button className="history-title" onClick={() => openChat(chat)}>{chat.title}</button>
              <button className="history-action" title="Unpin" onClick={() => togglePin(chat.id)}>📌</button>
            </div>)}
            <div className="sidebar-label recent-label">RECENTS</div>
            {recent.length === 0 && <p className="sidebar-empty">Your recent chats appear here</p>}
            {recent.map((chat) => <div className="history-row" key={chat.id}>
              <button className="history-title" onClick={() => openChat(chat)}>{chat.title}</button>
              <div className="history-actions">
                <button title="Pin chat" onClick={() => togglePin(chat.id)}>📌</button>
                <button title="Delete chat" onClick={() => deleteChat(chat.id)}>×</button>
              </div>
            </div>)}
          </div>
          <div className="sidebar-footer"><span className="status-dot" /> Your World. Your AI.</div>
        </aside>

        <div className={`app-main ${sidebarOpen ? "with-sidebar" : ""}`}>
          <header className="billu-header">
            <div className="header-left">
              {!sidebarOpen && <button className="menu-toggle" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar">☰</button>}
              <div className="header-logo"><Image src="/billu-logo.png" alt="BILLU AI" width={38} height={38} /></div>
              <div><h1>BILLU AI</h1><p>Your World. Your AI.</p></div>
            </div>
            <div className="assistant-status"><span className="status-dot" /> AI Assistant</div>
          </header>

          {activePanel !== "chat" ? <section className="panel-page">
            <button className="back-chat" onClick={() => setActivePanel("chat")}>← Back to Chat</button>
            {activePanel === "images" && <>
              <h2>AI Photo Editor</h2>
              <p className="panel-description">Upload a photo and describe the changes. BILLU AI will create an edited version.</p>
              <div className="photo-editor-card">
                <div className="photo-editor-upload">
                  {imageEditImage ? (
                    <img className="photo-editor-preview" src={imageEditImage.preview} alt="Photo selected for editing" />
                  ) : (
                    <div className="photo-editor-placeholder"><span>▧</span><b>Upload your photo</b><small>JPG, PNG or WEBP · Up to 8 MB</small></div>
                  )}
                  <input type="file" accept="image/jpeg,image/png,image/webp" hidden id="billu-image-edit-upload" onChange={handleImageEditFileSelect} />
                  <label className="photo-editor-upload-button" htmlFor="billu-image-edit-upload">{imageEditImage ? "Change photo" : "＋ Upload photo"}</label>
                </div>
                <div className="photo-editor-controls">
                  <label htmlFor="billu-image-edit-prompt">Describe the edit you want</label>
                  <textarea id="billu-image-edit-prompt" value={imageEditPrompt} onChange={(e) => setImageEditPrompt(e.target.value)} rows={4} placeholder="Example: Replace the background with a beautiful beach at sunset. Keep the person exactly the same." />
                  <div className="photo-editor-presets">
                    <button type="button" onClick={() => setImageEditPrompt("Replace the background with a beautiful beach at sunset. Keep the main subject unchanged.")}>Change background</button>
                    <button type="button" onClick={() => setImageEditPrompt("Remove unwanted objects from the background and naturally fill the empty areas. Preserve the main subject.")}>Remove objects</button>
                    <button type="button" onClick={() => setImageEditPrompt("Enhance image quality, improve sharpness, lighting and natural colours while preserving the original subject and details.")}>Enhance quality</button>
                    <button type="button" onClick={() => setImageEditPrompt("Transform this photo into a high-quality, charming anime illustration while preserving the subject's recognizable features and composition.")}>Anime style</button>
                    <button type="button" onClick={() => setImageEditPrompt("Change the clothing to an elegant, tasteful outfit while keeping the person's face, pose and identity unchanged.")}>Change outfit</button>
                    <button type="button" onClick={() => setImageEditPrompt("Give this photo a premium cinematic photography style with beautiful natural lighting and realistic details.")}>Cinematic style</button>
                  </div>
                  <button type="button" className="photo-editor-submit" onClick={runImageEdit} disabled={imageEditLoading || !imageEditImage}>
                    {imageEditLoading ? "Editing your photo…" : "✦ Edit with BILLU AI"}
                  </button>
                  <p className="photo-editor-note">AI image editing uses your Gemini API quota and may incur provider charges. Your API key stays on the server.</p>
                </div>
              </div>
              {imageEditLoading && <div className="photo-editor-loading"><span className="thinking-dots"><i /><i /><i /></span> BILLU AI is editing your photo. This may take a little while.</div>}
              {imageEditResult && <div className="photo-editor-result">
                <h3>Your edited photo</h3>
                <img src={imageEditResult} alt="AI-edited result" />
                <a href={imageEditResult} download="billu-ai-edited.png">↓ Download edited image</a>
              </div>}
              <div className="saved-images-heading"><h3>Your saved chat images</h3><p>Images from your saved conversations.</p></div>
              {allImages.length ? <div className="image-gallery">{allImages.map((img, i) => <a key={`${img.url}-${i}`} href={img.url} target="_blank" rel="noreferrer"><img src={img.url} alt={img.title} /><span>{img.title}</span></a>)}</div> : <div className="empty-panel">▧<h3>No saved images yet</h3><p>Images from your conversations will appear here.</p></div>}
            </>}
            {activePanel === "library" && <><h2>Library</h2><p className="panel-description">Your conversations are saved automatically in Recents and Pinned.</p><div className="library-card"><span>▤</span><div><b>Saved conversations</b><p>{chats.length} conversations stored in this browser.</p></div></div><p className="small-note">Uploaded attachments are not permanently stored in this first version. Add them again when needed.</p></>}
            {activePanel === "plugins" && <><h2>Plugins</h2><p className="panel-description">Extend BILLU AI with connected tools.</p><div className="empty-panel">⌘<h3>No plugins connected</h3><p>Plugin integrations will be available when connected.</p></div></>}
            {activePanel === "more" && <><h2>More</h2><div className="more-list"><button onClick={startNewChat}>＋　New conversation</button><div>◷　Saved chats: {chats.length}</div><div>📌　Pinned chats: {pinned.length}</div><div>ⓘ　BILLU AI · Your World. Your AI.</div></div><button className="clear-history" onClick={() => { if (window.confirm("Delete all saved chats? This cannot be undone.")) { setChats([]); setMessages([]); setActiveChatId(""); } }}>Delete all saved chats</button></>}
          </section> : <section className="billu-content">
            {messages.length === 0 ? <div className="welcome-area">
              <h2 className="billu-welcome-title">Hello, Welcome to BILLU AI</h2>
              <p className="welcome-subtitle">What can I help you with today?</p>
              <div className="suggestion-grid">
                {["Explain Artificial Intelligence", "Write an essay about education", "Help me learn English", "Create a business plan"].map((item) => <button key={item} onClick={() => setInput(item)}>{item}<span>→</span></button>)}
              </div>
            </div> : <div className="messages-list">
              {messages.map((message, index) => <div key={index} className={`message-row ${message.role}`}>
                <div className={`message-bubble ${message.role === "user" ? "user-bubble" : "assistant-bubble"}`}>
                  {message.role === "assistant" ? <>
                    <ReactMarkdown>{message.content}</ReactMarkdown>
                    {message.images?.length ? (
                      <div className="answer-images">
                        {message.images.map((img, i) => img.url === "/admin.png" ? (
                          <div className="founder-image-card" key={`founder-${i}`}>
                            <img src="/admin.png" alt="BILLU AI Founder — Fazal Abdul Rahman Anas Bin Jamaluddin Al-Furqani" />
                            <span>{img.title}</span>
                          </div>
                        ) : (
                          <a key={i} href={img.url} target="_blank" rel="noreferrer">
                            <img src={img.url} alt={img.title} />
                            <span>{img.title}</span>
                          </a>
                        ))}
                      </div>
                    ) : null}
                    {message.content.trim() && (
                      <button type="button" className="speak-answer-button" onClick={() => speakAnswer(message.content)} title="Listen to this answer">🔊 Listen</button>
                    )}
                    {loading && index === messages.length - 1 && <span className="typing-cursor" />}
                  </> : message.content}
                </div>
              </div>)}
              {loading && messages[messages.length - 1]?.role === "user" && <div className="thinking"><span className="thinking-dots"><i /><i /><i /></span> BILLU AI is thinking...</div>}
            </div>}

            <form ref={composerFormRef} onSubmit={sendMessage} className="billu-composer">
              {selectedFiles.length > 0 && <div className="selected-files">{selectedFiles.map((file, i) => <div key={`${file.name}-${i}`} className="file-chip"><span>{file.type === "application/pdf" ? "PDF" : "IMG"}</span><b>{file.name}</b><button type="button" onClick={() => setSelectedFiles((old) => old.filter((_, index) => index !== i))}>×</button></div>)}</div>}
              <textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} placeholder="Message BILLU AI..." rows={2} />
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple onChange={handleFileSelect} hidden />
              <div className="composer-actions">
                <div className="plus-wrap">
                  <button type="button" className="plus-button" onClick={() => setShowPlusMenu((v) => !v)} disabled={loading}>{showPlusMenu ? "×" : "+"}</button>
                  {showPlusMenu && <div className="plus-menu">
                    <button type="button" onClick={() => { setShowPlusMenu(false); fileInputRef.current?.click(); }}>▧　Add photos & files <small>IMG · PDF</small></button>
                    <button type="button" onClick={() => { setExplainWithImages((v) => !v); setShowPlusMenu(false); }}>▧　Explain with Images {explainWithImages ? "✓" : ""}</button>
                    <button type="button" onClick={() => { setInput((v) => v ? v + " " : "Please think carefully and explain step by step: "); setShowPlusMenu(false); }}>✧　Think step by step</button>
                    <button type="button" onClick={() => { setInput((v) => v ? v + " " : "Create an image of "); setShowPlusMenu(false); }}>✦　Create image</button>
                    <button type="button" onClick={() => { setInput((v) => v ? v + " " : "Teach me this topic step by step: "); setShowPlusMenu(false); }}>▤　Study and learn</button>
                    <button type="button" onClick={() => { setShowPlusMenu(false); setShowPosterMaker(true); }}>✦　Professional Poster Maker <small>FREE</small></button>
                  </div>}
                </div>
                <button
                  type="button"
                  className={`voice-mode-button ${voiceMode ? "voice-mode-button-active" : ""}`}
                  onClick={toggleVoiceMode}
                  disabled={loading && !voiceMode}
                  title={voiceMode ? "Turn off Voice Conversation" : "Start hands-free Voice Conversation"}
                  aria-label={voiceMode ? "Turn off Voice Conversation" : "Start hands-free Voice Conversation"}
                >
                  <span className="voice-mode-icon">◉</span>
                  {voiceMode ? "Voice on" : "Voice mode"}
                </button>
                <button
                  type="button"
                  className={`voice-button ${isListening ? "voice-button-active" : ""}`}
                  onClick={toggleVoiceInput}
                  disabled={loading}
                  title={isListening ? "Stop voice input" : "Speak your message"}
                  aria-label={isListening ? "Stop voice input" : "Speak your message"}
                >
                  {isListening ? "■" : "🎙"}
                </button>
                <button type="submit" className="send-button" disabled={loading || (!input.trim() && selectedFiles.length === 0)}>{loading ? "Thinking…" : "Send ↑"}</button>
              </div>
              <p className="composer-note">JPG, PNG, WEBP and PDF · Maximum 10 MB per file</p>
            </form>
            <p className="disclaimer">BILLU AI can make mistakes. Check important information.</p>
          </section>}
        </div>
      </main>

      {showPosterMaker && <div className="poster-overlay">
        <div className="poster-modal">
          <div className="poster-heading"><div><h2>Professional Poster Maker</h2><p>Free design studio · Your photos · No paid image API</p></div><button onClick={() => setShowPosterMaker(false)}>×</button></div>
          <div className="poster-grid">
            <div className="poster-controls">
              <label>Poster title<textarea value={posterTitle} onChange={(e) => setPosterTitle(e.target.value)} rows={3} /></label>
              <label>Subtitle / details<textarea value={posterSubtitle} onChange={(e) => setPosterSubtitle(e.target.value)} rows={3} /></label>
              <label>Brand / footer<input value={posterFooter} onChange={(e) => setPosterFooter(e.target.value)} /></label>
              <div className="control-grid">
                <label>Format<select value={posterFormat} onChange={(e) => setPosterFormat(e.target.value)}><option value="portrait">Portrait</option><option value="square">Square</option><option value="landscape">Landscape</option><option value="story">Story 9:16</option><option value="thumbnail">YouTube Thumbnail</option></select></label>
                <label>Theme<select value={posterTheme} onChange={(e) => setPosterTheme(e.target.value)}><option value="midnight">Midnight Blue</option><option value="royal">Royal Purple</option><option value="sunset">Sunset</option><option value="emerald">Emerald</option><option value="mono">Black & White</option></select></label>
                <label>Font<select value={posterFont} onChange={(e) => setPosterFont(e.target.value)}><option>Arial</option><option>Georgia</option><option>Verdana</option><option>Trebuchet MS</option></select></label>
              </div>
              <div className="upload-buttons"><button onClick={() => backgroundRef.current?.click()}>＋ Background photo</button><button onClick={() => logoRef.current?.click()}>＋ Add logo</button></div>
              <input ref={backgroundRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) readPosterImage(f, setPosterBackground); e.target.value = ""; }} />
              <input ref={logoRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) readPosterImage(f, setPosterLogo); e.target.value = ""; }} />
              {posterBackground && <><button className="remove-image" onClick={() => setPosterBackground(null)}>Remove background photo</button><label>Photo dark overlay: {posterOverlay}%<input type="range" min="0" max="85" value={posterOverlay} onChange={(e) => setPosterOverlay(Number(e.target.value))} /></label></>}
              {posterLogo && <button className="remove-image" onClick={() => setPosterLogo(null)}>Remove logo</button>}
              <button className="download-poster" onClick={downloadPoster}>↓ Download high-resolution PNG</button>
              <p className="poster-note">This browser-based editor designs posters using your own photos. It does not generate new AI photos.</p>
            </div>
            <div className="canvas-area"><canvas ref={canvasRef} /></div>
          </div>
        </div>
      </div>}

      <style jsx global>{`
        :root{color-scheme:dark;font-synthesis:none;text-rendering:optimizeLegibility;-webkit-font-smoothing:antialiased}
        html,body{min-height:100%;margin:0;background:#080c16}
        body{font-family:Arial,ui-sans-serif,system-ui,sans-serif}
        button,textarea,input,select{font:inherit}
        button{cursor:pointer}
        .billu-app{min-height:100vh;background:radial-gradient(ellipse at 50% -18%,rgba(55,92,190,.2),transparent 48%),#080c16;color:#fff}
        .billu-sidebar{position:fixed;z-index:70;inset:0 auto 0 0;width:260px;padding:17px 13px;display:flex;flex-direction:column;background:#0d1423;border-right:1px solid #ffffff12;transition:transform .25s ease}
        .sidebar-closed{transform:translateX(-101%)}
        .sidebar-brand{display:flex;align-items:center;gap:10px;font-size:19px;font-weight:800;margin:0 5px 25px}
        .sidebar-brand img{object-fit:contain}
        .sidebar-collapse{margin-left:auto;color:#94a3b8;font-size:27px;padding:0 8px}
        .sidebar-new,.sidebar-item{display:flex;align-items:center;gap:13px;width:100%;padding:12px;border-radius:11px;text-align:left;margin-bottom:5px;color:#cbd5e1;transition:.2s}
        .sidebar-new{background:linear-gradient(120deg,#315fe0,#674bd5);color:white;font-weight:650;margin-bottom:14px}
        .sidebar-new span{font-size:21px}
        .sidebar-item:hover,.sidebar-item.active{background:#ffffff12;color:#fff}
        .sidebar-item span{width:20px;text-align:center;font-size:18px}
        .sidebar-scroll{overflow-y:auto;flex:1;margin-top:10px}
        .sidebar-label{margin:20px 9px 8px;color:#78869e;font-size:10px;font-weight:800;letter-spacing:1.8px}
        .recent-label{margin-top:24px}
        .sidebar-empty{padding:4px 9px;color:#65738b;font-size:12px;line-height:1.5}
        .history-row{display:flex;align-items:center;border-radius:9px}
        .history-row:hover{background:#ffffff0d}
        .history-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left;padding:9px;color:#aab6c9;font-size:13px}
        .history-actions{display:none;gap:5px;padding-right:7px}
        .history-row:hover .history-actions{display:flex}
        .history-action{padding:5px;font-size:12px}
        .sidebar-actions button{color:#9ca3af}
        .sidebar-footer{padding:15px 8px 5px;color:#718096;font-size:12px;border-top:1px solid #ffffff0d}
        .status-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#34d399;margin-right:7px}
        .app-main{min-height:100vh;transition:margin-left .25s ease}
        .billu-header{position:sticky;top:0;z-index:40;height:68px;padding:0 26px;display:flex;align-items:center;justify-content:space-between;background:#080c16df;border-bottom:1px solid #ffffff12;backdrop-filter:blur(18px)}
        .header-left{display:flex;align-items:center;gap:11px}
        .header-logo{width:39px;height:39px}
        .header-logo img{width:100%;height:100%;object-fit:contain}
        .billu-header h1{font-size:19px;font-weight:800;letter-spacing:-.7px}
        .billu-header p{font-size:11px;color:#94a3b8;margin-top:2px}
        .assistant-status{font-size:12px;color:#34d399}
        .menu-toggle{padding:8px 11px;margin-right:5px;border:1px solid #ffffff20;border-radius:9px;background:#ffffff0b}
        .billu-content{width:min(100% - 32px,850px);min-height:calc(100vh - 68px);margin:auto;padding:clamp(35px,8vh,80px) 0 25px;display:flex;flex-direction:column}
        .welcome-area{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding-bottom:35px}
        .billu-welcome-title{font-size:clamp(32px,5vw,49px);font-weight:800;line-height:1.12;letter-spacing:-2px;background:linear-gradient(100deg,#fff 12%,#cbd9ff 58%,#a99bff);background-clip:text;-webkit-background-clip:text;color:transparent}
        .welcome-subtitle{color:#9ca3af;font-size:17px;margin:18px 0 34px}
        .suggestion-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;width:100%;max-width:660px}
        .suggestion-grid button{display:flex;justify-content:space-between;align-items:center;gap:10px;text-align:left;padding:17px;border:1px solid #ffffff16;border-radius:15px;background:#ffffff08;color:#dbe4f4;transition:.2s}
        .suggestion-grid button:hover{background:#526de51b;border-color:#718cff77;transform:translateY(-2px)}
        .suggestion-grid span{color:#91aaff}
        .messages-list{flex:1;padding-bottom:25px}
        .message-row{display:flex;margin:15px 0}
        .message-row.user{justify-content:flex-end}
        .message-bubble{max-width:88%;padding:15px 19px;border-radius:18px;font-size:15px;line-height:1.8;overflow-wrap:anywhere}
        .user-bubble{white-space:pre-wrap;background:linear-gradient(135deg,#315fe0,#5146c9);border:1px solid #ffffff20}
        .assistant-bubble{background:#ffffff0b;border:1px solid #ffffff12}
        .assistant-bubble p{margin:0 0 12px}
        .assistant-bubble p:last-child{margin-bottom:0}
        .assistant-bubble h1,.assistant-bubble h2,.assistant-bubble h3{font-weight:750;line-height:1.3;margin:18px 0 10px}
        .assistant-bubble h1{font-size:24px}.assistant-bubble h2{font-size:21px}.assistant-bubble h3{font-size:18px}
        .assistant-bubble ul,.assistant-bubble ol{padding-left:24px;margin:10px 0}
        .assistant-bubble pre{overflow:auto;padding:14px;border-radius:12px;background:#0008;border:1px solid #ffffff18}
        .assistant-bubble code{background:#0005;padding:2px 5px;border-radius:5px;color:#bfdbfe}
        .assistant-bubble a{color:#8db5ff;text-decoration:underline}
        .typing-cursor{display:inline-block;width:3px;height:19px;margin-left:5px;border-radius:3px;background:linear-gradient(180deg,#7dd3fc,#a78bfa);vertical-align:middle;box-shadow:0 0 12px #818cf8;animation:cursor-flicker .85s steps(2,start) infinite}
        @keyframes cursor-flicker{to{opacity:.15}}
        .assistant-bubble{animation:answer-arrive .42s cubic-bezier(.2,.8,.2,1) both}
        @keyframes answer-arrive{from{opacity:0;transform:translateY(10px) scale(.99);filter:blur(3px)}to{opacity:1;transform:translateY(0) scale(1);filter:blur(0)}}
        .assistant-bubble p,.assistant-bubble li{animation:answer-line-in .28s ease both}
        @keyframes answer-line-in{from{opacity:.35;transform:translateY(3px)}to{opacity:1;transform:translateY(0)}}
        .thinking{display:flex;align-items:center;gap:10px;color:#94a3b8;font-size:13px}
        .thinking-dots{display:flex;gap:4px;padding:9px 11px;border-radius:30px;background:#ffffff0c}
        .thinking-dots i{width:6px;height:6px;background:#a5b4fc;border-radius:50%;animation:bounce 1s infinite}
        .thinking-dots i:nth-child(2){animation-delay:.15s}.thinking-dots i:nth-child(3){animation-delay:.3s}
        @keyframes bounce{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-5px);opacity:1}}
        .billu-composer{position:sticky;bottom:12px;padding:13px;border:1px solid #a0b1dc30;border-radius:21px;background:#131b2cf2;box-shadow:0 18px 55px #0005;backdrop-filter:blur(18px)}
        .billu-composer:focus-within{border-color:#718fff88;box-shadow:0 0 0 3px #5774e617,0 18px 55px #0005}
        .billu-composer textarea{width:100%;min-height:58px;max-height:220px;resize:vertical;outline:none;background:transparent;color:white;padding:8px 10px;line-height:1.6;font-size:15px}
        .billu-composer textarea::placeholder{color:#64748b}
        .composer-actions{display:flex;justify-content:space-between;align-items:center;padding:5px 3px 0}
        .plus-wrap{position:relative}
        .plus-button{width:39px;height:39px;border:1px solid #ffffff2a;border-radius:50%;background:#ffffff10;font-size:25px;line-height:1}
        .send-button,.download-poster{padding:10px 19px;border-radius:12px;background:linear-gradient(135deg,#426cf0,#6654db);font-weight:650;box-shadow:0 6px 18px #415bdc38}
        .voice-mode-button{display:inline-flex;align-items:center;gap:7px;height:40px;margin-left:auto;margin-right:8px;padding:0 13px;border:1px solid #7c8cff55;border-radius:22px;background:linear-gradient(135deg,#263b73aa,#443477aa);color:#dbeafe;font-size:12px;font-weight:650;white-space:nowrap;transition:all .2s}
        .voice-mode-button:hover{border-color:#9baeff;background:linear-gradient(135deg,#3154a0,#59449a);transform:translateY(-1px)}
        .voice-mode-icon{font-size:16px;color:#8be9ff}
        .voice-mode-button-active{border-color:#39d5bd;background:linear-gradient(135deg,#075b65,#254d91);color:#fff;box-shadow:0 0 0 3px #22d3ee20,0 0 22px #22d3ee30}
        .voice-mode-button:disabled{opacity:.45;cursor:not-allowed}
        .voice-button{width:40px;height:40px;margin-right:10px;border:1px solid #ffffff2a;border-radius:50%;background:#ffffff10;color:#e2e8f0;font-size:18px;flex-shrink:0}
        .voice-button:hover{background:#ffffff1c}
        .voice-button-active{background:#dc3545;color:#fff;border-color:#ff8585;box-shadow:0 0 0 5px #dc354533;animation:voice-pulse 1.2s infinite}
        .voice-button:disabled{opacity:.4;cursor:not-allowed}
        @keyframes voice-pulse{50%{box-shadow:0 0 0 9px #dc354511}}
        .speak-answer-button{display:inline-flex;align-items:center;gap:6px;margin-top:12px;padding:6px 10px;border:1px solid #ffffff20;border-radius:20px;background:#ffffff0b;color:#cbd5e1;font-size:12px}
        .speak-answer-button:hover{background:#ffffff18;color:#fff}
        .founder-image-card{width:100%;max-width:440px;overflow:hidden;border:1px solid #39c9ff66;border-radius:16px;background:linear-gradient(145deg,#071426,#102d56);box-shadow:0 12px 35px #0006}
        .founder-image-card img{display:block;width:100%;height:auto;max-height:620px;object-fit:contain;background:#071426}
        .founder-image-card span{display:block;padding:12px 14px;color:#dbeafe;font-size:13px;line-height:1.5}
        .send-button:disabled{opacity:.4;cursor:not-allowed}
        .composer-note,.disclaimer{padding:8px 4px 0;color:#64748b;font-size:11px}
        .disclaimer{text-align:center;margin-top:13px}
        .plus-menu{position:absolute;bottom:49px;left:0;z-index:50;width:285px;padding:8px;border:1px solid #ffffff1c;border-radius:16px;background:#182338f7;box-shadow:0 18px 55px #0009;backdrop-filter:blur(18px)}
        .plus-menu button{display:flex;align-items:center;width:100%;padding:12px 10px;border-radius:10px;text-align:left;font-size:13px;color:#e2e8f0}
        .plus-menu button:hover{background:#ffffff10}
        .plus-menu small{margin-left:auto;color:#9ca3af;font-size:10px}
        .selected-files{display:flex;flex-wrap:wrap;gap:7px;padding:0 5px 10px}
        .file-chip{display:flex;align-items:center;gap:8px;max-width:100%;padding:7px 9px;border:1px solid #60a5fa44;border-radius:9px;background:#3b82f61b;font-size:12px}
        .file-chip span{color:#93c5fd;font-size:10px;font-weight:800}.file-chip b{max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}.file-chip button{color:#fda4af;font-size:18px}
        .panel-page{width:min(100% - 36px,900px);min-height:calc(100vh - 68px);margin:auto;padding:42px 0}
        .panel-page h2{font-size:30px;font-weight:800;margin:24px 0 8px}
        .panel-description{color:#94a3b8;margin-bottom:25px}
        .back-chat{padding:9px 12px;border-radius:9px;background:#ffffff0c;color:#a5bfff}
        .empty-panel{min-height:240px;display:flex;flex-direction:column;align-items:center;justify-content:center;border:1px dashed #ffffff25;border-radius:18px;color:#94a3b8;text-align:center}
        .empty-panel>h3{font-size:18px;color:#e2e8f0;margin:13px 0 5px}.empty-panel p{font-size:13px}
        .image-gallery,.answer-images{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:14px;margin-top:20px}
        .image-gallery a,.answer-images a{overflow:hidden;border:1px solid #ffffff18;border-radius:13px;background:#ffffff08}
        .image-gallery img,.answer-images img{width:100%;height:160px;object-fit:cover}
        .image-gallery span,.answer-images span{display:block;padding:8px;font-size:12px;color:#cbd5e1}
        .library-card{display:flex;gap:15px;align-items:center;padding:20px;border:1px solid #ffffff18;border-radius:15px;background:#ffffff08}
        .library-card>span{font-size:28px;color:#93c5fd}.library-card p,.small-note{font-size:13px;color:#94a3b8;margin-top:5px}
        .more-list{display:grid;gap:10px;margin:25px 0}.more-list>*{padding:15px;border:1px solid #ffffff15;border-radius:12px;background:#ffffff08;text-align:left;color:#dbe4f4}
        .clear-history,.remove-image{color:#fda4af;font-size:13px;margin-top:15px}
        .photo-editor-card{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:20px;padding:18px;border:1px solid #ffffff18;border-radius:19px;background:linear-gradient(145deg,#121d32,#0d1525)}
        .photo-editor-upload{display:flex;min-height:300px;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:15px;border:1px dashed #7186b866;border-radius:15px;background:#080f1d}
        .photo-editor-placeholder{display:flex;flex-direction:column;align-items:center;gap:9px;color:#cbd5e1;text-align:center}
        .photo-editor-placeholder span{font-size:45px;color:#8ba6ff}.photo-editor-placeholder small{font-size:11px;color:#8290a8}
        .photo-editor-preview{display:block;max-width:100%;max-height:360px;object-fit:contain;border-radius:11px}
        .photo-editor-upload-button{padding:10px 17px;border:1px solid #8298ff66;border-radius:10px;background:#334b9b55;color:#e4eaff;font-size:13px;cursor:pointer}
        .photo-editor-controls{display:flex;flex-direction:column;gap:11px}
        .photo-editor-controls>label{font-size:13px;font-weight:700;color:#e2e8f0}
        .photo-editor-controls textarea{width:100%;min-height:110px;resize:vertical;padding:12px;border:1px solid #ffffff20;border-radius:11px;background:#080f1d;color:#fff;outline:none;line-height:1.6}
        .photo-editor-presets{display:flex;flex-wrap:wrap;gap:7px}
        .photo-editor-presets button{padding:7px 10px;border:1px solid #ffffff1c;border-radius:20px;background:#ffffff0a;color:#cbd5e1;font-size:11px}
        .photo-editor-presets button:hover{border-color:#8298ff88;background:#526de51b}
        .photo-editor-submit{width:100%;padding:13px;border-radius:11px;background:linear-gradient(120deg,#315fe0,#674bd5);font-weight:750}
        .photo-editor-submit:disabled{opacity:.45;cursor:not-allowed}
        .photo-editor-note{font-size:11px;line-height:1.5;color:#8190a8}
        .photo-editor-loading{display:flex;align-items:center;gap:12px;margin:18px 0;padding:14px;border-radius:12px;background:#ffffff0a;color:#cbd5e1;font-size:13px}
        .photo-editor-result{margin-top:24px;padding:18px;border:1px solid #39d5bd55;border-radius:17px;background:#0b2429}
        .photo-editor-result h3,.saved-images-heading h3{font-size:18px;font-weight:750;margin-bottom:12px}
        .photo-editor-result img{display:block;max-width:100%;max-height:700px;margin:0 auto;border-radius:12px}
        .photo-editor-result a{display:inline-flex;margin-top:14px;padding:10px 14px;border-radius:10px;background:#087e68;color:#fff;font-size:13px;font-weight:700}
        .saved-images-heading{margin-top:34px}.saved-images-heading p{font-size:12px;color:#94a3b8}
        .mobile-scrim{display:none}
        .poster-overlay{position:fixed;inset:0;z-index:100;display:flex;align-items:center;justify-content:center;padding:12px;background:#000d;backdrop-filter:blur(12px)}
        .poster-modal{width:100%;max-width:1150px;max-height:95vh;overflow:auto;padding:22px;border:1px solid #ffffff20;border-radius:24px;background:#101a2d;box-shadow:0 25px 80px #000b}
        .poster-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px}.poster-heading h2{font-size:23px;font-weight:800}.poster-heading p,.poster-note{font-size:12px;color:#94a3b8;margin-top:5px}.poster-heading>button{font-size:27px;padding:3px 12px;border-radius:9px;background:#ffffff12}
        .poster-grid{display:grid;grid-template-columns:1fr 1fr;gap:22px}.poster-controls{display:grid;gap:12px;align-content:start}.poster-controls label{display:grid;gap:6px;font-size:13px;color:#cbd5e1}
        .poster-controls textarea,.poster-controls input:not([type=range]),.poster-controls select{width:100%;padding:11px;border:1px solid #ffffff20;border-radius:10px;background:#080f1d;color:#fff;outline:none}
        .control-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.upload-buttons{display:grid;grid-template-columns:1fr 1fr;gap:9px}.upload-buttons button{padding:12px;border:1px solid #ffffff20;border-radius:10px;background:#ffffff0b;font-size:12px}
        .poster-controls input[type=range]{width:100%}.download-poster{width:100%;padding:13px}.poster-note{line-height:1.6}
        .canvas-area{display:flex;align-items:center;justify-content:center;min-height:420px;padding:12px;border:1px solid #ffffff15;border-radius:16px;background:#0005}
        .canvas-area canvas{max-width:100%;max-height:72vh;width:auto;height:auto;border-radius:8px;box-shadow:0 15px 45px #0009}
        .cinema-intro{position:fixed;inset:0;z-index:99999;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden;animation:intro-exit .8s ease 3.5s forwards}
        .cinema-glow{position:absolute;width:700px;height:700px;border-radius:50%;background:radial-gradient(circle,#2396ff38,#821eff20,transparent 70%);filter:blur(35px);animation:glow-pulse 2s ease-in-out infinite alternate}
        .cinema-light{position:absolute;width:5px;height:160%;background:linear-gradient(transparent,#20d9ff,#8b35ff,transparent);box-shadow:0 0 25px #20d9ff,0 0 60px #963bff;transform:rotate(25deg) translateX(-100vw);animation:light-sweep 1.5s ease-out forwards}
        .intro-content{position:relative;z-index:2;text-align:center;opacity:0;transform:scale(.65);animation:logo-reveal 1.4s cubic-bezier(.2,.8,.2,1) .8s forwards}
        .intro-logo-img{width:220px;height:220px;object-fit:contain;filter:drop-shadow(0 0 22px #32b4ffa6)}
        .intro-name{color:white;font-size:clamp(38px,9vw,68px);font-weight:900;letter-spacing:12px;text-shadow:0 0 25px #7841ffcc}
        .intro-tagline{color:#c7d7ff;font-size:11px;letter-spacing:7px;margin-top:12px}
        .intro-bottom{position:absolute;bottom:12%;color:#9ca9cc;font-size:10px;letter-spacing:5px;opacity:0;animation:tagline-show 1s ease 2.2s forwards}
        @keyframes light-sweep{to{transform:rotate(25deg) translateX(100vw)}}@keyframes glow-pulse{to{opacity:1;transform:scale(1.15)}}@keyframes logo-reveal{to{opacity:1;transform:scale(1)}}@keyframes tagline-show{to{opacity:1}}@keyframes intro-exit{to{opacity:0;visibility:hidden;pointer-events:none}}
        @media(max-width:760px){.photo-editor-card{grid-template-columns:1fr;padding:12px}.photo-editor-upload{min-height:230px}.billu-sidebar{width:280px;box-shadow:15px 0 50px #0009}.mobile-scrim{display:block;position:fixed;inset:0;z-index:65;background:#0009}.app-main.with-sidebar{margin-left:0}.billu-content{width:calc(100% - 22px);padding-top:35px}.billu-header{padding:0 14px}.assistant-status{font-size:11px}.suggestion-grid{grid-template-columns:1fr}.message-bubble{max-width:95%;padding:13px 15px;font-size:14px}.poster-grid{grid-template-columns:1fr}.canvas-area{min-height:280px}.poster-modal{padding:15px}.panel-page{width:calc(100% - 28px)}}
        @media(min-width:761px){.app-main.with-sidebar{margin-left:260px}}
        @media(prefers-reduced-motion:reduce){.cinema-intro{animation-duration:.2s;animation-delay:.8s}}
      `}</style>
    </>
  );
}
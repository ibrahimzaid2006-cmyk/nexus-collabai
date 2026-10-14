import { FormEvent, useEffect, useRef, useState } from "react";
import { ImagePlus, Send, Sparkles, X, Mic, MicOff } from "lucide-react";
import { useImageUpload, usePromptEnhancer } from "@/hooks/useUpload";
import { MessageAttachment } from "@/types";
import { Spinner } from "@/components/ui/Spinner";
import { useUIStore } from "@/store/uiStore";

function combineText(base: string, speech: string): string {
  if (!base || !base.trim()) return speech;
  if (!speech || !speech.trim()) return base;
  const separator = /\s$/.test(base) ? "" : " ";
  return base + separator + speech;
}

export function PromptComposer({
  onSend,
  onType,
  sending,
}: {
  onSend: (content: string, attachments: MessageAttachment[]) => void;
  onType?: () => void;
  sending: boolean;
}) {
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [refinedPreview, setRefinedPreview] = useState<string | null>(null);
  const [refineError, setRefineError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const currentRefineRequestRef = useRef<number>(0);
  const addNotification = useUIStore((s) => s.addNotification);

  const textRef = useRef(text);
  useEffect(() => {
    textRef.current = text;
  }, [text]);

  const recognitionRef = useRef<any>(null);
  const isStartingRef = useRef(false);
  const isListeningRef = useRef(false);
  const baseTextRef = useRef("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const upload = useImageUpload();
  const enhance = usePromptEnhancer();

  const stopListening = (abort = false) => {
    isStartingRef.current = false;
    isListeningRef.current = false;
    setIsListening(false);

    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        if (abort) {
          rec.abort();
        } else {
          rec.stop();
        }
      } catch {
        // Ignore error if already stopped
      }
    }
  };

  const startListening = () => {
    if (isStartingRef.current || isListeningRef.current) {
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      addNotification("Speech recognition is not supported in this browser. Please use Chrome or Edge.", "info");
      return;
    }

    stopListening(true);

    isStartingRef.current = true;
    baseTextRef.current = textRef.current;

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        isStartingRef.current = false;
        isListeningRef.current = true;
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        const finalParts: string[] = [];
        const interimParts: string[] = [];

        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const transcriptText = result[0]?.transcript?.trim();
          if (!transcriptText) continue;

          if (result.isFinal) {
            finalParts.push(transcriptText);
          } else {
            interimParts.push(transcriptText);
          }
        }

        const currentSpeech = [...finalParts, ...interimParts].join(" ");
        if (currentSpeech) {
          const newText = combineText(baseTextRef.current, currentSpeech);
          setText(newText);
          onType?.();

          if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
          }
        }
      };

      recognition.onerror = (event: any) => {
        if (event.error !== "no-speech" && event.error !== "aborted") {
          console.warn("Speech recognition error:", event.error);
          if (event.error === "not-allowed") {
            addNotification("Microphone permission was denied. Please allow microphone access in your browser settings.", "error");
          }
        }
        stopListening(true);
      };

      recognition.onend = () => {
        stopListening(true);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn("Failed to start speech recognition", err);
      stopListening(true);
    }
  };

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("voice") === "true") {
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, "", cleanUrl);
      startListening();
    }
    return () => {
      stopListening(true);
    };
  }, []);

  const toggleListening = () => {
    if (isListening || isListeningRef.current || isStartingRef.current) {
      stopListening();
    } else {
      startListening();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    if (isListeningRef.current || recognitionRef.current) {
      stopListening(true);
    }
    onSend(trimmed, attachments);
    setText("");
    baseTextRef.current = "";
    setAttachments([]);
    setRefinedPreview(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const attachment = await upload.mutateAsync(file);
    setAttachments((prev) => [...prev, attachment]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRefine = async () => {
    if (!text.trim() || enhance.isPending) return;
    const currentPrompt = text.trim();
    const requestId = ++currentRefineRequestRef.current;
    setRefineError(null);

    try {
      const enhanced = await enhance.mutateAsync(currentPrompt);
      if (requestId !== currentRefineRequestRef.current) return;

      if (enhanced && enhanced.trim()) {
        setRefinedPreview(enhanced.trim());
      } else {
        setRefineError("Refinement returned empty result. Original prompt preserved.");
      }
    } catch (err: any) {
      if (requestId === currentRefineRequestRef.current) {
        setRefineError(err?.message || "Failed to refine prompt. Your original prompt was preserved.");
      }
    }
  };

  const acceptRefined = () => {
    if (!refinedPreview) return;
    const newText = refinedPreview;
    setText(newText);
    baseTextRef.current = newText;
    setRefinedPreview(null);
    setRefineError(null);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 220)}px`;
        textareaRef.current.focus();
      }
    }, 0);
  };

  return (
    <form onSubmit={handleSubmit} className="border-t border-ink-700/70 bg-ink-900/60 p-3 backdrop-blur-xl md:p-4">
      <div className="mx-auto max-w-3xl">
        {attachments.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {attachments.map((a) => (
              <div key={a.publicId} className="relative">
                <img src={a.url} alt="upload preview" className="h-16 w-16 rounded-lg object-cover" />
                <button
                  type="button"
                  className="absolute -right-1.5 -top-1.5 rounded-full bg-ink-950 p-0.5 text-ink-300 hover:text-ink-100"
                  onClick={() => setAttachments((prev) => prev.filter((x) => x.publicId !== a.publicId))}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {refineError && (
          <div className="panel mb-2 border-red-500/40 p-2.5 bg-red-950/40 text-xs text-red-300 flex items-center justify-between">
            <span>{refineError}</span>
            <button
              type="button"
              onClick={() => setRefineError(null)}
              className="text-red-400 hover:text-white text-xs ml-2"
            >
              ✕
            </button>
          </div>
        )}

        {refinedPreview && (
          <div className="panel mb-2 border-nebula-500/50 p-3.5 shadow-glow-nebula bg-ink-900/90 rounded-xl">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-medium text-nebula-soft">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Refined Prompt</span>
              </div>
              <span className="text-[10px] font-mono text-ink-400 bg-ink-950 px-2 py-0.5 rounded border border-ink-800">
                {refinedPreview.split(/\s+/).filter(Boolean).length} words • {refinedPreview.length} chars
              </span>
            </div>
            <div className="max-h-60 sm:max-h-80 overflow-y-auto pr-1 whitespace-pre-wrap text-sm text-ink-100 leading-relaxed font-sans select-text border-y border-ink-800/60 py-2 my-1">
              {refinedPreview}
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="text-[11px] text-ink-400">
                Click "Use This" to replace your prompt editor with the refined version.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn-ghost !py-1 text-xs"
                  onClick={() => setRefinedPreview(null)}
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  className="btn-primary !py-1 text-xs bg-nebula-600 hover:bg-nebula-500 flex items-center gap-1"
                  onClick={acceptRefined}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Use This</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="panel flex items-end gap-2 p-2">
          <input 
            ref={fileInputRef} 
            type="file" 
            accept="image/*,.pdf,.doc,.docx,.txt" 
            className="hidden" 
            onChange={handleFileChange} 
          />
          <button
            type="button"
            className="btn-ghost !px-2 mb-1"
            title="Attach file"
            onClick={() => fileInputRef.current?.click()}
            disabled={upload.isPending}
          >
            {upload.isPending ? <Spinner className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />}
          </button>

          <textarea
            ref={textareaRef}
            className="max-h-40 flex-1 resize-none bg-transparent px-1 py-1.5 text-sm text-ink-100 outline-none placeholder:text-ink-500"
            rows={1}
            placeholder="Message Nexus…"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (isListeningRef.current) {
                stopListening();
              }
              baseTextRef.current = e.target.value;
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
              onType?.();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
                e.currentTarget.style.height = "auto";
              }
            }}
          />

          <button
            type="button"
            className="btn-ghost !px-2 text-nebula-soft hover:text-nebula-400 mb-1"
            title="Refine prompt with AI"
            onClick={handleRefine}
            disabled={enhance.isPending || !text.trim()}
          >
            {enhance.isPending ? <Spinner className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
          </button>

          <button
            type="button"
            className={`btn-ghost !px-2 mb-1 transition-all ${
              isListening ? "text-red-400 animate-pulse bg-red-500/20 rounded-lg" : "text-ink-400 hover:text-ink-100"
            }`}
            title={isListening ? "Listening... click to stop" : "Voice input (Microphone)"}
            onClick={toggleListening}
          >
            {isListening ? <MicOff className="h-4 w-4 text-red-400" /> : <Mic className="h-4 w-4" />}
          </button>

          <button type="submit" className="btn-primary !px-3 mb-1" disabled={sending || !text.trim()}>
            {sending ? <Spinner className="h-4 w-4 !text-ink-950" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
        <p className="mt-1.5 px-1 text-xs text-ink-500">Enter to send, Shift+Enter for a new line.</p>
      </div>
    </form>
  );
}

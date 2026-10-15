import { FormEvent, useEffect, useRef, useState } from "react";
import { ImagePlus, Send, Sparkles, X, Mic, MicOff, Bot } from "lucide-react";
import { useImageUpload } from "@/hooks/useUpload";
import { MessageAttachment } from "@/types";
import { Spinner } from "@/components/ui/Spinner";
import { useUIStore } from "@/store/uiStore";

function combineText(base: string, speech: string): string {
  if (!base || !base.trim()) return speech;
  if (!speech || !speech.trim()) return base;
  const separator = /\s$/.test(base) ? "" : " ";
  return base + separator + speech;
}

export function TeamChatComposer({
  onSend,
  onType,
  sending,
  disabled,
}: {
  onSend: (content: string, attachments: MessageAttachment[], askAi?: boolean) => void;
  onType?: () => void;
  sending: boolean;
  disabled?: boolean;
}) {
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [isListening, setIsListening] = useState(false);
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
    if (isStartingRef.current || isListeningRef.current) return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      addNotification("Speech recognition is not supported by your browser. Please use Chrome or Edge.", "info");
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

  const toggleListening = () => {
    if (isListening || isListeningRef.current || isStartingRef.current) {
      stopListening();
    } else {
      startListening();
    }
  };

  useEffect(() => {
    return () => {
      stopListening(true);
    };
  }, []);

  const handleInsertNexus = () => {
    let nextText = text;
    if (!text.includes("@Nexus")) {
      nextText = text.trim() ? `${text.trim()} @Nexus ` : "@Nexus ";
    }
    setText(nextText);
    textareaRef.current?.focus();
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  };

  const handleSubmit = (e?: FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = text.trim();
    if ((!trimmed && attachments.length === 0) || sending || disabled) return;

    if (isListeningRef.current || recognitionRef.current) {
      stopListening(true);
    }

    const mentionsNexus = /(?:^|\s)@Nexus(?:\s|$)/i.test(trimmed);
    onSend(trimmed, attachments, mentionsNexus);

    setText("");
    baseTextRef.current = "";
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await upload.mutateAsync(file);
      setAttachments((prev) => [
        ...prev,
        {
          url: res.url,
          publicId: res.publicId,
          mimeType: res.mimeType,
          size: res.size,
        },
      ]);
    } catch (err) {
      console.error("Upload failed", err);
      addNotification("Failed to upload image. Please try again.", "error");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const hasNexusMention = /(?:^|\s)@Nexus(?:\s|$)/i.test(text);

  return (
    <div className="border-t border-ink-800/80 bg-ink-950/70 p-3 sm:p-4 backdrop-blur-xl">
      <div className="mx-auto max-w-4xl">
        {/* Attachment Previews */}
        {attachments.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {attachments.map((att, i) => (
              <div
                key={att.publicId}
                className="relative overflow-hidden rounded-lg border border-ink-700 bg-ink-900 group"
              >
                <img src={att.url} alt="attachment" className="h-16 w-16 object-cover" />
                <button
                  type="button"
                  onClick={() => removeAttachment(i)}
                  className="absolute right-1 top-1 rounded-full bg-ink-950/80 p-0.5 text-ink-300 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Input box container */}
        <form
          onSubmit={handleSubmit}
          className="relative rounded-2xl border border-ink-800/80 bg-ink-900/60 transition-all focus-within:border-nebula-500/60 focus-within:shadow-glow-subtle"
        >
          {/* Quick Helper Bar */}
          <div className="flex items-center justify-between border-b border-ink-800/40 px-3 py-1.5 text-xs text-ink-400">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleInsertNexus}
                className={`flex items-center gap-1.5 rounded-md px-2 py-1 transition-all ${
                  hasNexusMention
                    ? "bg-nebula-500/20 text-nebula-300 border border-nebula-500/40 font-medium"
                    : "bg-ink-800/50 hover:bg-ink-800 text-ink-300 hover:text-white border border-transparent"
                }`}
                title="Mention @Nexus to ask the AI teammate a question"
              >
                <Sparkles className="h-3 w-3 text-nebula-400" />
                <span>Ask AI (@Nexus)</span>
              </button>
              {hasNexusMention && (
                <span className="text-[11px] text-nebula-400">
                  ⚡ Nexus will answer in the chat
                </span>
              )}
            </div>

            <div className="text-[11px] text-ink-500 hidden sm:block">
              Press <kbd className="rounded bg-ink-800 px-1 py-0.5 text-[10px] text-ink-400">Enter</kbd> to send,{" "}
              <kbd className="rounded bg-ink-800 px-1 py-0.5 text-[10px] text-ink-400">Shift+Enter</kbd> for new line
            </div>
          </div>

          {/* Textarea */}
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onType?.();
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
            }}
            onKeyDown={handleKeyDown}
            placeholder={
              hasNexusMention
                ? "Ask Nexus anything about this workspace or project..."
                : "Message team, or type @Nexus to ask the AI teammate..."
            }
            disabled={disabled}
            rows={1}
            className="w-full resize-none bg-transparent px-4 py-3 text-sm text-ink-100 placeholder-ink-500 focus:outline-none"
            style={{ maxHeight: "160px" }}
          />

          {/* Actions Bar */}
          <div className="flex items-center justify-between px-3 pb-2.5 pt-1">
            <div className="flex items-center gap-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={upload.isPending || disabled}
                className="btn-ghost p-1.5 text-ink-400 hover:text-ink-200"
                title="Attach an image"
              >
                {upload.isPending ? <Spinner className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={toggleListening}
                disabled={disabled}
                className={`btn-ghost p-1.5 transition-colors ${
                  isListening
                    ? "text-red-400 animate-pulse bg-red-500/10 rounded-lg"
                    : "text-ink-400 hover:text-ink-200"
                }`}
                title={isListening ? "Stop voice input" : "Speak with microphone"}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={(!text.trim() && attachments.length === 0) || sending || disabled}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
                  hasNexusMention
                    ? "bg-gradient-to-r from-nebula-500 to-signal-500 text-white shadow-glow-nebula hover:brightness-110 disabled:opacity-50"
                    : "bg-signal-500 text-white hover:bg-signal-600 disabled:opacity-40"
                }`}
              >
                {sending ? (
                  <Spinner className="h-3.5 w-3.5" />
                ) : (
                  <>
                    <span>Send</span>
                    <Send className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

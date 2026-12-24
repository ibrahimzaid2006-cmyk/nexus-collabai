import { FormEvent, useEffect, useRef, useState } from "react";
import { ImagePlus, Paperclip, Send, Sparkles, X, Mic, MicOff, Bot } from "lucide-react";
import { useMultipleFilesUpload, useFileUpload } from "@/hooks/useUpload";
import { MessageAttachment } from "@/types";
import { Spinner } from "@/components/ui/Spinner";
import { useUIStore } from "@/store/uiStore";
import { FileAttachmentCard } from "../chat/FileAttachmentCard";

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
  onSend: (content: string, attachments: MessageAttachment[], askAi?: boolean) => Promise<boolean> | boolean | void;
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
  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileUpload = useFileUpload();
  const multiUpload = useMultipleFilesUpload();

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

  // Protect in-flight sending operation from accidental tab closure
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (sending) {
        e.preventDefault();
        e.returnValue = "A message is currently sending. Are you sure you want to leave?";
        return e.returnValue;
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [sending]);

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

  const handleSubmit = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = text.trim();
    if ((!trimmed && attachments.length === 0) || sending || disabled) return;

    if (isListeningRef.current || recognitionRef.current) {
      stopListening(true);
    }

    const mentionsNexus = /(?:^|\s)@Nexus(?:\s|$)/i.test(trimmed);
    const contentToSend = trimmed || (attachments.length > 0 ? `Shared ${attachments.length === 1 ? "attachment" : "attachments"}` : "");
    const result = await onSend(contentToSend, attachments, mentionsNexus);
    if (result === false) return;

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

  const handleFilesUpload = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    const filesArray = Array.from(fileList);

    const MAX_SIZE = 25 * 1024 * 1024;
    const oversized = filesArray.find((f) => f.size > MAX_SIZE);
    if (oversized) {
      addNotification(`File "${oversized.name}" exceeds the 25MB upload limit.`, "error");
      return;
    }

    setIsUploading(true);
    try {
      if (filesArray.length === 1) {
        const file = filesArray[0];
        const res = await fileUpload.mutateAsync(file);
        setAttachments((prev) => [
          ...prev,
          {
            name: res.name || file.name,
            url: res.url,
            publicId: res.publicId,
            mimeType: res.mimeType,
            size: res.size,
            extractedText: res.extractedText,
            status: res.status,
          },
        ]);
      } else {
        const uploaded = await multiUpload.mutateAsync(filesArray);
        setAttachments((prev) => [...prev, ...uploaded]);
      }
    } catch (err: any) {
      console.error("Upload failed", err);
      const msg = err?.message || "Failed to upload file(s)";
      addNotification(msg, "error");
    } finally {
      setIsUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
      if (docInputRef.current) docInputRef.current.value = "";
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const hasNexusMention = /(?:^|\s)@Nexus(?:\s|$)/i.test(text);

  return (
    <div className="border-t border-white/[0.08] bg-[#080b11]/90 p-3 sm:p-4 backdrop-blur-xl">
      <div className="mx-auto max-w-4xl">
        {/* Attachment Previews */}
        {attachments.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2 items-center">
            {attachments.map((att, i) => {
              const isImg = att.mimeType?.startsWith("image/");
              if (isImg) {
                return (
                  <div
                    key={att.publicId || i}
                    className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c1017] group"
                  >
                    <img src={att.url} alt={att.name || "attachment"} className="h-14 w-14 object-cover" />
                    <button
                      type="button"
                      onClick={() => removeAttachment(i)}
                      className="absolute right-1 top-1 rounded-full bg-black/80 p-0.5 text-ink-300 hover:text-white"
                      title="Remove attachment"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              }
              return (
                <FileAttachmentCard
                  key={att.publicId || i}
                  attachment={att}
                  compact
                  onRemove={() => removeAttachment(i)}
                />
              );
            })}
          </div>
        )}

        {isUploading && (
          <div className="mb-2 flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-300">
            <Spinner className="h-3.5 w-3.5 text-cyan-400" />
            <span>Processing and extracting document contents...</span>
          </div>
        )}

        {/* Input box container */}
        <form
          onSubmit={handleSubmit}
          className="relative rounded-2xl border border-white/[0.08] bg-[#0c1017]/90 transition-all focus-within:border-cyan-500/50 focus-within:shadow-[0_0_12px_rgba(6,182,212,0.25)]"
        >
          {/* Quick Helper Bar */}
          <div className="flex items-center justify-between border-b border-white/[0.04] px-3 py-1.5 text-xs text-ink-400">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleInsertNexus}
                className={`flex items-center gap-1.5 rounded-md px-2 py-1 transition-all ${
                  hasNexusMention
                    ? "bg-purple-500/20 text-purple-300 border border-purple-500/40 font-medium"
                    : "bg-white/[0.04] hover:bg-white/[0.08] text-ink-300 hover:text-white border border-transparent"
                }`}
                title="Mention @Nexus to ask the AI teammate a question"
              >
                <Sparkles className="h-3 w-3 text-purple-400" />
                <span>Ask AI (@Nexus)</span>
              </button>
              {hasNexusMention && (
                <span className="text-[11px] text-purple-400">
                  ⚡ Nexus will answer in the chat
                </span>
              )}
            </div>

            <div className="text-[11px] text-ink-500 hidden sm:block">
              Press <kbd className="rounded bg-white/[0.08] px-1 py-0.5 text-[10px] text-ink-400">Enter</kbd> to send,{" "}
              <kbd className="rounded bg-white/[0.08] px-1 py-0.5 text-[10px] text-ink-400">Shift+Enter</kbd> for new line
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
            placeholder="Message team lounge... [Shift+Enter for new line]"
            disabled={disabled}
            rows={1}
            className="w-full resize-none bg-transparent px-4 py-3 text-sm text-ink-100 placeholder-ink-500 focus:outline-none"
            style={{ maxHeight: "160px" }}
          />

          {/* Actions Bar */}
          <div className="flex items-center justify-between px-3 pb-2.5 pt-1">
            <div className="flex items-center gap-1">
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => handleFilesUpload(e.target.files)}
                className="hidden"
              />
              <input
                ref={docInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.txt,.md,.xlsx,.xls,.csv,.pptx,.ppt,.js,.jsx,.ts,.tsx,.py,.java,.c,.cpp,.h,.html,.css,.json,.xml,.sql"
                multiple
                onChange={(e) => handleFilesUpload(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={isUploading || sending || disabled}
                className="p-1.5 rounded-lg text-ink-400 hover:text-cyan-300 hover:bg-white/[0.04] transition-colors"
                title="Attach image(s)"
              >
                {isUploading ? <Spinner className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => docInputRef.current?.click()}
                disabled={isUploading || sending || disabled}
                className="p-1.5 rounded-lg text-ink-400 hover:text-cyan-300 hover:bg-white/[0.04] transition-colors"
                title="Attach document(s) or file(s) (PDF, Word, Excel, PPTX, Code, Text)"
              >
                <Paperclip className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={toggleListening}
                disabled={disabled}
                className={`p-1.5 rounded-lg transition-colors ${
                  isListening
                    ? "text-red-400 animate-pulse bg-red-500/10"
                    : "text-ink-400 hover:text-cyan-300 hover:bg-white/[0.04]"
                }`}
                title={isListening ? "Stop voice input" : "Speak with microphone"}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={(!text.trim() && attachments.length === 0) || isUploading || sending || disabled}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:brightness-110 text-white shadow-[0_0_12px_rgba(99,102,241,0.5)] transition-all disabled:opacity-40 cursor-pointer"
                title="Send message"
              >
                {sending || isUploading ? (
                  <Spinner className="h-3.5 w-3.5" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

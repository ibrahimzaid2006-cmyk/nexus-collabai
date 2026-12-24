import { FormEvent, useEffect, useRef, useState } from "react";
import { ImagePlus, Paperclip, Send, Sparkles, X, Mic, MicOff, ChevronDown, Check } from "lucide-react";
import { useMultipleFilesUpload, useFileUpload, usePromptEnhancer } from "@/hooks/useUpload";
import { MessageAttachment } from "@/types";
import { Spinner } from "@/components/ui/Spinner";
import { useUIStore } from "@/store/uiStore";
import { FileAttachmentCard } from "./FileAttachmentCard";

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
  selectedModel,
  onModelChange,
  externalStartVoice,
  onVoiceTriggerHandled,
  initialText,
  onTextChange,
}: {
  onSend: (content: string, attachments: MessageAttachment[]) => void | Promise<boolean | void>;
  onType?: () => void;
  sending: boolean;
  selectedModel?: string;
  onModelChange?: (model: string) => void;
  externalStartVoice?: boolean;
  onVoiceTriggerHandled?: () => void;
  initialText?: string;
  onTextChange?: (text: string) => void;
}) {
  const [text, setText] = useState(initialText || "");
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [refinedPreview, setRefinedPreview] = useState<string | null>(null);
  const [refineError, setRefineError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const modelPickerRef = useRef<HTMLDivElement>(null);
  const currentRefineRequestRef = useRef<number>(0);
  const isRefiningRef = useRef(false);
  const addNotification = useUIStore((s) => s.addNotification);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (modelPickerRef.current && !modelPickerRef.current.contains(e.target as Node)) {
        setModelPickerOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && modelPickerOpen) {
        setModelPickerOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [modelPickerOpen]);

  // Protect active AI streaming / in-flight requests from accidental navigation or tab closure
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (sending) {
        e.preventDefault();
        e.returnValue = "An AI operation is currently processing. Are you sure you want to leave?";
        return e.returnValue;
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [sending]);

  useEffect(() => {
    if (externalStartVoice) {
      startListening();
      onVoiceTriggerHandled?.();
    }
  }, [externalStartVoice]);

  useEffect(() => {
    if (initialText !== undefined && initialText !== text) {
      setText(initialText);
      baseTextRef.current = initialText;
    }
  }, [initialText]);

  const textRef = useRef(text);
  useEffect(() => {
    textRef.current = text;
  }, [text]);

  // Cleanly abort speech recognition on component unmount
  useEffect(() => {
    return () => {
      stopListening(true);
    };
  }, []);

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    const promptToSend = trimmed || (attachments.length > 0 ? "Please summarize and analyze the attached document(s)." : "");
    if (!promptToSend || sending || isUploading) return;
    if (isListeningRef.current || recognitionRef.current) {
      stopListening(true);
    }
    try {
      const result = await onSend(promptToSend, attachments);
      if (result === false) return;
      setText("");
      baseTextRef.current = "";
      onTextChange?.("");
      setAttachments([]);
      setRefinedPreview(null);
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    } catch {
      // Preserve draft text & attachments so user can retry cleanly
    }
  };

  const handleFilesUpload = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    const filesArray = Array.from(fileList);

    // Validate file count (backend /api/uploads/files limit is 10)
    if (filesArray.length > 10) {
      addNotification("You can upload up to 10 files at a time.", "error");
      return;
    }

    // Validate file sizes (limit 25MB per file)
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
        const attachment = await fileUpload.mutateAsync(file);
        setAttachments((prev) => [...prev, attachment]);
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

  const handleRefine = async () => {
    if (!text.trim() || enhance.isPending || isRefiningRef.current) return;
    isRefiningRef.current = true;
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
    } finally {
      isRefiningRef.current = false;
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

  const hasImageAttachments = attachments.some((a) => a.mimeType?.startsWith("image/"));
  const imageUnsupportedByModel = hasImageAttachments && selectedModel === "openai/gpt-oss-20b";

  return (
    <form onSubmit={handleSubmit} className="border-t border-white/[0.08] bg-[#080b11]/90 p-3 backdrop-blur-xl md:p-4">
      <div className="mx-auto max-w-3xl">
        {imageUnsupportedByModel && (
          <div className="mb-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300">
            GPT OSS 20B does not support image attachments — switch to Gemini 3.6 Flash to send images.
          </div>
        )}
        {attachments.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2 items-center">
            {attachments.map((a, idx) => {
              const isImage = a.mimeType?.startsWith("image/");
              if (isImage) {
                return (
                  <div key={a.publicId || idx} className="relative group">
                    <img
                      src={a.url}
                      alt={a.name || "Upload preview"}
                      className="h-14 w-14 rounded-xl object-cover border border-white/10 shadow-sm"
                    />
                    <button
                      type="button"
                      className="absolute -right-1.5 -top-1.5 rounded-full bg-ink-950/90 border border-white/20 p-1 text-ink-300 hover:text-white transition-colors"
                      onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                      title="Remove image"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              }
              return (
                <FileAttachmentCard
                  key={a.publicId || idx}
                  attachment={a}
                  compact
                  onRemove={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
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
              <span className="text-[10px] font-mono text-ink-400 bg-[#0c1017] px-2 py-0.5 rounded border border-white/[0.08]">
                {refinedPreview.split(/\s+/).filter(Boolean).length} words • {refinedPreview.length} chars
              </span>
            </div>
            <div className="max-h-60 sm:max-h-80 overflow-y-auto pr-1 whitespace-pre-wrap text-sm text-ink-100 leading-relaxed font-sans select-text border-y border-white/[0.06] py-2 my-1">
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

        <div className="rounded-2xl border border-white/[0.08] bg-[#0c1017]/95 shadow-2xl p-2.5 backdrop-blur-xl transition-all focus-within:border-indigo-500/40 focus-within:shadow-[0_0_20px_rgba(99,102,241,0.15)]">
          {/* Top row: Textarea */}
          <textarea
            ref={textareaRef}
            className="w-full max-h-40 resize-none bg-transparent px-2.5 py-1 text-sm text-ink-100 outline-none placeholder:text-ink-500 leading-relaxed font-sans"
            rows={1}
            placeholder="Ask anything..."
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onTextChange?.(e.target.value);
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

          {/* Bottom row: Tools & Controls matching Reference Layout */}
          <div className="flex items-center justify-between border-t border-white/[0.04] pt-2 mt-1">
            {/* Left Tools */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Hidden file inputs for Images and Documents (both supporting multi-file selection) */}
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleFilesUpload(e.target.files)}
              />
              <input
                ref={docInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.txt,.md,.xlsx,.xls,.csv,.pptx,.ppt,.js,.jsx,.ts,.tsx,.py,.java,.c,.cpp,.h,.html,.css,.json,.xml,.sql"
                multiple
                className="hidden"
                onChange={(e) => handleFilesUpload(e.target.files)}
              />

              {/* Attach Image button */}
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-400 hover:text-cyan-300 hover:bg-white/[0.06] transition-colors"
                title="Attach image(s)"
                onClick={() => imageInputRef.current?.click()}
                disabled={isUploading || sending}
              >
                {isUploading ? <Spinner className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />}
              </button>

              {/* Attach Document or File button */}
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-400 hover:text-cyan-300 hover:bg-white/[0.06] transition-colors"
                title="Attach document(s) or file(s) (PDF, Word, Excel, PPTX, Code, Text)"
                onClick={() => docInputRef.current?.click()}
                disabled={isUploading || sending}
              >
                <Paperclip className="h-4 w-4" />
              </button>

              {/* AI Prompt Refiner Pill Button */}
              <button
                type="button"
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-all ${
                  text.trim()
                    ? "border-purple-500/30 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20 hover:border-purple-400/50 shadow-[0_0_10px_rgba(168,85,247,0.2)]"
                    : "border-white/[0.06] bg-white/[0.02] text-ink-500 hover:text-ink-400"
                }`}
                title="Refine prompt with AI"
                onClick={handleRefine}
                disabled={enhance.isPending || !text.trim()}
              >
                {enhance.isPending ? <Spinner className="h-3 w-3" /> : <Sparkles className="h-3 w-3 text-purple-400" />}
                <span>AI Prompt Refiner</span>
              </button>

              {/* Microphone Voice Input */}
              <button
                type="button"
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${
                  isListening
                    ? "bg-red-500 text-white shadow-[0_0_12px_rgba(239,68,68,0.6)] animate-pulse"
                    : "text-ink-400 hover:text-cyan-300 hover:bg-white/[0.06]"
                }`}
                title={isListening ? "Listening... click to stop" : "Voice input (Speech to text)"}
                onClick={toggleListening}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </div>

            {/* Right: Model Selector & Send Button */}
            <div className="flex items-center gap-2">
              {/* Model Picker Pill Dropdown */}
              {onModelChange && (
                <div className="relative" ref={modelPickerRef}>
                  <button
                    type="button"
                    onClick={() => setModelPickerOpen((v) => !v)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/[0.08] bg-white/[0.03] text-xs font-medium text-ink-300 hover:text-white hover:bg-white/[0.06] transition-colors"
                  >
                    <span className="truncate max-w-[110px]">
                      {selectedModel === "openai/gpt-oss-20b" ? "GPT OSS 20B" : "Gemini 3.6 Flash"}
                    </span>
                    <ChevronDown className="h-3 w-3 text-ink-400" />
                  </button>

                  {modelPickerOpen && (
                    <div className="absolute bottom-full right-0 mb-2 w-48 rounded-xl border border-white/[0.1] bg-[#0c1017] p-1.5 shadow-2xl backdrop-blur-xl z-50 animate-dropdown">
                      <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                        Select AI Model
                      </div>
                      {[
                        { id: "gemini-3.6-flash", name: "Gemini 3.6 Flash", badge: "Google" },
                        { id: "openai/gpt-oss-20b", name: "GPT OSS 20B", badge: "Groq" },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            onModelChange(m.id);
                            setModelPickerOpen(false);
                          }}
                          className={`flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left ${
                            (selectedModel || "gemini-3.6-flash") === m.id
                              ? "bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 font-medium"
                              : "text-ink-300 hover:bg-white/[0.05] hover:text-white"
                          }`}
                        >
                          <div className="flex flex-col">
                            <span>{m.name}</span>
                            <span className="text-[10px] text-ink-500">{m.badge}</span>
                          </div>
                          {(selectedModel || "gemini-3.6-flash") === m.id && (
                            <Check className="h-3.5 w-3.5 text-indigo-400" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-[0_0_14px_rgba(99,102,241,0.4)] hover:shadow-[0_0_20px_rgba(99,102,241,0.6)] transition-all disabled:opacity-40"
                disabled={sending || isUploading || imageUnsupportedByModel || (!text.trim() && attachments.length === 0)}
              >
                {sending || isUploading ? <Spinner className="h-3.5 w-3.5 !text-white" /> : <Send className="h-3.5 w-3.5" />}
                <span>Send</span>
              </button>
            </div>
          </div>
        </div>
        <p className="mt-1 px-2 text-[10px] text-ink-500 text-right">
          Press Enter to send, Shift+Enter for new line
        </p>
      </div>
    </form>
  );
}

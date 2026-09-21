import { FormEvent, useEffect, useRef, useState } from "react";
import { ImagePlus, Send, Sparkles, X, Mic, MicOff } from "lucide-react";
import { useImageUpload, usePromptEnhancer } from "@/hooks/useUpload";
import { MessageAttachment } from "@/types";
import { Spinner } from "@/components/ui/Spinner";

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
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const upload = useImageUpload();
  const enhance = usePromptEnhancer();

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("voice") === "true") {
      startListening();
    }
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported by your browser. Please use Google Chrome or Microsoft Edge.");
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript) {
          setText((prev) => (prev ? prev + " " + transcript : transcript));
        }
      };

      recognition.onerror = (event: any) => {
        console.warn("Speech recognition error:", event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn("Failed to start speech recognition", err);
      setIsListening(false);
    }
  };

  const toggleListening = () => {
    if (isListening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsListening(false);
    } else {
      startListening();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
    onSend(trimmed, attachments);
    setText("");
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
    if (!text.trim()) return;
    const enhanced = await enhance.mutateAsync(text.trim());
    setRefinedPreview(enhanced);
  };

  const acceptRefined = () => {
    if (!refinedPreview) return;
    setText(refinedPreview);
    setRefinedPreview(null);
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

        {refinedPreview && (
          <div className="panel mb-2 border-nebula-500/40 p-3 shadow-glow-nebula bg-ink-900/80">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-nebula-soft">
              <Sparkles className="h-3.5 w-3.5" /> Prompt Refiner
            </div>
            <p className="max-h-32 overflow-y-auto whitespace-pre-wrap text-sm text-ink-200">{refinedPreview}</p>
            <div className="mt-2.5 flex justify-end gap-2">
              <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => setRefinedPreview(null)}>
                Dismiss
              </button>
              <button type="button" className="btn-primary !py-1 text-xs bg-nebula-600 hover:bg-nebula-500" onClick={acceptRefined}>
                Use This
              </button>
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
            className="max-h-40 flex-1 resize-none bg-transparent px-1 py-1.5 text-sm text-ink-100 outline-none placeholder:text-ink-500"
            rows={1}
            placeholder="Message Nexus…"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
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

import { useEffect, useRef, useState } from "react";
import { Loader2, Send, MessageCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/providers/trpc";

/** Fenêtre de chat temps réel (rafraîchie toutes les 3 s) avec un utilisateur. */
export default function ChatDialog({
  withUserId,
  withName,
  open,
  onClose,
}: {
  withUserId: number | null;
  withName: string;
  open: boolean;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = trpc.chat.conversation.useQuery(
    { withUserId: withUserId ?? 0 },
    { enabled: open && withUserId !== null, refetchInterval: 3000 },
  );

  const send = trpc.chat.send.useMutation({
    onSuccess: () => {
      setText("");
      utils.chat.conversation.invalidate();
      utils.chat.conversations.invalidate();
    },
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [data?.messages.length]);

  const submit = () => {
    if (!withUserId || !text.trim()) return;
    send.mutate({ recipientId: withUserId, body: text.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-3xl max-w-md p-0 overflow-hidden">
        <DialogHeader className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-[#00C853]" />
            {data?.withName ?? withName}
          </DialogTitle>
        </DialogHeader>

        <div className="h-80 overflow-y-auto px-4 py-3 space-y-2 bg-slate-50 dark:bg-slate-900/50">
          {isLoading && (
            <div className="h-full grid place-items-center">
              <Loader2 className="h-6 w-6 animate-spin text-[#00C853]" />
            </div>
          )}
          {!isLoading && !data?.messages.length && (
            <p className="text-center text-sm text-slate-500 pt-24">
              Démarrez la conversation 👋
            </p>
          )}
          {data?.messages.map((m) => {
            const mine = m.senderId !== withUserId;
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${
                    mine
                      ? "bg-[#00C853] text-white rounded-br-md"
                      : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-bl-md"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p className={`text-[10px] mt-0.5 ${mine ? "text-white/70" : "text-slate-400"}`}>
                    {new Date(m.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        <div className="flex gap-2 p-3 border-t border-slate-100 dark:border-slate-800">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="Écrivez votre message…"
            className="h-11 rounded-xl"
            maxLength={1000}
          />
          <Button
            size="icon"
            className="h-11 w-11 rounded-xl bg-[#00C853] hover:bg-[#00A344] text-white shrink-0"
            disabled={send.isPending || !text.trim()}
            onClick={submit}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

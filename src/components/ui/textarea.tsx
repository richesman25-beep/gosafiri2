import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn("min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2", className)} {...props} />;
}

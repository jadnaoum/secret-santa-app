import * as React from "react"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-[8px] border text-sm text-white transition-[color,box-shadow] outline-none disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "bg-[rgba(184,208,240,0.10)] border-[rgba(184,208,240,0.14)] px-3 py-[10px]",
        "placeholder:text-[rgba(184,208,240,0.25)]",
        "focus-visible:border-[rgba(184,208,240,0.4)] focus-visible:ring-2 focus-visible:ring-[rgba(184,208,240,0.15)]",
        "file:text-[#B8D0F0] file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium",
        className
      )}
      {...props}
    />
  )
}

export { Input }

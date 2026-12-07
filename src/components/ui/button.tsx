import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-sm font-bold transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
  {
    variants: {
      variant: {
        // Primary: green gradient
        default:
          "bg-gradient-to-br from-[#1E3A6A] to-[#2A4B85] border border-[rgba(184,208,240,0.15)] text-[#B8D0F0] hover:opacity-90",
        // Danger/Action: red rgba (for destructive or alert actions)
        destructive:
          "bg-[rgba(232,93,93,0.12)] border border-[rgba(232,93,93,0.2)] rounded-[12px] text-[#FF8A8A] hover:bg-[rgba(232,93,93,0.18)]",
        // Secondary/Ghost: sage transparent (Copy link, Resend, etc)
        outline:
          "bg-[rgba(184,208,240,0.10)] border border-[rgba(184,208,240,0.14)] rounded-[8px] text-[rgba(184,208,240,0.6)] text-xs font-medium hover:bg-[rgba(184,208,240,0.15)]",
        secondary:
          "bg-[rgba(184,208,240,0.10)] border border-[rgba(184,208,240,0.14)] rounded-[8px] text-[rgba(184,208,240,0.6)] text-xs font-medium hover:bg-[rgba(184,208,240,0.15)]",
        ghost:
          "text-[rgba(184,208,240,0.6)] hover:bg-[rgba(184,208,240,0.08)] hover:text-[#B8D0F0]",
        link: "text-[#B8D0F0] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }

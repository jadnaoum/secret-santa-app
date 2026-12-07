import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full border px-3 py-[3px] text-[11px] font-bold tracking-[0.3px] w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none transition-[color,box-shadow] overflow-hidden",
  {
    variants: {
      variant: {
        // Active / Complete — green
        default:
          "bg-[rgba(107,203,119,0.12)] border-[rgba(107,203,119,0.3)] text-[#6BCB77]",
        // In Progress — gold
        warning:
          "bg-[rgba(255,217,61,0.10)] border-[rgba(255,217,61,0.3)] text-[#FFD93D]",
        // Not Done / muted
        secondary:
          "bg-[rgba(184,208,240,0.05)] border-[rgba(184,208,240,0.15)] text-[rgba(184,208,240,0.25)]",
        // Destructive / error
        destructive:
          "bg-[rgba(232,93,93,0.12)] border-[rgba(232,93,93,0.3)] text-[#FF8A8A]",
        outline:
          "border-[rgba(184,208,240,0.2)] text-[rgba(184,208,240,0.6)]",
        ghost: "border-transparent text-[rgba(184,208,240,0.4)]",
        link: "border-transparent text-[#B8D0F0] underline-offset-4 [a&]:hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }

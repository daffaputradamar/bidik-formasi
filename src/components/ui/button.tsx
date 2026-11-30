import type { ComponentProps } from "react"
import { Button as TombolDasar } from "@ui-sdk/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-transparent text-sm font-semibold whitespace-nowrap transition-colors select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        outline: "border-control-edge bg-card text-foreground hover:bg-muted",
        ghost: "bg-transparent text-foreground hover:bg-muted",
        // A button that only wraps content, like a whole card: no chrome of its own.
        plain:
          "h-auto justify-start rounded-none bg-transparent p-0 text-left font-normal whitespace-normal text-foreground",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-9 px-3",
        lg: "h-12 px-5 text-base",
        icon: "size-10 p-0",
        "icon-sm": "size-9 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
)

type Props = Omit<ComponentProps<typeof TombolDasar>, "className"> &
  VariantProps<typeof buttonVariants> & { className?: string }

function Button({ className, variant, size, ...props }: Props) {
  return (
    <TombolDasar
      className={cn(buttonVariants({ variant, size: variant === "plain" ? null : size }), className)}
      {...props}
    />
  )
}

export { Button, buttonVariants }

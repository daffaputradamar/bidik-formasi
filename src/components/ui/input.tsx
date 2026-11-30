import type { ComponentProps } from "react"
import { Input as InputDasar } from "@ui-sdk/react/input"
import { cn } from "@/lib/utils"

type Props = Omit<ComponentProps<typeof InputDasar>, "className"> & { className?: string }

function Input({ className, ...props }: Props) {
  return <InputDasar className={cn("h-11 w-full min-w-0 px-3.5", className)} {...props} />
}

export { Input }

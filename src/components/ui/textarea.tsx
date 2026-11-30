import type { ComponentProps } from "react"
import { Textarea as TextareaDasar } from "@ui-sdk/react/textarea"
import { cn } from "@/lib/utils"

type Props = Omit<ComponentProps<typeof TextareaDasar>, "className"> & { className?: string }

function Textarea({ className, ...props }: Props) {
  return <TextareaDasar className={cn("w-full px-3.5 py-2.5", className)} {...props} />
}

export { Textarea }

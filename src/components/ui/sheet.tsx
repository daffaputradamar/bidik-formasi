"use client"

import type { ComponentProps, ReactNode } from "react"
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ui-sdk/react/drawer"
import { XIcon } from "@phosphor-icons/react"
import { cn } from "@/lib/utils"

/** A side panel over the page. `side` picks the edge it slides in from. */
function Sheet({ side = "right", ...props }: ComponentProps<typeof Drawer>) {
  return <Drawer side={side} {...props} />
}

function SheetContent({
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof DrawerContent>, "className" | "children"> & { className?: string; children?: ReactNode }) {
  return (
    <>
      <DrawerBackdrop className="bg-black/30" />
      <DrawerContent
        className={cn(
          "flex h-dvh w-full flex-col border-0 bg-popover p-0 text-sm text-popover-foreground shadow-xl sm:max-w-md",
          className,
        )}
        {...props}
      >
        {children}
        <DrawerClose
          aria-label="Tutup"
          className="absolute top-3 right-3 size-9 rounded-full border-0 bg-transparent p-0 hover:bg-muted"
        >
          <XIcon aria-hidden="true" className="size-4" />
        </DrawerClose>
      </DrawerContent>
    </>
  )
}

function SheetHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1 p-4", className)} {...props} />
}

function SheetTitle({
  className,
  ...props
}: Omit<ComponentProps<typeof DrawerTitle>, "className"> & { className?: string }) {
  return <DrawerTitle className={cn("font-heading text-lg font-bold", className)} {...props} />
}

function SheetDescription({
  className,
  ...props
}: Omit<ComponentProps<typeof DrawerDescription>, "className"> & { className?: string }) {
  return <DrawerDescription className={cn("text-sm text-muted-foreground", className)} {...props} />
}

export { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription }

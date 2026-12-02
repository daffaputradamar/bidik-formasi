"use client"

import { useState } from "react"
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  createConfirm,
} from "@ui-sdk/react/alert-dialog"
import { buttonVariants } from "./button"
import { cn } from "@/lib/utils"

export interface Pertanyaan {
  judul: string
  keterangan: string
  /** Teks tombol setuju, mis. "Hapus". */
  setuju: string
  batal?: string
  /** Tombol setuju berwarna merah untuk tindakan yang tidak bisa dibatalkan. */
  bahaya?: boolean
}

/**
 * Pengganti `window.confirm` yang mengikuti tampilan aplikasi.
 * `const [tanya, dialog] = useKonfirmasi()`, render `dialog`, lalu `if (await tanya({...}))`.
 */
export function useKonfirmasi() {
  const [tanya] = useState(() => createConfirm<Pertanyaan>())
  const dialog = (
    <AlertDialog controller={tanya.controller}>
      <AlertDialogBackdrop className="bg-black/40" />
      <AlertDialogContent<Pertanyaan> className="w-[calc(100vw-2rem)] max-w-md rounded-2xl border bg-popover p-6 text-popover-foreground shadow-xl">
        {(state) =>
          state.payload && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <AlertDialogTitle className="font-heading text-lg font-bold">{state.payload.judul}</AlertDialogTitle>
                <AlertDialogDescription className="text-sm text-muted-foreground">
                  {state.payload.keterangan}
                </AlertDialogDescription>
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <AlertDialogClose className={cn(buttonVariants({ variant: "outline" }))}>
                  {state.payload.batal ?? "Batal"}
                </AlertDialogClose>
                <AlertDialogClose
                  value="confirm"
                  className={cn(
                    buttonVariants(),
                    state.payload.bahaya && "bg-destructive text-white hover:bg-destructive/85",
                  )}
                >
                  {state.payload.setuju}
                </AlertDialogClose>
              </div>
            </div>
          )
        }
      </AlertDialogContent>
    </AlertDialog>
  )
  return [tanya, dialog] as const
}

import { ArrowSquareOutIcon } from "@phosphor-icons/react"
import type { Tautan } from "@/lib/ai/peristiwa"
import { cn } from "@/lib/utils"

/** Daftar sumber bertaut di bawah jawaban AI atau pembahasan soal. */
export function DaftarSumber({ judul, tautan, className }: { judul: string; tautan: Tautan[]; className?: string }) {
  return (
    <section aria-label={judul} className={cn("flex flex-col gap-1 text-xs", className)}>
      <p className="font-semibold">{judul}</p>
      <ol className="flex flex-col gap-1">
        {tautan.map((t, i) => (
          <li key={t.url + i} className="flex gap-1.5">
            <span className="tabular-nums text-muted-foreground">[{i + 1}]</span>
            <a href={t.url} target="_blank" rel="noreferrer" className="text-primary underline-offset-2 hover:underline">
              {t.judul} <ArrowSquareOutIcon weight="bold" className="inline size-3 align-[-1px]" />
            </a>
          </li>
        ))}
      </ol>
    </section>
  )
}

import { CrosshairIcon } from "@phosphor-icons/react/dist/ssr"

export function Merek() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <CrosshairIcon weight="duotone" className="size-6" />
      </span>
      <div>
        <p className="font-heading text-xl leading-none font-extrabold tracking-tight">Bidik Formasi</p>
        <p className="mt-1 text-xs text-muted-foreground">Seleksi CASN 2026</p>
      </div>
    </div>
  )
}

import { SignIn } from "@clerk/nextjs"

export default function Page() {
  // Selalu tampilkan pemilih akun Google; kalau tidak, Google diam-diam memakai akun yang sedang aktif di browser.
  return <SignIn oidcPrompt="select_account" />
}

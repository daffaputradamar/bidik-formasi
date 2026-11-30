import { auth } from "@clerk/nextjs/server"
import { SscasnApp } from "@/components/sscasn-app"
import { Sambutan } from "@/components/sambutan"

export default async function Page() {
  const { userId } = await auth()
  return userId ? <SscasnApp userId={userId} /> : <Sambutan />
}

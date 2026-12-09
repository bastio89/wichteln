import type { Metadata } from "next";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = { title: "Konto anlegen" };

export default async function Page({ searchParams }: { searchParams: Promise<{ weiter?: string }> }) {
  const { weiter } = await searchParams;
  const next = weiter?.startsWith("/") && !weiter.startsWith("//") ? weiter : "/konto";
  return (
    <div className="mx-auto mt-6 max-w-md card">
      <RegisterForm next={next} />
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccount } from "@/lib/auth";
import { organizerAccess } from "@/lib/orga";
import { groupDancers } from "@/lib/dance";
import { ThemeSetter } from "@/components/ThemeSetter";
import { ElfDance } from "@/components/dance/ElfDance";

export const metadata: Metadata = { title: "Wichtel-Tanz" };

export default async function OrgaDancePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const account = await requireAccount(`/gruppen/${id}/tanz`);
  const access = await organizerAccess(id, account.id);
  if (!access) notFound();
  const { group } = access;
  const dancers = await groupDancers(group.id);

  return (
    <div className="mt-2 space-y-5">
      <ThemeSetter theme={group.theme} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-accent">{group.name}</p>
          <h1 className="font-display text-4xl font-bold sm:text-5xl">💃 Wichtel-Tanz</h1>
        </div>
        <Link href={`/gruppen/${id}`} className="btn btn-ghost-dark btn-sm">
          ← Zurück
        </Link>
      </div>
      <ElfDance title={group.name} dancers={dancers} />
    </div>
  );
}

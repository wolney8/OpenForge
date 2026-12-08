import { notFound, redirect } from "next/navigation";
import { FtpPrizeWorkspace } from "@/components/ftp-prize-workspace";
import { getProfile } from "@/lib/tracker-data";

export default async function FtpPrizesPage({ params, searchParams }: {
  params: Promise<{ profileId: string }>;
  searchParams: Promise<{ record?: string }>;
}) {
  if (process.env.NEXT_PUBLIC_OPENFORGE_FTP_PRIZES_ENABLED !== "true") redirect("/opportunities");
  const { profileId } = await params;
  const profile = await getProfile(profileId);
  if (!profile) notFound();
  const { record } = await searchParams;
  return <main className="page-shell stack" data-pd-id="ftp-prizes.page">
    <FtpPrizeWorkspace initialRecordId={record} profileId={profileId} profileName={profile.displayName} />
  </main>;
}

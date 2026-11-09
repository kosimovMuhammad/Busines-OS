import { redirect } from "@/i18n/navigation";

// Profile lives at /settings/profile. This route only keeps old links and
// bookmarks working.
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: "/settings/profile", locale });
}

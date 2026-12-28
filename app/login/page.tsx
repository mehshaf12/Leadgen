import AuthExperience from "@/components/auth/auth-experience";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ chat?: string }> }) {
  return <AuthExperience mode="login" openChat={(await searchParams).chat === "1"} />;
}

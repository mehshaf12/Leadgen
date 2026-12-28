import AuthExperience from "@/components/auth/auth-experience";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ chat?: string }> }) {
  return <AuthExperience mode="register" openChat={(await searchParams).chat === "1"} />;
}

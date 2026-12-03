import type { Metadata } from "next";

import { auth } from "@/auth";
import { NavBar } from "@/components/marketing/nav-bar";
import { AboutMe } from "@/components/marketing/about-me";

export const metadata: Metadata = {
  title: "About me | LeadGen",
  description:
    "Mehshaf Kamran, a software engineering student building full-stack apps, and the story behind LeadGen.",
};

export default async function AboutPage() {
  const session = await auth();

  return (
    <>
      {/* The same navbar as the homepage */}
      <NavBar isAuthenticated={Boolean(session?.user)} />
      <AboutMe />
    </>
  );
}
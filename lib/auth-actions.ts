"use server";

import { signOut } from "@/auth";

// Signs the user out on the server and sends them to the home page.
// This replaces the client-side signOut() from next-auth/react, which asks
// /api/auth/signout for JSON and breaks if it gets a web page back instead.
export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
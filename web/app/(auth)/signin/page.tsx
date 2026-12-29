"use client";

import React from "react";
import { SignIn } from "@clerk/clerk-react";
import { useSearchParams } from "next/navigation";

export default function Login() {
  const redirectUrl = useSearchParams().get("redirectUrl");
  const withRedirect = redirectUrl
    ? `/process-auth?redirectUrl=${encodeURIComponent(redirectUrl)}`
    : "/process-auth";

  return (
    <div className="main-container flex justify-center p-16 max-xs:p-4">
      <SignIn afterSignUpUrl={withRedirect} afterSignInUrl={withRedirect} />
    </div>
  );
}

"use client";

import React from "react";
import { SignIn } from "@clerk/clerk-react";

type LoginProps = {
  searchParams: Promise<{ redirectUrl?: string }>;
};

export default function Login({ searchParams }: LoginProps) {
  const { redirectUrl } = React.use(searchParams);
  let withRedirect = "/process-auth";
  if (redirectUrl) {
    withRedirect += `?redirectUrl=${redirectUrl}`;
  } else {
    redirectUrl;
  }

  return (
    <div className="main-container flex justify-center p-16 max-xs:p-4">
      <SignIn afterSignUpUrl={withRedirect} afterSignInUrl={withRedirect} />
    </div>
  );
}

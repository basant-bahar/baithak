"use client";

import { useEffect, useState } from "react";

function identity(role) {
  return {
    id: "user_" + role,
    publicMetadata: { role },
    emailAddresses: [{ emailAddress: role + "@example.test" }],
  };
}

const admin = identity("admin");
const member = identity("member");
function currentUser() {
  if (localStorage.getItem("signedOut")) return null;
  return localStorage.getItem("member") ? member : admin;
}

const auth = {
  async getToken() {
    const user = currentUser();
    if (!user) return null;
    const response = await fetch("/test-session/" + user.publicMetadata.role);
    return response.text();
  },
};

export const useAuth = () => auth;
export const useUser = () => {
  const user = currentUser();
  return { isSignedIn: !!user, isLoaded: true, user };
};
export const ClerkProvider = ({ children }) => children;
export function ClerkLoaded({ children }) {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => setLoaded(true), []);
  return loaded ? children : null;
}
export const SignIn = ({ afterSignInUrl }) => (
  <><h1>Sign in</h1><a href={afterSignInUrl}>Continue sign in</a></>
);
export const SignUp = ({ afterSignUpUrl }) => (
  <><h1>Sign up</h1><a href={afterSignUpUrl}>Continue sign up</a></>
);
export const UserButton = () => <button>Test account</button>;

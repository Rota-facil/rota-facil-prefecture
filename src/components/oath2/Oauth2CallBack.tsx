"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/hooks/auth/UseAuth";

export default function Oauth2CallBack() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const accessToken = searchParams.get("token");

  useEffect(() => {
    if (accessToken === null) {
      router.replace("/login");
      return;
    }

    login(accessToken);
    router.replace("/home");
  }, [accessToken, login, router]);

  return <p>Autenticando...</p>;
}

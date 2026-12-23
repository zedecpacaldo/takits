"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";

// Old links pointed at /wedding?slug=...; the wedding now lives at the site root.
function RedirectToHome() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const page = searchParams.get("page");
    window.location.replace(page ? `/?page=${encodeURIComponent(page)}` : "/");
  }, [searchParams]);

  return null;
}

export default function WeddingRedirectPage() {
  return (
    <Suspense fallback={null}>
      <RedirectToHome />
    </Suspense>
  );
}

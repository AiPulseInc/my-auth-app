// app/dashboard/page.tsx
"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function DashboardPage() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const [isLoaded, setIsLoaded] = useState(false);
  const [currentCredits, setCurrentCredits] = useState<number | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
    setIsLoaded(true);
  }, [status, router]);

  useEffect(() => {
    // Fetch fresh user data when component mounts
    if (session?.user) {
      fetchFreshUserData();
    }
  }, [session?.user?.id]);

  async function fetchFreshUserData() {
    try {
      const WORKER_API_URL =
        process.env.NEXT_PUBLIC_WORKER_API_URL || "http://localhost:8787";

      // @ts-ignore
      const token = session?.token || session?.accessToken;

      if (!token) return;

      const response = await fetch(`${WORKER_API_URL}/api/auth/verify`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.user) {
          // Update local state with fresh credits
          setCurrentCredits(data.user.credits);
        }
      }
    } catch (err) {
      console.error("Failed to fetch fresh user data:", err);
    }
  }

  // Don't render anything until we've checked the session
  if (!isLoaded) {
    return null;
  }

  // Show loading state while checking authentication
  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl">Loading...</div>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <div className="px-4 py-6">
      <h1 className="text-4xl font-bold mb-4">Dashboard</h1>
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-2xl font-semibold mb-4">
          Welcome{session.user?.name ? `, ${session.user.name}` : ""}!
        </h2>
        <div className="mt-4 space-y-3">
          {session.user?.email && (
            <p className="text-gray-600">
              <span className="font-medium">Email:</span> {session.user.email}
            </p>
          )}
          {/* @ts-ignore */}
          {session.user?.role && (
            <p className="text-gray-600">
              <span className="font-medium">Role:</span>{" "}
              <span className="capitalize">
                {/* @ts-ignore */}
                {session.user.role}
              </span>
            </p>
          )}
          {/* @ts-ignore */}
          {session.user?.status && (
            <p className="text-gray-600">
              <span className="font-medium">Account Status:</span>{" "}
              <span
                className={`inline-block px-2 py-1 text-xs rounded-full ${
                  /* @ts-ignore */
                  session.user.status === "active"
                    ? "bg-green-100 text-green-800"
                    : /* @ts-ignore */
                    session.user.status === "pending"
                    ? "bg-yellow-100 text-yellow-800"
                    : "bg-gray-100 text-gray-800"
                }`}
              >
                {/* @ts-ignore */}
                {session.user.status}
              </span>
            </p>
          )}
          {/* @ts-ignore */}
          {typeof (currentCredits ?? session.user?.credits) === "number" && (
            <p className="text-gray-600">
              <span className="font-medium">Credits:</span>{" "}
              <span className="text-lg font-bold text-indigo-600">
                {currentCredits ?? session.user?.credits}
              </span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

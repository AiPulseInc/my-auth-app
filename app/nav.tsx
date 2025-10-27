// app/nav.tsx
"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";

export function Navigation() {
  const { data: session, status } = useSession();
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Don't render anything until after mounting to prevent hydration mismatch
  if (!mounted) {
    return (
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <Link href="/" className="text-xl font-bold">
              Your Logo
            </Link>
          </div>
        </div>
      </nav>
    );
  }

  return (
    <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex justify-between h-16">
        <div className="flex items-center">
          <Link href="/" className="text-xl font-bold">
            Your Logo
          </Link>
          <div className="ml-10 flex space-x-4">
            <Link
              href="/"
              className={`text-gray-700 hover:text-gray-900 pb-1 ${
                pathname === "/" ? "border-b-2 border-indigo-600 font-medium" : ""
              }`}
            >
              Home
            </Link>
            <Link
              href="/about"
              className={`text-gray-700 hover:text-gray-900 pb-1 ${
                pathname === "/about" ? "border-b-2 border-indigo-600 font-medium" : ""
              }`}
            >
              About
            </Link>
            {session && (
              <>
                <Link
                  href="/dashboard"
                  className={`text-gray-700 hover:text-gray-900 pb-1 ${
                    pathname === "/dashboard" ? "border-b-2 border-indigo-600 font-medium" : ""
                  }`}
                >
                  Dashboard
                </Link>
                {/* @ts-ignore */}
                {session.user?.role === "admin" && (
                  <Link
                    href="/dashboard/admin"
                    className={`text-indigo-700 hover:text-indigo-900 pb-1 ${
                      pathname === "/dashboard/admin" ? "border-b-2 border-indigo-600 font-semibold" : "font-semibold"
                    }`}
                  >
                    Admin
                  </Link>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {status === "authenticated" ? (
            <div className="flex items-center space-x-4">
              <span className="text-gray-700">
                Welcome{session.user?.name ? `, ${session.user.name}` : ""}
              </span>
              <button
                onClick={async () => {
                  await signOut({ callbackUrl: "/" });
                }}
                className="text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 px-4 py-2 rounded-md"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex items-center space-x-4">
              <Link
                href="/login"
                className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 px-4 py-2 rounded-md"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

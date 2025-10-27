// app/api/auth/[...nextauth]/route.ts
import NextAuth, { DefaultSession, NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

declare module "next-auth" {
  interface Session extends DefaultSession {
    user: {
      id: string;
      email: string;
      name: string;
      role: string;
      status: string;
      credits: number;
    } & DefaultSession["user"];
    token?: string;
  }
  interface User {
    id: string;
    email: string;
    name: string;
    role: string;
    status: string;
    credits: number;
    token: string;
  }
}

// Cloudflare Workers API URL
const WORKER_API_URL = process.env.NEXT_PUBLIC_WORKER_API_URL || "http://localhost:8787";

const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Missing credentials");
        }

        try {
          // Call Cloudflare Workers login endpoint
          const response = await fetch(`${WORKER_API_URL}/api/auth/login`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              email: credentials.email,
              password: credentials.password,
            }),
          });

          if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || "Authentication failed");
          }

          const data = await response.json();

          if (!data.success || !data.user) {
            throw new Error("Invalid response from authentication service");
          }

          // Return user data for NextAuth session (including token from worker)
          return {
            id: data.user.id,
            name: data.user.name,
            email: data.user.email,
            role: data.user.role || "user",
            status: data.user.status || "pending",
            credits: data.user.credits || 0,
            token: data.token,
          };
        } catch (error) {
          console.error("Authentication error:", error);
          throw new Error(error instanceof Error ? error.message : "Authentication failed");
        }
      },
    }),
  ],
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.role = user.role;
        token.status = user.status;
        token.credits = user.credits;
        token.workerToken = user.token;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.email = token.email as string;
        session.user.role = token.role as string;
        session.user.status = token.status as string;
        session.user.credits = token.credits as number;
        session.token = token.workerToken as string;
      }
      return session;
    },
  },
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };

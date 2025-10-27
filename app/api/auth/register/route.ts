// app/api/auth/register/route.ts
import { NextResponse } from "next/server";

// Cloudflare Workers API URL
const WORKER_API_URL = process.env.NEXT_PUBLIC_WORKER_API_URL || "http://localhost:8787";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, password } = body;

    // Basic validation
    if (!name || !email || !password) {
      return NextResponse.json(
        { message: "Missing required fields" },
        { status: 400 }
      );
    }

    // Forward registration request to Cloudflare Workers
    const response = await fetch(`${WORKER_API_URL}/api/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name, email, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { message: data.error || "Registration failed" },
        { status: response.status }
      );
    }

    return NextResponse.json(
      { message: data.message || "User registered successfully" },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}

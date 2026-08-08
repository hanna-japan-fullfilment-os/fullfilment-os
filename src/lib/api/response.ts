import { NextResponse } from "next/server";

/**
 * Every /api/v1/ response uses this shape, success or failure — so any
 * client (web, iOS, Android, a partner's backend) can parse responses
 * identically regardless of which endpoint it called.
 */
export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

export interface ApiErrorBody {
  message: string;
  code?: string;
}

export function apiError(message: string, status = 400, code?: string) {
  return NextResponse.json({ data: null, error: { message, code } satisfies ApiErrorBody }, { status });
}

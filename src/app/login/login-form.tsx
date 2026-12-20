"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { signInAction, type AuthActionState } from "@/actions/auth";
import { siteConfig } from "@/lib/site";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const initialState: AuthActionState = {};

export function LoginForm({ nextPath, initialError }: { nextPath?: string; initialError?: string }) {
  const [state, formAction, pending] = useActionState(signInAction, initialState);
  const errorMessage = state.error ?? initialError;

  return (
    <Card className="w-full max-w-md border-slate-200 dark:border-slate-800">
      <CardHeader className="space-y-2 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/inibaru.png"
          alt={`Logo ${siteConfig.name}`}
          className="mx-auto h-14 w-14 rounded-xl object-contain"
        />
        <CardTitle className="text-2xl">{siteConfig.name} ERP</CardTitle>
        <CardDescription>Masuk sebagai Admin atau Super Admin untuk mengelola perguruan.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          {nextPath && <input type="hidden" name="next" value={nextPath} />}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="pointer-events-none fixed -left-[9999px] h-0 w-0 opacity-0"
          />

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300"
            >
              {errorMessage}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="admin@walethitam.id"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              required
            />
          </div>

          <Button type="submit" variant="crimson" className="w-full" disabled={pending}>
            {pending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Memproses...
              </>
            ) : (
              "Masuk ke Dashboard"
            )}
          </Button>
        </form>

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Kembali ke Portal Publik
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

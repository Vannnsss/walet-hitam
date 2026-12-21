import { LoginForm } from "./login-form";

export const metadata = {
  title: "Login Admin",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const initialError =
    params.error === "unauthorized"
      ? "Akun Anda tidak memiliki izin admin atau sedang dinonaktifkan."
      : params.error === "branch_inactive"
        ? "Akun Web Admin ini belum terhubung ke cabang aktif. Hubungi Super Admin."
        : undefined;

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070709] px-4 py-12">
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none absolute -top-24 left-1/4 h-80 w-80 rounded-full bg-[#ff6363]/20 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="animate-float-slower pointer-events-none absolute -bottom-24 right-1/4 h-80 w-80 rounded-full bg-amber-500/15 blur-[120px]"
      />
      <div className="relative z-10 w-full max-w-md">
        <LoginForm nextPath={params.next} initialError={initialError} />
      </div>
    </main>
  );
}

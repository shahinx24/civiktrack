import Link from "next/link";
import LoginForm from "@/features/auth/components/LoginForm";

// LOGIN PAGE
export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">

        <div className="mb-8 text-center">
          <Link
            href="/"
            className="text-2xl font-bold text-slate-800"
          >
            CivicTrack
          </Link>

          <h1 className="mt-6 text-2xl font-bold text-slate-800">
            Welcome Back
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Sign in to continue to your CivicTrack account.
          </p>
        </div>

        <LoginForm />

        <p className="mt-6 text-center text-sm text-gray-500">
           {" Don't have an account? "}
          <Link
            href="/auth/register"
            className="font-semibold text-teal-700 hover:underline"
          >
            Create an account
          </Link>
        </p>

      </div>
    </main>
  );
}

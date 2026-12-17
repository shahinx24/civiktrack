import { Suspense } from "react";
import AuthLayout from "@/features/auth/components/AuthLayout";
import LoginForm from "@/features/auth/components/LoginForm";

export default function LoginPage() {
  return (
    <AuthLayout
      title="Welcome Back"
      subtitle="Sign in to continue to your CivicTrack account."
    >
      <Suspense
        fallback={
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading sign-in form...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}

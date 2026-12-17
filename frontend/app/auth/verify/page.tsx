import AuthLayout from "@/features/auth/components/AuthLayout";
import VerificationForm from "@/features/auth/components/VerificationForm";

export default function VerifyPage() {
  return (
    <AuthLayout
      title="Verify your account"
      subtitle="Confirm the email address and phone number used for your account."
    >
      <VerificationForm />
    </AuthLayout>
  );
}

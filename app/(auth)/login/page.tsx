import { AuthForm } from "@/components/auth-form";

export default function LoginPage() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md items-center px-4">
      <AuthForm mode="login" />
    </div>
  );
}

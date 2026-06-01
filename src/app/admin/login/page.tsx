import { Suspense } from "react";
import LoginForm from "./login-form";

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-bold text-center mb-8">Admin Login</h1>
        <Suspense fallback={<div className="text-center text-stone-400">Loading...</div>}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
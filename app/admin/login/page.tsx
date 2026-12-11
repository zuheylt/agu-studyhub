import { Suspense } from "react";
import { SignInForm } from "@/components/SignInForm";

export default async function LoginPage(props: PageProps<"/admin/login">) {
  return (
    <div className="mx-auto max-w-md rounded-lg border border-stone-200 bg-white p-6 sm:p-8">
      <h1 className="text-2xl font-bold text-stone-900">Sign in to the admin panel</h1>
      <p className="mt-2 text-sm text-stone-700">
        For the StudyHub team. We email you a one-time code; no password needed.
      </p>
      <Suspense>
        <LinkError searchParams={props.searchParams} />
      </Suspense>
      <SignInForm audience="admin" next="/admin" />
    </div>
  );
}

async function LinkError({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const { error } = await searchParams;
  if (!error) return null;
  return (
    <p role="alert" className="mt-4 rounded-md bg-crimson-50 p-3 text-sm font-medium text-crimson-800">
      That sign-in link did not work (it may have expired or been opened in another browser). Request a new code
      below.
    </p>
  );
}

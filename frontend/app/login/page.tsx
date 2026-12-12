
import AuthForm from "@/features/auth/AuthForm";

interface LoginPageProps {

    searchParams: Promise<{
        next?: string;
        email?: string;
        registered?: string;
    }>;

}


export default async function LoginPage({
    searchParams,
}: LoginPageProps) {

    const params = await searchParams;

    return (

        <AuthForm

            next={
                typeof params.next === "string"
                    ? params.next
                    : undefined
            }

            initialEmail={
                typeof params.email === "string"
                    ? params.email
                    : ""
            }

            registered={
                params.registered === "true"
            }

        />

    );
}

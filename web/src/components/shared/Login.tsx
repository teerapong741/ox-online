export default function Login() {
  const api = process.env.NEXT_PUBLIC_API_BASE!;
  return (
    <a href={`${api}/auth/login`} className="underline">Login with Google</a>
  );
}
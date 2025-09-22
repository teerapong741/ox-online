'use client';
export function LogoutBtn() {
  const onLogout = async () => {
    const api = process.env.NEXT_PUBLIC_API_BASE!;
    
    await fetch(`${api}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
    location.reload();
  };

  return <button onClick={onLogout} className="underline">Logout</button>;
}
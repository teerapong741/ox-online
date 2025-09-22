'use client';
import { useEffect, useState } from 'react';

export default function HealthComponent() {
  const [text, setText] = useState('checking...');

  async function callHealthCheck() {
    try {
      const base = process.env.NEXT_PUBLIC_API_BASE!;
      const response = await fetch(`${base}/health`, { credentials: 'include' });
      if (!response.ok) {
        throw new Error('Failed');
      }

      const data = await response.json();
      setText(`${data.status} @ ${data.time}`);
    } catch (error: any) {
      setText('Failed');
    }
  }

  useEffect(() => {
    callHealthCheck();
  }, []);

  return <p className="mt-4 text-sm text-gray-700">API Health: {text}</p>;
}
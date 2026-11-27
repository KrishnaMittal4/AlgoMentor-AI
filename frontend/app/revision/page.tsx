'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function RevisionRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/progress?tab=revision');
  }, [router]);

  return (
    <div className="page-container" style={{ padding: 40, textAlign: 'center' }}>
      <p style={{ color: '#8e98ae' }}>Loading Revision Schedule...</p>
    </div>
  );
}

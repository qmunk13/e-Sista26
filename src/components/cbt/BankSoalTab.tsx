import React, { useCallback, useState } from 'react';
import { BankSoalPage } from '../sista-cbt/admin/BankSoalPage';
import { ToastStack, type ToastMessage } from '../sista-cbt/SharedUI';

export default function BankSoalTab({ initialExamId }: { initialExamId?: string }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return (
    <div className="space-y-4">
      <BankSoalPage initialExamId={initialExamId} notify={notify} />
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((p) => p.filter((x) => x.id !== id))}
      />
    </div>
  );
}

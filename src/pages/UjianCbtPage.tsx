import React from 'react';
import { SistakuCbtModule } from '../components/sista-cbt/SistakuCbtModule';

interface UjianCbtPageProps {
  initialSubTab?: string;
}

export default function UjianCbtPage({ initialSubTab }: UjianCbtPageProps) {
  return <SistakuCbtModule initialSubTab={initialSubTab} />;
}

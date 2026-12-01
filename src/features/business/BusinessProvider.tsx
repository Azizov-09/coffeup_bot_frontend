import type { ReactNode } from 'react';
import { businessGateway, type BusinessGateway } from './model';
import { BusinessContext } from './businessContext';

export function BusinessProvider({
  children,
  gateway = businessGateway,
}: {
  children: ReactNode;
  gateway?: BusinessGateway;
}) {
  return <BusinessContext.Provider value={gateway}>{children}</BusinessContext.Provider>;
}

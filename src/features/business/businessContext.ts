import { createContext, useContext } from 'react';
import { businessGateway, type BusinessGateway } from './model';

export const BusinessContext = createContext<BusinessGateway>(businessGateway);

export function useBusiness(): BusinessGateway {
  return useContext(BusinessContext);
}

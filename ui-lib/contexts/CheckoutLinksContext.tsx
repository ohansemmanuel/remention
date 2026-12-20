import { createContext, useContext, PropsWithChildren } from 'react';
import { WorkspaceSubscriptionTier } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';

type PaymentLinks = Record<WorkspaceSubscriptionTier, string>;

type CheckoutLinks = {
  paymentLinks: PaymentLinks;
};

const CheckoutLinksContext = createContext<CheckoutLinks | null>(null);

export function CheckoutLinksProvider({
  children,
  paymentLinks,
}: PropsWithChildren<{ paymentLinks: PaymentLinks }>) {
  return (
    <CheckoutLinksContext.Provider value={{ paymentLinks }}>
      {children}
    </CheckoutLinksContext.Provider>
  );
}

export function useCheckoutLinks() {
  const context = useContext(CheckoutLinksContext);
  if (!context) {
    throw new Error('useCheckoutLinks must be used within a CheckoutLinksProvider');
  }
  return context;
}

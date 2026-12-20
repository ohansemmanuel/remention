import { useCallback, useMemo, useState } from 'react';
import { useQuery } from 'react-query';
import { useRouter } from 'next/router';
import { useLocalStorage } from '@mantine/hooks';

import { useApp } from '@app/ui-lib/contexts/AppContext';
import { LOCAL_STORAGE_KEY } from '@app/constants/storage';
import { ROUTES } from '@app/constants/routes';
import {
  getCreditBalance,
  getCreditBalanceQueryKey,
  CreditBalanceData,
} from '@app/domains/Credits/Credits.api/getCreditBalance';
import { PurchaseCreditsModal } from 'features/Settings/PurchaseCreditsModal';

import { CreditWarningBanner } from './CreditWarningBanner';

// Dismissal expires after 4 hours (user will see banner again)
const DISMISSAL_DURATION_MS = 4 * 60 * 60 * 1000;

// If usage drops by this much, credits likely reset — show banner again
const USAGE_RESET_THRESHOLD = 50;

type DismissalData = {
  timestamp: number;
  usagePercentage: number;
};

/**
 * Container component that handles:
 * - Fetching credit balance data
 * - Determining when to show the warning banner (>= 95% usage or exhausted)
 * - Handling dismissal with localStorage (4 hour expiry, resets on new billing cycle)
 * - Generating purchase links
 */
export const CreditWarningBannerContainer = () => {
  const router = useRouter();
  const { workspace, currentProject } = useApp();
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);

  const [dismissalData, setDismissalData] = useLocalStorage<DismissalData | null>({
    key: LOCAL_STORAGE_KEY.credit_warning_dismissed_at,
    defaultValue: null,
  });

  const { data: balanceData } = useQuery<CreditBalanceData>(
    getCreditBalanceQueryKey([workspace?.id!]),
    () => getCreditBalance(workspace?.id!),
    {
      enabled: !!workspace?.id,
      refetchInterval: 60000, // Refetch every minute
      refetchOnWindowFocus: true,
      refetchOnMount: 'always', // Always refetch when component mounts (e.g., navigating back)
      staleTime: 30000,
    }
  );

  // Determine the credit state based on total available credits
  const creditState = useMemo(() => {
    if (!balanceData) return null;

    const { total, included } = balanceData;

    // No credits available at all — truly exhausted
    if (total === 0) return 'exhausted' as const;

    // Calculate what percentage of total original credits remain
    // Original = included.limit + purchased (already spent) + bonus (already spent)
    // But we don't track original purchased/bonus, so use a simpler approach:
    // Critical when total remaining is <= 5% of monthly limit (if they have a monthly limit)
    if (included.limit > 0) {
      const percentOfMonthlyRemaining = (total / included.limit) * 100;
      if (percentOfMonthlyRemaining <= 5) return 'critical' as const;
    }

    return null;
  }, [balanceData]);

  // Check if the banner was recently dismissed
  // Dismissal is invalidated if:
  // 1. More than 4 hours have passed, OR
  // 2. Usage dropped significantly (credits reset) and climbed back up
  const isDismissed = useMemo(() => {
    if (!dismissalData || !balanceData) return false;

    const now = Date.now();
    const timeSinceDismissal = now - dismissalData.timestamp;

    // If dismissal has expired (4 hours), show banner again
    if (timeSinceDismissal > DISMISSAL_DURATION_MS) {
      return false;
    }

    // If usage dropped significantly since dismissal (e.g., credits reset at start of month)
    // and has now climbed back to critical levels, show banner again
    const usageDrop = dismissalData.usagePercentage - balanceData.usagePercentage;
    if (usageDrop > USAGE_RESET_THRESHOLD) {
      // Credits likely reset — this is a new billing cycle
      return false;
    }

    return true;
  }, [dismissalData, balanceData]);

  const handleDismiss = useCallback(() => {
    if (!balanceData) return;

    setDismissalData({
      timestamp: Date.now(),
      usagePercentage: balanceData.usagePercentage,
    });
  }, [setDismissalData, balanceData]);

  const getSettingsUrl = useCallback(() => {
    if (!currentProject) return null;

    return ROUTES.settings
      .replace(':workspace', workspace.slug)
      .replace(':project', currentProject.slug);
  }, [workspace.slug, currentProject]);

  const handlePurchaseClick = useCallback(() => {
    setPurchaseModalOpen(true);
  }, []);

  const handleViewDetailsClick = useCallback(() => {
    const settingsUrl = getSettingsUrl();
    if (settingsUrl) {
      router.push(`${settingsUrl}#billing`);
    }
  }, [router, getSettingsUrl]);

  // Don't show if:
  // - No balance data yet
  // - Usage is below 95%
  // - Banner was dismissed
  if (!creditState) return null;
  if (isDismissed) return null;

  return (
    <>
      <CreditWarningBanner
        state={creditState}
        creditsRemaining={balanceData?.total ?? 0}
        onDismiss={handleDismiss}
        onPurchaseClick={handlePurchaseClick}
        onViewDetailsClick={handleViewDetailsClick}
      />
      <PurchaseCreditsModal
        opened={purchaseModalOpen}
        onClose={() => setPurchaseModalOpen(false)}
      />
    </>
  );
};

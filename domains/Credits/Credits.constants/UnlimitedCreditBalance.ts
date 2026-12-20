import { CreditBalance } from '../Credits.types/CreditTypes';

/**
 * Balance reported for every workspace when billing is disabled (self-hosted mode).
 * Large but finite so arithmetic such as `Math.floor(total / cost)` and JSON
 * serialisation behave normally.
 */
export const UNLIMITED_CREDIT_BALANCE: CreditBalance = {
  total: Number.MAX_SAFE_INTEGER,
  included: {
    limit: Number.MAX_SAFE_INTEGER,
    used: 0,
    remaining: Number.MAX_SAFE_INTEGER,
  },
  purchased: { balance: 0, used: 0 },
  bonus: { balance: 0, used: 0 },
  usagePercentage: 0,
};

import { getDelaySeconds } from '../getDelaySeconds';

describe('getDelaySeconds', () => {
  const now = new Date('2026-01-01T00:00:00Z');
  const nowSeconds = Math.floor(now.getTime() / 1000);

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(now);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns 0 when no schedule time is given', () => {
    expect(getDelaySeconds()).toBe(0);
  });

  it('returns the seconds until the schedule time', () => {
    expect(getDelaySeconds(nowSeconds + 90)).toBe(90);
  });

  it('never returns a negative delay for a time in the past', () => {
    expect(getDelaySeconds(nowSeconds - 30)).toBe(0);
  });
});

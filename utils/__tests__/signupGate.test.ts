import { resolveSignupAccess } from '../signupGate';

/**
 * In-memory stand-in for `claimFirstAccount`: the slot can be claimed once,
 * and never when workspaces already exist.
 */
const createClaimer = ({ hasWorkspaces = false } = {}) => {
  let claimed = hasWorkspaces;

  return jest.fn(async () => {
    if (claimed) {
      return false;
    }

    claimed = true;
    return true;
  });
};

describe('resolveSignupAccess', () => {
  afterEach(() => {
    delete process.env.ALLOWED_SIGNUP_EMAILS;
    delete process.env.OPEN_SIGNUP;
  });

  it('lets only the first account in when sign-up is closed', async () => {
    const claimFirstAccount = createClaimer();

    await expect(
      resolveSignupAccess({ email: 'owner@example.com', claimFirstAccount })
    ).resolves.toEqual({ type: 'allowed', isFirstAccount: true });

    await expect(
      resolveSignupAccess({ email: 'second@example.com', claimFirstAccount })
    ).resolves.toEqual({ type: 'blocked', message: expect.stringMatching(/closed/) });
  });

  it('blocks a closed instance that already has workspaces', async () => {
    const claimFirstAccount = createClaimer({ hasWorkspaces: true });

    await expect(
      resolveSignupAccess({ email: 'someone@example.com', claimFirstAccount })
    ).resolves.toMatchObject({ type: 'blocked' });
  });

  it('only lets one of two simultaneous first sign-ups win', async () => {
    const claimFirstAccount = createClaimer();

    const results = await Promise.all([
      resolveSignupAccess({ email: 'a@example.com', claimFirstAccount }),
      resolveSignupAccess({ email: 'b@example.com', claimFirstAccount }),
    ]);

    expect(results.filter((result) => result.type === 'allowed')).toHaveLength(1);
  });

  it('never claims the owner slot when sign-up is open', async () => {
    process.env.OPEN_SIGNUP = 'true';
    const claimFirstAccount = createClaimer();

    await expect(
      resolveSignupAccess({ email: 'anyone@example.com', claimFirstAccount })
    ).resolves.toEqual({ type: 'allowed', isFirstAccount: false });
    expect(claimFirstAccount).not.toHaveBeenCalled();
  });

  it('applies the allowlist without a first-account exception', async () => {
    process.env.ALLOWED_SIGNUP_EMAILS = '@company.com';
    const claimFirstAccount = createClaimer();

    await expect(
      resolveSignupAccess({ email: 'jane@company.com', claimFirstAccount })
    ).resolves.toEqual({ type: 'allowed', isFirstAccount: false });

    await expect(
      resolveSignupAccess({ email: 'jane@company.com', isEmailVerified: false, claimFirstAccount })
    ).resolves.toMatchObject({ type: 'blocked' });

    await expect(
      resolveSignupAccess({ email: 'jane@other.com', claimFirstAccount })
    ).resolves.toMatchObject({ type: 'blocked', message: expect.stringMatching(/approved/) });

    expect(claimFirstAccount).not.toHaveBeenCalled();
  });
});

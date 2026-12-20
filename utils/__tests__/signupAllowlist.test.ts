import {
  getSignupMode,
  isSignupRestricted,
  isEmailAllowedToSignUp,
  getSignupNotAllowedMessage,
  getInvalidSignupAllowlistEntries,
} from '../signupAllowlist';

const setAllowlist = (value: string | undefined) => {
  if (value === undefined) {
    delete process.env.ALLOWED_SIGNUP_EMAILS;
    return;
  }

  process.env.ALLOWED_SIGNUP_EMAILS = value;
};

describe('signupAllowlist', () => {
  afterEach(() => {
    delete process.env.ALLOWED_SIGNUP_EMAILS;
    delete process.env.OPEN_SIGNUP;
  });

  it('is closed by default (allowlist unset or empty, no OPEN_SIGNUP)', () => {
    setAllowlist(undefined);
    expect(getSignupMode()).toBe('closed');
    expect(isSignupRestricted()).toBe(true);
    expect(isEmailAllowedToSignUp('anyone@example.com')).toBe(false);
    expect(getSignupNotAllowedMessage()).toMatch(/closed/);

    setAllowlist(' , ');
    expect(getSignupMode()).toBe('closed');

    process.env.OPEN_SIGNUP = 'false';
    expect(getSignupMode()).toBe('closed');
  });

  it('allows everyone with OPEN_SIGNUP=true and no allowlist', () => {
    process.env.OPEN_SIGNUP = 'true';
    expect(getSignupMode()).toBe('open');
    expect(isSignupRestricted()).toBe(false);
    expect(isEmailAllowedToSignUp('anyone@example.com')).toBe(true);
  });

  it('prefers the allowlist over OPEN_SIGNUP', () => {
    process.env.OPEN_SIGNUP = 'true';
    setAllowlist('@company.com');
    expect(getSignupMode()).toBe('allowlist');
    expect(isEmailAllowedToSignUp('anyone@example.com')).toBe(false);
    expect(getSignupNotAllowedMessage()).toMatch(/approved email/);
  });

  it('matches exact emails case-insensitively', () => {
    setAllowlist('Jane@Example.com, bob@other.com');
    expect(isSignupRestricted()).toBe(true);
    expect(isEmailAllowedToSignUp(' jane@example.COM ')).toBe(true);
    expect(isEmailAllowedToSignUp('john@example.com')).toBe(false);
  });

  it('matches whole domains, not subdomains or lookalikes', () => {
    setAllowlist('@company.com');
    expect(isEmailAllowedToSignUp('anyone@company.com')).toBe(true);
    expect(isEmailAllowedToSignUp('anyone@sub.company.com')).toBe(false);
    expect(isEmailAllowedToSignUp('anyone@evilcompany.com')).toBe(false);
    expect(isEmailAllowedToSignUp('company.com@evil.com')).toBe(false);
  });

  it('reports entries that can never match', () => {
    setAllowlist('company.com,@ok.com,a@b@c.com,x@');
    expect(getInvalidSignupAllowlistEntries()).toEqual(['company.com', 'a@b@c.com', 'x@']);
  });
});

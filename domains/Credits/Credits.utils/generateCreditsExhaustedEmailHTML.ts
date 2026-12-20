import { APP_NAME, getAppUrl } from '@app/constants/app';

interface CreditsExhaustedEmailInput {
  userName: string;
  workspaceName: string;
  links: {
    settings: string;
    purchaseCredits: string;
  };
}

export function generateCreditsExhaustedEmailHTML(input: CreditsExhaustedEmailInput): string {
  const { userName, workspaceName, links } = input;

  return `
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background:#f4f6f8;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Inter,Arial,sans-serif;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;">
      <tr>
        <td align="center" style="padding:24px 12px;">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;">

            <!-- Logo -->
            <tr>
              <td align="center" style="padding:32px 0 20px;">
                <img src="${getAppUrl()}/images/brand/dark-logo.png" width="72" height="72" alt="${APP_NAME}" style="display:block;">
              </td>
            </tr>

            <!-- Hero -->
            <tr>
              <td style="padding:0 32px 28px;">
                <h1 style="margin:0 0 14px;font-size:26px;line-height:1.25;color:#111827;">Your AI credits are exhausted</h1>
                <p style="margin:0;font-size:16px;line-height:1.6;color:#374151;">
                  Hi ${userName}, your workspace <strong>${workspaceName}</strong> has run out of AI credits.
                </p>
              </td>
            </tr>

            <!-- Impact Section -->
            <tr>
              <td style="padding:0 32px 28px;">
                <div style="background:#fef2f2;border-radius:12px;padding:20px;">
                  <h2 style="margin:0 0 12px;font-size:16px;color:#991b1b;">What this means</h2>
                  <ul style="margin:0;padding-left:20px;color:#374151;font-size:14px;line-height:1.8;">
                    <li>AI-powered replies won't be generated</li>
                    <li>Automated workflows using AI will pause</li>
                    <li>New mentions won't be enriched with AI insights</li>
                  </ul>
                </div>
              </td>
            </tr>

            <!-- Options Section -->
            <tr>
              <td style="padding:0 32px 28px;">
                <h2 style="margin:0 0 16px;font-size:17px;color:#111827;">Your options</h2>
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="padding:12px 0;border-bottom:1px solid #e5e7eb;">
                      <strong style="color:#111827;">Wait for monthly reset</strong>
                      <p style="margin:4px 0 0;font-size:14px;color:#6b7280;">Your included credits reset at the start of each billing cycle.</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:12px 0;border-bottom:1px solid #e5e7eb;">
                      <strong style="color:#111827;">Purchase credit packs</strong>
                      <p style="margin:4px 0 0;font-size:14px;color:#6b7280;">Buy credits that never expire and roll over month to month.</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:12px 0;">
                      <strong style="color:#111827;">Upgrade your plan</strong>
                      <p style="margin:4px 0 0;font-size:14px;color:#6b7280;">Higher plans include more monthly credits.</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- CTA Buttons -->
            <tr>
              <td style="padding:0 32px 32px;">
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="center" style="padding-bottom:12px;">
                      <a href="${links.purchaseCredits}"
                        style="
                          display:inline-block;
                          background:#111827;
                          color:#ffffff;
                          text-decoration:none;
                          font-weight:600;
                          font-size:16px;
                          padding:14px 30px;
                          border-radius:10px;
                        ">
                        Purchase credits →
                      </a>
                    </td>
                  </tr>
                  <tr>
                    <td align="center">
                      <a href="${links.settings}"
                        style="
                          display:inline-block;
                          color:#374151;
                          text-decoration:none;
                          font-weight:500;
                          font-size:14px;
                          padding:10px 20px;
                        ">
                        View credit details
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="padding:20px 32px;background:#f9fafb;font-size:12px;color:#6b7280;text-align:center;">
                You're receiving this because your workspace credits are exhausted. This notification is sent once per month.
              </td>
            </tr>

          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;
}

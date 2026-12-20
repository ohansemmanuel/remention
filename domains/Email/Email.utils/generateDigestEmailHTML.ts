import { escapeHtml } from '@app/utils/escapeHtml';
import { APP_NAME, getAppUrl } from '@app/constants/app';
import { EmailDigestMentionStats } from '@app/domains/EmailDigest/EmailDigest.types/EmailDigestStats';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';

interface EmailDigestInput {
  userName: string;
  period: 'weekly' | 'daily';
  emailDigestStats: EmailDigestMentionStats;
  links: {
    overview: string;
  };
}

export function generateDigestEmailHTML(input: EmailDigestInput): string {
  const { period, emailDigestStats, links } = input;
  const userName = escapeHtml(input.userName);

  const { total, high, medium, low, byPlatform, byKeywords, percentageChange } = emailDigestStats;
  const periodLabel = period === 'daily' ? 'today' : 'this week';

  const topPlatforms = Object.entries(byPlatform)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  const topKeywords = Object.entries(byKeywords)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  const hasHighIntent = high > 0;
  const hasMediumIntent = medium > 0;

  let headline: string;
  let hookMessage: string;
  let ctaText: string;

  if (hasHighIntent) {
    headline = `${high} ${high === 1 ? 'person is' : 'people are'} ready to engage`;
    hookMessage = `Hi ${userName}, we found <strong>${high}</strong> high-intent conversations where people are actively looking for solutions like yours. Jump in now!`;
    ctaText = 'See these conversations';
  } else if (hasMediumIntent) {
    headline = `${total} new opportunities`;
    hookMessage = `Hi ${userName}, there are <strong>${total}</strong> conversations happening where your solution could be a perfect fit. Get in early while the discussion is active.`;
    ctaText = 'View opportunities';
  } else {
    headline = `${total} conversations about your market`;
    hookMessage = `Hi ${userName}, we're tracking <strong>${total}</strong> relevant conversations ${periodLabel}. Stay visible where your audience is active.`;
    ctaText = 'See what people are saying';
  }

  const statsRowsHtml = [
    { label: 'Total mentions', value: total, change: percentageChange.total, color: '#111827' },
    { label: 'High intent', value: high, change: percentageChange.high, color: '#16a34a' },
    { label: 'Medium intent', value: medium, change: percentageChange.medium, color: '#2563eb' },
    { label: 'Low intent', value: low, change: percentageChange.low, color: '#ca8a04' },
  ]
    .filter((row) => row.value > 0)
    .map(
      (row) => `
<tr>
  <td style="padding:10px 0;color:#374151;">${row.label}</td>
  <td align="right" style="padding:10px 0;font-weight:600;color:${row.color};">
    ${row.value} ${
        row.change
          ? `<span style="font-size:12px;color:${
              row.change > 0 ? '#16a34a' : '#dc2626'
            };margin-left:6px;">${row.change > 0 ? '▲' : '▼'} ${Math.abs(row.change)}%</span>`
          : ''
      }
  </td>
</tr>`
    )
    .join('');

  const platformsHtml = topPlatforms
    .map(([platform, count]) => {
      const change = percentageChange.byPlatform[platform as MentionPlatform] || 0;
      return `
<tr>
  <td style="padding:10px 0;color:#374151;">${escapeHtml(platform)}</td>
  <td align="right" style="padding:10px 0;font-weight:600;">
    ${count} ${
        change !== 0
          ? `<span style="font-size:12px;color:${change > 0 ? '#16a34a' : '#dc2626'};">${
              change > 0 ? '▲' : '▼'
            } ${Math.abs(change)}%</span>`
          : ''
      }
  </td>
</tr>`;
    })
    .join('');

  const keywordsHtml = topKeywords
    .map(([keyword, count]) => {
      const change = percentageChange.byKeywords[keyword] || 0;
      return `
<tr>
  <td style="padding:10px 0;color:#374151;">"${escapeHtml(keyword)}"</td>
  <td align="right" style="padding:10px 0;font-weight:600;">
    ${count} ${
        change !== 0
          ? `<span style="font-size:12px;color:${change > 0 ? '#16a34a' : '#dc2626'};">${
              change > 0 ? '▲' : '▼'
            } ${Math.abs(change)}%</span>`
          : ''
      }
  </td>
</tr>`;
    })
    .join('');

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
                <h1 style="margin:0 0 14px;font-size:26px;line-height:1.25;color:#111827;">${headline}</h1>
                <p style="margin:0;font-size:16px;line-height:1.6;color:#374151;">${hookMessage}</p>
              </td>
            </tr>

            <!-- Stats -->
            <tr>
              <td style="padding:0 32px 28px;">
                <h2 style="margin:0 0 16px;font-size:17px;color:#111827;">Mention breakdown</h2>
                <table width="100%" cellpadding="0" cellspacing="0">
                  ${statsRowsHtml}
                </table>
              </td>
            </tr>

            <!-- Platforms -->
            <tr>
              <td style="padding:0 32px 28px;">
                <h2 style="margin:0 0 16px;font-size:17px;color:#111827;">Where it’s happening</h2>
                <table width="100%" cellpadding="0" cellspacing="0">
                  ${platformsHtml}
                </table>
              </td>
            </tr>

            <!-- Keywords -->
            <tr>
              <td style="padding:0 32px 28px;">
                <h2 style="margin:0 0 16px;font-size:17px;color:#111827;">Top keywords</h2>
                <table width="100%" cellpadding="0" cellspacing="0">
                  ${keywordsHtml}
                </table>
              </td>
            </tr>

            <!-- CTA -->
            <tr>
              <td style="padding:32px;">
                <table width="100%">
                  <tr>
                    <td align="center">
                      <a href="${links.overview}"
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
                        ${ctaText} →
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="padding:20px 32px;background:#f9fafb;font-size:12px;color:#6b7280;text-align:center;">
                You’re receiving this because mention digests are enabled. Manage preferences in workspace settings (settings > workspaces > email preferences).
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

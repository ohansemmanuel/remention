export const isReplyableRedditUrl = (url: string) => {
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.replace(/^www\./, ''); // Normalize hostname

    // Allowed Reddit domains - removing redd.it since we can't parse those directly
    const allowedHosts = ['reddit.com', 'old.reddit.com', 'm.reddit.com'];
    if (!allowedHosts.includes(hostname)) {
      return false;
    }

    // Split path into segments
    const pathSegments = parsedUrl.pathname.split('/').filter(Boolean);

    // Handle direct comment URLs: reddit.com/comments/post_id/...
    if (pathSegments[0] === 'comments') {
      return true;
    }

    // Handle standard format: /r/{subreddit}/comments/{post_id}/...
    return pathSegments.length >= 3 && pathSegments[0] === 'r' && pathSegments[2] === 'comments';
  } catch (error) {
    return false; // Invalid URL format
  }
};

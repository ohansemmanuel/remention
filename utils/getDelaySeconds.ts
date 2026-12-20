/**
 * Converts a target unix time (seconds) into the `delay` Upstash Workflow / QStash expect:
 * a number of seconds from now. A missing or past time means no delay
 * (negative delays aren't valid in QStash).
 */
export const getDelaySeconds = (scheduleTime?: number) =>
  scheduleTime ? Math.max(0, scheduleTime - Math.floor(Date.now() / 1000)) : 0;

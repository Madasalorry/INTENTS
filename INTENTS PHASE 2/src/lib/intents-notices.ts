/** Sender-only. Never say they ignored you or that they saw it. */
export function refundNote(name: string, amount: number) {
  const who = name.trim();
  if (!who) return `Your interest expired. ${amount} tokens were returned.`;
  return `Your interest in ${who} expired. ${amount} tokens were returned.`;
}

type ThreadMessage = {
  id: string;
  internalDate: string;
  labelIds?: string[];
  payload?: { headers?: { name: string; value: string }[] };
};

function header(message: ThreadMessage, name: string) {
  return message.payload?.headers?.find((h) => h.name.toLowerCase() === name)?.value.trim().toLowerCase() ?? "";
}

// Anchor each scan to the actual message Pipline sent. Older messages in the
// thread, our own follow-ups, test pitches to ourselves and drafts aren't replies.
export function incomingReplies(messages: ThreadMessage[], sentId: string, account: string) {
  const sent = messages.find((m) => m.id === sentId && m.labelIds?.includes("SENT"));
  if (!sent) return [];
  const to = header(sent, "to");
  const recipient = /<([^>]+)>/.exec(to)?.[1] ?? to;
  if (!recipient || recipient === account.trim().toLowerCase()) return [];
  return messages.filter((m) => {
    const automated = header(m, "auto-submitted");
    return m.id !== sentId && Number(m.internalDate) >= Number(sent.internalDate)
      && !!m.labelIds && !m.labelIds.some((l) => ["SENT", "DRAFT", "SPAM", "TRASH"].includes(l))
      && (!automated || automated === "no");
  });
}

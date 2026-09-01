/**
 * External services go through an adapter interface (AI Coding Agent Rules,
 * item 17) so the LINE Messaging API can be swapped/mocked without touching
 * the notification engine. When no channel token is configured we fall back
 * to a console adapter so the rest of the system keeps working end to end.
 */
export interface LineMessage {
  text: string;
  imageUrls?: string[]; // spec 6.2: cap images per event, link back to the web app for the rest
}

export interface LineAdapter {
  sendToGroup(groupId: string, message: LineMessage): Promise<void>;
}

const MAX_LINE_IMAGES_PER_EVENT = 3;

class ConsoleLineAdapter implements LineAdapter {
  async sendToGroup(groupId: string, message: LineMessage): Promise<void> {
    console.log(`[LINE:noop] -> group ${groupId}:`, message.text);
  }
}

class HttpLineAdapter implements LineAdapter {
  constructor(private accessToken: string) {}

  async sendToGroup(groupId: string, message: LineMessage): Promise<void> {
    const messages: Record<string, unknown>[] = [{ type: "text", text: message.text }];
    for (const url of (message.imageUrls ?? []).slice(0, MAX_LINE_IMAGES_PER_EVENT)) {
      messages.push({ type: "image", originalContentUrl: url, previewImageUrl: url });
    }

    const res = await fetch("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.accessToken}`,
      },
      body: JSON.stringify({ to: groupId, messages }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`LINE push failed (${res.status}): ${body}`);
    }
  }
}

export function getLineAdapter(): LineAdapter {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  return token ? new HttpLineAdapter(token) : new ConsoleLineAdapter();
}

import type { Page, WebSocketRoute } from '@playwright/test';
import { expect } from '@playwright/test';
import { stubApi } from './stub';

/**
 * Fake of the live-location channel used by /rotas-andamento: STOMP over SockJS at `${API}/ws`,
 * subscribed to /topic/locations/{cityId}. It lets a spec "drive" vehicles in real time without a
 * running collector app:
 *   - GET /ws/info (SockJS handshake) is stubbed to advertise the websocket transport
 *   - the websocket itself is mocked: it answers the SockJS open frame and the STOMP CONNECT, records
 *     the SUBSCRIBE, and then `push()` delivers MESSAGE frames to that subscription.
 */
export type LivePayload = {
  collectId: string;
  vehicleId?: string;
  vehicleName: string;
  carPlate: string;
  routeId: string;
  latitude: number;
  longitude: number;
  routePath?: { latitude: number; longitude: number }[];
  hasEnded?: boolean | string;
  status?: string;
};

export async function mockLiveLocations(page: Page) {
  let socket: WebSocketRoute | null = null;
  let subscription: { id: string; destination: string } | null = null;
  let messageId = 0;

  await stubApi(page, /\/ws\/info(\?.*)?$/, {
    method: 'GET',
    json: { websocket: true, origins: ['*:*'], cookie_needed: false, entropy: 1234567890 },
  });

  // SockJS wraps every STOMP frame as a["<frame>"]
  const sockjsFrame = (stompFrame: string) => `a${JSON.stringify([stompFrame])}`;

  await page.routeWebSocket(/\/ws\/[^/]+\/[^/]+\/websocket/, (ws) => {
    socket = ws;
    ws.send('o'); // SockJS "open"

    ws.onMessage((raw) => {
      const text = String(raw);
      const frames = text.startsWith('[') ? (JSON.parse(text) as string[]) : [];
      for (const frame of frames) {
        if (frame.startsWith('CONNECT')) {
          ws.send(sockjsFrame('CONNECTED\nversion:1.2\nheart-beat:0,0\n\n\u0000'));
        } else if (frame.startsWith('SUBSCRIBE')) {
          subscription = {
            id: /id:([^\n]+)/.exec(frame)?.[1] ?? 'sub-0',
            destination: /destination:([^\n]+)/.exec(frame)?.[1] ?? '',
          };
        }
      }
    });
  });

  const deliver = async (body: string) => {
    await expect.poll(() => subscription, { message: 'the app should subscribe to the live topic', timeout: 30_000 }).not.toBeNull();
    messageId += 1;
    socket!.send(
      sockjsFrame(
        `MESSAGE\ndestination:${subscription!.destination}\nsubscription:${subscription!.id}\n` +
          `message-id:m-${messageId}\ncontent-type:application/json\n\n${body}\u0000`,
      ),
    );
  };

  return {
    /** Delivers a vehicle location (or, with hasEnded, the end of its collect). */
    push: (payload: LivePayload) => deliver(JSON.stringify(payload)),
    /** Delivers a raw (possibly malformed) message body. */
    pushRaw: (body: string) => deliver(body),
    topic: () => subscription?.destination ?? null,
  };
}

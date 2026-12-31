import type { Page, WebSocketRoute } from "@playwright/test";
import { API_URL } from "./panel";

export type LiveMessage = {
  collectId: string;
  vehicleName: string;
  carPlate: string;
  latitude?: number;
  longitude?: number;
};

export const TRUCKS: LiveMessage[] = [
  {
    collectId: "ao-vivo-1",
    vehicleName: "Caminhão compactador da Cooperativa de São José do Rio Preto",
    carPlate: "ABC-1D23"
  },
  {
    collectId: "ao-vivo-2",
    vehicleName: "Caçamba",
    carPlate: "XYZ-9W87",
    latitude: -8.06,
    longitude: -34.89
  }
];

/**
 * Faz o papel do servidor de localização (STOMP sobre SockJS): cada veículo
 * manda uma posição assim que o painel se inscreve. `finish` encerra a coleta de um deles.
 */
export async function withLiveTrucks(page: Page, trucks: LiveMessage[]) {
  await page.route(`${API_URL}/ws/info**`, (route) =>
    route.fulfill({
      headers: {
        "Access-Control-Allow-Origin": "http://localhost:3100",
        "Access-Control-Allow-Credentials": "true"
      },
      json: { websocket: true, origins: ["*:*"], cookie_needed: false }
    })
  );
  const send = (socket: WebSocketRoute, frame: string) =>
    socket.send(`a${JSON.stringify([`${frame}\0`])}`);

  let publish: ((message: object) => void) | undefined;
  await page.routeWebSocket(/\/ws\/\d+\/[^/]+\/websocket/, (socket) => {
    socket.onMessage((data) => {
      const [frame] = JSON.parse(String(data)) as string[];
      if (/^(CONNECT|STOMP)\b/.test(frame))
        send(socket, "CONNECTED\nversion:1.2\nheart-beat:0,0\n\n");
      if (!frame.startsWith("SUBSCRIBE")) return;
      const subscription = /^id:(.*)$/m.exec(frame)![1];
      const topic = /^destination:(.*)$/m.exec(frame)![1];
      let sent = 0;
      publish = (message) =>
        send(
          socket,
          `MESSAGE\nsubscription:${subscription}\nmessage-id:${sent++}\ndestination:${topic}\n\n${JSON.stringify(
            message
          )}`
        );
      trucks.forEach(
        (truck) =>
          publish?.({
            vehicleId: truck.collectId,
            routeId: "",
            latitude: -8.05,
            longitude: -34.9,
            recordedAt: new Date().toISOString(),
            hasEnded: false,
            ...truck
          })
      );
    });
    socket.send("o");
  });

  return {
    finish: (truck: LiveMessage) => publish?.({ ...truck, hasEnded: true })
  };
}

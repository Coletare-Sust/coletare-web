import type { Page, WebSocketRoute } from "@playwright/test";
import { API_URL } from "./panel";

export type LiveMessage = {
  collectId: string;
  vehicleName: string;
  carPlate: string;
};

export const TRUCKS: LiveMessage[] = [
  {
    collectId: "ao-vivo-1",
    vehicleName: "Caminhão compactador da Cooperativa de São José do Rio Preto",
    carPlate: "ABC-1D23"
  },
  { collectId: "ao-vivo-2", vehicleName: "Caçamba", carPlate: "XYZ-9W87" }
];

/**
 * Faz o papel do servidor de localização (STOMP sobre SockJS): cada veículo
 * manda uma posição assim que o painel se inscreve.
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

  await page.routeWebSocket(/\/ws\/\d+\/[^/]+\/websocket/, (socket) => {
    socket.onMessage((data) => {
      const [frame] = JSON.parse(String(data)) as string[];
      if (/^(CONNECT|STOMP)\b/.test(frame))
        send(socket, "CONNECTED\nversion:1.2\nheart-beat:0,0\n\n");
      if (!frame.startsWith("SUBSCRIBE")) return;
      const subscription = /^id:(.*)$/m.exec(frame)![1];
      const topic = /^destination:(.*)$/m.exec(frame)![1];
      trucks.forEach((truck, index) =>
        send(
          socket,
          `MESSAGE\nsubscription:${subscription}\nmessage-id:${index}\ndestination:${topic}\n\n${JSON.stringify(
            {
              ...truck,
              vehicleId: truck.collectId,
              routeId: "",
              latitude: -8.05,
              longitude: -34.9,
              recordedAt: new Date().toISOString(),
              hasEnded: false
            }
          )}`
        )
      );
    });
    socket.send("o");
  });
}

const known = new Map<string, Promise<string | null>>();

/**
 * Endereço de um ponto, ou `null` se o Google não souber. Cada busca é cobrada: o mesmo ponto só é
 * perguntado uma vez enquanto a página estiver aberta. É o único lugar que usa o `Geocoder`.
 */
export function reverseGeocode({
  lat,
  lng
}: google.maps.LatLngLiteral): Promise<string | null> {
  const key = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  const pending = known.get(key);
  if (pending) return pending;

  const search = new Promise<string | null>((resolve) => {
    new google.maps.Geocoder().geocode(
      { location: { lat, lng } },
      (results, status) => {
        if (status === "OK" && results?.[0]) {
          resolve(results[0].formatted_address);
          return;
        }
        // Falha passageira não fica guardada: a pessoa pode tentar de novo.
        if (status !== "ZERO_RESULTS") {
          known.delete(key);
          console.error("Falha ao buscar o endereço:", status);
        }
        resolve(null);
      }
    );
  });
  known.set(key, search);
  return search;
}

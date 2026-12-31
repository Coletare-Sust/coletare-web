/* Google Maps de mentira: o painel só renderiza as telas depois que o script carrega. */
(() => {
  const fake = (name) =>
    new Proxy(function Fake() {}, {
      construct: () => {
        // Serviços cobrados por uso, para os testes de custo.
        if (/Geocoder|Directions|DistanceMatrix|Route/.test(name))
          (window.paidGoogleCalls ??= []).push(name);
        return instance();
      },
      apply: () => instance(),
      get: (target, key) => {
        if (key === Symbol.toPrimitive) return () => 0;
        if (key === "prototype") return target.prototype;
        if (key === "then") return undefined;
        return fake();
      }
    });
  const instance = () =>
    new Proxy(
      {},
      {
        get: (_target, key) => {
          if (key === Symbol.toPrimitive) return () => 0;
          if (key === "then" || key === Symbol.iterator) return undefined;
          return () => undefined;
        }
      }
    );
  /** Guarda as opções de cada mapa criado, com as trocas feitas depois. */
  function FakeMap(_node, options) {
    const current = { ...options };
    (window.createdMaps ??= []).push(current);
    const map = instance();
    return new Proxy(map, {
      get: (target, key) =>
        key === "setOptions"
          ? (next) => void Object.assign(current, next)
          : target[key]
    });
  }
  /** Põe na página o que o painel desenha em HTML sobre o mapa, para os testes clicarem. */
  class FakeOverlayView {
    setMap(map) {
      if (!map) return this.onRemove();
      this.onAdd();
      this.draw();
    }
    getPanes() {
      return { overlayMouseTarget: document.querySelector(".app-map") };
    }
    getProjection() {
      return {
        fromLatLngToDivPixel: ({ lat, lng }) => ({
          x: 700 + (lng + 34.9) * 20000,
          y: 300 - (lat + 8.05) * 20000
        })
      };
    }
  }
  function FakeLatLng(point) {
    return { ...point };
  }
  const simulated = {
    Map: FakeMap,
    OverlayView: FakeOverlayView,
    LatLng: FakeLatLng
  };

  // O carregador guarda este objeto antes de baixar o script: é preciso completá-lo, não trocá-lo.
  const maps = window.google.maps;
  const finishLoading = maps.__ib__;
  Object.setPrototypeOf(
    maps,
    new Proxy(Object.prototype, {
      get: (target, key) => target[key] ?? simulated[key] ?? fake(String(key))
    })
  );
  maps.version = "e2e";
  maps.importLibrary = () => Promise.resolve({});
  finishLoading();
})();

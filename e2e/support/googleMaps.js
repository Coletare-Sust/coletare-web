/* Google Maps de mentira: o painel só renderiza as telas depois que o script carrega. */
(() => {
  const fake = () =>
    new Proxy(function Fake() {}, {
      construct: (_target, [, options]) => {
        // Para os testes conferirem com que opções cada mapa foi criado.
        if (options?.center || options?.colorScheme)
          (window.createdMaps ??= []).push(options);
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
  // O carregador guarda este objeto antes de baixar o script: é preciso completá-lo, não trocá-lo.
  const maps = window.google.maps;
  const finishLoading = maps.__ib__;
  Object.setPrototypeOf(
    maps,
    new Proxy(Object.prototype, {
      get: (target, key) => target[key] ?? fake()
    })
  );
  maps.version = "e2e";
  maps.importLibrary = () => Promise.resolve({});
  finishLoading();
})();

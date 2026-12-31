/**
 * O Google cobra por mapa criado, não pelo uso dele. Ao sair da tela, o mapa fica guardado aqui e o
 * próximo `AppMap` recebe o mesmo; só se cria outro quando dois aparecem juntos.
 */
type PooledMap = { map: google.maps.Map; node: HTMLDivElement };

const idle: PooledMap[] = [];

export function takeMap(
  container: HTMLElement,
  options: google.maps.MapOptions
): PooledMap {
  const reused = idle.pop();
  if (reused) {
    container.appendChild(reused.node);
    reused.map.setOptions(options);
    return reused;
  }

  const node = document.createElement("div");
  node.style.width = "100%";
  node.style.height = "100%";
  container.appendChild(node);
  return { map: new google.maps.Map(node, options), node };
}

export function returnMap(pooled: PooledMap) {
  pooled.node.remove();
  idle.push(pooled);
}

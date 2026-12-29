/** No celular, doze meses não cabem legíveis: o gráfico rola dentro do próprio quadro. */
const ChartArea = ({ children }: { children: React.ReactNode }) => (
  <div data-scroll-x className="overflow-x-auto">
    <div className="h-[300px] min-w-[460px] sm:h-[320px] sm:min-w-0">
      {children}
    </div>
  </div>
);

export default ChartArea;

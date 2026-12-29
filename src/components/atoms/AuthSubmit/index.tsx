import LoadingComponent from "@atoms/Loading/loading";

type AuthSubmitProps = {
  loading: boolean;
  children: React.ReactNode;
};

export default function AuthSubmit({ loading, children }: AuthSubmitProps) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="mt-2 flex h-14 w-full items-center justify-center rounded-2xl bg-brand-paper text-base font-semibold text-brand-strong outline-none transition-transform focus-visible:ring-4 focus-visible:ring-brand-mint active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
    >
      {loading ? <LoadingComponent color="#004A55" size={22} /> : children}
    </button>
  );
}

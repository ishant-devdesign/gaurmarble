type Props = {
  loading: boolean;
  onClick: () => void;
};

export default function LoadMoreButton({ loading, onClick }: Props) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="rounded-full px-8 py-3 border border-input-border bg-input-background hover:bg-badge-background transition disabled:opacity-50"
    >
      {loading ? "Loading…" : "Load more entries"}
    </button>
  );
}

/** Placeholders shown the moment you click, while the server renders the page. Shapes match the real pages. */

const Bar = ({ w, h = 14, r }: { w: number | string; h?: number; r?: number }) => (
  <span className="sk" style={{ display: "block", width: w, height: h, borderRadius: r }} />
);

export function DashboardSkeleton() {
  return (
    <div className="wrap" aria-busy="true" aria-label="Loading boards">
      <div className="ph">
        <div style={{ display: "grid", gap: 10 }}>
          <Bar w={260} h={26} />
          <Bar w={220} />
        </div>
      </div>
      <Bar w="100%" h={150} r={14} />
      <div style={{ height: 32 }} />
      <Bar w={110} h={16} />
      <div className="tiles" style={{ marginTop: 12 }}>
        {[0, 1, 2].map((i) => (
          <Bar key={i} w="100%" h={190} r={12} />
        ))}
      </div>
    </div>
  );
}

export function BoardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading board">
      <div className="board-head">
        <Bar w={180} h={20} />
        <Bar w={200} h={34} />
        <span className="spacer" />
        <Bar w={92} h={34} />
        <Bar w={110} h={34} />
      </div>
      <div className="board">
        {[3, 2, 1, 2, 3].map((n, i) => (
          <div key={i} className="col" style={{ display: "grid", gap: 8, alignContent: "start" }}>
            <Bar w={90} h={14} />
            {Array.from({ length: n }, (_, k) => (
              <span key={k} className="sk" style={{ display: "block", height: 74, background: "var(--card)" }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className="wrap narrow" aria-busy="true" aria-label="Loading">
      <div className="ph">
        <div style={{ display: "grid", gap: 10 }}>
          <Bar w={120} />
          <Bar w={220} h={26} />
        </div>
      </div>
      <div style={{ display: "grid", gap: 16 }}>
        <Bar w="100%" h={220} r={12} />
        <Bar w="100%" h={300} r={12} />
      </div>
    </div>
  );
}

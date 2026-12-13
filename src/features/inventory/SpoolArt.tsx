export function SpoolArt({ color, small = false }: { color: string; small?: boolean }) {
  return (
    <div
      className={`spool-art ${small ? 'small' : ''}`}
      style={{ '--spool-color': color } as React.CSSProperties}
      aria-hidden="true"
    >
      <div className="spool-thread" />
      <div className="spool-front">
        <div className="spool-hub" />
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}

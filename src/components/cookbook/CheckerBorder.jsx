export default function CheckerBorder() {
  return (
    <div className="grid" style={{ gridTemplateColumns: 'repeat(35, 1fr)' }}>
      {[...Array(3)].map((_, row) =>
        [...Array(35)].map((_, col) => (
          <div
            key={`${row}-${col}`}
            className={`h-4 ${(row + col) % 2 === 0 ? 'bg-red-600' : 'bg-white'}`}
          />
        ))
      )}
    </div>
  );
}
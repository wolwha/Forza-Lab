export default function layout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <div className="min-h-screen bg">{children}</div>
    </div>
  );
}

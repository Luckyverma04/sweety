export default function ReportCard({ label, value, unit }) {
  return (
    <div className="card">
      <dt>{label}</dt>
      <dd>
        <strong>{value}</strong> {unit}
      </dd>
    </div>
  );
}

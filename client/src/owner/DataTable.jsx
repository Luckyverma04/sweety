// A table. Below the width of a laptop each row becomes two lines or more: the first cell as its
// title, the others under it with their names (see owner.css). The roles are written out, because
// some browsers forget what a table is when CSS lays it out in another way.
export default function DataTable({ label, columns, rows, rowKey = (row) => row.id }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <table className="owner-table" role="table" aria-label={label}>
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((column) => (
              <th key={column.label} role="columnheader" scope="col">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr key={rowKey(row)} role="row">
              {columns.map((column, index) => (
                <td
                  key={column.label}
                  role="cell"
                  data-label={index > 0 && !column.isPlain ? column.label : undefined}
                >
                  {column.show(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

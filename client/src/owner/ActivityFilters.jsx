import { Filter, PeriodFilter } from './Filter.jsx';

export default function ActivityFilters() {
  return (
    <div className="mb-5 flex flex-wrap gap-3">
      <Filter
        label="Kind of activity"
        name="kind"
        options={[
          ['', 'All activity'],
          ['usage', 'Use of the app'],
          ['account', 'Account and security'],
        ]}
      />
      <PeriodFilter />
      <Filter
        label="Device"
        name="device"
        options={[
          ['', 'All devices'],
          ['phone', 'Phones'],
          ['tablet', 'Tablets'],
          ['computer', 'Computers'],
        ]}
      />
    </div>
  );
}

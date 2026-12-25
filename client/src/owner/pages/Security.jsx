import Attempts from '../Attempts.jsx';
import AuditLog from '../AuditLog.jsx';
import { useFilters } from '../useFilters.js';

export default function Security() {
  return useFilters().params.get('tab') === 'audit' ? <AuditLog /> : <Attempts />;
}

import Tabs from './Tabs.jsx';

const TABS = [
  ['', 'Attempts'],
  ['audit', 'Audit log'],
];

export default function SecurityTabs() {
  return <Tabs label="Security" path="/owner/security" tabs={TABS} />;
}

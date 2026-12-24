import ErrorMessage from './ErrorMessage.jsx';

// The numbers are still useful without their chart, so a chart file that does not arrive must not
// empty the page. The browser asks for the file again only after a refresh.
export default function ChartMissing() {
  return <ErrorMessage>The chart could not be loaded. Refresh the page to try again.</ErrorMessage>;
}

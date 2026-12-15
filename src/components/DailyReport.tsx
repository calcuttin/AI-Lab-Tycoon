import { useGameStore } from '../store/gameStore';
import { Button, Modal } from './ui/Primitives';

function dollars(value: number) {
  return (value < 0 ? '−$' : '$') + Math.abs(value).toLocaleString();
}

export default function DailyReport() {
  const teamSize = useGameStore(s => s.employees.length);
  const report = useGameStore(s => s.monthlyReport);
  const close = useGameStore(s => s.dismissMonthlyReport);
  if (!report) return null;

  const month = new Date(report.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const net = report.revenue - report.expenses;
  return (
    <Modal title={month + ' · Monthly report'} onClose={close}>
      <div className="modal-body monthly-report">
        <span className="eyebrow">Operating result</span>
        <strong className={net < 0 ? 'loss' : ''}>{dollars(net)}</strong>
        <p>Sales and contract income less payroll and rent charged this month.</p>
        <dl>
          <div><dt>Revenue</dt><dd>{dollars(report.revenue)}</dd></div>
          <div><dt>Payroll and rent</dt><dd>{dollars(report.expenses)}</dd></div>
          <div><dt>Products shipped</dt><dd>{report.projectsCompleted}</dd></div>
          <div><dt>Team size</dt><dd>{teamSize}</dd></div>
        </dl>
        {!!report.events?.length && (
          <details>
            <summary>Team news and founder decisions ({report.events.length})</summary>
            <ul>{report.events.map((item, index) => <li key={index}>{item}</li>)}</ul>
          </details>
        )}
        <Button variant="primary" icon="arrow" onClick={close}>Continue</Button>
      </div>
    </Modal>
  );
}

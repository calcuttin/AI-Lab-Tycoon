import { useGameStore } from '../store/gameStore';
import { Button, Modal } from './ui/Primitives';

function dollars(value: number) {
  return (value < 0 ? '−$' : '$') + Math.abs(value).toLocaleString();
}

export default function DailyReport() {
  const teamSize = useGameStore(s => s.employees.length);
  const report = useGameStore(s => s.monthlyReport);
  const debt = useGameStore(s => s.debt);
  const quiet = useGameStore(s => s.quietReports);
  const close = useGameStore(s => s.dismissMonthlyReport);
  if (!report) return null;

  const month = new Date(report.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const billedOn = report.billedOn && new Date(report.billedOn).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const net = report.revenue - report.expenses - (report.departmentSpend ?? 0);
  return (
    <Modal title={month + ' · Monthly report'} onClose={close}>
      <div className="modal-body monthly-report">
        <span className="eyebrow">Operating result</span>
        <strong className={net < 0 ? 'loss' : ''}>{dollars(net)}</strong>
        <p>Sales and contract income less {report.departmentSpend ? 'department budgets, ' : ''}payroll and rent{billedOn && ` billed on ${billedOn}`}.</p>
        <dl>
          <div><dt>Revenue</dt><dd>{dollars(report.revenue)}</dd></div>
          <div><dt>Payroll and rent</dt><dd>{dollars(report.expenses)}</dd></div>
          {!!report.departmentSpend && <div><dt>Department budgets</dt><dd>{dollars(report.departmentSpend)}</dd></div>}
          <div><dt>Products shipped</dt><dd>{report.projectsCompleted}</dd></div>
          <div><dt>Team size</dt><dd>{teamSize}</dd></div>
        </dl>
        {!!report.events?.length && (
          <details>
            <summary>Team news and founder decisions ({report.events.length})</summary>
            <ul>{report.events.map((item, index) => <li key={index}>{item}</li>)}</ul>
          </details>
        )}
        {debt > 0 && <p>Outstanding today · {dollars(debt)}. Open Cash flow at headquarters to review repayment and recovery options.</p>}
        <label><input type="checkbox" checked={quiet} onChange={e=>useGameStore.getState().setQuietReports(e.target.checked)} /> Only pause for missed bills. View the latest report at HQ.</label>
        <Button variant="primary" icon="arrow" onClick={close}>Continue</Button>
      </div>
    </Modal>
  );
}

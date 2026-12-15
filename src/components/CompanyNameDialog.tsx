import FounderFields from "./FounderFields";
import { defaultFounder, founderFrom, type FounderProfile } from "../data/founder";
import { useEffect, useRef, useState } from "react";
import { companyNameFrom, companyNameLimit, defaultCompanyName } from "../data/company";
import { Button, Modal } from "./ui/Primitives";

type Props = {
  current?: string;
  replacing?: boolean;
  preview?: boolean;
  onClose: () => void;
  onConfirm: (name: string, profile?: FounderProfile) => void;
};

export default function CompanyNameDialog({ current, replacing, preview, onClose, onConfirm }: Props) {
  const [draft, setDraft] = useState(current ?? "");
  const input = useRef<HTMLInputElement>(null);
  const name = companyNameFrom(draft);
  const founding = !current && !preview;
  const [founder, setFounder] = useState(defaultFounder);
  const valid = !!name && name !== current && (!founding || !!companyNameFrom(founder.name));
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  const company = (
    <>
        <div className="company-sign" aria-hidden="true">
          <bdi>{name || defaultCompanyName}</bdi>
        </div>
        <label htmlFor="company-name">Company name <span aria-hidden="true">{draft.length} / {companyNameLimit}</span></label>
        <input ref={input} id="company-name" value={draft} dir="auto" autoComplete="off"
          maxLength={companyNameLimit} placeholder="Enter a company name" required
          onChange={event => setDraft(event.target.value)} />
    </>
  );
  return (
    <Modal title={founding ? "Found your startup" : current ? "Rename company" : "Name your startup"} onClose={onClose}>
      <form className="modal-body company-form" onSubmit={event => {
        event.preventDefault();
        if (!valid) return;
        if (founding) onConfirm(name, founderFrom(founder));
        else onConfirm(name);
      }}>
        {founding ? <FounderFields profile={founder} onChange={setFounder}>{company}</FounderFields> : company}
        {!founding && <p>{preview ? "This name is only for the office preview. Your saved company stays the same."
          : "Your office signs and workspace will update when you save."}</p>}
        {replacing && <p className="company-warning">Starting over replaces your saved company. This can’t be undone.</p>}
        <div className="modal-actions">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant={replacing ? "danger" : "primary"} disabled={!valid}>
            {replacing ? "Replace save" : preview ? "Apply preview" : current ? "Save name" : "Start company"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

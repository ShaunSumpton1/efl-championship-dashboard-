interface SectionHeadProps {
  kicker: string;
  title: string;
  note: string;
}

export function SectionHead({ kicker, title, note }: SectionHeadProps) {
  return (
    <div className="section-head">
      <div>
        <span className="kicker">{kicker}</span>
        <h2>{title}</h2>
      </div>
      <p className="section-head__note">{note}</p>
    </div>
  );
}

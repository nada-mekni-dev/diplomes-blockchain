export function Avatar() {
  return (
    <svg className="avatar" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="56" fill="#22c1d6" stroke="#14213d" strokeWidth="3" />
      <path d="M60 32 22 50l38 18 38-18-38-18Z" fill="#fff" stroke="#14213d" strokeWidth="3" strokeLinejoin="round" />
      <path d="M38 62v14c0 6 10 12 22 12s22-6 22-12V62" fill="none" stroke="#14213d" strokeWidth="3" strokeLinecap="round" />
      <path d="M98 50v22" stroke="#14213d" strokeWidth="3" strokeLinecap="round" />
      <circle cx="98" cy="75" r="4" fill="#14213d" />
    </svg>
  );
}

export function Scene() {
  return (
    <svg className="scene" viewBox="0 0 240 200" aria-hidden="true">
      <circle cx="96" cy="76" r="50" fill="#22c1d6" />
      <g stroke="#14213d" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 184h204" fill="none" />
        <path d="M60 184l8-44h44l8 44Z" fill="#fff" />
        <path d="M90 140V72" fill="none" />
        <path d="M90 140C90 112 70 98 52 94c4 22 18 36 38 46Z" fill="#22c1d6" />
        <path d="M90 140c0-28 20-44 40-46-4 24-18 38-40 46Z" fill="#fff" />
        <rect x="150" y="104" width="16" height="80" fill="#fff" />
        <rect x="170" y="116" width="14" height="68" fill="#22c1d6" />
        <rect x="188" y="98" width="16" height="86" fill="#fff" />
        <path d="M24 40l8 8m0-8-8 8M190 52l7 7m0-7-7 7" fill="none" />
      </g>
    </svg>
  );
}

export default function Card({ title, note, full, children }) {
  return (
    <section className={full ? "card full" : "card"}>
      <aside className="card-side">
        <Avatar />
        <p>{note}</p>
        <Scene />
      </aside>
      <div className="card-main pf">
        <h1>{title}</h1>
        {children}
      </div>
    </section>
  );
}
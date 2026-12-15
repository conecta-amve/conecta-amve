// Ícones do canvas de design, em traço, herdando a cor do texto.
type Props = { className?: string };

const base = { fill: "none", stroke: "currentColor", "aria-hidden": true } as const;

export function IconeInicio({ className = "size-7" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.5} className={className} {...base}>
      <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    </svg>
  );
}

export function IconeAgenda({ className = "size-7" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.5} className={className} {...base}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}

export function IconeReunioes({ className = "h-7 w-10" }: Props) {
  return (
    <svg viewBox="0 0 36 24" strokeWidth={1.5} className={className} {...base}>
      <circle cx="8" cy="8" r="3" />
      <circle cx="28" cy="8" r="3" />
      <circle cx="18" cy="11" r="3" />
      <path d="M2 18c0-3 3-5 6-5s6 2 6 5M22 18c0-3 3-5 6-5s6 2 6 5M12 21c0-3 3-5 6-5s6 2 6 5" />
    </svg>
  );
}

export function IconeAlerta({ className = "size-7" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.5} className={className} {...base}>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </svg>
  );
}

export function IconeMenu({ className = "size-7" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={2.2} strokeLinecap="round" className={className} {...base}>
      <path d="M3 6h18M3 12h18M3 18h18" />
    </svg>
  );
}

export function IconeMensagem({ className = "size-6" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.6} strokeLinejoin="round" className={className} {...base}>
      <path d="M4 5h16v11H9l-5 4z" />
    </svg>
  );
}

export function IconeLocal({ className = "size-6" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.5} className={className} {...base}>
      <path d="M12 22s7-7.2 7-12.5A7 7 0 0 0 5 9.5C5 14.8 12 22 12 22z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

export function IconeBiblioteca({ className = "size-10" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.3} className={className} {...base}>
      <path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.5-1 3 15.5-3.5 1z" />
    </svg>
  );
}

export function IconeVoltar({ className = "size-6" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} {...base}>
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

export function IconeSeta({ className = "size-4" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={2} className={className} {...base}>
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

export function IconePessoa({ className = "size-5" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.6} className={className} {...base}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </svg>
  );
}

export function IconeTarefa({ className = "size-5" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.6} className={className} {...base}>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8 12l3 3 5-6" />
    </svg>
  );
}

export function IconeConquista({ className = "size-5" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.6} className={className} {...base}>
      <circle cx="12" cy="9" r="6" />
      <path d="M8.5 14L7 22l5-3 5 3-1.5-8" />
    </svg>
  );
}

export function IconeInfo({ className = "size-5" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.6} className={className} {...base}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.5v.5" />
    </svg>
  );
}

export function IconeEquipe({ className = "size-5" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.6} className={className} {...base}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2 .6 3.5 2.3 3.5 5.2" />
    </svg>
  );
}

export function IconeSair({ className = "size-5" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} {...base}>
      <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />
    </svg>
  );
}

export function IconeNoticia({ className = "size-5" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.6} strokeLinejoin="round" className={className} {...base}>
      <path d="M4 5h13v14H6a2 2 0 0 1-2-2z" />
      <path d="M17 9h3v8a2 2 0 0 1-2 2h-1M7 9h7M7 13h7M7 16h4" />
    </svg>
  );
}

export function IconeAjustes({ className = "size-5" }: Props) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={1.6} className={className} {...base}>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </svg>
  );
}

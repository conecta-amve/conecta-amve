const CHAVE = "abertura-vista";

/*
 * Roda logo que a página chega, antes do React: se a animação já passou nesta abertura do app
 * (sessionStorage) ou o aparelho pede menos movimento, esconde na hora; se não, some sozinha
 * ao fim. Assim o conteúdo nunca pisca antes da abertura.
 */
const SCRIPT = `(function(){var e=document.getElementById('abertura');if(!e)return;try{if(sessionStorage.getItem('${CHAVE}')||matchMedia('(prefers-reduced-motion: reduce)').matches){e.style.display='none';return}sessionStorage.setItem('${CHAVE}','1')}catch(x){}var f=function(){e.style.opacity='0';setTimeout(function(){e.style.display='none'},500)};e.addEventListener('click',f);setTimeout(f,2600)})();`;

/**
 * Animação de abertura: fundo roxo escuro, o "n" do Conecta se forma (os três traços coloridos
 * e depois o arco branco) e em seguida aparece "conecta amve".
 */
export function Abertura() {
  return (
    <div
      id="abertura"
      aria-hidden="true"
      suppressHydrationWarning
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-[#3a0052] transition-opacity duration-500"
    >
      <svg viewBox="80 110 680 570" className="h-36 w-auto">
        <defs>
          <clipPath id="abertura-arco">
            <rect className="abertura-arco-mascara" x="80" y="110" width="0" height="570" />
          </clipPath>
        </defs>
        <path
          className="abertura-traco abertura-t1"
          fill="#a2c43a"
          d="M185.21,298.08c-41.6-45.65-73.1-67.84-88.69-73.39l35.84-100.67c38.1,13.57,82.46,47.9,131.82,102.06l-78.97,72Z"
        />
        <path
          className="abertura-traco abertura-t2"
          fill="#46c9cc"
          d="M270.87,410.850c-24.77-39.28-55.19-79.34-85.67-112.78l78.99-71.970c34.58,37.96,69.05,83.32,97.07,127.75l-90.39,57Z"
        />
        <path
          className="abertura-traco abertura-t3"
          fill="#f87d73"
          d="M319.81,511.34c-6.9-25.66-24.28-61.36-48.94-100.5l90.41-56.98c21.37,33.92,49.43,83.97,61.72,129.76l-103.19,27.72Z"
        />
        <path
          clipPath="url(#abertura-arco)"
          fill="#f2f2f2"
          d="M276.45,668.96c-36.52,0-72.52-11.550-99.34-34.21-23.8-20.12-74.17-78.77-27.96-188.53,43.18-102.54,119.42-208.99,177.35-247.61,109.56-73.07,222.38-65.29,294.4,20.21,63.64,75.58,66.58,225.07,63.99,384.64-.28,17.26-.54,33.04-.54,46.68h-106.86c0-14.15.27-30.51.55-48.41,1.49-91.85,4.28-262.83-38.87-314.07-45.630-54.2-108.61-29.98-153.39-.15-35.41,23.61-100.85,111.63-138.13,200.180-6.24,14.8-18.86,50.81-1.54,65.45,14.05,11.89,43.45,12.15,61.69.56,9.31-5.91,19.08-16.060,12.020-42.35l103.19-27.74c17.76,66.06-3.9,125.99-57.93,160.3-26.42,16.78-57.71,25.04-88.62,25.05Z"
        />
      </svg>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
      <p className="abertura-texto font-titulo text-[34px] leading-none font-semibold tracking-[-0.02em] text-[#f2f2f2] lowercase">
        conecta amve
      </p>
    </div>
  );
}

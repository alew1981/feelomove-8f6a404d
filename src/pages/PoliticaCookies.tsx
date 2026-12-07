import { Link } from 'react-router-dom';
import LegalPage from '@/components/LegalPage';
import { COMPLIANCE } from '@/config/compliance';
import { openCookiePreferences } from '@/lib/consent';
import { useTranslation } from '@/hooks/useTranslation';

type Row = [string, string, string, string, string];

const ROWS_ES: Row[] = [
  ['fm_cookie_consent', 'Feelomove+ (localStorage)', 'Necesaria', 'Guarda tu elección sobre cookies', '24 meses'],
  ['preferredLanguage, feelomove_favorites, feelomove_cart', 'Feelomove+ (localStorage)', 'Necesaria / funcional', 'Idioma, favoritos y cesta que tú eliges', 'Hasta que los borres'],
  ['_ga, _ga_*', 'Google Analytics (Google Ireland Ltd.)', 'Analítica', 'Contar visitas y medir el uso de la web', '24 meses'],
  ['_pk_id, _pk_ses', 'Matomo (alojado en optimizar.info)', 'Analítica', 'Estadísticas de uso de la web', '13 meses / 30 min'],
  ['OpenReplay', 'OpenReplay', 'Analítica', 'Grabación anónima de sesiones para detectar errores de uso', 'Sesión'],
];
const ROWS_EN: Row[] = [
  ['fm_cookie_consent', 'Feelomove+ (localStorage)', 'Necessary', 'Stores your cookie choice', '24 months'],
  ['preferredLanguage, feelomove_favorites, feelomove_cart', 'Feelomove+ (localStorage)', 'Necessary / functional', 'Language, favourites and basket you choose', 'Until you delete them'],
  ['_ga, _ga_*', 'Google Analytics (Google Ireland Ltd.)', 'Analytics', 'Count visits and measure site usage', '24 months'],
  ['_pk_id, _pk_ses', 'Matomo (hosted at optimizar.info)', 'Analytics', 'Site usage statistics', '13 months / 30 min'],
  ['OpenReplay', 'OpenReplay', 'Analytics', 'Anonymous session recording to detect usability errors', 'Session'],
];

const PoliticaCookies = () => {
  const { localePath } = useTranslation();
  const t = COMPLIANCE.titular;
  const table = (rows: Row[], h: string[]) => (
    <div className="overflow-x-auto">
      <table>
        <thead><tr>{h.map((x) => <th key={x}>{x}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
  const button = (label: string) => (
    <button type="button" onClick={openCookiePreferences} className="mt-2 rounded-full bg-accent text-accent-foreground font-bold px-5 py-2 text-sm">
      {label}
    </button>
  );

  return (
    <LegalPage
      titleEs="Política de Cookies"
      titleEn="Cookie Policy"
      descEs="Qué cookies usa FEELOMOVE+, para qué y cómo aceptarlas, rechazarlas o retirarlas."
      descEn="Which cookies FEELOMOVE+ uses, why, and how to accept, reject or withdraw them."
      children={(isEN) => isEN ? (
        <>
          <section>
            <h2>1. What are cookies?</h2>
            <p>Cookies and similar technologies (such as localStorage) are small files stored on your device when you visit a website. Some are needed for the site to work; others help us understand how it is used.</p>
          </section>
          <section>
            <h2>2. Cookies we use</h2>
            {table(ROWS_EN, ['Name', 'Provider', 'Type', 'Purpose', 'Duration'])}
            <p>Analytics cookies are only installed if you accept them. Google may process data in the United States under the EU-US Data Privacy Framework.</p>
          </section>
          <section>
            <h2>3. How to accept, reject or withdraw consent</h2>
            <p>You can change your choice at any time:</p>
            {button('Cookie settings')}
            <p>You can also delete cookies from your browser settings (Chrome, Safari, Firefox, Edge).</p>
          </section>
          <section>
            <h2>4. More information</h2>
            <p>Controller and contact: see the <Link to={localePath('/aviso-legal')}>Legal Notice</Link> or write to <a href={`mailto:${t.email}`}>{t.email}</a>. See also our <Link to={localePath('/politica-privacidad')}>Privacy Policy</Link>.</p>
          </section>
        </>
      ) : (
        <>
          <section>
            <h2>1. ¿Qué son las cookies?</h2>
            <p>Las cookies y tecnologías similares (como localStorage) son pequeños archivos que se guardan en tu dispositivo al visitar una web. Unas son necesarias para que funcione; otras nos ayudan a entender cómo se usa.</p>
          </section>
          <section>
            <h2>2. Cookies que usamos</h2>
            {table(ROWS_ES, ['Nombre', 'Proveedor', 'Tipo', 'Finalidad', 'Duración'])}
            <p>Las cookies de analítica solo se instalan si las aceptas. Google puede tratar datos en Estados Unidos al amparo del Marco de Privacidad de Datos UE-EE. UU.</p>
          </section>
          <section>
            <h2>3. Cómo aceptar, rechazar o retirar el consentimiento</h2>
            <p>Puedes cambiar tu elección en cualquier momento:</p>
            {button('Configurar cookies')}
            <p>También puedes borrar las cookies desde la configuración de tu navegador (Chrome, Safari, Firefox, Edge).</p>
          </section>
          <section>
            <h2>4. Más información</h2>
            <p>Responsable y contacto: consulta el <Link to={localePath('/aviso-legal')}>Aviso Legal</Link> o escribe a <a href={`mailto:${t.email}`}>{t.email}</a>. Consulta también nuestra <Link to={localePath('/politica-privacidad')}>Política de Privacidad</Link>.</p>
          </section>
        </>
      )}
    />
  );
};

export default PoliticaCookies;

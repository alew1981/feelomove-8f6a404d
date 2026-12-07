import { Link } from 'react-router-dom';
import LegalPage from '@/components/LegalPage';
import { COMPLIANCE, titularField } from '@/config/compliance';
import { useTranslation } from '@/hooks/useTranslation';

/** Política de Privacidad completa (RGPD art. 13). Sustituye a la anterior cuando legalPagesEnabled = true. */
const PoliticaPrivacidadV2 = () => {
  const { localePath } = useTranslation();
  const t = COMPLIANCE.titular;
  const mail = <a href={`mailto:${t.email}`}>{t.email}</a>;
  return (
    <LegalPage
      titleEs="Política de Privacidad"
      titleEn="Privacy Policy"
      descEs="Cómo FEELOMOVE+ trata tus datos personales: newsletter, avisos de entradas, analítica y tus derechos."
      descEn="How FEELOMOVE+ processes your personal data: newsletter, ticket alerts, analytics and your rights."
      children={(isEN) => isEN ? (
        <>
          <section>
            <h2>1. Who is responsible for your data?</h2>
            <p>{titularField(t.nombre, true)} (Tax ID {titularField(t.nif, true)}), {titularField(t.domicilio, true)}. Contact: {mail}. Full details in the <Link to={localePath('/aviso-legal')}>Legal Notice</Link>.</p>
          </section>
          <section>
            <h2>2. What data we process, why, and on what basis</h2>
            <ul>
              <li><strong>Newsletter:</strong> your email, language and, if you give it, your name. Purpose: send you a weekly email with events and ticket + hotel deals. Basis: your consent (art. 6.1.a GDPR), confirmed by email (double opt-in).</li>
              <li><strong>Ticket alerts:</strong> your email and the event. Purpose: tell you when tickets are available. Basis: your request and consent.</li>
              <li><strong>Proof of consent:</strong> date, text accepted, version, browser and an encrypted (hashed) version of your IP. Purpose: be able to prove your consent. Basis: legal obligation and legitimate interest (art. 6.1.c and f).</li>
              <li><strong>Analytics:</strong> pages visited, device and approximate location, only if you accept cookies. See the <Link to={localePath('/politica-cookies')}>Cookie Policy</Link>. Basis: your consent.</li>
              <li><strong>Favourites and basket:</strong> stored only in your browser; we do not receive them.</li>
            </ul>
            <p>We do not make automated decisions or profiles with legal effects. We do not sell your data.</p>
          </section>
          <section>
            <h2>3. How long we keep it</h2>
            <ul>
              <li>Newsletter: until you unsubscribe. Unconfirmed sign-ups are deleted after 30 days.</li>
              <li>Ticket alerts: until the event takes place or you ask us to delete them.</li>
              <li>Proof of consent and unsubscription: up to 3 years after you unsubscribe, to respond to possible claims.</li>
              <li>Analytics: up to 24 months (Google Analytics) and 13 months (Matomo).</li>
            </ul>
          </section>
          <section>
            <h2>4. Who we share it with</h2>
            <p>Only with providers that process data on our behalf under a data processing agreement:</p>
            <ul>
              <li><strong>Supabase</strong> (database, servers in Zurich, Switzerland, a country with an EU adequacy decision).</li>
              <li><strong>Resend</strong> (sending emails, United States; Standard Contractual Clauses).</li>
              <li><strong>Vercel / Lovable</strong> (website hosting).</li>
              <li><strong>Google Analytics, Matomo and OpenReplay</strong> (analytics, only with your consent; Google under the EU-US Data Privacy Framework).</li>
            </ul>
            <p>When you click to buy tickets or book a hotel you go to the seller's website (e.g. Ticketmaster), which processes your data under its own privacy policy.</p>
          </section>
          <section>
            <h2>5. Your rights</h2>
            <p>You can access, rectify or delete your data, object to or restrict its processing, request portability and withdraw your consent at any time, by writing to {mail}. To stop receiving the newsletter, use the "unsubscribe" link at the bottom of every email. If you believe we have not handled your data properly, you can complain to the Spanish Data Protection Agency (<a href="https://www.aepd.es" target="_blank" rel="noopener noreferrer">www.aepd.es</a>).</p>
          </section>
          <section>
            <h2>6. Minors</h2>
            <p>The newsletter is for people aged 14 or over (art. 7 LOPDGDD).</p>
          </section>
          <section>
            <h2>7. Changes</h2>
            <p>If we change this policy we will update the date at the top and, if the change is important, let subscribers know by email.</p>
          </section>
        </>
      ) : (
        <>
          <section>
            <h2>1. ¿Quién es el responsable de tus datos?</h2>
            <p>{titularField(t.nombre, false)} (NIF {titularField(t.nif, false)}), {titularField(t.domicilio, false)}. Contacto: {mail}. Datos completos en el <Link to={localePath('/aviso-legal')}>Aviso Legal</Link>.</p>
          </section>
          <section>
            <h2>2. Qué datos tratamos, para qué y con qué base</h2>
            <ul>
              <li><strong>Newsletter:</strong> tu email, idioma y, si nos lo das, tu nombre. Finalidad: enviarte un email semanal con eventos y ofertas de entrada + hotel. Base: tu consentimiento (art. 6.1.a RGPD), confirmado por email (doble opt-in).</li>
              <li><strong>Avisos de entradas:</strong> tu email y el evento. Finalidad: avisarte cuando haya entradas. Base: tu solicitud y consentimiento.</li>
              <li><strong>Prueba del consentimiento:</strong> fecha, texto aceptado, versión, navegador y una versión cifrada (hash) de tu IP. Finalidad: poder demostrar tu consentimiento. Base: obligación legal e interés legítimo (art. 6.1.c y f).</li>
              <li><strong>Analítica:</strong> páginas visitadas, dispositivo y ubicación aproximada, solo si aceptas las cookies. Ver la <Link to={localePath('/politica-cookies')}>Política de Cookies</Link>. Base: tu consentimiento.</li>
              <li><strong>Favoritos y cesta:</strong> se guardan solo en tu navegador; no los recibimos.</li>
            </ul>
            <p>No tomamos decisiones automatizadas ni hacemos perfiles con efectos jurídicos. No vendemos tus datos.</p>
          </section>
          <section>
            <h2>3. Cuánto tiempo los guardamos</h2>
            <ul>
              <li>Newsletter: hasta que te des de baja. Las altas sin confirmar se borran a los 30 días.</li>
              <li>Avisos de entradas: hasta que se celebre el evento o nos pidas borrarlos.</li>
              <li>Prueba del consentimiento y de la baja: hasta 3 años después de la baja, para atender posibles reclamaciones.</li>
              <li>Analítica: hasta 24 meses (Google Analytics) y 13 meses (Matomo).</li>
            </ul>
          </section>
          <section>
            <h2>4. Con quién los compartimos</h2>
            <p>Solo con proveedores que los tratan por cuenta nuestra con contrato de encargado del tratamiento:</p>
            <ul>
              <li><strong>Supabase</strong> (base de datos, servidores en Zúrich, Suiza, país con decisión de adecuación de la UE).</li>
              <li><strong>Resend</strong> (envío de emails, Estados Unidos; cláusulas contractuales tipo).</li>
              <li><strong>Vercel / Lovable</strong> (alojamiento de la web).</li>
              <li><strong>Google Analytics, Matomo y OpenReplay</strong> (analítica, solo con tu consentimiento; Google al amparo del Marco de Privacidad de Datos UE-EE. UU.).</li>
            </ul>
            <p>Cuando pulsas para comprar entradas o reservar hotel vas a la web del vendedor (p. ej. Ticketmaster), que trata tus datos según su propia política de privacidad.</p>
          </section>
          <section>
            <h2>5. Tus derechos</h2>
            <p>Puedes acceder a tus datos, rectificarlos o suprimirlos, oponerte o limitar su tratamiento, pedir la portabilidad y retirar tu consentimiento en cualquier momento, escribiendo a {mail}. Para dejar de recibir la newsletter, usa el enlace "darse de baja" al pie de cada email. Si crees que no hemos tratado bien tus datos, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es" target="_blank" rel="noopener noreferrer">www.aepd.es</a>).</p>
          </section>
          <section>
            <h2>6. Menores</h2>
            <p>La newsletter es para mayores de 14 años (art. 7 LOPDGDD).</p>
          </section>
          <section>
            <h2>7. Cambios</h2>
            <p>Si cambiamos esta política actualizaremos la fecha de arriba y, si el cambio es importante, lo avisaremos por email a los suscriptores.</p>
          </section>
        </>
      )}
    />
  );
};

export default PoliticaPrivacidadV2;

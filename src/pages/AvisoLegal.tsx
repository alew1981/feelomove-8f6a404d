import { Link } from 'react-router-dom';
import LegalPage from '@/components/LegalPage';
import { COMPLIANCE, titularField } from '@/config/compliance';
import { useTranslation } from '@/hooks/useTranslation';

const AvisoLegal = () => {
  const { localePath } = useTranslation();
  const t = COMPLIANCE.titular;
  return (
    <LegalPage
      titleEs="Aviso Legal"
      titleEn="Legal Notice"
      descEs="Datos identificativos del titular de FEELOMOVE+ y condiciones de uso del sitio web."
      descEn="Identification details of the owner of FEELOMOVE+ and website terms."
      children={(isEN) => isEN ? (
        <>
          <section>
            <h2>1. Website owner</h2>
            <p>In compliance with article 10 of Spanish Law 34/2002 on Information Society Services (LSSI-CE), the owner of feelomove.com is:</p>
            <ul>
              <li><strong>Name / company:</strong> {titularField(t.nombre, true)}</li>
              <li><strong>Tax ID (NIF/CIF):</strong> {titularField(t.nif, true)}</li>
              <li><strong>Address:</strong> {titularField(t.domicilio, true)}</li>
              {t.registro && <li><strong>Registry details:</strong> {t.registro}</li>}
              <li><strong>Email:</strong> <a href={`mailto:${t.email}`}>{t.email}</a></li>
            </ul>
          </section>
          <section>
            <h2>2. Purpose of the website</h2>
            <p>FEELOMOVE+ is a website that helps you find concerts and festivals and accommodation nearby. We do not sell tickets or hotel stays directly: purchases are made on the websites of third parties (such as Ticketmaster or our accommodation partners), under their own terms.</p>
          </section>
          <section>
            <h2>3. Prices and information</h2>
            <p>Prices, dates and availability come from third parties and may change. We update them often, but the final price and conditions are always those shown by the seller at the time of purchase.</p>
          </section>
          <section>
            <h2>4. Intellectual property</h2>
            <p>The design, texts, logo and code of this website belong to the owner or are used under licence. Artist names, images and brands belong to their respective owners and are shown for information only.</p>
          </section>
          <section>
            <h2>5. Liability</h2>
            <p>We are not responsible for the content of linked third-party websites or for purchases made on them. Use of this website is subject to these terms and to our <Link to={localePath('/terminos-uso')}>Terms of Use</Link>.</p>
          </section>
          <section>
            <h2>6. Personal data and cookies</h2>
            <p>See our <Link to={localePath('/politica-privacidad')}>Privacy Policy</Link> and <Link to={localePath('/politica-cookies')}>Cookie Policy</Link>.</p>
          </section>
          <section>
            <h2>7. Applicable law</h2>
            <p>These terms are governed by Spanish law. Consumers may go to the courts of their place of residence.</p>
          </section>
        </>
      ) : (
        <>
          <section>
            <h2>1. Titular del sitio web</h2>
            <p>En cumplimiento del artículo 10 de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), el titular de feelomove.com es:</p>
            <ul>
              <li><strong>Nombre / razón social:</strong> {titularField(t.nombre, false)}</li>
              <li><strong>NIF/CIF:</strong> {titularField(t.nif, false)}</li>
              <li><strong>Domicilio:</strong> {titularField(t.domicilio, false)}</li>
              {t.registro && <li><strong>Datos registrales:</strong> {t.registro}</li>}
              <li><strong>Email:</strong> <a href={`mailto:${t.email}`}>{t.email}</a></li>
            </ul>
          </section>
          <section>
            <h2>2. Objeto del sitio web</h2>
            <p>FEELOMOVE+ es una web que te ayuda a encontrar conciertos y festivales y alojamiento cerca. No vendemos directamente entradas ni estancias: la compra se hace en las webs de terceros (como Ticketmaster o nuestros socios de alojamiento), con sus propias condiciones.</p>
          </section>
          <section>
            <h2>3. Precios e información</h2>
            <p>Los precios, fechas y disponibilidad proceden de terceros y pueden cambiar. Los actualizamos con frecuencia, pero el precio y las condiciones finales son siempre los que muestre el vendedor en el momento de la compra.</p>
          </section>
          <section>
            <h2>4. Propiedad intelectual</h2>
            <p>El diseño, los textos, el logotipo y el código de esta web son del titular o se usan con licencia. Los nombres, imágenes y marcas de artistas pertenecen a sus titulares y se muestran solo a título informativo.</p>
          </section>
          <section>
            <h2>5. Responsabilidad</h2>
            <p>No somos responsables del contenido de las webs de terceros enlazadas ni de las compras realizadas en ellas. El uso de esta web se rige por este aviso y por nuestros <Link to={localePath('/terminos-uso')}>Términos de Uso</Link>.</p>
          </section>
          <section>
            <h2>6. Datos personales y cookies</h2>
            <p>Consulta nuestra <Link to={localePath('/politica-privacidad')}>Política de Privacidad</Link> y nuestra <Link to={localePath('/politica-cookies')}>Política de Cookies</Link>.</p>
          </section>
          <section>
            <h2>7. Legislación aplicable</h2>
            <p>Este aviso se rige por la ley española. Los consumidores pueden acudir a los juzgados de su domicilio.</p>
          </section>
        </>
      )}
    />
  );
};

export default AvisoLegal;

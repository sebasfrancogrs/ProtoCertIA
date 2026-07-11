const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

let _client = null;

function getClient() {
  if (!_client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error('SUPABASE_URL y SUPABASE_ANON_KEY son requeridos en .env');
    _client = createClient(url, key);
  }
  return _client;
}

async function saveCertificate(certData, pdfBuffer) {
  const sb = getClient();
  const lote = certData.lote_protokimica || certData.lote_fabricante || `CERT-${Date.now()}`;
  const filename = `${lote.replace(/\s+/g, '_')}_${Date.now()}.pdf`;

  let pdf_url = null;
  if (pdfBuffer) {
    const { data: uploadData, error: uploadError } = await sb.storage
      .from('certificates')
      .upload(`pdfs/${filename}`, pdfBuffer, { contentType: 'application/pdf', upsert: true });

    if (uploadError) {
      console.warn('[Supabase] Error subiendo PDF:', uploadError.message);
    } else {
      const { data: urlData } = sb.storage.from('certificates').getPublicUrl(`pdfs/${filename}`);
      pdf_url = urlData?.publicUrl || null;
    }
  }

  const { data, error } = await sb
    .from('certificates')
    .insert({
      lote_pk: lote,
      codigo_pk: certData.codigo_pk || null,
      producto: certData.producto || null,
      proveedor: certData.proveedor || null,
      fecha_fab: parseDate(certData.fecha_fabricacion),
      fecha_venc: parseDate(certData.fecha_vencimiento),
      datos_json: certData,
      pdf_url,
    })
    .select()
    .single();

  if (error) throw new Error(`Supabase insert error: ${error.message}`);
  return data;
}

async function getCertificates({ search, limit = 50 } = {}) {
  const sb = getClient();
  let query = sb
    .from('certificates')
    .select('id, lote_pk, codigo_pk, producto, proveedor, fecha_fab, fecha_venc, pdf_url, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (search) {
    query = query.or(`lote_pk.ilike.%${search}%,producto.ilike.%${search}%,proveedor.ilike.%${search}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Supabase query error: ${error.message}`);
  return data || [];
}

async function getCertificateById(id) {
  const sb = getClient();
  const { data, error } = await sb.from('certificates').select('*').eq('id', id).single();
  if (error) throw new Error(`Supabase query error: ${error.message}`);
  return data;
}

function parseDate(str) {
  if (!str) return null;
  const parts = str.split('/');
  if (parts.length === 3) {
    const [d, m, y] = parts;
    const year = y.length === 2 ? `20${y}` : y;
    return `${year}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return null;
}

module.exports = { saveCertificate, getCertificates, getCertificateById };

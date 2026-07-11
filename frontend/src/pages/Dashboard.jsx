import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCertificates } from '../api/client';

export default function Dashboard() {
  const navigate = useNavigate();
  const [certs, setCerts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    load();
  }, []);

  async function load(q = '') {
    setLoading(true);
    setError(null);
    try {
      const data = await getCertificates(q);
      setCerts(data);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleSearch(e) {
    const val = e.target.value;
    setSearch(val);
    load(val);
  }

  function formatDate(str) {
    if (!str) return '—';
    const d = new Date(str);
    if (isNaN(d)) return str;
    return d.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <div className="bg-blue-900 text-white px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="bg-white text-blue-900 font-black text-sm px-2 py-1 rounded">PK</span>
            <span className="font-bold">Protokimica QA</span>
          </div>
          <span className="text-blue-300 text-sm">Historial de Certificados</span>
        </div>
        <button
          onClick={() => navigate('/')}
          className="bg-yellow-400 hover:bg-yellow-300 text-blue-900 font-bold px-5 py-2 rounded-lg text-sm"
        >
          + Nuevo Certificado
        </button>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm text-center">
            <p className="text-3xl font-black text-blue-900">{certs.length}</p>
            <p className="text-gray-500 text-sm mt-1">Certificados generados</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm text-center">
            <p className="text-3xl font-black text-green-600">
              {certs.filter((c) => c.pdf_url).length}
            </p>
            <p className="text-gray-500 text-sm mt-1">Con PDF en nube</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm text-center">
            <p className="text-3xl font-black text-yellow-500">
              {new Set(certs.map((c) => c.proveedor)).size}
            </p>
            <p className="text-gray-500 text-sm mt-1">Proveedores distintos</p>
          </div>
        </div>

        {/* Search */}
        <div className="mb-4">
          <input
            type="text"
            value={search}
            onChange={handleSearch}
            placeholder="🔍  Buscar por lote, producto o proveedor..."
            className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-sm"
          />
        </div>

        {/* Table */}
        {loading ? (
          <div className="text-center py-12 text-gray-400">Cargando...</div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
            <p className="text-red-700 font-semibold">Error al cargar</p>
            <p className="text-red-500 text-sm mt-1">{error}</p>
            <p className="text-gray-400 text-xs mt-2">¿Supabase configurado en el .env?</p>
          </div>
        ) : certs.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <p className="text-4xl mb-3">📭</p>
            <p className="font-medium">No hay certificados aún</p>
            <p className="text-sm">Sube el primer certificado de proveedor para comenzar</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-blue-900 text-white">
                  <th className="px-4 py-3 text-left font-semibold">Lote PK</th>
                  <th className="px-4 py-3 text-left font-semibold">Producto</th>
                  <th className="px-4 py-3 text-left font-semibold">Proveedor</th>
                  <th className="px-4 py-3 text-center font-semibold">Fabricación</th>
                  <th className="px-4 py-3 text-center font-semibold">Vencimiento</th>
                  <th className="px-4 py-3 text-center font-semibold">PDF</th>
                </tr>
              </thead>
              <tbody>
                {certs.map((c, i) => (
                  <tr
                    key={c.id}
                    className={`border-b border-gray-100 hover:bg-blue-50/30 transition-colors ${i % 2 === 1 ? 'bg-gray-50/40' : ''}`}
                  >
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-blue-700 bg-blue-50 px-2 py-1 rounded">
                        {c.lote_pk || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-800">{c.producto || '—'}</td>
                    <td className="px-4 py-3 text-gray-600 text-xs">{c.proveedor || '—'}</td>
                    <td className="px-4 py-3 text-center text-gray-500 text-xs">{formatDate(c.fecha_fab)}</td>
                    <td className="px-4 py-3 text-center text-gray-500 text-xs">{formatDate(c.fecha_venc)}</td>
                    <td className="px-4 py-3 text-center">
                      {c.pdf_url ? (
                        <a
                          href={c.pdf_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 hover:text-blue-800 text-xs font-medium"
                        >
                          ⬇ Descargar
                        </a>
                      ) : (
                        <span className="text-gray-300 text-xs">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

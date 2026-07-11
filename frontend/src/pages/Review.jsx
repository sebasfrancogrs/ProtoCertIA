import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { generateCertificate, searchProducts, extractCertificate } from '../api/client';
import ParamsTable from '../components/ParamsTable';

const DEFAULT_CERT = {
  producto: '',
  codigo_pk: '',
  proveedor: '',
  lote_fabricante: '',
  lote_protokimica: '',
  fecha_fabricacion: '',
  fecha_vencimiento: '',
  revisado_por: 'Diego A Higuita R.',
  aprobado_por: 'Catherine Tobón',
  parametros: [],
};

export default function Review() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [cert, setCert] = useState(() => ({ ...DEFAULT_CERT, ...state?.extracted }));
  const [generating, setGenerating] = useState(false);
  const [rescanning, setRescanning] = useState(false);
  const [productSuggestions, setProductSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  // El tablero de coincidencias se muestra hasta que el usuario confirme un producto
  const [showMatchBoard, setShowMatchBoard] = useState(true);

  const filename = state?.filename || 'certificado';
  const sourceFile = state?.file || null;

  async function handleRescan() {
    if (!sourceFile) return toast.error('No se encontró el archivo original; vuelve a subirlo.');
    setRescanning(true);
    const toastId = toast.loading('Re-escaneando con IA (ignorando caché)...');
    try {
      const result = await extractCertificate(sourceFile, null, true);
      setCert({ ...DEFAULT_CERT, ...result.data });
      setShowMatchBoard(true);
      toast.success('Documento re-escaneado', { id: toastId });
    } catch (err) {
      toast.error(err.response?.data?.error || err.message, { id: toastId });
    } finally {
      setRescanning(false);
    }
  }

  useEffect(() => {
    if (!state?.extracted) navigate('/');
  }, [state, navigate]);

  function update(field, value) {
    setCert((prev) => ({ ...prev, [field]: value }));
  }

  async function handleProductSearch(val) {
    update('producto', val);
    if (val.length > 2) {
      const results = await searchProducts(val);
      setProductSuggestions(results);
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  }

  function selectProduct(p) {
    setCert((prev) => ({ ...prev, producto: p.descripcion, codigo_pk: p.codigo }));
    setShowSuggestions(false);
    setShowMatchBoard(false); // confirmar y ocultar el tablero para ver el formulario
  }

  async function handleGenerate() {
    if (!cert.producto) return toast.error('El nombre del producto es requerido');
    if (!cert.lote_protokimica) return toast.error('El número de lote Protokimica es requerido');
    if (cert.parametros.length === 0) return toast.error('Debe haber al menos un parámetro');

    setGenerating(true);
    const toastId = toast.loading('Generando certificado PDF...');
    try {
      const blob = await generateCertificate(cert);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cert_${cert.lote_protokimica || 'nuevo'}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('¡Certificado generado y guardado!', { id: toastId });
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.error || err.message, { id: toastId });
    } finally {
      setGenerating(false);
    }
  }

  const Field = ({ label, field, placeholder, required }) => (
    <div>
      <label className="block text-xs font-semibold text-gray-600 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        type="text"
        value={cert[field] || ''}
        onChange={(e) => update(field, e.target.value)}
        placeholder={placeholder}
        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <div className="bg-blue-900 text-white px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/')} className="text-blue-300 hover:text-white text-sm">
            ← Volver
          </button>
          <span className="text-blue-300">|</span>
          <div>
            <p className="font-bold">Revisión del Certificado</p>
            <p className="text-blue-300 text-xs">{filename}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {sourceFile && (
            <button
              onClick={handleRescan}
              disabled={rescanning || generating}
              className="bg-blue-700 hover:bg-blue-600 text-white font-medium px-4 py-2 rounded-lg text-sm disabled:opacity-50 transition-colors"
              title="Vuelve a procesar el documento con la IA, ignorando la caché"
            >
              {rescanning ? 'Re-escaneando...' : '🔄 Re-escanear con IA'}
            </button>
          )}
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="bg-yellow-400 hover:bg-yellow-300 text-blue-900 font-bold px-6 py-2 rounded-lg text-sm disabled:opacity-50 transition-colors"
          >
            {generating ? 'Generando...' : '⬇ Generar PDF'}
          </button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* Warnings */}
        {cert._warnings && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-start gap-3">
            <span className="text-xl">⚠️</span>
            <div>
              <p className="font-semibold text-yellow-800">Revisión recomendada</p>
              <p className="text-yellow-700 text-sm">{cert._warnings}</p>
            </div>
          </div>
        )}

        {/* Confirmación compacta tras seleccionar (tablero oculto) */}
        {cert._product_options?.length > 0 && !showMatchBoard && cert.codigo_pk && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center justify-between gap-3">
            <p className="text-green-800 text-sm">
              ✓ Producto confirmado:{' '}
              <span className="font-mono text-green-700">{cert.codigo_pk}</span>
              <span className="ml-2 font-semibold">{cert.producto}</span>
            </p>
            <button
              onClick={() => setShowMatchBoard(true)}
              className="text-xs text-green-700 hover:text-green-900 underline whitespace-nowrap"
            >
              cambiar
            </button>
          </div>
        )}

        {/* Product match — opciones candidatas de la lista Protokimica */}
        {cert._product_options?.length > 0 && showMatchBoard && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xl">🔍</span>
              <p className="text-blue-800 text-sm font-semibold">
                Coincidencias en la lista de productos Protokimica — selecciona la correcta:
              </p>
            </div>
            <div className="space-y-2">
              {cert._product_options.map((opt) => {
                const selected = cert.codigo_pk === opt.codigo;
                const pct = Math.round(opt.score * 100);
                const color = pct >= 70 ? 'bg-green-100 text-green-700' : pct >= 50 ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-600';
                return (
                  <button
                    key={opt.codigo}
                    onClick={() => selectProduct(opt)}
                    className={`w-full text-left flex items-center justify-between gap-3 px-3 py-2 rounded-lg border transition-colors ${
                      selected ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-gray-200 hover:border-blue-400'
                    }`}
                  >
                    <span className="text-sm">
                      <span className={`font-mono text-xs ${selected ? 'text-blue-100' : 'text-blue-700'}`}>{opt.codigo}</span>
                      <span className="ml-2">{opt.descripcion}</span>
                    </span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${selected ? 'bg-white/20 text-white' : color}`}>
                      {pct}%
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between mt-3">
              <p className="text-blue-500 text-xs">
                El código PK se asignará según tu selección.
              </p>
              <button
                onClick={() => {
                  setCert((prev) => ({ ...prev, codigo_pk: '' }));
                  setShowMatchBoard(false);
                }}
                className="text-xs text-gray-500 hover:text-gray-700 underline whitespace-nowrap"
              >
                Ninguna coincide — editar manualmente
              </button>
            </div>
          </div>
        )}

        {/* Header info */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <h2 className="font-bold text-gray-800 mb-4 text-base">📋 Información del Certificado</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Product with autocomplete */}
            <div className="md:col-span-2 relative">
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Producto <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={cert.producto || ''}
                onChange={(e) => handleProductSearch(e.target.value)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                placeholder="Nombre del producto"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {showSuggestions && productSuggestions.length > 0 && (
                <div className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg mt-1 shadow-lg max-h-48 overflow-y-auto">
                  {productSuggestions.map((p) => (
                    <button
                      key={p.codigo}
                      onMouseDown={() => selectProduct(p)}
                      className="w-full text-left px-3 py-2 hover:bg-blue-50 text-sm border-b border-gray-100 last:border-0"
                    >
                      <span className="font-mono text-blue-700 text-xs">{p.codigo}</span>
                      <span className="ml-2 text-gray-700">{p.descripcion}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Field label="Código PK" field="codigo_pk" placeholder="MP10160094" />
            <Field label="Proveedor / Fabricante" field="proveedor" placeholder="Nombre del fabricante" />
            <Field label="Lote del Fabricante" field="lote_fabricante" placeholder="Número de lote del proveedor" />
            <Field
              label="Lote Protokimica SAS"
              field="lote_protokimica"
              placeholder="10160094RMC2024011"
              required
            />
            <Field label="Fecha de Fabricación (DD/MM/YYYY)" field="fecha_fabricacion" placeholder="18/12/2023" />
            <Field label="Fecha de Vencimiento (DD/MM/YYYY)" field="fecha_vencimiento" placeholder="18/12/2025" />
            <Field label="Revisado por analista" field="revisado_por" placeholder="Nombre del analista" />
            <Field label="Aprobado por supervisor" field="aprobado_por" placeholder="Nombre del supervisor" />
          </div>
        </div>

        {/* Parameters table */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-gray-800 text-base">🧪 Parámetros de Análisis</h2>
            <span className="text-sm text-gray-500">{cert.parametros.length} parámetros</span>
          </div>
          <ParamsTable
            params={cert.parametros}
            onChange={(params) => update('parametros', params)}
          />
        </div>

        {/* Generate button bottom */}
        <div className="flex justify-end gap-3 pb-8">
          <button
            onClick={() => navigate('/')}
            className="px-6 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-100"
          >
            Cancelar
          </button>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="bg-blue-900 hover:bg-blue-800 text-white font-bold px-8 py-2 rounded-lg text-sm disabled:opacity-50 transition-colors"
          >
            {generating ? 'Generando...' : '⬇ Generar y Descargar PDF'}
          </button>
        </div>
      </div>
    </div>
  );
}

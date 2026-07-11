import { useState } from 'react';

const EMPTY_ROW = { nombre: '', unidad: '-', requisito: '', metodo: '', resultado: '' };

export default function ParamsTable({ params, onChange }) {
  function update(index, field, value) {
    const updated = params.map((p, i) => (i === index ? { ...p, [field]: value } : p));
    onChange(updated);
  }

  function addRow() {
    onChange([...params, { ...EMPTY_ROW }]);
  }

  function removeRow(index) {
    onChange(params.filter((_, i) => i !== index));
  }

  function moveRow(index, dir) {
    const arr = [...params];
    const target = index + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    onChange(arr);
  }

  const ColHeader = ({ label, className = '' }) => (
    <th className={`px-2 py-2 text-xs font-bold text-white bg-blue-900 text-center ${className}`}>{label}</th>
  );

  const Cell = ({ index, field, width, align = 'left' }) => (
    <td className="px-1 py-1">
      <input
        type="text"
        value={params[index][field] || ''}
        onChange={(e) => update(index, field, e.target.value)}
        className={`w-full border-0 bg-transparent text-xs px-1 py-1 focus:outline-none focus:bg-blue-50 rounded text-${align}`}
        style={{ minWidth: width }}
      />
    </td>
  );

  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr>
              <ColHeader label="PARÁMETRO" className="text-left" />
              <ColHeader label="UNIDAD" />
              <ColHeader label="REQUISITO" />
              <ColHeader label="MÉTODO" />
              <ColHeader label="RESULTADOS" />
              <th className="px-2 py-2 bg-blue-900 w-16" />
            </tr>
          </thead>
          <tbody>
            {params.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center py-8 text-gray-400 text-sm">
                  No hay parámetros. Agrega uno manualmente o sube un certificado.
                </td>
              </tr>
            )}
            {params.map((p, i) => (
              <tr
                key={i}
                className={`border-b border-gray-100 hover:bg-blue-50/30 ${i % 2 === 1 ? 'bg-gray-50/50' : 'bg-white'}`}
              >
                <Cell index={i} field="nombre" width="140px" />
                <Cell index={i} field="unidad" width="60px" align="center" />
                <Cell index={i} field="requisito" width="120px" align="center" />
                <Cell index={i} field="metodo" width="90px" align="center" />
                <Cell index={i} field="resultado" width="90px" align="center" />
                <td className="px-1 py-1 text-center">
                  <div className="flex items-center gap-1 justify-center">
                    <button
                      onClick={() => moveRow(i, -1)}
                      disabled={i === 0}
                      className="text-gray-400 hover:text-gray-600 disabled:opacity-20 text-xs px-1"
                      title="Subir"
                    >
                      ▲
                    </button>
                    <button
                      onClick={() => moveRow(i, 1)}
                      disabled={i === params.length - 1}
                      className="text-gray-400 hover:text-gray-600 disabled:opacity-20 text-xs px-1"
                      title="Bajar"
                    >
                      ▼
                    </button>
                    <button
                      onClick={() => removeRow(i)}
                      className="text-red-400 hover:text-red-600 text-xs px-1"
                      title="Eliminar"
                    >
                      ✕
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        onClick={addRow}
        className="mt-3 text-sm text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1"
      >
        <span className="text-lg leading-none">+</span> Agregar parámetro
      </button>
    </div>
  );
}

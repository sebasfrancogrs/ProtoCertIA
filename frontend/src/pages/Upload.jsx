import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { extractCertificate } from '../api/client';

export default function Upload() {
  const navigate = useNavigate();
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState('');

  const processFile = useCallback(
    async (file, force = false) => {
      if (!file) return;
      setProcessing(true);
      setProgress(10);
      setStep(force ? 'Re-escaneando con IA...' : 'Enviando al servidor...');

      try {
        setProgress(30);
        setStep(force ? 'Re-escaneando con IA (ignorando caché)...' : 'Procesando con IA...');

        const result = await extractCertificate(
          file,
          (e) => {
            if (e.total) setProgress(10 + Math.round((e.loaded / e.total) * 20));
          },
          force
        );

        setProgress(90);
        setStep('Extracción completada');

        if (result.cached) {
          toast('Resultado desde caché (0 tokens)', { icon: '⚡' });
        } else if (result.data._warnings) {
          toast(result.data._warnings, { icon: '⚠️' });
        } else {
          toast.success(`Extraído con ${result.provider}`);
        }

        setProgress(100);
        navigate('/review', { state: { extracted: result.data, filename: file.name, file } });
      } catch (err) {
        toast.error(err.response?.data?.error || err.message);
        setProcessing(false);
        setProgress(0);
        setStep('');
      }
    },
    [navigate]
  );

  const onDrop = useCallback((files) => processFile(files[0], false), [processFile]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'], 'image/*': ['.jpg', '.jpeg', '.png'] },
    maxFiles: 1,
    disabled: processing,
  });

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-xl">
        {/* Logo / Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-2">
            <span className="bg-blue-900 text-white text-2xl font-black px-4 py-2 rounded">PK</span>
            <div className="text-left">
              <p className="text-blue-900 font-bold text-lg leading-tight">Protokimica</p>
              <p className="text-gray-500 text-sm">Automatización de Certificados de Calidad</p>
            </div>
          </div>
        </div>

        {/* Drop Zone */}
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all
            ${isDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-white hover:border-blue-400 hover:bg-blue-50/30'}
            ${processing ? 'pointer-events-none opacity-70' : ''}`}
        >
          <input {...getInputProps()} />
          <div className="text-5xl mb-4">{isDragActive ? '📂' : '📄'}</div>
          <h2 className="text-xl font-semibold text-gray-700 mb-2">
            {isDragActive ? 'Suelta el certificado aquí' : 'Sube el certificado del proveedor'}
          </h2>
          <p className="text-gray-500 text-sm mb-4">PDF o imagen escaneada • Cualquier formato de proveedor</p>
          <span className="inline-block bg-blue-900 text-white px-6 py-2 rounded-lg text-sm font-medium">
            Seleccionar archivo
          </span>
        </div>

        {/* Progress */}
        {processing && (
          <div className="mt-6 bg-white rounded-xl p-6 shadow-sm border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">{step}</span>
              <span className="text-sm text-blue-600 font-bold">{progress}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className="bg-blue-600 h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-gray-400 mt-2">La IA está analizando el documento...</p>
          </div>
        )}

        {/* Info cards */}
        {!processing && (
          <div className="mt-6 grid grid-cols-3 gap-3">
            {[
              { icon: '🤖', title: 'IA Extrae', desc: 'Todos los parámetros automáticamente' },
              { icon: '✏️', title: 'Revisas', desc: 'Corriges si hay algún error' },
              { icon: '📋', title: 'Generas', desc: 'Certificado en formato Protokimica' },
            ].map((item) => (
              <div key={item.title} className="bg-white rounded-lg p-4 text-center border border-gray-100 shadow-sm">
                <div className="text-2xl mb-1">{item.icon}</div>
                <p className="font-semibold text-gray-700 text-sm">{item.title}</p>
                <p className="text-gray-400 text-xs mt-1">{item.desc}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

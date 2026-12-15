'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useQueryClient } from '@tanstack/react-query';
import { Input, Tooltip, Tag } from 'antd';
import {
  SearchOutlined,
  DollarOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { useFacturas } from '@/services/clientMainService';
import { EstadoFacturaBadge, EstadoDgiiBadge } from '@/components/ui/Badge';
import { MadeleLoader } from '@/components/ui/MadeleLoader';
import { CobroModal } from '@/components/documentos/CobroModal';
import { formatDOP, formatDate } from '@/lib/utils';
import type { Factura } from '@/types';
import { Clock, Printer, CheckCircle2 } from 'lucide-react';

export default function PrincipalFacturasPorCobrarPage() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFacturaCobro, setSelectedFacturaCobro] = useState<Factura | null>(null);
  const [isCobroModalOpen, setIsCobroModalOpen] = useState(false);

  // Solicitar exclusivamente facturas por cobrar ordenadas por antigüedad (las más viejas primero)
  const { data: facturasData, isLoading } = useFacturas({
    limit: 100,
    solo_pendientes: true,
    excluir_anuladas: true,
    orden: 'antiguas',
  });

  const facturasPorCobrar = useMemo(() => {
    const raw = facturasData?.data || [];

    // Filtro estricto de solo facturas exigibles por cobrar
    const validas = raw.filter(
      (f) =>
        (f.estado === 'EMITIDA' || f.estado === 'PAGADA_PARCIAL') &&
        f.tipo_comprobante !== 'E34' &&
        f.tipo_comprobante !== 'B04' &&
        !f.numero_comprobante?.startsWith('E34') &&
        !f.numero_comprobante?.startsWith('B04') &&
        f.estado_dgii !== 'RECHAZADO' &&
        f.estado_dgii !== 'ERROR' &&
        Number(f.saldo_pendiente) > 0,
    );

    // Garantizar orden por antigüedad ascendente (las más viejas primero)
    const ordenadas = [...validas].sort((a, b) => {
      const timeA = new Date(a.fecha_emision).getTime();
      const timeB = new Date(b.fecha_emision).getTime();
      if (timeA !== timeB) return timeA - timeB;
      return Number(a.id) - Number(b.id);
    });

    if (!searchTerm.trim()) return ordenadas;

    const q = searchTerm.toLowerCase();
    return ordenadas.filter(
      (f) =>
        f.numero_factura?.toLowerCase().includes(q) ||
        f.clientes?.nombre_razon_social?.toLowerCase().includes(q) ||
        f.titulo_servicio?.toLowerCase().includes(q) ||
        f.numero_comprobante?.toLowerCase().includes(q),
    );
  }, [facturasData, searchTerm]);

  const handleOpenCobro = (f: Factura) => {
    setSelectedFacturaCobro(f);
    setIsCobroModalOpen(true);
  };

  const handleCobroSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['facturas'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
    queryClient.invalidateQueries({ queryKey: ['resumen-economico'] });
    queryClient.invalidateQueries({ queryKey: ['cobros'] });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="w-full space-y-5"
    >
      {/* Encabezado limpio — Únicamente Facturas por Cobrar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#0066B3]/10 text-[#0066B3] text-[10px] font-bold uppercase tracking-wider mb-1">
            <Clock className="w-3 h-3 text-[#0066B3]" />
            <span>Ordenadas por Antigüedad (Más antiguas primero)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Facturas por Cobrar
          </h1>
        </div>

        <div className="w-full sm:w-96">
          <Input
            prefix={<SearchOutlined className="text-slate-400 mr-1" />}
            allowClear
            size="large"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar factura, cliente o NCF..."
            className="font-medium"
          />
        </div>
      </div>

      {/* Tabla de Facturas por Cobrar (Ancho completo sin scroll innecesario) */}
      <div className="bg-white border border-slate-200 shadow-sm overflow-hidden rounded-none w-full">
        {isLoading ? (
          <div className="py-20">
            <MadeleLoader
              size="md"
              text="Cargando facturas por cobrar..."
              subtext="Ordenando por fecha de antigüedad"
            />
          </div>
        ) : facturasPorCobrar.length === 0 ? (
          <div className="py-20 text-center space-y-2">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <p className="text-sm font-bold text-slate-800">
              {searchTerm
                ? 'No se encontraron facturas por cobrar con ese criterio'
                : 'No hay facturas pendientes por cobrar'}
            </p>
            <p className="text-xs text-slate-400">
              {searchTerm
                ? 'Intente con otro término de búsqueda.'
                : 'Todas las facturas emitidas se encuentran al día.'}
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto lg:overflow-x-visible">
            <table className="w-full text-left text-xs table-auto">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4 whitespace-nowrap">Factura</th>
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Concepto / Servicio</th>
                  <th className="py-3 px-3.5 whitespace-nowrap">Fecha Emisión</th>
                  <th className="py-3 px-3.5 whitespace-nowrap">Estado</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Saldo Pendiente</th>
                  <th className="py-3 pl-4 pr-5 text-right whitespace-nowrap">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {facturasPorCobrar.map((f) => {
                  const isProforma = f.tipo_comprobante === 'PROFORMA';
                  const diasAntiguedad = Math.max(
                    0,
                    Math.floor(
                      (Date.now() - new Date(f.fecha_emision).getTime()) / (1000 * 60 * 60 * 24),
                    ),
                  );

                  return (
                    <tr
                      key={f.id}
                      className="hover:bg-sky-50/40 transition-colors group text-xs"
                    >
                      {/* Factura */}
                      <td className="py-3.5 px-4 font-mono font-bold whitespace-nowrap">
                        <div className="space-y-0.5">
                          <span className="text-slate-900 font-extrabold block">
                            {f.numero_factura || `FAC-${f.id}`}
                          </span>
                          {isProforma ? (
                            <Tag
                              color="cyan"
                              className="font-bold text-[10px] uppercase px-1.5 py-0 m-0"
                            >
                              Proforma
                            </Tag>
                          ) : f.numero_comprobante ? (
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[10px] font-mono text-slate-500">
                                {f.numero_comprobante}
                              </span>
                              <EstadoDgiiBadge estado={f.estado_dgii} />
                            </div>
                          ) : null}
                        </div>
                      </td>

                      {/* Cliente */}
                      <td className="py-3.5 px-4">
                        <div
                          className="font-bold text-slate-900 line-clamp-1"
                          title={f.clientes?.nombre_razon_social}
                        >
                          {f.clientes?.nombre_razon_social || 'Cliente'}
                        </div>
                        {f.clientes?.persona_contacto && (
                          <div className="text-[11px] text-slate-500 line-clamp-1">
                            {f.clientes.persona_contacto}
                          </div>
                        )}
                      </td>

                      {/* Concepto */}
                      <td className="py-3.5 px-4 text-slate-600">
                        <div className="line-clamp-1" title={f.titulo_servicio || ''}>
                          {f.titulo_servicio || '—'}
                        </div>
                      </td>

                      {/* Fecha & Antigüedad */}
                      <td className="py-3.5 px-3.5 font-mono whitespace-nowrap text-[11px]">
                        <div className="text-slate-800 font-bold">
                          {formatDate(f.fecha_emision)}
                        </div>
                        <div
                          className={`text-[10px] font-sans font-semibold ${
                            diasAntiguedad > 30
                              ? 'text-red-600'
                              : diasAntiguedad > 15
                                ? 'text-amber-600'
                                : 'text-slate-400'
                          }`}
                        >
                          {diasAntiguedad === 0
                            ? 'Emitida hoy'
                            : `Hace ${diasAntiguedad} día${diasAntiguedad === 1 ? '' : 's'}`}
                        </div>
                      </td>

                      {/* Estado */}
                      <td className="py-3.5 px-3.5 whitespace-nowrap">
                        <EstadoFacturaBadge estado={f.estado} />
                      </td>

                      {/* Total */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                        {formatDOP(f.total)}
                      </td>

                      {/* Saldo Pendiente */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold whitespace-nowrap">
                        <span className="text-red-700 bg-red-50 px-2.5 py-1 border border-red-200 inline-block text-[11px]">
                          {formatDOP(f.saldo_pendiente)}
                        </span>
                      </td>

                      {/* Acciones */}
                      <td className="py-3.5 pl-4 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Tooltip title="Imprimir Factura">
                            <Link
                              href={`/documentos/${f.id}/imprimir`}
                              className="p-1.5 text-slate-600 hover:text-[#0066B3] hover:bg-sky-50 border border-slate-200 hover:border-sky-300 transition-colors inline-flex items-center"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </Link>
                          </Tooltip>

                          <Tooltip title="Registrar Cobro / Abono">
                            <button
                              type="button"
                              onClick={() => handleOpenCobro(f)}
                              className="px-2.5 py-1 text-[11px] font-bold text-white bg-[#0066B3] hover:bg-[#004E8A] border border-sky-700 transition-colors inline-flex items-center gap-1 cursor-pointer"
                            >
                              <DollarOutlined className="text-[11px]" />
                              <span>Cobrar</span>
                            </button>
                          </Tooltip>

                          {f.estado === 'EMITIDA' && (
                            <Tooltip title="Editar Factura">
                              <Link
                                href={`/documentos/${f.id}/editar`}
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors inline-flex items-center"
                              >
                                <EditOutlined className="text-xs" />
                              </Link>
                            </Tooltip>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Cobro */}
      <CobroModal
        factura={selectedFacturaCobro}
        isOpen={isCobroModalOpen}
        onClose={() => {
          setIsCobroModalOpen(false);
          setSelectedFacturaCobro(null);
        }}
        onSuccess={handleCobroSuccess}
      />
    </motion.div>
  );
}

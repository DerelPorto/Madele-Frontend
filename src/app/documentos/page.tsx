'use client';

import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { Button, Input, Segmented, Popconfirm, Tooltip, Modal, Tag } from 'antd';
import { useSearchParams } from 'next/navigation';
import {
  PlusOutlined,
  SearchOutlined,
  ArrowRightOutlined,
  PrinterOutlined,
  DollarCircleOutlined,
  StopOutlined,
  DeleteOutlined,
  QuestionCircleOutlined,
  EditOutlined,
  FileDoneOutlined,
  FileTextOutlined,
  RollbackOutlined,
} from '@ant-design/icons';
import confetti from 'canvas-confetti';
import { api } from '@/lib/api';
import { EstadoFacturaBadge, EstadoDgiiBadge } from '@/components/ui/Badge';
import { ConvertirModal } from '@/components/documentos/ConvertirModal';
import { CobroModal } from '@/components/documentos/CobroModal';
import { MadeleLoader } from '@/components/ui/MadeleLoader';
import { formatDOP, formatDate } from '@/lib/utils';
import type { Factura, EstadoFactura } from '@/lib/types';
import { showErrorAlert } from '@/lib/swal';
import {
  FileText,
  Building,
  User,
} from 'lucide-react';
import { useToast } from '@/providers/ToastProvider';
import { extractErrorMessage } from '@/lib/utils';

type FilterTab =
  | 'TODAS'
  | 'COTIZACION'
  | 'FACTURAS'
  | 'PROFORMA'
  | 'POR_COBRAR'
  | 'PAGADA'
  | 'NOTAS_CREDITO';

function DocumentosContent() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');

  const [activeTab, setActiveTab] = useState<FilterTab>(
    (tabParam as FilterTab) || 'TODAS'
  );

  React.useEffect(() => {
    if (tabParam) {
      if (['TODAS', 'COTIZACION', 'FACTURAS', 'POR_COBRAR', 'PAGADA', 'NOTAS_CREDITO'].includes(tabParam)) {
        setActiveTab(tabParam as FilterTab);
      }
    }
  }, [tabParam]);

  const [searchTerm, setSearchTerm] = useState('');
  const [facturaToConvert, setFacturaToConvert] = useState<Factura | null>(null);
  const [facturaToCobrar, setFacturaToCobrar] = useState<Factura | null>(null);
  const [facturaToAnular, setFacturaToAnular] = useState<Factura | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [isAnuling, setIsAnuling] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['facturas'],
    queryFn: () => api.getFacturas({ limit: 100 }),
  });

  const handleConfirmAnular = async () => {
    if (!facturaToAnular) return;
    try {
      setIsAnuling(true);
      await api.anularFactura(facturaToAnular.id, {
        motivo_anulacion: motivoAnulacion.trim() || undefined,
      });
      toast.success(`Documento anulado correctamente.`);
      setFacturaToAnular(null);
      setMotivoAnulacion('');
      refetch();
    } catch (err: any) {
      await showErrorAlert(err, 'No se pudo anular el documento');
    } finally {
      setIsAnuling(false);
    }
  };

  const filteredDocs = useMemo(() => {
    if (!data?.data) return [];
    let list = data.data;

    // Filter by tab con identificación clara de submenús
    if (activeTab === 'COTIZACION') {
      list = list.filter((f) => f.estado === 'COTIZACION' || f.estado === 'BORRADOR');
    } else if (activeTab === 'FACTURAS') {
      list = list.filter(
        (f) =>
          (f.estado === 'EMITIDA' || f.estado === 'PAGADA_PARCIAL' || f.estado === 'PAGADA') &&
          f.tipo_comprobante !== 'E34' &&
          f.tipo_comprobante !== 'PROFORMA',
      );
    } else if (activeTab === 'PROFORMA') {
      list = list.filter(
        (f) => f.tipo_comprobante === 'PROFORMA' && f.estado !== 'ANULADA',
      );
    } else if (activeTab === 'POR_COBRAR') {
      list = list.filter(
        (f) =>
          (f.estado === 'EMITIDA' || f.estado === 'PAGADA_PARCIAL') &&
          f.tipo_comprobante !== 'E34' &&
          f.tipo_comprobante !== 'B04' &&
          !f.numero_comprobante?.startsWith('E34') &&
          f.estado_dgii !== 'RECHAZADO' &&
          f.estado_dgii !== 'ERROR' &&
          Number(f.saldo_pendiente) > 0,
      );
    } else if (activeTab === 'PAGADA') {
      list = list.filter((f) => f.estado === 'PAGADA');
    } else if (activeTab === 'NOTAS_CREDITO') {
      list = list.filter(
        (f) =>
          f.tipo_comprobante === 'E34' ||
          f.tipo_comprobante === 'B04' ||
          f.numero_comprobante?.startsWith('E34') ||
          f.numero_comprobante?.startsWith('B04'),
      );
    } else {
      list = list.filter((f) => f.estado !== 'ANULADA');
    }

    // Filter by search
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      list = list.filter(
        (f) =>
          (f.numero_factura && f.numero_factura.toLowerCase().includes(term)) ||
          (f.numero_cotizacion && f.numero_cotizacion.toLowerCase().includes(term)) ||
          (f.numero_comprobante && f.numero_comprobante.toLowerCase().includes(term)) ||
          (f.titulo_servicio && f.titulo_servicio.toLowerCase().includes(term)) ||
          (f.clientes?.nombre_razon_social &&
            f.clientes.nombre_razon_social.toLowerCase().includes(term)) ||
          (f.clientes?.persona_contacto &&
            f.clientes.persona_contacto.toLowerCase().includes(term)),
      );
    }

    return list;
  }, [data?.data, activeTab, searchTerm]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="w-full space-y-6"
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0066B3]/10 text-[#0066B3] text-[10px] font-bold uppercase tracking-wider mb-1">
            <FileText className="w-3 h-3 text-[#0066B3]" />
            Bandeja Comercial
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Cotizaciones y Facturas Fiscales
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Control de propuestas comerciales, conversión a crédito fiscal DGII, cobros y vista de impresión
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Link href="/documentos/nuevo">
            <Button
              type="primary"
              size="middle"
              icon={<FileTextOutlined />}
              className="bg-[#0066B3] hover:bg-[#004E8A] font-bold rounded-none shadow-sm"
            >
              + Nueva Cotización
            </Button>
          </Link>

          <Link href="/documentos/nuevo?tipo=E34">
            <Button
              type="dashed"
              size="middle"
              icon={<RollbackOutlined className="text-amber-600" />}
              className="font-bold border-amber-300 text-amber-800 hover:border-amber-500 rounded-none shadow-xs bg-amber-50/50"
            >
              + Nota de Crédito (E34)
            </Button>
          </Link>
        </div>
      </div>

      {/* Filter Tabs with Ant Design Segmented and Search */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Ant Design Segmented Filter con Submenús Identificados */}
        <div className="overflow-x-auto max-w-full pb-1 scrollbar-none">
          <Segmented
            value={activeTab}
            onChange={(val) => setActiveTab(val as FilterTab)}
            options={[
              { label: 'Todos los Documentos', value: 'TODAS' },
              { label: 'Cotizaciones', value: 'COTIZACION' },
              { label: 'Facturas Fiscales', value: 'FACTURAS' },
              { label: 'Proformas', value: 'PROFORMA' },
              { label: 'Por Cobrar', value: 'POR_COBRAR' },
              { label: 'Pagadas', value: 'PAGADA' },
              { label: 'Notas de Crédito (E34)', value: 'NOTAS_CREDITO' },
            ]}
            className="font-bold p-1 bg-slate-200/80 shadow-inner rounded-none whitespace-nowrap"
          />
        </div>

        {/* Ant Design Search Input */}
        <div className="w-full sm:w-80">
          <Input
            prefix={<SearchOutlined className="text-slate-400 mr-1" />}
            allowClear
            size="large"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por doc #, NCF, cliente, servicio..."
            className="font-medium rounded-none"
          />
        </div>
      </div>

      {/* Documents Table Container (Bordes Rectangulares) */}
      <div className="bg-white border border-slate-200 shadow-sm overflow-hidden rounded-none">
        {isLoading ? (
          <div className="py-20">
            <MadeleLoader
              size="md"
              text="Cargando documentos comerciales..."
              subtext="Consultando cotizaciones y facturas fiscales"
            />
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="py-20 text-center text-slate-500 space-y-2">
            <FileText className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No hay documentos con este filtro</p>
            <p className="text-xs text-slate-400">
              Crea una nueva cotización o ajusta los criterios de búsqueda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-left text-xs min-w-[1150px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-extrabold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4 w-[160px] min-w-[150px]">Documento</th>
                  <th className="py-3 px-4 min-w-[240px]">Cliente</th>
                  <th className="py-3 px-4 min-w-[220px]">Concepto / Servicio</th>
                  <th className="py-3 px-3.5 w-[110px] whitespace-nowrap">Fecha</th>
                  <th className="py-3 px-3.5 w-[140px] whitespace-nowrap">Estado</th>
                  <th className="py-3 px-4 text-right w-[130px] whitespace-nowrap">Total</th>
                  <th className="py-3 px-4 text-right w-[150px] whitespace-nowrap">Saldo Pendiente</th>
                  <th className="py-3 pl-4 pr-6 text-right w-[200px] min-w-[190px]">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDocs.map((doc) => {
                  const isCotizacion = doc.estado === 'COTIZACION';
                  const isNotaCredito =
                    doc.tipo_comprobante === 'E34' ||
                    doc.tipo_comprobante === 'B04' ||
                    Boolean(doc.numero_comprobante?.startsWith('E34')) ||
                    Boolean(doc.numero_comprobante?.startsWith('B04'));
                  const isPendingPay =
                    !isNotaCredito &&
                    (doc.estado === 'EMITIDA' || doc.estado === 'PAGADA_PARCIAL') &&
                    Number(doc.saldo_pendiente) > 0;

                  return (
                    <tr
                      key={doc.id}
                      className="hover:bg-sky-50/50 transition-colors group text-xs"
                    >
                      {/* Documento / N.º */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="space-y-0.5">
                          {isCotizacion ? (
                            <div className="font-mono font-bold text-[#0066B3] text-xs">
                              COT-#{doc.numero_cotizacion || doc.id}
                            </div>
                          ) : (
                            <div className="font-mono font-bold text-slate-900 text-xs">
                              {doc.numero_factura || `FAC-${doc.id}`}
                            </div>
                          )}
                          {doc.tipo_comprobante === 'PROFORMA' ? (
                            <div className="pt-0.5">
                              <Tag color="cyan" className="font-bold text-[10px] uppercase px-1.5 py-0 m-0">
                                Proforma
                              </Tag>
                            </div>
                          ) : doc.numero_comprobante ? (
                            <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500 font-medium">
                              <span>NCF: {doc.numero_comprobante}</span>
                              <EstadoDgiiBadge estado={doc.estado_dgii} />
                            </div>
                          ) : null}
                        </div>
                      </td>

                      {/* Cliente */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900 text-xs leading-snug line-clamp-1" title={doc.clientes?.nombre_razon_social}>
                            {doc.clientes?.nombre_razon_social || 'Cliente Sin Asignar'}
                          </div>
                          {doc.clientes?.persona_contacto && (
                            <div className="text-[11px] text-slate-500 font-medium line-clamp-1" title={doc.clientes.persona_contacto}>
                              {doc.clientes.persona_contacto}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Concepto / Servicio */}
                      <td className="py-3.5 px-4">
                        <p className="text-slate-600 font-medium text-xs leading-snug line-clamp-1" title={doc.titulo_servicio || ''}>
                          {doc.titulo_servicio || '—'}
                        </p>
                      </td>

                      {/* Fecha Emisión */}
                      <td className="py-3.5 px-3.5 font-mono text-slate-600 whitespace-nowrap text-[11px]">
                        {formatDate(doc.fecha_emision)}
                      </td>

                      {/* Estado Badge */}
                      <td className="py-3.5 px-3.5 whitespace-nowrap">
                        {isNotaCredito ? (
                          <Tag color="purple" className="font-bold text-[11px] uppercase px-2.5 py-0.5 rounded-lg border-purple-200 m-0">
                            Nota de Crédito
                          </Tag>
                        ) : (
                          <EstadoFacturaBadge estado={doc.estado} />
                        )}
                      </td>

                      {/* Total */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 whitespace-nowrap text-xs">
                        {formatDOP(doc.total)}
                      </td>

                      {/* Saldo Pendiente */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold whitespace-nowrap">
                        {isCotizacion ? (
                          <span className="text-slate-400 font-normal italic text-[11px]">
                            No exigible
                          </span>
                        ) : isNotaCredito ? (
                          <span className="text-purple-700 bg-purple-50 px-2 py-0.5 border border-purple-200 text-[10px] whitespace-nowrap inline-block font-bold">
                            Crédito Fiscal
                          </span>
                        ) : Number(doc.saldo_pendiente) > 0 ? (
                          <span className="text-red-700 bg-red-50 px-2.5 py-1 border border-red-200 font-mono font-bold text-[11px] whitespace-nowrap inline-block">
                            {formatDOP(doc.saldo_pendiente)}
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-bold whitespace-nowrap text-xs">RD$&nbsp;0.00</span>
                        )}
                      </td>

                      {/* Acciones with Ant Design Buttons */}
                      <td className="py-3.5 pl-4 pr-6 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Acción 1: Convertir */}
                          {isCotizacion && (
                            <Button
                              type="primary"
                              size="small"
                              icon={<ArrowRightOutlined />}
                              onClick={() => setFacturaToConvert(doc)}
                              className="bg-[#0066B3] font-bold text-xs h-7 px-2"
                            >
                              Convertir
                            </Button>
                          )}

                          {/* Acción 2: Cobrar */}
                          {isPendingPay && (
                            <Button
                              type="primary"
                              size="small"
                              icon={<DollarCircleOutlined />}
                              onClick={() => setFacturaToCobrar(doc)}
                              className="bg-emerald-600 hover:bg-emerald-700 font-bold text-xs h-7 px-2"
                            >
                              Cobrar
                            </Button>
                          )}

                          {/* Acción 3: Editar (cotizaciones y facturas antes de ser cobradas) */}
                          {(isCotizacion ||
                            (doc.estado === 'EMITIDA' &&
                              (!doc.saldo_pendiente ||
                                Number(doc.saldo_pendiente) === Number(doc.total)))) && (
                            <Link href={`/documentos/${doc.id}/editar`}>
                              <Tooltip title={isCotizacion ? 'Editar Cotización' : 'Editar Factura'}>
                                <Button size="small" icon={<EditOutlined className="text-[#0066B3]" />} className="w-7 h-7 p-0 flex items-center justify-center" />
                              </Tooltip>
                            </Link>
                          )}

                          {/* Acción 4: Imprimir */}
                          <Link href={`/documentos/${doc.id}/imprimir`}>
                            <Tooltip title="Ver / Imprimir Documento Oficial">
                              <Button
                                size="small"
                                icon={<PrinterOutlined />}
                                className="w-7 h-7 p-0 flex items-center justify-center"
                              />
                            </Tooltip>
                          </Link>

                          {/* Acción 5: Anular */}
                          {doc.estado !== 'ANULADA' && doc.estado !== 'PAGADA' && (
                            <Tooltip title="Anular documento">
                              <Button
                                size="small"
                                danger
                                icon={<StopOutlined />}
                                onClick={() => {
                                  setFacturaToAnular(doc);
                                  setMotivoAnulacion('');
                                }}
                                className="w-7 h-7 p-0 flex items-center justify-center"
                              />
                            </Tooltip>
                          )}

                          {/* Acción 6: Eliminar permanentemente (solo sin pagos registrados) */}
                          {doc.estado !== 'PAGADA' && doc.estado !== 'PAGADA_PARCIAL' && (
                            <Popconfirm
                              title="¿Eliminar documento?"
                              description="Se eliminará este documento de la base de datos permanentemente."
                              onConfirm={async () => {
                                try {
                                  await api.deleteFactura(doc.id);
                                  toast.success('Documento eliminado correctamente');
                                  queryClient.invalidateQueries({ queryKey: ['facturas'] });
                                } catch (err: any) {
                                  toast.error(extractErrorMessage(err));
                                }
                              }}
                              okText="Sí, Eliminar"
                              cancelText="Cancelar"
                              okButtonProps={{ danger: true }}
                            >
                              <Tooltip title="Eliminar documento">
                                <Button
                                  size="small"
                                  danger
                                  icon={<DeleteOutlined />}
                                  className="w-7 h-7 p-0 flex items-center justify-center text-rose-500 hover:text-rose-600"
                                />
                              </Tooltip>
                            </Popconfirm>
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

      {/* Convertir Modal */}
      {facturaToConvert && (
        <ConvertirModal
          factura={facturaToConvert}
          isOpen={!!facturaToConvert}
          onClose={() => setFacturaToConvert(null)}
          onSuccess={() => {
            try {
              confetti({
                particleCount: 80,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#0066B3', '#F59E0B', '#10B981'],
              });
            } catch {}
            queryClient.invalidateQueries({ queryKey: ['facturas'] });
            queryClient.invalidateQueries({ queryKey: ['clientes'] });
            refetch();
          }}
        />
      )}

      {/* Cobro Modal */}
      {facturaToCobrar && (
        <CobroModal
          factura={facturaToCobrar}
          isOpen={!!facturaToCobrar}
          onClose={() => setFacturaToCobrar(null)}
          onSuccess={() => {
            try {
              confetti({
                particleCount: 80,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#10B981', '#0066B3', '#F59E0B'],
              });
            } catch {}
            queryClient.invalidateQueries({ queryKey: ['facturas'] });
            queryClient.invalidateQueries({ queryKey: ['clientes'] });
            refetch();
          }}
        />
      )}

      {/* Modal de Anulación con Motivo de Auditoría */}
      <Modal
        open={!!facturaToAnular}
        onCancel={() => {
          if (!isAnuling) {
            setFacturaToAnular(null);
            setMotivoAnulacion('');
          }
        }}
        onOk={handleConfirmAnular}
        okText="Confirmar Anulación"
        cancelText="Volver"
        confirmLoading={isAnuling}
        okButtonProps={{ danger: true, className: 'font-bold' }}
        title={
          <div className="text-red-600 font-extrabold flex items-center gap-2">
            <StopOutlined />
            <span>Anular Documento Comercial</span>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-slate-600 leading-relaxed">
            ¿Está seguro de anular el documento{' '}
            <strong className="text-slate-900 font-mono">
              {facturaToAnular?.numero_factura || facturaToAnular?.numero_cotizacion || facturaToAnular?.id}
            </strong>{' '}
            de <strong>{facturaToAnular?.clientes?.nombre_razon_social}</strong>? Esta acción ajustará el saldo pendiente a 0 y quedará registrada con motivo de auditoría.
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Motivo o Justificación de la Anulación (Opcional):
            </label>
            <Input.TextArea
              rows={3}
              placeholder="Indique el motivo o justificación de la anulación..."
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(e.target.value)}
              className="text-xs"
            />
          </div>
        </div>
      </Modal>
    </motion.div>
  );
}

export default function DocumentosPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-slate-500">Cargando documentos...</div>}>
      <DocumentosContent />
    </React.Suspense>
  );
}

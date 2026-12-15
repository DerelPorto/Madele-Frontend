'use client';

import React, { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Input, Select, Segmented } from 'antd';
import {
  ArrowRightOutlined,
  CloseOutlined,
  FileProtectOutlined,
  CalendarOutlined,
  PercentageOutlined,
  LockOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { Modal } from '@/components/ui/Modal';
import { api } from '@/lib/api';
import { useSiguienteSecuencia } from '@/services/clientMainService';
import { useToast } from '@/providers/ToastProvider';
import { formatDOP } from '@/lib/utils';
import type { Factura } from '@/lib/types';
import { COMPROBANTES_SELECT_OPTIONS, validarNumeroComprobante } from '@/constants/comprobantes';
import { showErrorAlert } from '@/lib/swal';

const convertirSchema = z.object({
  numero_factura: z.string().optional(),
  tipo_comprobante: z.string().min(1, 'Seleccione un tipo de documento').max(30),
  numero_comprobante: z.string().max(50).optional().or(z.literal('')),
  fecha_emision: z.string().min(10, 'Fecha de emisión requerida'),
  fecha_vencimiento: z.string().optional(),
  aplica_itbis: z.boolean().default(true),
  notas: z.string().optional(),
});

type ConvertirFormValues = z.infer<typeof convertirSchema>;

interface ConvertirModalProps {
  factura: Factura | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedFactura: Factura) => void;
}

export function ConvertirModal({
  factura,
  isOpen,
  onClose,
  onSuccess,
}: ConvertirModalProps) {
  const toast = useToast();

  const { data: secuenciaData, refetch: refetchSecuencia } = useSiguienteSecuencia('FACTURA');

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { isSubmitting },
  } = useForm<ConvertirFormValues>({
    resolver: zodResolver(convertirSchema) as any,
    defaultValues: {
      numero_factura: '',
      tipo_comprobante: 'E31',
      numero_comprobante: '',
      fecha_emision: '',
      fecha_vencimiento: '',
      aplica_itbis: true,
    },
  });

  const tipoComprobanteSelected = watch('tipo_comprobante') || 'E31';
  const isProforma = tipoComprobanteSelected === 'PROFORMA';

  useEffect(() => {
    if (factura && isOpen) {
      refetchSecuencia();
      reset({
        numero_factura: secuenciaData?.siguiente || '',
        tipo_comprobante: factura.clientes?.tipo_comprobante_defecto || 'E31',
        numero_comprobante: '',
        fecha_emision: new Date().toISOString().split('T')[0],
        fecha_vencimiento: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split('T')[0],
        aplica_itbis: true,
        notas: factura.notas || '',
      });
    }
  }, [factura, isOpen, reset, secuenciaData?.siguiente, refetchSecuencia]);

  // Sincronizar número correlativo automático
  useEffect(() => {
    if (isOpen && secuenciaData?.siguiente && !watch('numero_factura')) {
      setValue('numero_factura', secuenciaData.siguiente);
    }
  }, [isOpen, secuenciaData, setValue, watch]);

  const onSubmit = async (data: ConvertirFormValues) => {
    if (!factura) return;
    try {
      const esProformaSubmit = data.tipo_comprobante === 'PROFORMA';
      if (!esProformaSubmit && data.numero_comprobante?.trim()) {
        const validacion = validarNumeroComprobante(data.numero_comprobante);
        if (!validacion.valido) {
          await showErrorAlert(validacion.error, 'Comprobante DGII Inválido');
          return;
        }
      }

      const updated = await api.convertirAFactura(factura.id, {
        numero_factura: (data.numero_factura || secuenciaData?.siguiente || '').trim(),
        tipo_comprobante: data.tipo_comprobante,
        numero_comprobante: undefined,
        fecha_emision: data.fecha_emision,
        fecha_vencimiento: data.fecha_vencimiento || data.fecha_emision,
        aplica_itbis: !esProformaSubmit,
        notas: data.notas !== undefined ? data.notas.trim() : undefined,
      });

      toast.success(
        esProformaSubmit
          ? `Cotización convertida en Factura Proforma "${updated.numero_factura}" exitosamente.`
          : `Cotización convertida en Factura Fiscal "${updated.numero_factura}" exitosamente.`,
      );
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      await showErrorAlert(err, 'Error al convertir cotización');
    }
  };

  if (!factura) return null;

  const currentSubtotal = Number(factura.subtotal) || 0;
  const estimatedItbis = isProforma ? 0 : Math.round(currentSubtotal * 0.18 * 100) / 100;
  const estimatedTotal = currentSubtotal + estimatedItbis;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isProforma ? 'Convertir Cotización a Factura Proforma' : 'Convertir Cotización a Factura Fiscal'}
      subtitle={`Cotización N.º ${factura.numero_cotizacion || factura.id} • ${
        factura.clientes?.nombre_razon_social
      }`}
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Selector de modalidad: Fiscal DGII vs Proforma Interna */}
        <div>
          <Segmented
            block
            value={isProforma ? 'PROFORMA' : 'FISCAL'}
            onChange={(val) => {
              if (val === 'PROFORMA') {
                setValue('tipo_comprobante', 'PROFORMA');
                setValue('aplica_itbis', false);
              } else {
                const def = factura.clientes?.tipo_comprobante_defecto;
                setValue('tipo_comprobante', def && def !== 'PROFORMA' ? def : 'E31');
                setValue('aplica_itbis', true);
              }
            }}
            options={[
              { label: 'Factura Fiscal (DGII)', value: 'FISCAL' },
              { label: 'Factura Proforma (Sin DGII)', value: 'PROFORMA' },
            ]}
            className="font-bold p-1 bg-slate-200/80"
          />
        </div>

        {/* Info Banner */}
        <div
          className={`p-3.5 border text-xs flex items-start gap-2.5 ${
            isProforma
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-sky-50 border-sky-200 text-sky-950'
          }`}
        >
          <FileProtectOutlined
            className={`${isProforma ? 'text-emerald-700' : 'text-[#0066B3]'} text-base shrink-0 mt-0.5`}
          />
          <div className="leading-relaxed font-medium">
            {isProforma ? (
              <>
                Se emitirá como <strong>Factura Proforma</strong> interna con numeración normal (
                <strong>{secuenciaData?.siguiente || 'FAC-...'}</strong>), sin llamar a la DGII, sin
                aplicar ITBIS y sumando normalmente a las cuentas por cobrar y cobros de{' '}
                <strong>{factura.clientes?.nombre_razon_social}</strong>.
              </>
            ) : (
              <>
                Esta acción transformará la cotización a estado <strong>EMITIDA</strong> con timbrado
                fiscal DGII, generando una deuda exigible en el estado de cuenta de{' '}
                <strong>{factura.clientes?.nombre_razon_social}</strong>.
              </>
            )}
          </div>
        </div>

        {/* Número de Factura Automático (Secuencia Normal Compartida) */}
        <div>
          <div className="h-5 flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-slate-700">
              Número de Factura (Secuencia Normal)
            </label>
            <span className="text-[10px] text-[#0066B3] font-bold font-mono">
              (Auto: {secuenciaData?.siguiente || 'Generando...'})
            </span>
          </div>
          <Controller
            name="numero_factura"
            control={control}
            render={({ field }) => (
              <Input
                {...field}
                size="large"
                value={secuenciaData?.siguiente || field.value || ''}
                readOnly
                placeholder={secuenciaData?.siguiente || 'FAC-DDMMYYYY-####'}
                className="font-mono font-bold bg-slate-50 text-slate-900 border-slate-300"
              />
            )}
          />
        </div>

        {/* Tipo Comprobante & NCF (Solo para Factura Fiscal DGII) */}
        {!isProforma ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="h-5 flex items-center mb-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Tipo de Comprobante DGII *
                </label>
              </div>
              <Controller
                name="tipo_comprobante"
                control={control}
                render={({ field }) => (
                  <Select
                    {...field}
                    size="large"
                    className="w-full font-semibold"
                    showSearch
                    placeholder="Seleccione comprobante DGII"
                    filterOption={(input, option) => {
                      if (!input) return true;
                      const opt = option as any;
                      const label = String(opt?.label ?? '').toLowerCase();
                      const value = String(opt?.value ?? '').toLowerCase();
                      const search = input.toLowerCase();
                      return label.includes(search) || value.includes(search);
                    }}
                    options={COMPROBANTES_SELECT_OPTIONS}
                  />
                )}
              />
            </div>

            <div>
              <div className="h-5 flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-slate-700">NCF Asignado (Lote Activo)</span>
              </div>
              <div className="h-[40px] flex items-center gap-2 px-3 bg-sky-50 border border-sky-300 font-mono text-xs font-bold text-[#0066B3]">
                <LockOutlined className="text-[#0066B3]" />
                <span className="truncate">Asignación automática secuencial al grabar</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-3 bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs text-slate-700 font-semibold">
            <CheckCircleOutlined className="text-emerald-600" />
            <span>Documento interno Proforma: No consume secuencia NCF ni transmite a la DGII.</span>
          </div>
        )}

        {/* Fecha de Emisión */}
        <div>
          <div className="h-5 flex items-center mb-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <CalendarOutlined className="text-slate-500" />
              Fecha de Emisión *
            </label>
          </div>
          <Controller
            name="fecha_emision"
            control={control}
            render={({ field }) => (
              <Input type="date" size="large" {...field} className="font-mono" />
            )}
          />
        </div>

        {/* Notas / Observaciones visibles en la Factura */}
        <div>
          <div className="h-5 flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-slate-700">
              Notas u Observaciones de la Factura (Opcional)
            </label>
            <span className="text-[10px] text-slate-400">Visible en el documento impreso</span>
          </div>
          <Controller
            name="notas"
            control={control}
            render={({ field }) => (
              <Input.TextArea
                {...field}
                rows={2}
                placeholder="Notas, condiciones de pago o comentarios visibles en la factura..."
                className="text-xs font-medium"
              />
            )}
          />
        </div>

        {/* Fila ITBIS */}
        <div className="p-3.5 bg-slate-50 border border-slate-200 flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <PercentageOutlined className={isProforma ? 'text-emerald-600' : 'text-[#0066B3]'} />
              <span>{isProforma ? 'ITBIS: No aplica (Proforma)' : 'ITBIS (18%) Obligatorio'}</span>
            </div>
            <p className="text-[11px] text-slate-500">
              {isProforma
                ? 'Las facturas Proforma del sistema están exentas de ITBIS.'
                : 'Aplicado obligatoriamente por normativa a las facturas fiscales.'}
            </p>
          </div>
          <span className="font-mono font-bold text-slate-900 text-sm">
            {isProforma ? 'No aplica' : formatDOP(estimatedItbis)}
          </span>
        </div>

        {/* Resumen Calculado */}
        <div className="p-4 bg-slate-100/80 text-xs space-y-1.5 font-mono border border-slate-200">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal:</span>
            <span className="font-bold text-slate-900">{formatDOP(currentSubtotal)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>{isProforma ? 'ITBIS:' : 'ITBIS (18%):'}</span>
            <span className="font-bold text-slate-900">
              {isProforma ? 'No aplica' : formatDOP(estimatedItbis)}
            </span>
          </div>
          <div className="flex justify-between font-black text-slate-900 pt-2 border-t border-slate-200 text-sm">
            <span>Total Facturado:</span>
            <span className="text-[#0066B3]">{formatDOP(estimatedTotal)}</span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <Button onClick={onClose} icon={<CloseOutlined />}>
            Cancelar
          </Button>

          <Button
            type="primary"
            htmlType="submit"
            loading={isSubmitting}
            icon={<ArrowRightOutlined />}
            className={
              isProforma
                ? 'bg-emerald-600 hover:bg-emerald-700 font-bold'
                : 'bg-[#0066B3] hover:bg-[#004E8A] font-bold'
            }
          >
            {isProforma ? 'Confirmar y Emitir Proforma' : 'Confirmar y Emitir Factura'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

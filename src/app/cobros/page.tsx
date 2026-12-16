'use client';

import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Input, Segmented, Tag, Select, Button, Tooltip } from 'antd';
import {
  SearchOutlined,
  DollarCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ReloadOutlined,
  DownloadOutlined,
  FilterOutlined,
} from '@ant-design/icons';
import {
  useCobros,
  useClientes,
  useDashboardKpis,
  useResumenEconomico,
} from '@/services/clientMainService';
import { MadeleLoader } from '@/components/ui/MadeleLoader';
import { formatDOP, formatDate } from '@/lib/utils';
import type { EstadoCobro } from '@/types';
import {
  Receipt,
  Clock,
  TrendingUp,
  FileText,
  Users,
  AlertTriangle,
  CheckCircle,
  BarChart3,
  Calendar,
  Building,
} from 'lucide-react';

type MetodoFilter = 'TODOS' | 'TRANSFERENCIA' | 'EFECTIVO' | 'CHEQUE' | 'TARJETA';
type VistaResumen = 'MENSUAL' | 'ANUAL';
type TipoDocumentoFilter = 'TODOS' | 'FISCAL' | 'PROFORMA';
type EstadoReciboFilter = 'PROCESADO' | 'ANULADO' | 'TODOS';

const LISTA_MESES = [
  { value: 1, label: 'Enero' },
  { value: 2, label: 'Febrero' },
  { value: 3, label: 'Marzo' },
  { value: 4, label: 'Abril' },
  { value: 5, label: 'Mayo' },
  { value: 6, label: 'Junio' },
  { value: 7, label: 'Julio' },
  { value: 8, label: 'Agosto' },
  { value: 9, label: 'Septiembre' },
  { value: 10, label: 'Octubre' },
  { value: 11, label: 'Noviembre' },
  { value: 12, label: 'Diciembre' },
];

function calcularRangoMes(anio: number, mes: number): { desde: string; hasta: string } {
  const mm = String(mes).padStart(2, '0');
  const ultimoDia = new Date(anio, mes, 0).getDate();
  const dd = String(ultimoDia).padStart(2, '0');
  return {
    desde: `${anio}-${mm}-01`,
    hasta: `${anio}-${mm}-${dd}`,
  };
}

function CobrosContent() {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIndex = now.getMonth() + 1;

  // Estados de filtro detallados
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [vistaResumen, setVistaResumen] = useState<VistaResumen>('MENSUAL');
  const [tipoDocumentoFilter, setTipoDocumentoFilter] = useState<TipoDocumentoFilter>('TODOS');
  const [clienteIdFilter, setClienteIdFilter] = useState<string | undefined>(undefined);
  const [mesSeleccionado, setMesSeleccionado] = useState<number | undefined>(undefined);
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');
  const [estadoFilter, setEstadoFilter] = useState<EstadoReciboFilter>('PROCESADO');
  const [metodoFilter, setMetodoFilter] = useState<MetodoFilter>('TODOS');
  const [searchTerm, setSearchTerm] = useState('');

  // Catálogo de clientes para selector buscable
  const { data: clientesData } = useClientes({ limit: 100, activo: true });
  const clientesList = clientesData?.data || [];

  const { data: kpis } = useDashboardKpis();
  const { data: resumenData, isLoading: loadingResumen } = useResumenEconomico({
    anio: selectedYear,
    cliente_id: clienteIdFilter,
    tipo_documento: tipoDocumentoFilter,
  });

  // Calcular rango efectivo de fechas para recibos de cobro
  const rangoEfectivo = useMemo(() => {
    if (fechaDesde || fechaHasta) {
      return {
        desde: fechaDesde || undefined,
        hasta: fechaHasta || undefined,
      };
    }
    if (mesSeleccionado) {
      const r = calcularRangoMes(selectedYear, mesSeleccionado);
      return { desde: r.desde, hasta: r.hasta };
    }
    return {
      desde: `${selectedYear}-01-01`,
      hasta: `${selectedYear}-12-31`,
    };
  }, [fechaDesde, fechaHasta, mesSeleccionado, selectedYear]);

  const { data: cobrosData, isLoading: loadingCobros } = useCobros({
    limit: 100,
    cliente_id: clienteIdFilter,
    metodo: metodoFilter !== 'TODOS' ? metodoFilter : undefined,
    estado: estadoFilter !== 'TODOS' ? (estadoFilter as EstadoCobro) : undefined,
    fecha_desde: rangoEfectivo.desde,
    fecha_hasta: rangoEfectivo.hasta,
    tipo_documento: tipoDocumentoFilter !== 'TODOS' ? tipoDocumentoFilter : undefined,
  });

  const cobros = cobrosData?.data || [];

  const filteredCobros = useMemo(() => {
    if (!searchTerm.trim()) return cobros;
    const term = searchTerm.toLowerCase();
    return cobros.filter(
      (c) =>
        c.recibo_numero.toLowerCase().includes(term) ||
        (c.referencia_transaccion && c.referencia_transaccion.toLowerCase().includes(term)) ||
        (c.clientes?.nombre_razon_social &&
          c.clientes.nombre_razon_social.toLowerCase().includes(term)) ||
        (c.notas && c.notas.toLowerCase().includes(term)) ||
        (c.cobro_facturas || []).some((cf) =>
          cf.facturas?.numero_factura?.toLowerCase().includes(term),
        ),
    );
  }, [cobros, searchTerm]);

  // Calcular monto total dinámico de los recibos filtrados
  const resumenRecibosFiltrados = useMemo(() => {
    let totalProcesado = 0;
    let countProcesados = 0;
    let totalAnulado = 0;

    for (const c of filteredCobros) {
      let montoRecibo = Number(c.monto_total) || 0;
      if (tipoDocumentoFilter !== 'TODOS' && c.cobro_facturas && c.cobro_facturas.length > 0) {
        montoRecibo = c.cobro_facturas
          .filter((cf) => {
            const esProf = cf.facturas?.tipo_comprobante === 'PROFORMA';
            return tipoDocumentoFilter === 'PROFORMA' ? esProf : !esProf;
          })
          .reduce((acc, cf) => acc + Number(cf.monto_aplicado || 0), 0);
      }

      if (c.estado === 'ANULADO') {
        totalAnulado += montoRecibo;
      } else {
        totalProcesado += montoRecibo;
        countProcesados += 1;
      }
    }

    return {
      totalProcesado: Math.round(totalProcesado * 100) / 100,
      countProcesados,
      totalAnulado: Math.round(totalAnulado * 100) / 100,
    };
  }, [filteredCobros, tipoDocumentoFilter]);

  const hayFiltrosActivos = Boolean(
    tipoDocumentoFilter !== 'TODOS' ||
      clienteIdFilter ||
      mesSeleccionado ||
      fechaDesde ||
      fechaHasta ||
      metodoFilter !== 'TODOS' ||
      estadoFilter !== 'PROCESADO' ||
      searchTerm.trim(),
  );

  const handleLimpiarFiltros = () => {
    setTipoDocumentoFilter('TODOS');
    setClienteIdFilter(undefined);
    setMesSeleccionado(undefined);
    setFechaDesde('');
    setFechaHasta('');
    setEstadoFilter('PROCESADO');
    setMetodoFilter('TODOS');
    setSearchTerm('');
  };

  const handleSeleccionarMes = (mes: number | undefined) => {
    if (!mes) {
      setMesSeleccionado(undefined);
      setFechaDesde('');
      setFechaHasta('');
      return;
    }
    if (mesSeleccionado === mes) {
      // Toggle off al volver a hacer clic en la fila activa
      setMesSeleccionado(undefined);
      setFechaDesde('');
      setFechaHasta('');
    } else {
      const r = calcularRangoMes(selectedYear, mes);
      setMesSeleccionado(mes);
      setFechaDesde(r.desde);
      setFechaHasta(r.hasta);
    }
  };

  const handleAtajoEsteMes = () => {
    setSelectedYear(currentYear);
    const r = calcularRangoMes(currentYear, currentMonthIndex);
    setMesSeleccionado(currentMonthIndex);
    setFechaDesde(r.desde);
    setFechaHasta(r.hasta);
  };

  const handleAtajoMesAnterior = () => {
    const prevDate = new Date(currentYear, currentMonthIndex - 2, 1);
    const y = prevDate.getFullYear();
    const m = prevDate.getMonth() + 1;
    setSelectedYear(y);
    const r = calcularRangoMes(y, m);
    setMesSeleccionado(m);
    setFechaDesde(r.desde);
    setFechaHasta(r.hasta);
  };

  const handleExportarCsv = () => {
    if (!filteredCobros.length) return;
    const headers = [
      'Recibo',
      'Fecha',
      'Cliente',
      'Facturas Aplicadas',
      'Tipo Factura',
      'Metodo',
      'Referencia',
      'Estado',
      'Monto (DOP)',
    ];
    const rows = filteredCobros.map((c) => {
      const facs = (c.cobro_facturas || [])
        .map((cf) => cf.facturas?.numero_factura || cf.factura_id)
        .join(' | ');
      const tipos = Array.from(
        new Set(
          (c.cobro_facturas || []).map((cf) =>
            cf.facturas?.tipo_comprobante === 'PROFORMA' ? 'PROFORMA' : 'FISCAL DGII',
          ),
        ),
      ).join(' / ');
      const clienteNombre = (c.clientes?.nombre_razon_social || 'Cliente').replace(/"/g, '""');
      const ref = (c.referencia_transaccion || '').replace(/"/g, '""');
      return [
        `"${c.recibo_numero}"`,
        `"${formatDate(c.fecha_cobro)}"`,
        `"${clienteNombre}"`,
        `"${facs}"`,
        `"${tipos || 'GENERAL'}"`,
        `"${c.metodo}"`,
        `"${ref}"`,
        `"${c.estado}"`,
        Number(c.monto_total || 0).toFixed(2),
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cobros_madeles_${selectedYear}${mesSeleccionado ? `_mes_${mesSeleccionado}` : ''}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Global KPI metrics
  const totalPendiente = Number(kpis?.total_pendiente_cobro) || 0;
  const totalCobradoHistorico = Number(kpis?.total_cobrado_historico) || 0;
  const facturasPorCobrarCount = kpis?.cantidad_facturas_por_cobrar ?? 0;
  const facturasVencidasCount = kpis?.cantidad_facturas_vencidas ?? 0;
  const cotizacionesCount = kpis?.cantidad_cotizaciones_activas ?? 0;
  const clientesCount = kpis?.total_clientes_activos ?? 0;

  const grandTotalHistorico = totalPendiente + totalCobradoHistorico;
  const cobroPercentage =
    grandTotalHistorico > 0 ? Math.round((totalCobradoHistorico / grandTotalHistorico) * 100) : 0;

  const meses = resumenData?.meses || [];
  const resumenAnual = resumenData?.resumen_anual;
  const aniosDisponibles = resumenData?.anios_disponibles || [currentYear];
  const clienteSeleccionadoObj = clientesList.find((c) => c.id === clienteIdFilter);

  // Trimestres para vista anual ejecutiva
  const trimestres = useMemo(() => {
    if (!meses.length) return [];
    const defs = [
      { id: 'T1', label: '1.er Trimestre (Ene – Mar)', rango: [1, 2, 3] },
      { id: 'T2', label: '2.º Trimestre (Abr – Jun)', rango: [4, 5, 6] },
      { id: 'T3', label: '3.er Trimestre (Jul – Sep)', rango: [7, 8, 9] },
      { id: 'T4', label: '4.º Trimestre (Oct – Dic)', rango: [10, 11, 12] },
    ];
    return defs.map((t) => {
      const sub = meses.filter((m) => t.rango.includes(m.mes));
      return {
        ...t,
        facturado_fiscal: sub.reduce((a, b) => a + b.facturado_fiscal, 0),
        facturado_proforma: sub.reduce((a, b) => a + b.facturado_proforma, 0),
        total_facturado: sub.reduce((a, b) => a + b.total_facturado, 0),
        total_cobrado: sub.reduce((a, b) => a + b.total_cobrado, 0),
        saldo_pendiente: sub.reduce((a, b) => a + b.saldo_pendiente, 0),
        cantidad_facturas: sub.reduce((a, b) => a + b.cantidad_facturas, 0),
        cantidad_recibos: sub.reduce((a, b) => a + b.cantidad_recibos, 0),
      };
    });
  }, [meses]);

  const maxMontoMes = useMemo(() => {
    let max = 0;
    for (const m of meses) {
      if (m.total_facturado > max) max = m.total_facturado;
      if (m.total_cobrado > max) max = m.total_cobrado;
    }
    return max || 1;
  }, [meses]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="w-full space-y-6"
    >
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-500/10 text-emerald-700 text-[10px] font-bold uppercase tracking-wider mb-1">
            <DollarCircleOutlined />
            <span>Dashboard Financiero y Recaudación</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Cobros y Registros Económicos
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Resumen general de cobros, saldos en cartera, facturación mes tras mes y balance anual consolidado
          </p>
        </div>

        {/* Controles de Año y Modo de Resumen */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 bg-white border border-slate-200 px-3 py-1">
            <Calendar className="w-3.5 h-3.5 text-[#0066B3]" />
            <span className="text-xs font-bold text-slate-600">Año:</span>
            <Select
              value={selectedYear}
              onChange={(val) => {
                setSelectedYear(val);
                if (mesSeleccionado) {
                  const r = calcularRangoMes(val, mesSeleccionado);
                  setFechaDesde(r.desde);
                  setFechaHasta(r.hasta);
                }
              }}
              variant="borderless"
              className="font-mono font-black min-w-[85px]"
              options={aniosDisponibles.map((y) => ({
                value: y,
                label: String(y),
              }))}
            />
          </div>

          <Segmented
            value={vistaResumen}
            onChange={(val) => setVistaResumen(val as VistaResumen)}
            options={[
              { label: 'Resumen Mensual', value: 'MENSUAL' },
              { label: 'Resumen Anual', value: 'ANUAL' },
            ]}
            className="font-bold p-1 bg-slate-200/80 shadow-inner"
          />
        </div>
      </div>

      {/* 1. DASHBOARD ECONÓMICO (4 Tarjetas KPI Movidas Aquí) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* KPI 1: Saldo por Cobrar */}
        <div className="glass-card p-4 border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#0066B3]" />
              Saldo por Cobrar
            </span>
            <span className="px-2 py-0.5 text-[10px] font-extrabold bg-slate-100 text-slate-800 font-mono border border-slate-200">
              {facturasPorCobrarCount} fac
            </span>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-black font-mono text-slate-900 tracking-tight">
              {formatDOP(totalPendiente)}
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1 font-medium">
              <span>Pendiente de liquidación</span>
              {facturasVencidasCount > 0 ? (
                <span className="text-red-600 font-black flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  {facturasVencidasCount} vencida{facturasVencidasCount > 1 ? 's' : ''}
                </span>
              ) : (
                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" />
                  Al día
                </span>
              )}
            </div>
          </div>
        </div>

        {/* KPI 2: Total Cobrado Histórico */}
        <div className="glass-card p-4 border border-emerald-200/90 bg-gradient-to-br from-white to-emerald-50/40 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              Total Cobrado
            </span>
            <span className="px-2 py-0.5 text-[10px] font-extrabold bg-emerald-200/60 text-emerald-900 font-mono">
              {cobroPercentage}% recuperado
            </span>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-black font-mono text-emerald-950 tracking-tight">
              {formatDOP(totalCobradoHistorico)}
            </div>
            <div className="mt-2 w-full bg-emerald-100 h-1.5 overflow-hidden">
              <div
                className="bg-emerald-600 h-full transition-all duration-500"
                style={{ width: `${cobroPercentage}%` }}
              />
            </div>
            <div className="text-[10px] text-emerald-700 font-bold mt-1">
              Conciliado con recibos emitidos
            </div>
          </div>
        </div>

        {/* KPI 3: Facturado del Año (Dinámico según filtro Cliente / Tipo) */}
        <div className="glass-card p-4 border border-sky-200/90 bg-gradient-to-br from-white to-sky-50/40 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#0066B3] uppercase tracking-wider flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-[#0066B3]" />
              Facturado ({selectedYear})
            </span>
            <span className="px-2 py-0.5 text-[10px] font-extrabold bg-sky-100 text-[#0066B3] font-mono">
              {resumenAnual?.cantidad_facturas ?? 0} docs
            </span>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-black font-mono text-slate-900 tracking-tight">
              {formatDOP(resumenAnual?.total_facturado ?? 0)}
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-600 mt-1.5 font-mono">
              <span>Fiscal: {formatDOP(resumenAnual?.facturado_fiscal ?? 0)}</span>
              <span>Proforma: {formatDOP(resumenAnual?.facturado_proforma ?? 0)}</span>
            </div>
          </div>
        </div>

        {/* KPI 4: Cartera & Cotizaciones */}
        <div className="glass-card p-4 border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#0066B3]" />
              Clientes en Cartera
            </span>
            <span className="px-2 py-0.5 text-[10px] font-extrabold bg-slate-100 text-slate-700 font-mono">
              Activos
            </span>
          </div>
          <div className="mt-2.5">
            <div className="text-2xl font-black font-mono text-slate-900 tracking-tight">
              {clientesCount}
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1 font-medium">
              <span className="flex items-center gap-1">
                <FileText className="w-3 h-3 text-[#0066B3]" />
                Cotizaciones activas:
              </span>
              <strong className="font-mono text-[#0066B3]">{cotizacionesCount}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* 2. PANEL DE FILTROS DETALLADOS (Aplica a Resumen Económico y Recibos) */}
      <div className="bg-white border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <FilterOutlined className="text-[#0066B3]" />
            <span className="text-xs font-black uppercase tracking-wider text-slate-900">
              Filtros Detallados de Contabilidad y Cobros
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="small" onClick={handleAtajoEsteMes} className="text-[11px] font-bold">
              Este mes
            </Button>
            <Button
              size="small"
              onClick={handleAtajoMesAnterior}
              className="text-[11px] font-bold"
            >
              Mes anterior
            </Button>
            <Button
              size="small"
              onClick={() => handleSeleccionarMes(undefined)}
              className="text-[11px] font-bold"
            >
              Todo el año {selectedYear}
            </Button>
            {hayFiltrosActivos && (
              <Button
                size="small"
                danger
                icon={<ReloadOutlined />}
                onClick={handleLimpiarFiltros}
                className="text-[11px] font-bold"
              >
                Limpiar filtros
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
          {/* Filtro 1: Tipo de Facturación (Fiscal DGII vs Proforma) */}
          <div className="lg:col-span-4">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Tipo de Facturación
            </label>
            <Segmented
              block
              value={tipoDocumentoFilter}
              onChange={(val) => setTipoDocumentoFilter(val as TipoDocumentoFilter)}
              options={[
                { label: 'Todo', value: 'TODOS' },
                { label: 'Fiscal DGII', value: 'FISCAL' },
                { label: 'Proforma', value: 'PROFORMA' },
              ]}
              className="font-bold p-0.5 bg-slate-200/80 text-xs"
            />
          </div>

          {/* Filtro 2: Cliente específico */}
          <div className="lg:col-span-4">
            <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
              <Building className="w-3 h-3 text-[#0066B3]" />
              Cliente / Condominio
            </label>
            <Select
              allowClear
              showSearch
              value={clienteIdFilter}
              onChange={(val) => setClienteIdFilter(val)}
              placeholder="Todos los clientes..."
              className="w-full font-semibold"
              filterOption={(input, option) =>
                String(option?.label ?? '')
                  .toLowerCase()
                  .includes(input.toLowerCase())
              }
              options={clientesList.map((c) => ({
                value: c.id,
                label: `${c.nombre_razon_social} (${c.codigo_cliente})`,
              }))}
            />
          </div>

          {/* Filtro 3: Mes Rápido */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Mes ({selectedYear})
            </label>
            <Select
              allowClear
              value={mesSeleccionado}
              onChange={(val) => handleSeleccionarMes(val)}
              placeholder="Todo el año"
              className="w-full font-semibold"
              options={LISTA_MESES}
            />
          </div>

          {/* Filtro 4: Estado del Recibo */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Estado Recibos
            </label>
            <Select
              value={estadoFilter}
              onChange={(val) => setEstadoFilter(val)}
              className="w-full font-semibold"
              options={[
                { value: 'PROCESADO', label: 'Procesados' },
                { value: 'ANULADO', label: 'Anulados' },
                { value: 'TODOS', label: 'Todos' },
              ]}
            />
          </div>
        </div>

        {/* Segunda fila del filtro: Rango de fechas exacto + Método de pago + Búsqueda */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end pt-1">
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Cobros Desde
            </label>
            <Input
              type="date"
              value={fechaDesde}
              onChange={(e) => {
                setMesSeleccionado(undefined);
                setFechaDesde(e.target.value);
              }}
              className="font-mono text-xs"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Cobros Hasta
            </label>
            <Input
              type="date"
              value={fechaHasta}
              onChange={(e) => {
                setMesSeleccionado(undefined);
                setFechaHasta(e.target.value);
              }}
              className="font-mono text-xs"
            />
          </div>

          <div className="lg:col-span-5">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Método de Pago
            </label>
            <div className="overflow-x-auto max-w-full scrollbar-none">
              <Segmented
                block
                value={metodoFilter}
                onChange={(val) => setMetodoFilter(val as MetodoFilter)}
                options={[
                  { label: 'Todos', value: 'TODOS' },
                  { label: 'Transferencia', value: 'TRANSFERENCIA' },
                  { label: 'Efectivo', value: 'EFECTIVO' },
                  { label: 'Cheque', value: 'CHEQUE' },
                  { label: 'Tarjeta', value: 'TARJETA' },
                ]}
                className="font-bold p-0.5 bg-slate-200/80 text-xs whitespace-nowrap"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Buscar Recibo / Factura / Ref.
            </label>
            <Input
              prefix={<SearchOutlined className="text-slate-400 mr-1" />}
              allowClear
              placeholder="Ej: RC-00001, FAC-..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="font-medium text-xs"
            />
          </div>
        </div>
      </div>

      {/* 3. REGISTROS ECONÓMICOS: MENSUAL (MES TRAS MES) O ANUAL */}
      <div className="bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center flex-wrap gap-2">
              <BarChart3 className="w-4 h-4 text-[#0066B3]" />
              <span>
                {vistaResumen === 'MENSUAL'
                  ? `Registro Económico Mes tras Mes — Año ${selectedYear}`
                  : `Balance Económico Anual Consolidado — Año ${selectedYear}`}
              </span>
              {tipoDocumentoFilter !== 'TODOS' && (
                <Tag color={tipoDocumentoFilter === 'PROFORMA' ? 'cyan' : 'blue'} className="m-0 font-bold">
                  {tipoDocumentoFilter === 'PROFORMA' ? 'SOLO PROFORMAS' : 'SOLO FISCAL DGII'}
                </Tag>
              )}
              {clienteSeleccionadoObj && (
                <Tag color="geekblue" className="m-0 font-bold">
                  {clienteSeleccionadoObj.nombre_razon_social}
                </Tag>
              )}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {vistaResumen === 'MENSUAL'
                ? 'Haz clic en cualquier mes de la tabla para filtrar abajo automáticamente los recibos de ese mes.'
                : 'Resumen anual y trimestral según los filtros activos.'}
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
              Cobrado {selectedYear}: {formatDOP(resumenAnual?.total_cobrado ?? 0)}
            </span>
          </div>
        </div>

        {loadingResumen ? (
          <div className="py-16">
            <MadeleLoader
              size="md"
              text="Calculando registros económicos..."
              subtext="Consolidando facturación mensual y cobros procesados"
            />
          </div>
        ) : vistaResumen === 'MENSUAL' ? (
          /* TABLA MENSUAL MES TRAS MES (ENERO - DICIEMBRE) */
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-left text-xs min-w-[980px]">
              <thead className="bg-slate-100/80 text-slate-600 border-b border-slate-200 font-extrabold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4 w-[165px]">Mes</th>
                  <th className="py-3 px-3 text-center w-[100px]">Facturas</th>
                  <th className="py-3 px-4 text-right w-[150px]">Facturado Fiscal</th>
                  <th className="py-3 px-4 text-right w-[150px]">Facturado Proforma</th>
                  <th className="py-3 px-4 text-right w-[165px]">Total Facturado</th>
                  <th className="py-3 px-4 text-right w-[165px]">Total Cobrado</th>
                  <th className="py-3 pl-4 pr-6 text-right w-[150px]">Pendiente Mes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {meses.map((m) => {
                  const isCurrentMonth =
                    selectedYear === currentYear && m.mes === currentMonthIndex;
                  const isSelectedMonth = mesSeleccionado === m.mes;
                  const pctFact = Math.round((m.total_facturado / maxMontoMes) * 100);
                  const pctCob = Math.round((m.total_cobrado / maxMontoMes) * 100);

                  return (
                    <tr
                      key={m.mes}
                      onClick={() => handleSeleccionarMes(m.mes)}
                      title={`Clic para filtrar los recibos de ${m.nombre_mes} ${selectedYear}`}
                      className={`transition-colors cursor-pointer ${
                        isSelectedMonth
                          ? 'bg-[#0066B3]/10 border-l-4 border-l-[#0066B3]'
                          : isCurrentMonth
                            ? 'bg-sky-50/50 hover:bg-sky-50'
                            : 'hover:bg-slate-50/90'
                      }`}
                    >
                      <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className={isSelectedMonth ? 'text-[#0066B3] font-black' : ''}>
                            {m.nombre_mes}
                          </span>
                          {isCurrentMonth && (
                            <span className="px-1.5 py-0.5 text-[9px] font-black uppercase bg-[#0066B3] text-white">
                              Actual
                            </span>
                          )}
                          {isSelectedMonth && (
                            <span className="px-1.5 py-0.5 text-[9px] font-black uppercase bg-emerald-600 text-white">
                              Filtrado
                            </span>
                          )}
                        </div>
                        {(m.total_facturado > 0 || m.total_cobrado > 0) && (
                          <div className="mt-1.5 space-y-1 w-28">
                            <div className="w-full bg-slate-100 h-1 overflow-hidden">
                              <div
                                className="bg-[#0066B3] h-full"
                                style={{ width: `${pctFact}%` }}
                              />
                            </div>
                            <div className="w-full bg-slate-100 h-1 overflow-hidden">
                              <div
                                className="bg-emerald-500 h-full"
                                style={{ width: `${pctCob}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 text-center font-mono">
                        {m.cantidad_facturas > 0 ? (
                          <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 font-bold text-slate-800 text-[11px]">
                            {m.cantidad_facturas}
                          </span>
                        ) : (
                          <span className="text-slate-300">0</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-mono text-slate-700 whitespace-nowrap">
                        {m.facturado_fiscal > 0 ? (
                          formatDOP(m.facturado_fiscal)
                        ) : (
                          <span className="text-slate-300">RD$ 0.00</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-mono text-slate-700 whitespace-nowrap">
                        {m.facturado_proforma > 0 ? (
                          <span className="text-cyan-800 font-semibold">
                            {formatDOP(m.facturado_proforma)}
                          </span>
                        ) : (
                          <span className="text-slate-300">RD$ 0.00</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-mono font-black text-slate-900 whitespace-nowrap">
                        {formatDOP(m.total_facturado)}
                      </td>

                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                        <div>{formatDOP(m.total_cobrado)}</div>
                        {m.cantidad_recibos > 0 && (
                          <div className="text-[10px] text-slate-400 font-normal">
                            {m.cantidad_recibos} recibo{m.cantidad_recibos > 1 ? 's' : ''}
                          </div>
                        )}
                      </td>

                      <td className="py-3 pl-4 pr-6 text-right font-mono font-bold whitespace-nowrap">
                        {m.saldo_pendiente > 0 ? (
                          <span className="text-red-600">{formatDOP(m.saldo_pendiente)}</span>
                        ) : (
                          <span className="text-slate-300">RD$ 0.00</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-slate-900 text-white font-mono text-xs">
                <tr>
                  <td className="py-3.5 px-4 font-sans font-black uppercase tracking-wider">
                    Total Anual {selectedYear}
                  </td>
                  <td className="py-3.5 px-3 text-center font-bold">
                    {resumenAnual?.cantidad_facturas ?? 0}
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold text-sky-200">
                    {formatDOP(resumenAnual?.facturado_fiscal ?? 0)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold text-cyan-200">
                    {formatDOP(resumenAnual?.facturado_proforma ?? 0)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-black text-white">
                    {formatDOP(resumenAnual?.total_facturado ?? 0)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-black text-emerald-300">
                    {formatDOP(resumenAnual?.total_cobrado ?? 0)}
                  </td>
                  <td className="py-3.5 pl-4 pr-6 text-right font-black text-amber-300">
                    {formatDOP(resumenAnual?.saldo_pendiente ?? 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          /* VISTA RESUMEN ANUAL CONSOLIDADO Y TRIMESTRAL */
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-sky-50/70 border border-sky-200 space-y-1.5">
                <div className="text-[11px] font-black uppercase text-[#0066B3] tracking-wider">
                  Facturación Bruta Neta ({selectedYear})
                </div>
                <div className="text-2xl font-black font-mono text-slate-950">
                  {formatDOP(resumenAnual?.total_facturado ?? 0)}
                </div>
                <div className="text-[11px] text-slate-600 font-mono space-y-0.5 pt-1 border-t border-sky-200/70">
                  <div className="flex justify-between">
                    <span>Facturas Fiscales DGII:</span>
                    <strong>{formatDOP(resumenAnual?.facturado_fiscal ?? 0)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Facturas Proforma:</span>
                    <strong>{formatDOP(resumenAnual?.facturado_proforma ?? 0)}</strong>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                <div className="text-[11px] font-black uppercase text-emerald-800 tracking-wider">
                  Recaudación Anual Efectiva ({selectedYear})
                </div>
                <div className="text-2xl font-black font-mono text-emerald-950">
                  {formatDOP(resumenAnual?.total_cobrado ?? 0)}
                </div>
                <div className="text-[11px] text-emerald-800 font-mono space-y-0.5 pt-1 border-t border-emerald-200/70">
                  <div className="flex justify-between">
                    <span>Recibos procesados:</span>
                    <strong>{resumenAnual?.cantidad_recibos ?? 0} recibos</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Efectividad anual:</span>
                    <strong>{resumenAnual?.porcentaje_recuperacion ?? 0}%</strong>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-amber-50/60 border border-amber-200 space-y-1.5">
                <div className="text-[11px] font-black uppercase text-amber-900 tracking-wider">
                  Saldo por Cobrar del Año ({selectedYear})
                </div>
                <div className="text-2xl font-black font-mono text-slate-950">
                  {formatDOP(resumenAnual?.saldo_pendiente ?? 0)}
                </div>
                <div className="text-[11px] text-slate-600 font-mono space-y-0.5 pt-1 border-t border-amber-200/70">
                  <div className="flex justify-between">
                    <span>Total documentos año:</span>
                    <strong>{resumenAnual?.cantidad_facturas ?? 0} facturas</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>De las cuales Proforma:</span>
                    <strong>{resumenAnual?.cantidad_proformas ?? 0} proformas</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Desglose Trimestral del Año */}
            <div className="border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[750px]">
                <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 font-extrabold uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-4">Período Trimestral ({selectedYear})</th>
                    <th className="py-2.5 px-3 text-center">Facturas</th>
                    <th className="py-2.5 px-4 text-right">Facturado Fiscal</th>
                    <th className="py-2.5 px-4 text-right">Facturado Proforma</th>
                    <th className="py-2.5 px-4 text-right">Total Facturado</th>
                    <th className="py-2.5 px-4 text-right">Total Cobrado</th>
                    <th className="py-2.5 px-4 text-right">Pendiente</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {trimestres.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-sans font-bold text-slate-900">{t.label}</td>
                      <td className="py-3 px-3 text-center font-bold">{t.cantidad_facturas}</td>
                      <td className="py-3 px-4 text-right text-slate-700">
                        {formatDOP(t.facturado_fiscal)}
                      </td>
                      <td className="py-3 px-4 text-right text-cyan-800">
                        {formatDOP(t.facturado_proforma)}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-slate-900">
                        {formatDOP(t.total_facturado)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        {formatDOP(t.total_cobrado)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-red-600">
                        {formatDOP(t.saldo_pendiente)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 4. HISTORIAL DE RECIBOS DE COBRO CON TOTALIZADOR DINÁMICO DEL FILTRO */}
      <div className="space-y-3 pt-1">
        {/* Cinta de Totalizador Dinámico + Exportar CSV */}
        <div className="bg-slate-900 text-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <Receipt className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-extrabold">Recibos de Cobro Filtrados:</span>
            <span className="px-2 py-0.5 bg-slate-800 text-sky-300 font-mono font-bold border border-slate-700">
              {filteredCobros.length} {filteredCobros.length === 1 ? 'recibo' : 'recibos'}
            </span>
            {mesSeleccionado && (
              <span className="px-2 py-0.5 bg-[#0066B3] text-white font-bold text-[11px]">
                Mes: {LISTA_MESES.find((m) => m.value === mesSeleccionado)?.label} {selectedYear}
              </span>
            )}
            {(fechaDesde || fechaHasta) && !mesSeleccionado && (
              <span className="px-2 py-0.5 bg-slate-800 text-slate-200 font-mono text-[11px]">
                {fechaDesde || '...'} → {fechaHasta || '...'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="text-xs font-mono">
              <span className="text-slate-400 font-sans mr-1.5">Total Cobrado Filtrado:</span>
              <strong className="text-emerald-400 text-sm font-black">
                {formatDOP(resumenRecibosFiltrados.totalProcesado)}
              </strong>
            </div>

            <Tooltip
              title={
                filteredCobros.length === 0
                  ? 'No hay recibos en el filtro actual para exportar'
                  : 'Descargar recibos filtrados en formato Excel / CSV'
              }
            >
              <button
                type="button"
                disabled={filteredCobros.length === 0}
                onClick={handleExportarCsv}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold border transition-colors ${
                  filteredCobros.length === 0
                    ? 'bg-slate-800/80 text-slate-300 border-slate-600 opacity-70 cursor-not-allowed'
                    : 'bg-[#0066B3] hover:bg-[#005494] text-white border-sky-400/40 cursor-pointer shadow-sm'
                }`}
              >
                <DownloadOutlined />
                <span>Exportar CSV</span>
              </button>
            </Tooltip>
          </div>
        </div>

        <div className="bg-white border border-slate-200 shadow-sm overflow-hidden rounded-none">
          {loadingCobros ? (
            <div className="py-16">
              <MadeleLoader
                size="md"
                text="Filtrando recibos de cobro..."
                subtext="Consultando pagos según los criterios seleccionados"
              />
            </div>
          ) : filteredCobros.length === 0 ? (
            <div className="py-16 text-center space-y-2.5">
              <div className="w-12 h-12 bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                <Receipt className="w-6 h-6" />
              </div>
              <div className="text-sm font-bold text-slate-800">
                No se encontraron recibos con estos filtros
              </div>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Ajusta el rango de fechas, cliente, tipo de documento o método de pago.
              </p>
              {hayFiltrosActivos && (
                <Button size="small" icon={<ReloadOutlined />} onClick={handleLimpiarFiltros}>
                  Restablecer filtros
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-left text-xs min-w-[980px]">
                <thead className="bg-[#0066B3]/8 text-[#0066B3] border-b border-slate-200 font-extrabold uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4 w-[140px] whitespace-nowrap">N.º Recibo</th>
                    <th className="py-3 px-3.5 w-[110px] whitespace-nowrap">Fecha</th>
                    <th className="py-3 px-4 min-w-[220px]">Cliente</th>
                    <th className="py-3 px-4 min-w-[210px]">Facturas Aplicadas</th>
                    <th className="py-3 px-4 min-w-[170px]">Método / Referencia</th>
                    <th className="py-3 px-3.5 w-[120px] whitespace-nowrap">Estado</th>
                    <th className="py-3 pl-4 pr-6 text-right w-[150px] whitespace-nowrap">
                      Monto Cobrado
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCobros.map((cobro) => {
                    const isAnulado = cobro.estado === 'ANULADO';
                    const aplicaciones = cobro.cobro_facturas || [];

                    return (
                      <tr
                        key={cobro.id}
                        className="hover:bg-sky-50/30 transition-colors group text-xs"
                      >
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                          <span className="text-[#0066B3]">{cobro.recibo_numero}</span>
                        </td>

                        <td className="py-3.5 px-3.5 font-mono text-slate-600 whitespace-nowrap text-[11px]">
                          {formatDate(cobro.fecha_cobro)}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 line-clamp-1">
                            {cobro.clientes?.nombre_razon_social || 'Cliente'}
                          </div>
                          {cobro.clientes?.persona_contacto && (
                            <div className="text-[11px] text-slate-500 line-clamp-1">
                              {cobro.clientes.persona_contacto}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-4">
                          {aplicaciones.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {aplicaciones.map((cf, idx) => {
                                const fn = cf.facturas?.numero_factura || cf.factura_id;
                                const esProf = cf.facturas?.tipo_comprobante === 'PROFORMA';
                                return (
                                  <Tag
                                    key={idx}
                                    color={esProf ? 'cyan' : 'geekblue'}
                                    className="font-mono text-[10px] m-0"
                                  >
                                    {fn} {esProf ? '• PROFORMA' : ''}
                                  </Tag>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-slate-400 font-mono text-[11px]">—</span>
                          )}
                        </td>

                        <td className="py-2.5 px-4">
                          <Tag
                            color={
                              cobro.metodo === 'TRANSFERENCIA'
                                ? 'blue'
                                : cobro.metodo === 'EFECTIVO'
                                  ? 'green'
                                  : 'orange'
                            }
                          >
                            {cobro.metodo}
                          </Tag>
                          {cobro.referencia_transaccion && (
                            <span className="text-[10px] font-mono text-slate-500 block mt-0.5">
                              Ref: {cobro.referencia_transaccion}
                            </span>
                          )}
                        </td>

                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          {isAnulado ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-red-100 text-red-700">
                              <CloseCircleOutlined /> ANULADO
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              <CheckCircleOutlined /> PROCESADO
                            </span>
                          )}
                        </td>

                        <td className="py-2.5 pl-4 pr-6 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                          <span
                            className={
                              isAnulado ? 'line-through text-slate-400' : 'text-emerald-700'
                            }
                          >
                            {formatDOP(cobro.monto_total)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default function CobrosPage() {
  return (
    <React.Suspense
      fallback={<div className="p-8 text-center text-slate-500">Cargando registros económicos...</div>}
    >
      <CobrosContent />
    </React.Suspense>
  );
}
